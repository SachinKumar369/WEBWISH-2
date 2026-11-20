import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { buildFutureStay, FutureBookingResult, FutureStay } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { IN_HOUSE_STATUS } from '../../src/pages/Availability/InHouseCancelAfterRoomTypeChangePage';
import { SharerBookingPage, SharerCheckOutResult, unionNightColumns } from '../../src/pages/Availability/SharerBookingPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/**
 * Stays of the three guests of one room, as [arrival offset from the business date, nights].
 *
 * Block A (sheet dates 1-Aug … 7-Aug mapped onto the business date BD):
 *   guest 1  BD   → BD+4   (1-Aug → 5-Aug)
 *   guest 2  BD+3 → BD+6   (4-Aug → 7-Aug)   arrives later and leaves after guest 1
 *   guest 3  BD   → BD+5   (1-Aug → 6-Aug)
 * All three are in the room on BD+3 (4-Aug).
 *
 * Block B (check-out): every guest arrives on the business date, because only those can be checked in.
 */
const FUTURE_STAYS: [number, number][] = [
  [0, 4],
  [3, 3],
  [0, 5],
];
const IN_HOUSE_STAYS: [number, number][] = [
  [0, 2],
  [0, 3],
  [0, 4],
];
/** Grid column (0 = business date) on which all three Block A guests overlap. */
const OVERLAP_COLUMN = 3;
/** Grid columns compared (business date … day after the last departure). Later days are left to other QC users. */
const COMPARED_DAYS = 8;
/** Rooms a room type must have free on every compared day to be picked. */
const MIN_HEADROOM = 3;
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const CHECKIN_MESSAGE = 'Guest(s) checked in successfully.';

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so every test shares one logged-in page in-process
// (same pattern as multi-night-reservation-availability.spec.ts).
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;
let loggedIn = false;
/** Login password: Cashiering asks for it before a check-out. */
let userPassword = '';

/** One guest of the shared room. */
interface RoomGuest {
  /** "Stay #n" on the reservation summary (1 = primary guest). */
  stayNo: number;
  lastName: string;
  stay: FutureStay;
  /** Still holding the room (not cancelled / checked out). */
  active: boolean;
}

/** One shared-room reservation and the availability it started from. */
interface SharerFlowState {
  roomType: string;
  businessDate: string;
  /** Availability of the room type per grid column (column 0 = business date) before booking. */
  baseline: number[];
  /** "Total Available" row before booking. */
  baselineTotal: number[];
  booking: FutureBookingResult | null;
  guests: RoomGuest[];
  /** At least one guest was checked in (such a reservation can no longer be cancelled by the cleanup). */
  checkedIn: boolean;
}
let futureFlow: SharerFlowState | null = null;
let inHouseFlow: SharerFlowState | null = null;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page; sharerPage: SharerBookingPage }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    loggedIn = false;
    logger.info('Created shared browser session for the serial sharer booking tests');
  }
  if (!loggedIn) {
    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user, 'User at index 1 must exist in test-data/users.xlsx').toBeDefined();
    expect(property, 'Property at index 3 must exist in test-data/properties.xlsx').toBeDefined();
    await new LoginPage(sharedPage, sharedContext).loginWithPropertySelection(user!.username, user!.password, property!.index);
    userPassword = user!.password;
    loggedIn = true;
  }
  return { context: sharedContext, page: sharedPage, sharerPage: new SharerBookingPage(sharedPage, sharedContext) };
}

