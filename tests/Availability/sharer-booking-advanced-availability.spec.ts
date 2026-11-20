import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { addDaysToDate, buildFutureStay, FutureBookingResult, FutureStay } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { GroupBlockRoomingListPage, GroupDropdownChoices } from '../../src/pages/Availability/GroupBlockRoomingListPage';
import { IN_HOUSE_STATUS } from '../../src/pages/Availability/InHouseCancelAfterRoomTypeChangePage';
import { ADD_SHARER_NOT_OFFERED, SharerBookingPage } from '../../src/pages/Availability/SharerBookingPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Grid columns compared (0 = business date). Later days are left to other QC users. */
const COMPARED_DAYS = 10;
/** Rooms a room type must have free on every compared day to be picked. */
const MIN_HEADROOM = 4;
/** SH-011 stops trying after this many guests in one room if the app never refuses. */
const MAX_GUESTS_TRIED = 8;
/** SH-018: group BD+1 → BD+4 with one block of this many rooms per night. */
const GROUP_ARRIVAL_OFFSET = 1;
const GROUP_DEPARTURE_OFFSET = 4;
const ROOMS_PER_BLOCK = 2;
/** New Group dropdown values that exist on WEBMI (verified 2026-11-10). */
const GROUP_CHOICES: GroupDropdownChoices = {
  rateCode: 'Rack Rate',
  marketSegment: 'Celebration',
  businessSource: 'Others',
  domicile: 'India',
};
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const DELINK_MESSAGE = 'Delinked Successfully';
const CHECKIN_MESSAGE = 'Guest(s) checked in successfully.';
const ROOMING_LIST_MESSAGE = 'Guest(s) reservation successfull.'; // the app's own spelling

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so every test shares one logged-in page in-process
// (same pattern as sharer-booking-availability.spec.ts).
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;
let loggedIn = false;
/** Login password: Cashiering asks for it before a check-out. */
let userPassword = '';

/** One guest of a reservation. */
interface RoomGuest {
  /** "Stay #n" on the reservation summary (1 = primary guest). */
  stayNo: number;
  lastName: string;
  stay: FutureStay;
  /** Still holding a room (not cancelled / checked out). */
  active: boolean;
  /** Room the guest occupies: sharers share the primary guest's room (1); a delinked guest gets a room of his own. */
  room: number;
}

/** One reservation and the availability it started from. */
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
let modifyFlow: SharerFlowState | null = null;
let limitFlow: SharerFlowState | null = null;
let occupiedFlow: SharerFlowState | null = null;
/** SH-018: what is left on QC. */
let groupLeftOver = '';

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page; sharerPage: SharerBookingPage }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    loggedIn = false;
    logger.info('Created shared browser session for the serial advanced sharer booking tests');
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
async function startFlow(sharerPage: SharerBookingPage, label: string): Promise<SharerFlowState> {
  const grid = await sharerPage.future.captureAvailability();
  expect(grid.totalAvailable.length, 'Grid must cover every compared day').toBeGreaterThanOrEqual(COMPARED_DAYS);
  expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

  const candidate = grid.roomTypes.find(r => r.availableRooms.slice(0, COMPARED_DAYS).every(v => v >= MIN_HEADROOM));
  expect(candidate, `A room type with at least ${MIN_HEADROOM} rooms available on each of the first ${COMPARED_DAYS} days`).toBeDefined();

  const flow: SharerFlowState = {
    roomType: candidate!.roomType,
    businessDate: grid.businessDate,
    baseline: candidate!.availableRooms.slice(0, COMPARED_DAYS),
    baselineTotal: grid.totalAvailable.slice(0, COMPARED_DAYS),
    booking: null,
    guests: [],
    checkedIn: false,
  };
  logger.info(`${label}: business date ${grid.businessDate}, room type "${flow.roomType}" (${flow.baseline.join(', ')})`);
  return flow;
}

/** Rooms the flow's guests hold per grid column: one per ROOM with at least one active guest on that night. */
function roomsHeld(flow: SharerFlowState): number[] {
  return Array.from({ length: COMPARED_DAYS }, (_, column) => {
    const rooms = new Set(
      flow.guests.filter(g => g.active && column >= g.stay.offsetDays && column < g.stay.offsetDays + g.stay.nights).map(g => g.room)
    );
    return rooms.size;
  });
}

