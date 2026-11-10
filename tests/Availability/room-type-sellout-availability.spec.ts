import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { buildFutureStay, FutureStay } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import {
  BulkBookingResult,
  OverbookingAttemptResult,
  RoomTypeSelloutPage,
  ZeroAvailabilityAttemptResult,
} from '../../src/pages/Availability/RoomTypeSelloutPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Arrival = business date + 1 (grid column 1), one night. */
const ARRIVAL_OFFSET = 1;
const NIGHTS = 1;
/** Grid columns logged in the before/expected/actual table. */
const LOGGED_DAYS = 4;
/**
 * Sell-out room type: the one with the fewest rooms left on the stay night, at least 2 (1 for SELLOUT_002 + the rest).
 * On WEBMI that can be ~100 rooms in one reservation.
 *
 * The suite does NOT cancel its reservations: cancelling a multi-room reservation is stay by stay (~8 s per stay, the Guest
 * Management "Cancel Confirm" bar doesn't appear for multi-room reservations), which takes too long. The confirmation numbers
 * are logged at the end. Every run therefore sells out another room type/night on QC.
 */
const MIN_ROOMS = 2;

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so the tests share one logged-in page in-process.
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;

/** Handoff between the serial tests. */
interface SelloutFlowState {
  /** Room type that gets sold out (A). */
  roomType: string;
  /** Room type used for the N+1 overbooking attempt (B). */
  otherRoomType: string;
  businessDate: string;
  stay: FutureStay;
  /** Availability per grid column (column 0 = business date) before any booking. */
  baseline: number[];
  baselineOther: number[];
  baselineTotal: number[];
  singleRoom: BulkBookingResult | null;
  remainingRooms: BulkBookingResult | null;
}
let state: SelloutFlowState | null = null;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    logger.info('Created shared browser session for the serial room-type sell-out tests');
  }
  return { context: sharedContext, page: sharedPage };
}

/** True when grid column `i` is the stay night. */
function isNight(i: number): boolean {
  return i >= ARRIVAL_OFFSET && i < ARRIVAL_OFFSET + NIGHTS;
}

/** Rooms of type A held by this suite's reservations. */
function roomsHeld(): number {
  const s = state!;
  return [s.singleRoom, s.remainingRooms].reduce((sum, b) => sum + (b?.roomsBooked ?? 0), 0);
}

/**
 * Re-capture the grid and assert, per day: room type A and Total Available = baseline − `held` on the stay night and
 * baseline on every other day; room type B = its baseline everywhere (nothing is ever booked on B).
 */