/** Capture the grid and start a flow on a room type with headroom on every compared day. */
async function startFlow(sharerPage: SharerBookingPage, stays: [number, number][], label: string): Promise<SharerFlowState> {
  const grid = await sharerPage.future.captureAvailability();
  expect(grid.totalAvailable.length, 'Grid must cover every compared day').toBeGreaterThanOrEqual(COMPARED_DAYS);

  const candidate = grid.roomTypes.find(r => r.availableRooms.slice(0, COMPARED_DAYS).every(v => v >= MIN_HEADROOM));
  expect(candidate, `A room type with at least ${MIN_HEADROOM} rooms available on each of the first ${COMPARED_DAYS} days`).toBeDefined();

  const guestStays = stays.map(([offset, nights]) => buildFutureStay(grid.businessDate, offset, nights));
  expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

  const stamp = String(Date.now()).slice(-7);
  const flow: SharerFlowState = {
    roomType: candidate!.roomType,
    businessDate: grid.businessDate,
    baseline: candidate!.availableRooms.slice(0, COMPARED_DAYS),
    baselineTotal: grid.totalAvailable.slice(0, COMPARED_DAYS),
    booking: null,
    guests: guestStays.map((stay, i) => ({ stayNo: i + 1, lastName: `Shr${label}${i + 1}x${stamp}`, stay, active: false })),
    checkedIn: false,
  };
  logger.info(
    `${label}: business date ${grid.businessDate}, room type "${flow.roomType}" (${flow.baseline.join(', ')}); ` +
      flow.guests.map(g => `guest ${g.stayNo} ${g.stay.arrivalDate} → ${g.stay.departureDate}`).join(', ')
  );
  return flow;
}

/** Grid columns the room must be held on: every night at least one active guest occupies it. */
function heldColumns(flow: SharerFlowState): number[] {
  return unionNightColumns(flow.guests.filter(g => g.active).map(g => g.stay));
}

/**
 * Re-capture the grid and assert the room type and Total Available rows equal baseline − 1 on every night the room is
 * held (ONE room, however many guests overlap) and the baseline on every other compared day.
 */