/** Grid columns on which the flow holds at least one room. */
function heldColumns(flow: SharerFlowState): number[] {
  return roomsHeld(flow).flatMap((rooms, column) => (rooms > 0 ? [column] : []));
}

/**
 * Re-capture the grid and assert the room type and Total Available rows equal baseline − `held[column]` on every
 * compared day (by default the rooms the flow's guests hold: one per room, however many guests share it).
 */
async function verifyAvailability(sharerPage: SharerBookingPage, flow: SharerFlowState, label: string, held = roomsHeld(flow)): Promise<void> {
  const grid = await sharerPage.future.captureAvailability();
  const row = grid.roomTypes.find(r => r.roomType === flow.roomType);
  expect(row, `Room type "${flow.roomType}" should be present in the availability grid`).toBeDefined();

  const expectedRoom = flow.baseline.map((v, i) => v - held[i]);
  const expectedTotal = flow.baselineTotal.map((v, i) => v - held[i]);
  const actualRoom = row!.availableRooms.slice(0, COMPARED_DAYS);
  const actualTotal = grid.totalAvailable.slice(0, COMPARED_DAYS);

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${flow.roomType}, rooms held per day [${held.join(', ')}] (business date ${grid.businessDate})`);
  for (let i = 0; i < COMPARED_DAYS; i++) {
    logger.info(
      `  day ${i} (${grid.headerDays[i]}) rooms held ${held[i]}: ` +
        `${flow.roomType} base ${flow.baseline[i]} → expected ${expectedRoom[i]}, actual ${actualRoom[i]} | ` +
        `Total Available base ${flow.baselineTotal[i]} → expected ${expectedTotal[i]}, actual ${actualTotal[i]}`
    );
  }
  logger.info('═══════════════════════════════════════════════');

  expect(actualRoom, `${label}: ${flow.roomType} availability per day`).toEqual(expectedRoom);
  expect(actualTotal, `${label}: Total Available per day`).toEqual(expectedTotal);
}

/** A guest name unique per run. */
function guestName(prefix: string, stayNo: number): string {
  return `Shr${prefix}${stayNo}x${String(Date.now()).slice(-7)}`;
}

/** Book the primary guest of `flow` for `offset` / `nights` (relative to the business date). */
async function bookPrimaryGuest(sharerPage: SharerBookingPage, flow: SharerFlowState, prefix: string, offset: number, nights: number): Promise<void> {
  const stay = buildFutureStay(flow.businessDate, offset, nights);
  const lastName = guestName(prefix, 1);
  flow.booking = await sharerPage.stayDetails.bookMultiNightStay(flow.roomType, lastName, 1, stay);
  flow.guests.push({ stayNo: 1, lastName, stay, active: true, room: 1 });
  logger.info(`Reservation ${flow.booking.confirmationNo}: primary guest ${lastName}, ${stay.arrivalDate} → ${stay.departureDate}`);
}

/** Add one more sharer to `flow` (same room as the primary guest) and check the Sharer Details row. */
async function addSharerGuest(sharerPage: SharerBookingPage, flow: SharerFlowState, prefix: string, offset: number, nights: number): Promise<RoomGuest> {
  const stayNo = flow.guests.length + 1;
  const guest: RoomGuest = { stayNo, lastName: guestName(prefix, stayNo), stay: buildFutureStay(flow.businessDate, offset, nights), active: false, room: 1 };
  const result = await sharerPage.addSharer(flow.booking!.confirmationNo, { lastName: guest.lastName, firstName: 'Auto', stay: guest.stay }, stayNo - 1);
  guest.active = true;
  flow.guests.push(guest);

  expect(result.message).toBe(SUCCESS_MESSAGE);
  const row = result.rows.find(r => r.name.includes(guest.lastName));
  expect(row, `Sharer "${guest.lastName}" is listed in Sharer Details`).toBeDefined();
  expect(row!.arrivalDate, 'Sharer arrival').toBe(guest.stay.arrivalDate);
  expect(row!.departureDate, 'Sharer departure').toBe(guest.stay.departureDate);
  return guest;
}

/** Read every stay's status of `flow` from the reservation summary, as text per stay number. */
async function stayStatuses(sharerPage: SharerBookingPage, flow: SharerFlowState): Promise<string[]> {
  await sharerPage.reservations.openReservation(flow.booking!.confirmationNo);
  return (await sharerPage.reservations.getStayStatuses(flow.guests.length)).map(s => s.status);
}

/** Cancel the stays `stayNos` of `flow` and return every stay's status afterwards. */
async function cancelGuests(sharerPage: SharerBookingPage, flow: SharerFlowState, stayNos: number[]): Promise<string[]> {
  const result = await sharerPage.reservations.cancelStays(flow.booking!.confirmationNo, flow.guests.length, stayNos);
  expect(result.staysCancelled).toBe(stayNos.length);
  for (const message of result.messages) expect(message).toBe(SUCCESS_MESSAGE);
  for (const stayNo of stayNos) flow.guests[stayNo - 1].active = false;
  return result.statuses.map(s => s.status);
}

/**
 * Move guest `stayNo` of `flow` to a new stay (offset / nights relative to the business date) through his Stay
 * Details and check the reservation shows the new dates.
 */
async function changeGuestStay(sharerPage: SharerBookingPage, flow: SharerFlowState, stayNo: number, offset: number, nights: number): Promise<void> {
  const guest = flow.guests[stayNo - 1];
  const target = buildFutureStay(flow.businessDate, offset, nights);
  const dates: { arrival?: string; departure?: string } = {};
  if (target.arrivalDate !== guest.stay.arrivalDate) dates.arrival = target.arrivalDate;
  if (target.departureDate !== guest.stay.departureDate) dates.departure = target.departureDate;

  const message = await sharerPage.changeGuestStayDates(flow.booking!.confirmationNo, stayNo, flow.guests.length, dates);
  expect(message).toBe(SUCCESS_MESSAGE);
  guest.stay = target;

  const stays = await sharerPage.stayDetails.getStayDetails(flow.booking!.confirmationNo, flow.guests.length);
  expect.soft(stays[stayNo - 1].arrivalDate, `Stay #${stayNo} arrival`).toBe(target.arrivalDate);
  expect.soft(stays[stayNo - 1].departureDate, `Stay #${stayNo} departure`).toBe(target.departureDate);
  expect.soft(stays[stayNo - 1].nights, `Stay #${stayNo} nights`).toBe(target.nights);
}

