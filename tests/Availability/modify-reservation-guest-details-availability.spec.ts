import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { buildFutureStay, AvailabilityGridWithDays, FutureBookingResult } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { GuestDetails, ModifyGuestDetailsPage } from '../../src/pages/Availability/ModifyGuestDetailsPage';
import { StayDetails } from '../../src/pages/Availability/MultiNightReservationPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Stay: arrival business date + 1, departure business date + 3 (2 nights, grid columns 1–2). */
const ARRIVAL_OFFSET = 1;
const NIGHTS = 2;
const DEPARTURE_OFFSET = ARRIVAL_OFFSET + NIGHTS;
/** Grid columns compared (business date … departure day). Later days are left out: other QC users change them during a run. */
const COMPARED_DAYS = DEPARTURE_OFFSET + 1;
const ROOMS_TO_BOOK = 1;
const SUCCESS_MESSAGE = 'Details created/updated successfully.';

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so the tests share one
// logged-in page in-process (same pattern as change-arrival-date-availability.spec.ts).
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;

/** Handoff between the serial tests. */
interface ModifyGuestFlowState {
  roomType: string;
  businessDate: string;
  /** Availability of the room type per grid column (column 0 = business date) before booking. */
  baseline: number[];
  /** "Total Available" row before booking. */
  baselineTotal: number[];
  booking: FutureBookingResult | null;
  /** Stay as read right after booking; must be identical after the guest details change. */
  stayBefore: StayDetails | null;
  cancelled: boolean;
}
let state: ModifyGuestFlowState | null = null;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    logger.info('Created shared browser session for the serial modify-guest-details tests');
  }
  return { context: sharedContext, page: sharedPage };
}

/** True when grid column `i` is a night of the stay (the departure day is not a night). */
function isNight(i: number): boolean {
  return i >= ARRIVAL_OFFSET && i < DEPARTURE_OFFSET;
}

/**
 * Re-capture the grid and assert, per day, the room type and Total Available rows equal baseline − ROOMS_TO_BOOK
 * on the stay nights when `booked`, and baseline on every other day.
 */