async function verifyAvailability(sharerPage: SharerBookingPage, flow: SharerFlowState, label: string): Promise<void> {
  const held = heldColumns(flow);
  const grid = await sharerPage.future.captureAvailability();
  const row = grid.roomTypes.find(r => r.roomType === flow.roomType);
  expect(row, `Room type "${flow.roomType}" should be present in the availability grid`).toBeDefined();

  const expectedRoom = flow.baseline.map((v, i) => (held.includes(i) ? v - 1 : v));
  const expectedTotal = flow.baselineTotal.map((v, i) => (held.includes(i) ? v - 1 : v));
  const actualRoom = row!.availableRooms.slice(0, COMPARED_DAYS);
  const actualTotal = grid.totalAvailable.slice(0, COMPARED_DAYS);

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${flow.roomType}, room held on columns [${held.join(', ')}] (business date ${grid.businessDate})`);
  for (let i = 0; i < COMPARED_DAYS; i++) {
    const guestsOnNight = flow.guests.filter(g => g.active && i >= g.stay.offsetDays && i < g.stay.offsetDays + g.stay.nights).length;
    logger.info(
      `  day ${i} (${grid.headerDays[i]}) guests in room ${guestsOnNight}: ` +
        `${flow.roomType} base ${flow.baseline[i]} → expected ${expectedRoom[i]}, actual ${actualRoom[i]} | ` +
        `Total Available base ${flow.baselineTotal[i]} → expected ${expectedTotal[i]}, actual ${actualTotal[i]}`
    );
  }
  logger.info('═══════════════════════════════════════════════');

  expect(actualRoom, `${label}: ${flow.roomType} availability per day`).toEqual(expectedRoom);
  expect(actualTotal, `${label}: Total Available per day`).toEqual(expectedTotal);
}

/** Book the primary guest (guest 1) of `flow`. */
async function bookPrimaryGuest(sharerPage: SharerBookingPage, flow: SharerFlowState): Promise<void> {
  const primary = flow.guests[0];
  flow.booking = await sharerPage.stayDetails.bookMultiNightStay(flow.roomType, primary.lastName, 1, primary.stay);
  primary.active = true;
  logger.info(`Reservation ${flow.booking.confirmationNo}: primary guest ${primary.lastName}, ${primary.stay.arrivalDate} → ${primary.stay.departureDate}`);
}

/** Add guest `stayNo` of `flow` as a sharer and check the Sharer Details grid shows the requested dates. */
async function addSharerGuest(sharerPage: SharerBookingPage, flow: SharerFlowState, stayNo: number): Promise<void> {
  const guest = flow.guests[stayNo - 1];
  const result = await sharerPage.addSharer(flow.booking!.confirmationNo, { lastName: guest.lastName, firstName: 'Auto', stay: guest.stay }, stayNo - 1);
  guest.active = true;

  expect(result.message).toBe(SUCCESS_MESSAGE);
  expect(result.rows, 'Sharer Details lists the primary guest and every sharer').toHaveLength(stayNo);
  const row = result.rows.find(r => r.name.includes(guest.lastName));
  expect(row, `Sharer "${guest.lastName}" is listed in Sharer Details`).toBeDefined();
  expect(row!.arrivalDate, 'Sharer arrival').toBe(guest.stay.arrivalDate);
  expect(row!.departureDate, 'Sharer departure').toBe(guest.stay.departureDate);
}

/** Read every stay's status of `flow` from the reservation summary, as text per stay number. */
async function stayStatuses(sharerPage: SharerBookingPage, flow: SharerFlowState): Promise<string[]> {
  await sharerPage.reservations.openReservation(flow.booking!.confirmationNo);
  return (await sharerPage.reservations.getStayStatuses(flow.guests.length)).map(s => s.status);
}

/**
 * Check out guest `stayNo` of `flow` and assert the stay is CHECKED OUT while every other guest keeps `others`.
 * QC answers the check-out request with HTTP 400 "Mobile No cannot be empty (189)" although the guest IS checked out,
 * so the stay status is what gets asserted; the API answer is logged and annotated.
 */
async function checkOutGuest(sharerPage: SharerBookingPage, flow: SharerFlowState, stayNo: number): Promise<SharerCheckOutResult> {
  const guest = flow.guests[stayNo - 1];
  const confirmationNo = flow.booking!.confirmationNo;

  // The room's Agreed Rate must equal the guest rates of the guests still in-house, or the check-out is refused
  const rate = await sharerPage.alignAgreedRate(confirmationNo, flow.guests.length);
  logger.info(`Agreed Rate before check-out of stay #${stayNo}: ${rate.before} → ${rate.after}`);

  const result = await sharerPage.checkOutGuest(confirmationNo, stayNo, flow.guests.length, guest.lastName, userPassword);
  if (result.httpStatus !== 200) {
    test.info().annotations.push({
      type: 'QC defect',
      description: `GuestCheckout for stay #${stayNo} answered HTTP ${result.httpStatus} "${result.apiMessage}" (the guest is checked out anyway)`,
    });
  }

  const statuses = await stayStatuses(sharerPage, flow);
  expect(statuses[stayNo - 1], `Stay #${stayNo} after check-out (API said: "${result.apiMessage}")`).toBe('CHECKED OUT');
  guest.active = false;
  for (const other of flow.guests.filter(g => g.active)) {
    expect(statuses[other.stayNo - 1], `Stay #${other.stayNo} stays in-house`).toMatch(IN_HOUSE_STATUS);
  }
  return result;
}