/**
 * Check out guest `stayNo` of `flow` and assert the stay is CHECKED OUT.
 * QC answers the check-out request with HTTP 400 "Mobile No cannot be empty (189)" although the guest IS checked out,
 * so the stay status is what gets asserted; the API answer is annotated.
 */
async function checkOutGuest(sharerPage: SharerBookingPage, flow: SharerFlowState, stayNo: number): Promise<void> {
  const guest = flow.guests[stayNo - 1];
  const confirmationNo = flow.booking!.confirmationNo;
  // The room's Agreed Rate must equal the guest rates of the guests still in-house, or the check-out is refused
  await sharerPage.alignAgreedRate(confirmationNo, flow.guests.length);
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
}

test.afterAll(async () => {
  // Hooks get the 30 s default timeout; a cleanup cancel takes longer
  test.setTimeout(15 * 60 * 1000);
  if (groupLeftOver) logger.info(`Left on QC (no cleanup): ${groupLeftOver}`);
  if (sharedPage && !sharedPage.isClosed()) {
    const sharerPage = new SharerBookingPage(sharedPage, sharedContext!);
    for (const flow of [modifyFlow, limitFlow, occupiedFlow]) {
      if (!flow?.booking || !flow.guests.some(g => g.active)) continue;
      if (flow.checkedIn) {
        // In-house guests can't be cancelled: leave them for a manual check-out
        logger.warn(`Cleanup: reservation ${flow.booking.confirmationNo} still has in-house guests (${flow.roomType}). Check them out manually`);
        continue;
      }
      logger.warn(`Cleanup: cancelling reservation ${flow.booking.confirmationNo} left by a failed run`);
      await sharerPage.closeSharerDetails().catch(() => {});
      await sharerPage.reservations
        .cancelReservation(flow.booking.confirmationNo, flow.guests.length)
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
 * One room, primary guest + two sharers, all BD+1 → BD+5. The sharers' dates are then changed, the primary guest is
 * cancelled, and the last remaining sharer is extended and shortened.
 *
 * SH-012  modify a sharer's dates (BD+3 → BD+7): his two new nights are taken, nothing else moves
 * SH-016  cancel the primary guest but retain the sharers: they stay CONFIRMED and keep holding the room
 * SH-013  extend the last remaining sharer by one night: that night is taken
 * SH-014  shorten the last remaining sharer: the nights he gave up are released
 */
test.describe.serial('Availability - Sharer booking (modify dates, cancel primary, last sharer)', () => {
  test('SH-012: Modify sharer dates and availability follows the new nights', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, sharerPage } = await getSharedSession(browser);

    await test.step('Step 1: Capture availability, book the first guest BD+1 → BD+5 and add two sharers with the same dates', async () => {
      modifyFlow = await startFlow(sharerPage, 'SH-012');
      await bookPrimaryGuest(sharerPage, modifyFlow, 'M', 1, 4);
      await addSharerGuest(sharerPage, modifyFlow, 'M', 1, 4);
      await addSharerGuest(sharerPage, modifyFlow, 'M', 1, 4);
      expect(heldColumns(modifyFlow)).toEqual([1, 2, 3, 4]);
      await verifyAvailability(sharerPage, modifyFlow, 'SH-012 Room booked for three guests');
    });
    const flow = modifyFlow!;

    await test.step('Step 2: Change the third guest to BD+3 → BD+7 (later arrival and later departure)', async () => {
      await changeGuestStay(sharerPage, flow, 3, 3, 4);
    });

    await test.step('Step 3: Verify the two new nights are taken and the other nights are still held once', async () => {
      expect(heldColumns(flow)).toEqual([1, 2, 3, 4, 5, 6]);
      await verifyAvailability(sharerPage, flow, 'SH-012 After the sharer dates changed');
    });

    await page.screenshot({ path: 'screenshots/SH-012.png', fullPage: true });
  });

  test('SH-016: Cancel the primary guest but retain the sharers', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(modifyFlow?.guests.length, 'SH-012 must create the room with three guests first').toBe(3);
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = modifyFlow!;

    await test.step('Step 1: Cancel the primary guest only', async () => {
      const statuses = await cancelGuests(sharerPage, flow, [1]);
      expect(statuses, 'The sharers stay CONFIRMED').toEqual(['CANCELLED', 'CONFIRMED', 'CONFIRMED']);
    });

    await test.step('Step 2: Verify the sharers still hold the room on all their nights', async () => {
      expect(heldColumns(flow)).toEqual([1, 2, 3, 4, 5, 6]);
      await verifyAvailability(sharerPage, flow, 'SH-016 After cancelling the primary guest');
    });

    await page.screenshot({ path: 'screenshots/SH-016.png', fullPage: true });
  });

  test('SH-013: Extend the last remaining sharer and the extra night is taken', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(modifyFlow && !modifyFlow.guests[0].active, 'SH-016 must cancel the primary guest first').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = modifyFlow!;

    await test.step('Step 1: Cancel the second guest so that only one sharer remains', async () => {
      const statuses = await cancelGuests(sharerPage, flow, [2]);
      expect(statuses).toEqual(['CANCELLED', 'CANCELLED', 'CONFIRMED']);
      expect(heldColumns(flow)).toEqual([3, 4, 5, 6]);
      await verifyAvailability(sharerPage, flow, 'SH-013 One sharer remaining');
    });

    await test.step('Step 2: Extend the last remaining sharer by one night (departure BD+8)', async () => {
      await changeGuestStay(sharerPage, flow, 3, 3, 5);
    });

    await test.step('Step 3: Verify the extra night is taken', async () => {
      expect(heldColumns(flow)).toEqual([3, 4, 5, 6, 7]);
      await verifyAvailability(sharerPage, flow, 'SH-013 After extending the last sharer');
    });

    await page.screenshot({ path: 'screenshots/SH-013.png', fullPage: true });
  });

  test('SH-014: Shorten the last remaining sharer and the released nights come back', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(modifyFlow?.guests[2].stay.nights, 'SH-013 must extend the last sharer first').toBe(5);
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = modifyFlow!;

    await test.step('Step 1: Shorten the last remaining sharer to BD+3 → BD+5', async () => {
      await changeGuestStay(sharerPage, flow, 3, 3, 2);
    });

    await test.step('Step 2: Verify the three nights he gave up are released', async () => {
      expect(heldColumns(flow)).toEqual([3, 4]);
      await verifyAvailability(sharerPage, flow, 'SH-014 After shortening the last sharer');
    });

    await test.step('Step 3: Cancel the last sharer: availability is back to the baseline', async () => {
      const statuses = await cancelGuests(sharerPage, flow, [3]);
      expect(statuses).toEqual(['CANCELLED', 'CANCELLED', 'CANCELLED']);
      await verifyAvailability(sharerPage, flow, 'SH-014 After cancelling the last sharer');
    });

    await page.screenshot({ path: 'screenshots/SH-014.png', fullPage: true });
  });
});