async function verifyAgainstBaseline(modifyPage: ModifyGuestDetailsPage, booked: boolean, label: string): Promise<AvailabilityGridWithDays> {
  const s = state!;
  const grid = await modifyPage.future.captureAvailability();
  const row = grid.roomTypes.find(r => r.roomType === s.roomType);
  expect(row, `Room type "${s.roomType}" should be present in the availability grid`).toBeDefined();

  const delta = (i: number) => (booked && isNight(i) ? ROOMS_TO_BOOK : 0);
  const expectedRoom = s.baseline.slice(0, COMPARED_DAYS).map((v, i) => v - delta(i));
  const expectedTotal = s.baselineTotal.slice(0, COMPARED_DAYS).map((v, i) => v - delta(i));
  const actualRoom = row!.availableRooms.slice(0, COMPARED_DAYS);
  const actualTotal = grid.totalAvailable.slice(0, COMPARED_DAYS);

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${s.roomType}, ${booked ? 'booked' : 'no stay'} (business date ${grid.businessDate})`);
  for (let i = 0; i < COMPARED_DAYS; i++) {
    logger.info(
      `  day ${i} (${grid.headerDays[i]})${isNight(i) ? ' [night]' : '        '}: ` +
        `${s.roomType} base ${s.baseline[i]} → expected ${expectedRoom[i]}, actual ${actualRoom[i]} | ` +
        `Total Available base ${s.baselineTotal[i]} → expected ${expectedTotal[i]}, actual ${actualTotal[i]}`
    );
  }
  logger.info('═══════════════════════════════════════════════');

  expect(actualRoom, `${s.roomType} availability per day`).toEqual(expectedRoom);
  expect(actualTotal, 'Total Available per day').toEqual(expectedTotal);
  return grid;
}

/** Every room type plus Total Available / Total Booked, for the compared days, as one comparable map. */
function gridSnapshot(grid: AvailabilityGridWithDays): Record<string, number[]> {
  const snapshot: Record<string, number[]> = {};
  for (const r of grid.roomTypes) snapshot[r.roomType] = r.availableRooms.slice(0, COMPARED_DAYS);
  snapshot['Total Available'] = grid.totalAvailable.slice(0, COMPARED_DAYS);
  snapshot['Total Booked'] = grid.totalBooked.slice(0, COMPARED_DAYS);
  return snapshot;
}

/**
 * Modify a reservation without changing rooms or dates.
 *
 * MOD_GUEST_001  capture the baseline and choose a room type with headroom on the stay nights
 * MOD_GUEST_002  book 1 room BD+1 → BD+3 (2 nights): availability −1 on those nights
 * MOD_GUEST_003  change the guest's last name, first name, contact number and remarks: the reservation shows the new
 *                values, the stay (dates, nights, room type, rate, status) is unchanged, and the whole availability
 *                grid is identical before and after the modification
 * MOD_GUEST_004  cancel the reservation: availability is back to the baseline
 * MOD_GUEST_005  try to cancel the already cancelled reservation: Reservation Details has no Cancel button, More → Cancel
 *                opens nothing and calls no cancel API, Guest Management offers no "Cancel Confirm", the stay stays
 *                CANCELLED and availability stays on the baseline (no second release)
 */
test.describe.serial('Availability - Modify a reservation without changing rooms/dates', () => {
  test.afterAll(async () => {
    // Hooks get the 30 s default timeout; a cleanup cancel takes longer
    test.setTimeout(10 * 60 * 1000);
    // Cleanup: if a run fails between booking and cancelling, don't leave the room blocked on QC
    if (sharedPage && !sharedPage.isClosed() && state?.booking && !state.cancelled) {
      logger.warn(`Cleanup: cancelling reservation ${state.booking.confirmationNo} left by a failed run`);
      await new ModifyGuestDetailsPage(sharedPage, sharedContext!).reservations
        .cancelReservation(state.booking.confirmationNo, ROOMS_TO_BOOK)
        .catch(e => logger.error(`Cleanup cancel failed: ${(e as Error).message}`));
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true' && sharedPage && !sharedPage.isClosed()) {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
    await sharedContext?.close();
    sharedContext = null;
    sharedPage = null;
  });

  test('MOD_GUEST_001: Capture availability before the booking', async ({ browser }) => {
    test.setTimeout(10 * 60 * 1000);
    const { context, page } = await getSharedSession(browser);
    const modifyPage = new ModifyGuestDetailsPage(page, context);

    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user).toBeDefined();
    expect(property).toBeDefined();

    await test.step('Step 1: Login with user + property from Excel', async () => {
      await new LoginPage(page, context).loginWithPropertySelection(user!.username, user!.password, property!.index);
    });

    await test.step('Step 2: Capture availability grid and choose a room type with headroom on the stay nights', async () => {
      const grid = await modifyPage.future.captureAvailability();
      expect(grid.totalAvailable.length, 'Grid must cover the departure day').toBeGreaterThan(DEPARTURE_OFFSET);
      expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

      const nights = Array.from({ length: NIGHTS }, (_, n) => ARRIVAL_OFFSET + n);
      const candidate = grid.roomTypes.find(r => nights.every(c => r.availableRooms[c] >= ROOMS_TO_BOOK + 2));
      expect(candidate, `A room type with at least ${ROOMS_TO_BOOK + 2} rooms available on days ${nights.join(', ')}`).toBeDefined();

      state = {
        roomType: candidate!.roomType,
        businessDate: grid.businessDate,
        baseline: [...candidate!.availableRooms],
        baselineTotal: [...grid.totalAvailable],
        booking: null,
        stayBefore: null,
        cancelled: false,
      };
      logger.info(`Business date ${grid.businessDate}; "${state.roomType}" days ${nights.join(', ')}: ` + nights.map(c => state!.baseline[c]).join(', '));
    });
  });

  test('MOD_GUEST_002: Book a 2-night stay and verify availability drops on those nights', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state, 'MOD_GUEST_001 must run first').not.toBeNull();
    const { context, page } = await getSharedSession(browser);
    const modifyPage = new ModifyGuestDetailsPage(page, context);
    const s = state!;
    const stay = buildFutureStay(s.businessDate, ARRIVAL_OFFSET, NIGHTS);

    await test.step(`Step 1: Book 1 × "${s.roomType}" from ${stay.arrivalDate} to ${stay.departureDate}`, async () => {
      s.booking = await modifyPage.future.bookFutureRooms(s.roomType, `ModGst${Date.now()}`, ROOMS_TO_BOOK, stay);
      logger.info(`Reservation ${s.booking.confirmationNo} for guest ${s.booking.lastName}`);
    });

    await test.step('Step 2: Verify availability decreased on the 2 stay nights only', async () => {
      await verifyAgainstBaseline(modifyPage, true, 'MOD_GUEST_002 After booking');
    });

    await test.step('Step 3: Record the stay as booked', async () => {
      [s.stayBefore] = await modifyPage.stayDetails.getStayDetails(s.booking!.confirmationNo, ROOMS_TO_BOOK);
      expect(s.stayBefore.arrivalDate, 'Arrival').toBe(stay.arrivalDate);
      expect(s.stayBefore.departureDate, 'Departure').toBe(stay.departureDate);
      expect(s.stayBefore.nights, 'Nights').toBe(NIGHTS);
      expect(s.stayBefore.status, 'Status').toBe('CONFIRMED');
    });

    await page.screenshot({ path: 'screenshots/MOD_GUEST_002.png', fullPage: true });
  });

  test('MOD_GUEST_003: Modify the guest details and verify availability is unchanged', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.booking, 'MOD_GUEST_002 must create the booking first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const modifyPage = new ModifyGuestDetailsPage(page, context);
    const s = state!;
    const confirmationNo = s.booking!.confirmationNo;
    const stamp = Date.now();
    const newDetails: GuestDetails = {
      lastName: `ModGstUpd${stamp}`,
      firstName: 'Automation',
      contactNumber: `98${String(stamp).slice(-8)}`,
      remarks: `Guest details modified by automation ${stamp}`,
    };
    let gridBefore: AvailabilityGridWithDays | null = null;

    await test.step('Step 1: Capture availability before the modification', async () => {
      gridBefore = await verifyAgainstBaseline(modifyPage, true, 'MOD_GUEST_003 Before modification');
    });

    await test.step(`Step 2: Change last name, first name, contact number and remarks of ${confirmationNo}`, async () => {
      const message = await modifyPage.modifyGuestDetails(confirmationNo, newDetails);
      expect(message).toBe(SUCCESS_MESSAGE);
    });

    await test.step('Step 3: Verify the reservation shows the new guest details', async () => {
      const shown = await modifyPage.getGuestDetails();
      expect.soft(shown.lastName, 'Last Name').toBe(newDetails.lastName);
      expect.soft(shown.firstName, 'First Name').toBe(newDetails.firstName);
      expect.soft(shown.contactNumber, 'Contact Number').toBe(newDetails.contactNumber);
      expect.soft(shown.remarks, 'Remarks').toBe(newDetails.remarks);
    });

    await test.step('Step 4: Verify the stay (dates, nights, room type, rate, status) is unchanged', async () => {
      const [stayAfter] = await modifyPage.stayDetails.getStayDetails(confirmationNo, ROOMS_TO_BOOK);
      const { stayNo, reservationId, status, arrivalDate, departureDate, nights, roomsAndGuests, roomTypeCode, agreedRate } = stayAfter;
      expect({ stayNo, reservationId, status, arrivalDate, departureDate, nights, roomsAndGuests, roomTypeCode, agreedRate }).toEqual(s.stayBefore);
    });

    await test.step('Step 5: Verify availability is the same as before the modification', async () => {
      const gridAfter = await verifyAgainstBaseline(modifyPage, true, 'MOD_GUEST_003 After modification');
      const before = gridSnapshot(gridBefore!);
      const after = gridSnapshot(gridAfter);
      for (const key of Object.keys(before)) {
        logger.info(`  ${key}: before ${before[key].join(', ')} | after ${(after[key] ?? []).join(', ')}`);
      }
      expect(after, 'Every room type + Total Available + Total Booked, business date … departure day').toEqual(before);
    });

    await page.screenshot({ path: 'screenshots/MOD_GUEST_003.png', fullPage: true });
  });

  test('MOD_GUEST_004: Cancel the reservation and verify availability is restored', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.booking, 'MOD_GUEST_002 must create the booking first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const modifyPage = new ModifyGuestDetailsPage(page, context);
    const booking = state!.booking!;

    await test.step(`Step 1: Cancel reservation ${booking.confirmationNo}`, async () => {
      const result = await modifyPage.reservations.cancelReservation(booking.confirmationNo, ROOMS_TO_BOOK);
      state!.cancelled = result.statuses.every(s => s.status === 'CANCELLED');

      expect(result.staysCancelled).toBe(ROOMS_TO_BOOK);
      for (const message of result.messages) expect(message).toBe(SUCCESS_MESSAGE);
      expect(result.statuses.map(s => s.status)).toEqual(Array(ROOMS_TO_BOOK).fill('CANCELLED'));
    });

    await test.step('Step 2: Verify availability is back to the baseline', async () => {
      await verifyAgainstBaseline(modifyPage, false, 'MOD_GUEST_004 After cancellation');
    });

    await page.screenshot({ path: 'screenshots/MOD_GUEST_004.png', fullPage: true });
  });

  test('MOD_GUEST_005: Cancelling the already cancelled reservation again is not allowed', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.cancelled, 'MOD_GUEST_004 must cancel the reservation first').toBe(true);
    const { context, page } = await getSharedSession(browser);
    const modifyPage = new ModifyGuestDetailsPage(page, context);
    const confirmationNo = state!.booking!.confirmationNo;

    await test.step(`Step 1: Try to cancel reservation ${confirmationNo} again from Reservation Details`, async () => {
      const attempt = await modifyPage.tryCancelAgain(confirmationNo);
      expect.soft(attempt.cancelButtonShown, 'Red Cancel button on a cancelled stay').toBe(false);
      expect.soft(attempt.cancelDialogOpened, '"Cancel Reservation" dialog after More → Cancel').toBe(false);
      expect.soft(attempt.cancelApiCalled, 'CancelationReservation request').toBe(false);
      if (attempt.message) logger.info(`Popup after More → Cancel: "${attempt.message}"`);
      expect(attempt.statusAfter, 'Stay status after the attempt').toBe('CANCELLED');
    });

    await test.step('Step 2: Verify Guest Management offers no "Cancel Confirm" for the cancelled row', async () => {
      const { rowText, actions } = await modifyPage.getGridRowActions(confirmationNo);
      expect.soft(rowText, 'Row status').toContain('CANCELLED');
      expect(actions, 'Action bar of the cancelled row').not.toContain('Cancel Confirm');
    });

    await test.step('Step 3: Verify availability is still on the baseline (nothing released twice)', async () => {
      await verifyAgainstBaseline(modifyPage, false, 'MOD_GUEST_005 After the second cancel attempt');
    });

    await page.screenshot({ path: 'screenshots/MOD_GUEST_005.png', fullPage: true });
  });
});