test.afterAll(async () => {
  // Hooks get the 30 s default timeout; a cleanup cancel takes longer
  test.setTimeout(15 * 60 * 1000);
  if (sharedPage && !sharedPage.isClosed()) {
    const sharerPage = new SharerBookingPage(sharedPage, sharedContext!);
    for (const flow of [futureFlow, inHouseFlow]) {
      if (!flow?.booking || !flow.guests.some(g => g.active)) continue;
      const stays = flow.guests.filter(g => g.active || g.stayNo === 1).length;
      if (flow.checkedIn) {
        // In-house guests can't be cancelled: leave them for a manual check-out
        logger.warn(`Cleanup: reservation ${flow.booking.confirmationNo} still has in-house guests (${flow.roomType}). Check them out manually`);
        continue;
      }
      logger.warn(`Cleanup: cancelling reservation ${flow.booking.confirmationNo} left by a failed run`);
      await sharerPage.closeSharerDetails().catch(() => {});
      await sharerPage.reservations
        .cancelReservation(flow.booking.confirmationNo, Math.max(stays, 1))
        .catch(e => logger.error(`Cleanup cancel failed: ${(e as Error).message}`));
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true') {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
  }
  await sharedContext?.close();
  sharedContext = null;
  sharedPage = null;
  loggedIn = false;
});

/**
 * Sharer booking: several guests in ONE room with different stay dates. The room is counted once in availability.
 *
 * SH-001  first guest occupies the room BD → BD+4: −1 on those 4 nights
 * SH-002  second guest joins the same room BD+3 → BD+6: the overlap night stays −1, the 2 extra nights become −1
 * SH-003  third guest joins the same room BD → BD+5: nothing changes (all his nights are already held)
 * SH-004  all 3 guests overlap on BD+3: exactly −1 there, three CONFIRMED stays on one reservation
 * SH-008  cancel one sharer (guest 2) while the others remain: only the night he alone held is released
 * SH-009  cancel all remaining sharers: back to the baseline
 */
test.describe.serial('Availability - Sharer booking (book, join, cancel)', () => {
  test('SH-001: First guest occupies the room and availability drops by one room on his nights', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    const { page, sharerPage } = await getSharedSession(browser);

    await test.step('Step 1: Capture availability and choose a room type with headroom', async () => {
      futureFlow = await startFlow(sharerPage, FUTURE_STAYS, 'F');
    });
    const flow = futureFlow!;

    await test.step(`Step 2: Book 1 × "${flow.roomType}" for the first guest (${flow.guests[0].stay.arrivalDate} → ${flow.guests[0].stay.departureDate})`, async () => {
      await bookPrimaryGuest(sharerPage, flow);
    });

    await test.step('Step 3: Verify availability decreased by 1 on the first guest\'s nights only', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3]);
      await verifyAvailability(sharerPage, flow, 'SH-001 After the first guest');
    });

    await page.screenshot({ path: 'screenshots/SH-001.png', fullPage: true });
  });

  test('SH-002: Second guest joins the same room and only his extra nights are taken', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(futureFlow?.booking, 'SH-001 must create the booking first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = futureFlow!;

    await test.step(`Step 1: Add the second guest as a sharer (${flow.guests[1].stay.arrivalDate} → ${flow.guests[1].stay.departureDate})`, async () => {
      await addSharerGuest(sharerPage, flow, 2);
    });

    await test.step('Step 2: Verify the overlap night is still −1 and the two extra nights are now −1', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3, 4, 5]);
      await verifyAvailability(sharerPage, flow, 'SH-002 After the second guest');
    });

    await page.screenshot({ path: 'screenshots/SH-002.png', fullPage: true });
  });

  test('SH-003: Third guest joins the same room and availability does not change', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(futureFlow?.guests[1].active, 'SH-002 must add the second guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = futureFlow!;

    await test.step(`Step 1: Add the third guest as a sharer (${flow.guests[2].stay.arrivalDate} → ${flow.guests[2].stay.departureDate})`, async () => {
      await addSharerGuest(sharerPage, flow, 3);
    });

    await test.step('Step 2: Verify availability is unchanged: still −1 on the same nights', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3, 4, 5]);
      await verifyAvailability(sharerPage, flow, 'SH-003 After the third guest');
    });

    await page.screenshot({ path: 'screenshots/SH-003.png', fullPage: true });
  });

  test('SH-004: All 3 guests overlap on one night and the room is counted once', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(futureFlow?.guests[2].active, 'SH-003 must add the third guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = futureFlow!;

    await test.step('Step 1: The reservation shows three CONFIRMED stays with each guest\'s own dates', async () => {
      const stays = await sharerPage.stayDetails.getStayDetails(flow.booking!.confirmationNo, flow.guests.length);
      expect(stays, 'One stay per guest').toHaveLength(flow.guests.length);
      for (const guest of flow.guests) {
        const stay = stays[guest.stayNo - 1];
        expect.soft(stay.status, `Stay #${guest.stayNo} status`).toBe('CONFIRMED');
        expect.soft(stay.arrivalDate, `Stay #${guest.stayNo} arrival`).toBe(guest.stay.arrivalDate);
        expect.soft(stay.departureDate, `Stay #${guest.stayNo} departure`).toBe(guest.stay.departureDate);
        expect.soft(stay.nights, `Stay #${guest.stayNo} nights`).toBe(guest.stay.nights);
      }
      // One room type for the whole room
      expect.soft(new Set(stays.map(s => s.roomTypeCode)).size, 'All guests share one room type').toBe(1);
    });

    await test.step(`Step 2: Every guest occupies the room on grid column ${OVERLAP_COLUMN}`, async () => {
      for (const guest of flow.guests) {
        expect(
          OVERLAP_COLUMN >= guest.stay.offsetDays && OVERLAP_COLUMN < guest.stay.offsetDays + guest.stay.nights,
          `Guest ${guest.stayNo} is in the room on column ${OVERLAP_COLUMN}`
        ).toBe(true);
      }
    });

    await test.step('Step 3: Verify the overlap night is −1 (not −3), like every other night the room is held', async () => {
      await verifyAvailability(sharerPage, flow, 'SH-004 All three guests overlapping');
    });

    await page.screenshot({ path: 'screenshots/SH-004.png', fullPage: true });
  });

  test('SH-008: Cancel one sharer while the others remain and only his own night is released', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(futureFlow?.guests[2].active, 'SH-003 must add the third guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = futureFlow!;

    await test.step('Step 1: Cancel the second guest only', async () => {
      const result = await sharerPage.reservations.cancelStays(flow.booking!.confirmationNo, flow.guests.length, [2]);
      expect(result.staysCancelled).toBe(1);
      expect(result.messages).toEqual([SUCCESS_MESSAGE]);
      expect(result.statuses.map(s => s.status)).toEqual(['CONFIRMED', 'CANCELLED', 'CONFIRMED']);
      flow.guests[1].active = false;
    });

    await test.step('Step 2: Verify only the night the second guest alone held is released', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3, 4]);
      await verifyAvailability(sharerPage, flow, 'SH-008 After cancelling the second guest');
    });

    await page.screenshot({ path: 'screenshots/SH-008.png', fullPage: true });
  });

  test('SH-009: Cancel all sharers and availability is back to the baseline', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(futureFlow?.booking, 'SH-001 must create the booking first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = futureFlow!;

    await test.step('Step 1: Cancel every remaining guest of the room', async () => {
      const remaining = flow.guests.filter(g => g.active).length;
      const result = await sharerPage.reservations.cancelReservation(flow.booking!.confirmationNo, flow.guests.length);
      expect(result.staysCancelled).toBe(remaining);
      for (const message of result.messages) expect(message).toBe(SUCCESS_MESSAGE);
      expect(result.statuses.map(s => s.status)).toEqual(Array(flow.guests.length).fill('CANCELLED'));
      for (const guest of flow.guests) guest.active = false;
    });

    await test.step('Step 2: Verify availability is back to the baseline on every night', async () => {
      expect(heldColumns(flow)).toEqual([]);
      await verifyAvailability(sharerPage, flow, 'SH-009 After cancelling all sharers');
    });

    await page.screenshot({ path: 'screenshots/SH-009.png', fullPage: true });
  });
});