/**
 * One room BD+1 → BD+3 that is filled up with sharers.
 *
 * SH-011  add sharers until the room is full: the app stops offering "add sharer"; availability never moves
 * SH-015  move one sharer to another room (Delink): he now holds a room of his own, one more room is taken
 * SH-017  cancel all sharers: the primary guest keeps the room, availability unchanged
 */
test.describe.serial('Availability - Sharer booking (occupancy limit, move to another room, sharers cancelled)', () => {
  test('SH-011: Add sharer beyond the configured occupancy limit is not possible', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { page, sharerPage } = await getSharedSession(browser);

    await test.step('Step 1: Capture availability and book the first guest BD+1 → BD+3', async () => {
      limitFlow = await startFlow(sharerPage, 'SH-011');
      await bookPrimaryGuest(sharerPage, limitFlow, 'L', 1, 2);
      expect(heldColumns(limitFlow)).toEqual([1, 2]);
    });
    const flow = limitFlow!;

    let refusal = '';
    await test.step(`Step 2: Keep adding sharers until the app refuses (at most ${MAX_GUESTS_TRIED} guests)`, async () => {
      while (!refusal && flow.guests.length < MAX_GUESTS_TRIED) {
        const stayNo = flow.guests.length + 1;
        const guest: RoomGuest = { stayNo, lastName: guestName('L', stayNo), stay: buildFutureStay(flow.businessDate, 1, 2), active: false, room: 1 };
        const result = await sharerPage.tryAddSharer(flow.booking!.confirmationNo, { lastName: guest.lastName, firstName: 'Auto', stay: guest.stay }, stayNo - 1);
        if (result.added) {
          guest.active = true;
          flow.guests.push(guest);
          expect(result.rows, 'Sharer Details lists every guest of the room').toHaveLength(flow.guests.length);
        } else {
          refusal = result.message;
          expect(result.rows, 'The refused guest is not in Sharer Details').toHaveLength(flow.guests.length);
        }
      }
      logger.info(`Occupancy limit of "${flow.roomType}": ${flow.guests.length} guests. Refusal: "${refusal}"`);
    });

    await test.step('Step 3: Verify the app refused one more guest once the room was full', async () => {
      expect(refusal, `The app must refuse a sharer before ${MAX_GUESTS_TRIED} guests share one room`).not.toBe('');
      // On this build the refusal is silent: the dialog no longer offers the add button
      expect(refusal).toBe(ADD_SHARER_NOT_OFFERED);
      expect(flow.guests.length, 'At least one sharer was accepted before the limit').toBeGreaterThanOrEqual(2);
      test.info().annotations.push({ type: 'occupancy limit', description: `${flow.roomType}: ${flow.guests.length} guests per room` });
    });

    await test.step('Step 4: Verify the full room is still counted as ONE room', async () => {
      await verifyAvailability(sharerPage, flow, `SH-011 Room full with ${flow.guests.length} guests`);
    });

    await page.screenshot({ path: 'screenshots/SH-011.png', fullPage: true });
  });

  test('SH-015: Move a sharer to another room and one more room is taken', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    expect(limitFlow?.guests.length ?? 0, 'SH-011 must fill the room first').toBeGreaterThanOrEqual(2);
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = limitFlow!;
    const moved = flow.guests[flow.guests.length - 1];

    await test.step(`Step 1: Delink sharer "${moved.lastName}" (stay #${moved.stayNo}) from the shared room`, async () => {
      const result = await sharerPage.delinkSharer(flow.booking!.confirmationNo, flow.guests.length, moved.lastName);
      expect(result.message).toBe(DELINK_MESSAGE);
      expect(result.rows.map(r => r.name).join(' | '), 'The moved guest is no longer a sharer of this room').not.toContain(moved.lastName);
      expect(result.rows, 'The other guests still share the room').toHaveLength(flow.guests.length - 1);
      moved.room = 2;
    });

    await test.step('Step 2: The moved guest keeps his CONFIRMED stay', async () => {
      const statuses = await stayStatuses(sharerPage, flow);
      expect(statuses).toEqual(flow.guests.map(() => 'CONFIRMED'));
    });

    await test.step('Step 3: Verify two rooms are now held on his nights', async () => {
      expect(roomsHeld(flow).slice(0, 4)).toEqual([0, 2, 2, 0]);
      await verifyAvailability(sharerPage, flow, 'SH-015 After moving the sharer to his own room');
    });

    await test.step('Step 4: Cancel the moved guest: his room is released, the shared room stays', async () => {
      await cancelGuests(sharerPage, flow, [moved.stayNo]);
      expect(roomsHeld(flow).slice(0, 4)).toEqual([0, 1, 1, 0]);
      await verifyAvailability(sharerPage, flow, 'SH-015 After cancelling the moved guest');
    });

    await page.screenshot({ path: 'screenshots/SH-015.png', fullPage: true });
  });

  test('SH-017: All sharers cancelled and the primary guest keeps the room', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    expect(limitFlow?.guests.some(g => g.stayNo > 1 && g.active), 'SH-011 must leave sharers in the room').toBeTruthy();
    const { page, sharerPage } = await getSharedSession(browser);
    const flow = limitFlow!;

    await test.step('Step 1: Cancel every remaining sharer', async () => {
      const sharers = flow.guests.filter(g => g.stayNo > 1 && g.active).map(g => g.stayNo);
      const statuses = await cancelGuests(sharerPage, flow, sharers);
      expect(statuses, 'Only the primary guest is still CONFIRMED').toEqual(flow.guests.map(g => (g.stayNo === 1 ? 'CONFIRMED' : 'CANCELLED')));
    });

    await test.step('Step 2: Verify the primary guest still holds the room on his nights', async () => {
      expect(heldColumns(flow)).toEqual([1, 2]);
      await verifyAvailability(sharerPage, flow, 'SH-017 After cancelling all sharers');
    });

    await test.step('Step 3: Cancel the primary guest: availability is back to the baseline', async () => {
      const statuses = await cancelGuests(sharerPage, flow, [1]);
      expect(statuses).toEqual(flow.guests.map(() => 'CANCELLED'));
      await verifyAvailability(sharerPage, flow, 'SH-017 After cancelling the primary guest');
    });

    await page.screenshot({ path: 'screenshots/SH-017.png', fullPage: true });
  });
});