async function verifyAvailability(sellout: RoomTypeSelloutPage, held: number, label: string): Promise<void> {
  const s = state!;
  const grid = await sellout.future.captureAvailability();
  const row = grid.roomTypes.find(r => r.roomType === s.roomType);
  const otherRow = grid.roomTypes.find(r => r.roomType === s.otherRoomType);
  expect(row, `Room type "${s.roomType}" should be present in the availability grid`).toBeDefined();
  expect(otherRow, `Room type "${s.otherRoomType}" should be present in the availability grid`).toBeDefined();
  const days = Math.min(s.baseline.length, grid.totalAvailable.length);

  const expectedRoom = s.baseline.slice(0, days).map((v, i) => (isNight(i) ? v - held : v));
  const expectedTotal = s.baselineTotal.slice(0, days).map((v, i) => (isNight(i) ? v - held : v));
  const expectedOther = s.baselineOther.slice(0, days);
  const actualRoom = row!.availableRooms.slice(0, days);
  const actualTotal = grid.totalAvailable.slice(0, days);
  const actualOther = otherRow!.availableRooms.slice(0, days);

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${held} × ${s.roomType} held ${s.stay.arrivalDate} → ${s.stay.departureDate} (business date ${grid.businessDate})`);
  for (let i = 0; i < Math.min(days, LOGGED_DAYS); i++) {
    logger.info(
      `  day ${i} (${grid.headerDays[i]})${isNight(i) ? ' [night]' : '        '}: ` +
        `${s.roomType} base ${s.baseline[i]} → expected ${expectedRoom[i]}, actual ${actualRoom[i]} | ` +
        `${s.otherRoomType} base ${s.baselineOther[i]}, actual ${actualOther[i]} | ` +
        `Total Available base ${s.baselineTotal[i]} → expected ${expectedTotal[i]}, actual ${actualTotal[i]}`
    );
  }
  logger.info('═══════════════════════════════════════════════');

  expect(actualRoom, `${s.roomType} availability per day`).toEqual(expectedRoom);
  expect(actualOther, `${s.otherRoomType} availability per day`).toEqual(expectedOther);
  expect(actualTotal, 'Total Available per day').toEqual(expectedTotal);
}

/**
 * Book `rooms` × room type A for the stay in ONE reservation, hand it to `track` straight away (so its confirmation number is
 * logged even if a later check fails), report any popup shown after the save, and check every stay is CONFIRMED.
 */
async function bookAndCheck(
  sellout: RoomTypeSelloutPage,
  rooms: number,
  guestPrefix: string,
  track: (booking: BulkBookingResult) => void
): Promise<BulkBookingResult> {
  const s = state!;
  const booking = await sellout.bookRooms(s.roomType, `${guestPrefix}${Date.now()}`, rooms, s.stay);
  track(booking);
  logger.info(`Reservation ${booking.confirmationNo}: ${rooms} × ${s.roomType} for guest ${booking.lastName}`);

  // The confirmation panel's green "Congratulations…" box is the normal result; any swal after the save is unexpected
  // (seen on a 99-room booking: "Please Enter Rate Code (236)", although the reservation was saved)
  for (const popup of booking.popups) {
    logger.warn(`⚠️ Unexpected popup after saving ${booking.confirmationNo} (${rooms} rooms): "${popup}"`);
    test.info().annotations.push({ type: 'issue', description: `Popup after saving a ${rooms}-room reservation: "${popup}"` });
  }

  await sellout.reservations.openReservation(booking.confirmationNo);
  const statuses = await sellout.reservations.getStayStatuses(rooms);
  expect(statuses.map(st => st.status), `Reservation ${booking.confirmationNo} stays`).toEqual(Array(rooms).fill('CONFIRMED'));
  return booking;
}

/**
 * Sell out one room type for one night, then check the booking limits.
 *
 * SELLOUT_001  capture the baseline; choose room type A (fewest rooms left on BD+1, at least 2) and another room type B
 * SELLOUT_002  book 1 × A for BD+1 → BD+2: availability of A −1 on that night only
 * SELLOUT_003  book all the remaining rooms of A in one reservation: A = 0 on that night
 * SELLOUT_004  try to add a room of A (0 left): "Room not available.", counter stays 0, Next does not continue
 * SELLOUT_005  select every room left of B, then one more: the extra room is not added, nothing is booked
 *
 * The reservations are left in place (not cancelled), see MIN_ROOMS.
 */
test.describe.serial('Availability - Sell out a room type and book past the limit', () => {
  test.afterAll(async () => {
    // Reservations are intentionally not cancelled (too slow): log them so they can be found on QC
    for (const booking of [state?.singleRoom, state?.remainingRooms]) {
      if (booking) logger.info(`Left booked on QC: reservation ${booking.confirmationNo} (${booking.roomsBooked} × ${booking.roomType}, ${booking.stay.arrivalDate})`);
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true' && sharedPage && !sharedPage.isClosed()) {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
    await sharedContext?.close();
    sharedContext = null;
    sharedPage = null;
  });

  test('SELLOUT_001: Capture availability and choose the room types', async ({ browser }) => {
    test.setTimeout(10 * 60 * 1000);
    const { context, page } = await getSharedSession(browser);
    const sellout = new RoomTypeSelloutPage(page, context);

    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user).toBeDefined();
    expect(property).toBeDefined();

    await test.step('Step 1: Login with user + property from Excel', async () => {
      await new LoginPage(page, context).loginWithPropertySelection(user!.username, user!.password, property!.index);
    });

    await test.step(`Step 2: Capture the grid and choose the room type with the fewest rooms (≥ ${MIN_ROOMS}) left on day ${ARRIVAL_OFFSET}`, async () => {
      const grid = await sellout.future.captureAvailability();
      expect(grid.totalAvailable.length, 'Grid must cover the stay night').toBeGreaterThan(ARRIVAL_OFFSET + NIGHTS);
      expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

      const night = (r: { availableRooms: number[] }) => r.availableRooms[ARRIVAL_OFFSET];
      for (const r of grid.roomTypes) logger.info(`  ${r.roomType}: ${night(r)} room(s) on day ${ARRIVAL_OFFSET}`);

      const sellable = grid.roomTypes.filter(r => night(r) >= MIN_ROOMS).sort((a, b) => night(a) - night(b));
      expect(sellable.length, `A room type with at least ${MIN_ROOMS} rooms available on day ${ARRIVAL_OFFSET}`).toBeGreaterThan(0);
      const roomType = sellable[0];

      const others = grid.roomTypes.filter(r => r.roomType !== roomType.roomType && night(r) > 0).sort((a, b) => night(a) - night(b));
      expect(others.length, `Another room type with rooms available on day ${ARRIVAL_OFFSET}`).toBeGreaterThan(0);
      const otherRoomType = others[0];

      state = {
        roomType: roomType.roomType,
        otherRoomType: otherRoomType.roomType,
        businessDate: grid.businessDate,
        stay: buildFutureStay(grid.businessDate, ARRIVAL_OFFSET, NIGHTS),
        baseline: [...roomType.availableRooms],
        baselineOther: [...otherRoomType.availableRooms],
        baselineTotal: [...grid.totalAvailable],
        singleRoom: null,
        remainingRooms: null,
      };
      logger.info(
        `Business date ${grid.businessDate}, stay ${state.stay.arrivalDate} → ${state.stay.departureDate}: ` +
          `sell out "${state.roomType}" (${night(roomType)} left), overbook "${state.otherRoomType}" (${night(otherRoomType)} left)`
      );
    });
  });

  test('SELLOUT_002: Book 1 room and verify availability drops by 1', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state, 'SELLOUT_001 must run first').not.toBeNull();
    const { context, page } = await getSharedSession(browser);
    const sellout = new RoomTypeSelloutPage(page, context);

    await test.step(`Step 1: Book 1 × "${state!.roomType}" ${state!.stay.arrivalDate} → ${state!.stay.departureDate}`, async () => {
      await bookAndCheck(sellout, 1, 'Sell1Rm', t => (state!.singleRoom = t));
      expect(state!.singleRoom!.selectionPageAvailability, 'Room selection page matches the grid').toEqual([state!.baseline[ARRIVAL_OFFSET]]);
    });

    await test.step('Step 2: Verify availability decreased by 1 on the stay night', async () => {
      await verifyAvailability(sellout, 1, 'SELLOUT_002 After booking 1 room');
    });

    await page.screenshot({ path: 'screenshots/SELLOUT_002.png', fullPage: true });
  });

  test('SELLOUT_003: Book all remaining rooms of the room type and verify availability is 0', async ({ browser }) => {
    test.setTimeout(40 * 60 * 1000);
    expect(state?.singleRoom, 'SELLOUT_002 must book the first room').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const sellout = new RoomTypeSelloutPage(page, context);
    const remaining = state!.baseline[ARRIVAL_OFFSET] - 1;

    await test.step(`Step 1: Book the remaining ${remaining} × "${state!.roomType}" in one reservation`, async () => {
      await bookAndCheck(sellout, remaining, 'SellAll', t => (state!.remainingRooms = t));
      expect(state!.remainingRooms!.selectionPageAvailability, 'Room selection page shows the remaining rooms').toEqual([remaining]);
    });

    await test.step(`Step 2: Verify "${state!.roomType}" shows 0 rooms on the stay night`, async () => {
      await verifyAvailability(sellout, roomsHeld(), `SELLOUT_003 After booking all ${state!.baseline[ARRIVAL_OFFSET]} rooms`);
    });

    await page.screenshot({ path: 'screenshots/SELLOUT_003.png', fullPage: true });
  });

  test('SELLOUT_004: Try to book the sold-out room type and verify it is blocked', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.remainingRooms, 'SELLOUT_003 must sell out the room type').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const sellout = new RoomTypeSelloutPage(page, context);
    let attempt: ZeroAvailabilityAttemptResult;

    await test.step(`Step 1: New Reservation ${state!.stay.arrivalDate} → ${state!.stay.departureDate}, click "+" on "${state!.roomType}"`, async () => {
      attempt = await sellout.attemptZeroAvailabilityBooking(state!.roomType, state!.stay);
    });

    await test.step('Step 2: Verify the booking was blocked', async () => {
      logger.info('═══════════════════════════════════════════════');
      logger.info(`SELLOUT_004 ${attempt.roomType}: selection page ${attempt.availableOnSelectionPage} room(s)`);
      logger.info(`  Popup: "${attempt.popupText}", counter after "+": ${attempt.counterAfterAttempt}`);
      logger.info(`  Guest Details opened after Next: ${attempt.guestDetailsVisibleAfterNext}`);
      logger.info('═══════════════════════════════════════════════');

      expect(attempt.availableOnSelectionPage, 'Room selection page shows 0 rooms').toBe(0);
      expect(attempt.popupText).toContain('Room not available');
      expect(attempt.counterAfterAttempt, 'No room is added').toBe(0);
      expect(attempt.guestDetailsVisibleAfterNext, 'Next must not continue with 0 rooms').toBe(false);
    });

    await test.step('Step 3: Verify availability is unchanged (still 0)', async () => {
      await verifyAvailability(sellout, roomsHeld(), 'SELLOUT_004 After the blocked attempt');
    });

    await page.screenshot({ path: 'screenshots/SELLOUT_004.png', fullPage: true });
  });

  test('SELLOUT_005: Try to book one room more than available and verify it is blocked', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state, 'SELLOUT_001 must run first').not.toBeNull();
    const { context, page } = await getSharedSession(browser);
    const sellout = new RoomTypeSelloutPage(page, context);
    const expectedN = state!.baselineOther[ARRIVAL_OFFSET];
    let result: OverbookingAttemptResult;

    await test.step(`Step 1: Select all ${expectedN} room(s) of "${state!.otherRoomType}", then click "+" once more`, async () => {
      result = await sellout.attemptOverbooking(state!.otherRoomType, state!.stay);
    });

    await test.step('Step 2: Verify the extra room was not added', async () => {
      logger.info('═══════════════════════════════════════════════');
      logger.info(`SELLOUT_005 ${result.roomType}: selection page N = ${result.availableOnSelectionPage}`);
      logger.info(`  Counter after N clicks: ${result.counterAfterMaxSelection}, after N+1: ${result.counterAfterExtraClick}`);
      logger.info(`  Popup on the extra click: ${result.extraClickPopupText ?? 'none (silently blocked)'}`);
      logger.info('═══════════════════════════════════════════════');

      expect(result.availableOnSelectionPage, 'Room selection page matches the grid').toBe(expectedN);
      expect(result.counterAfterMaxSelection, 'All N rooms can be selected').toBe(expectedN);
      expect(result.counterAfterExtraClick, 'The (N+1)th room must not be added').toBe(expectedN);
    });

    await test.step('Step 3: Verify availability is unchanged (nothing was booked)', async () => {
      await verifyAvailability(sellout, roomsHeld(), 'SELLOUT_005 After the blocked overbooking');
    });

    await page.screenshot({ path: 'screenshots/SELLOUT_005.png', fullPage: true });
  });
});