/**
 * Sharer departures. A guest can only be checked in when he arrives on the business date, so this block uses its own
 * room: three guests arriving on the business date and leaving on BD+2 / BD+3 / BD+4, all checked in to one room.
 *
 * SH-005  first guest departs while the other sharers remain: availability unchanged
 * SH-006  second guest departs while another sharer remains: availability unchanged
 * SH-007  last guest departs: the room is released, availability back to the baseline
 *
 * The checked-out reservation and its room (now vacant / dirty) stay on QC: a check-out cannot be undone.
 */
test.describe.serial('Availability - Sharer booking (departures)', () => {
  test('SH-005: First guest departs while other sharers remain and availability does not change', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { page, sharerPage } = await getSharedSession(browser);

    await test.step('Step 1: Capture availability and choose a room type with headroom', async () => {
      inHouseFlow = await startFlow(sharerPage, IN_HOUSE_STAYS, 'H');
    });
    const flow = inHouseFlow!;
    const confirmationNo = () => flow.booking!.confirmationNo;

    await test.step('Step 2: Book the first guest and add two sharers who stay longer', async () => {
      await bookPrimaryGuest(sharerPage, flow);
      await addSharerGuest(sharerPage, flow, 2);
      await addSharerGuest(sharerPage, flow, 3);
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3]);
      await verifyAvailability(sharerPage, flow, 'SH-005 Room booked for three guests');
    });

    await test.step('Step 3: Check in all three guests to the same room', async () => {
      // The app refuses check-in when the Agreed Rate differs from the sum of the guest rates
      const rate = await sharerPage.alignAgreedRate(confirmationNo(), flow.guests.length);
      logger.info(`Agreed Rate before check-in: ${rate.before} → ${rate.after}`);

      const rooms: string[] = [];
      for (const guest of flow.guests) {
        const checkin = await sharerPage.checkInGuest(confirmationNo(), guest.stayNo, flow.guests.length);
        flow.checkedIn = true;
        expect(checkin.message).toBe(CHECKIN_MESSAGE);
        expect(checkin.status).toMatch(IN_HOUSE_STATUS);
        rooms.push(checkin.roomNo);
      }
      expect(rooms[0], 'A room number is assigned').not.toBe('');
      expect(rooms, 'All three guests are in the same room').toEqual(Array(flow.guests.length).fill(rooms[0]));
      await verifyAvailability(sharerPage, flow, 'SH-005 All three guests in-house');
    });

    await test.step('Step 4: Check out the first guest only', async () => {
      await checkOutGuest(sharerPage, flow, 1);
    });

    await test.step('Step 5: Verify availability is unchanged while the other sharers remain', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3]);
      await verifyAvailability(sharerPage, flow, 'SH-005 After the first guest departed');
    });

    await page.screenshot({ path: 'screenshots/SH-005.png', fullPage: true });
  });

  test('SH-006: Second guest departs while another sharer remains and availability does not change', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(inHouseFlow?.checkedIn && !inHouseFlow.guests[0].active, 'SH-005 must check out the first guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = inHouseFlow!;

    await test.step('Step 1: Check out the second guest only', async () => {
      await checkOutGuest(sharerPage, flow, 2);
    });

    await test.step('Step 2: Verify availability is unchanged while the last sharer remains', async () => {
      expect(heldColumns(flow)).toEqual([0, 1, 2, 3]);
      await verifyAvailability(sharerPage, flow, 'SH-006 After the second guest departed');
    });

    await page.screenshot({ path: 'screenshots/SH-006.png', fullPage: true });
  });

  test('SH-007: Last guest departs and the room is released', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(inHouseFlow?.checkedIn && !inHouseFlow.guests[1].active, 'SH-006 must check out the second guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = inHouseFlow!;

    await test.step('Step 1: Check out the last guest', async () => {
      await checkOutGuest(sharerPage, flow, 3);
      expect(await stayStatuses(sharerPage, flow)).toEqual(Array(flow.guests.length).fill('CHECKED OUT'));
    });

    await test.step('Step 2: Verify the room is released: availability is back to the baseline on every night', async () => {
      expect(heldColumns(flow)).toEqual([]);
      await verifyAvailability(sharerPage, flow, 'SH-007 After the last guest departed');
    });

    logger.info(`Reservation ${flow.booking!.confirmationNo} (${flow.roomType}) stays on QC as CHECKED OUT`);
    await page.screenshot({ path: 'screenshots/SH-007.png', fullPage: true });
  });
});