/**
 * SH-010  the first guest is already checked in (the room is occupied); a sharer is added to that room.
 * Both guests are checked out at the end so the room is released. That reservation stays on QC as CHECKED OUT.
 */
test.describe.serial('Availability - Sharer booking (occupied room)', () => {
  test('SH-010: Add a sharer to an existing occupied room and availability does not change', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { page, sharerPage } = await getSharedSession(browser);

    await test.step('Step 1: Capture availability, book the first guest BD → BD+2 and check him in', async () => {
      occupiedFlow = await startFlow(sharerPage, 'SH-010');
      await bookPrimaryGuest(sharerPage, occupiedFlow, 'O', 0, 2);
      const checkin = await sharerPage.checkInGuest(occupiedFlow.booking!.confirmationNo, 1, 1);
      occupiedFlow.checkedIn = true;
      expect(checkin.message).toBe(CHECKIN_MESSAGE);
      expect(checkin.status).toMatch(IN_HOUSE_STATUS);
      expect(heldColumns(occupiedFlow)).toEqual([0, 1]);
      await verifyAvailability(sharerPage, occupiedFlow, 'SH-010 Room occupied by the first guest');
    });
    const flow = occupiedFlow!;
    const confirmationNo = flow.booking!.confirmationNo;

    let sharer: RoomGuest;
    await test.step('Step 2: Add a sharer to the occupied room', async () => {
      sharer = { stayNo: 2, lastName: guestName('O', 2), stay: buildFutureStay(flow.businessDate, 0, 2), active: false, room: 1 };
      const result = await sharerPage.tryAddSharer(confirmationNo, { lastName: sharer.lastName, firstName: 'Auto', stay: sharer.stay }, 1);
      expect(result.added, `The app accepts a sharer on an in-house room (answer: "${result.message}")`).toBe(true);
      expect(result.message).toBe(SUCCESS_MESSAGE);
      sharer.active = true;
      flow.guests.push(sharer);

      expect(result.rows).toHaveLength(2);
      expect.soft(result.rows[0].status, 'First guest is in-house').toBe('IH');
      expect.soft(result.rows[1].name, 'Sharer listed for the same room').toContain(sharer.lastName);
      expect.soft(result.rows[1].status, 'New sharer is confirmed').toBe('CF');
    });

    await test.step('Step 3: Verify availability did not change', async () => {
      await verifyAvailability(sharerPage, flow, 'SH-010 After adding the sharer to the occupied room');
    });

    await test.step('Step 4: Check the sharer in: he gets the same room, availability still unchanged', async () => {
      await sharerPage.alignAgreedRate(confirmationNo, 2);
      const first = (await sharerPage.getSharers(confirmationNo, 2)).length;
      expect(first).toBe(2);
      const checkin = await sharerPage.checkInGuest(confirmationNo, 2, 2);
      expect(checkin.message).toBe(CHECKIN_MESSAGE);
      expect(checkin.status).toMatch(IN_HOUSE_STATUS);
      expect(checkin.roomNo, 'A room number is shown on the sharer check-in').not.toBe('');
      logger.info(`Sharer checked in to room ${checkin.roomNo}`);
      await verifyAvailability(sharerPage, flow, 'SH-010 Both guests in-house');
    });

    await page.screenshot({ path: 'screenshots/SH-010.png', fullPage: true });

    await test.step('Step 5: Check both guests out so the room is released', async () => {
      await checkOutGuest(sharerPage, flow, 1);
      await verifyAvailability(sharerPage, flow, 'SH-010 First guest checked out, sharer still in the room');
      await checkOutGuest(sharerPage, flow, 2);
      expect(heldColumns(flow)).toEqual([]);
      await verifyAvailability(sharerPage, flow, 'SH-010 Room released');
      logger.info(`Reservation ${confirmationNo} (${flow.roomType}) stays on QC as CHECKED OUT`);
    });
  });
});

/**
 * SH-018  a group with a block; one room is picked up through the rooming list and a sharer joins that guest inside
 * the block dates. The room comes out of the block, so neither the block's pick-up nor the availability changes.
 * Nothing is cleaned up (the group, its block and the reservation stay on QC), like the GRP_BLK tests.
 */
test.describe.serial('Availability - Sharer booking (group block)', () => {
  test('SH-018: Sharer on a group block reservation does not take another room', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { context, page, sharerPage } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const blockColumns = Array.from({ length: GROUP_DEPARTURE_OFFSET - GROUP_ARRIVAL_OFFSET }, (_, i) => GROUP_ARRIVAL_OFFSET + i);
    const blocked = Array.from({ length: COMPARED_DAYS }, (_, column) => (blockColumns.includes(column) ? ROOMS_PER_BLOCK : 0));

    let flow!: SharerFlowState;
    let groupId = '';
    let groupConfirmationNo = '';
    let arrivalDate = '';
    let departureDate = '';

    await test.step('Step 1: Capture availability and create a group BD+1 → BD+4', async () => {
      flow = await startFlow(sharerPage, 'SH-018');
      arrivalDate = addDaysToDate(flow.businessDate, GROUP_ARRIVAL_OFFSET);
      departureDate = addDaysToDate(flow.businessDate, GROUP_DEPARTURE_OFFSET);
      const groupName = `GRPSHR_${Date.now()}`;
      await groupPage.navigateToGroupManagement();
      const created = await groupPage.createGroup(groupName, arrivalDate, departureDate, flow.businessDate, GROUP_CHOICES);
      expect(created.message).toBe(SUCCESS_MESSAGE);
      expect(created.groupId).toMatch(/^\d+$/);
      groupId = created.groupId;
      groupLeftOver = `group ${groupId} "${groupName}"`;
    });

    await test.step(`Step 2: Block ${ROOMS_PER_BLOCK} × "${flow.roomType}" per night: availability drops by the block`, async () => {
      await groupPage.openGroup(groupId);
      const block = await groupPage.addGroupBlock(flow.roomType, ROOMS_PER_BLOCK);
      expect(block.message).toBe(SUCCESS_MESSAGE);
      expect(block.nights.map(n => n.date)).toEqual(blockColumns.map(c => addDaysToDate(flow.businessDate, c)));
      groupConfirmationNo = (await groupPage.getGroupHeader()).confirmationNo;
      expect(groupConfirmationNo).toMatch(/^\d+$/);
      groupLeftOver += `, confirmation ${groupConfirmationNo}`;
      await verifyAvailability(sharerPage, flow, 'SH-018 After the group block', blocked);
    });

    let groupGuest = '';
    await test.step('Step 3: Pick up one room through the rooming list', async () => {
      await groupPage.openGroup(groupId);
      groupGuest = `RLS${String(Date.now()).slice(-6)}`;
      const { reservation, message } = await groupPage.createRoomingListReservation(flow.roomType, groupGuest, 'Group');
      expect(message).toBe(ROOMING_LIST_MESSAGE);
      expect(reservation.reservationId).toMatch(/^\d{12}$/);
      groupLeftOver += `, reservation ${reservation.reservationId}`;
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.pickedUp), 'One room picked up on every block night').toEqual(blockColumns.map(() => 1));
      await verifyAvailability(sharerPage, flow, 'SH-018 After the rooming list pick-up', blocked);
    });

    let sharerName = '';
    await test.step('Step 4: Add a sharer to the group guest for the block dates', async () => {
      sharerName = guestName('G', 2);
      const stay = buildFutureStay(flow.businessDate, GROUP_ARRIVAL_OFFSET, GROUP_DEPARTURE_OFFSET - GROUP_ARRIVAL_OFFSET);
      const result = await sharerPage.tryAddSharer(groupConfirmationNo, { lastName: sharerName, firstName: 'Auto', stay }, 1);
      expect(result.added, `The app accepts a sharer on a group reservation (answer: "${result.message}")`).toBe(true);
      expect(result.message).toBe(SUCCESS_MESSAGE);
      expect(result.rows.map(r => r.name).join(' | ')).toContain(sharerName);
      const sharerRow = result.rows.find(r => r.name.includes(sharerName))!;
      expect.soft(sharerRow.arrivalDate).toBe(arrivalDate);
      expect.soft(sharerRow.departureDate).toBe(departureDate);
    });

    await test.step('Step 5: Verify availability did not change: the sharer uses the room already picked up', async () => {
      await verifyAvailability(sharerPage, flow, 'SH-018 After adding the sharer to the group reservation', blocked);
    });

    await test.step('Step 6: Verify the block still shows one room picked up and the rooming list shows both guests', async () => {
      await groupPage.openGroup(groupId);
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.rooms), 'Rooms blocked per night').toEqual(blockColumns.map(() => ROOMS_PER_BLOCK));
      expect(nights.map(n => n.pickedUp), 'Still one room picked up per night').toEqual(blockColumns.map(() => 1));
      const names = (await groupPage.getRoomingList(flow.roomType)).map(r => r.lastName);
      expect(names).toContain(groupGuest);
      expect(names).toContain(sharerName);
    });

    await page.screenshot({ path: 'screenshots/SH-018.png', fullPage: true });
  });
});

/**
 * SH-019  sharer stays crossing a month end and the year end.
 *
 * Skipped at the user's request (2026-11-11): the application has a problem right now. For year-end dates the room
 * selection page never loads its rates ("Please wait! We are processing your request"), so such a stay can't be booked.
 * Intended flow once it works: book a room whose primary guest and sharer straddle the boundary (e.g. primary
 * 30-Dec → 01-Jan, sharer 31-Dec → 02-Jan), assert −1 on the union of nights on both sides of the boundary, cancel,
 * assert the baseline. The year end is beyond the 31 grid columns, so read those nights from the room selection page
 * (`FutureReservationAvailabilityPage.openRoomSelectionForStay` + `getStayNightAvailability`).
 */
test.describe('Availability - Sharer booking (month / year boundary)', () => {
  test.fixme('SH-019: Sharer stay crosses a month end and the year end', async () => {
    // See the comment above.
  });
});
