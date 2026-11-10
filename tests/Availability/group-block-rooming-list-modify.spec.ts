import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { addDaysToDate, AvailabilityGridWithDays } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import {
  GroupBlockRoomingListPage,
  GroupDropdownChoices,
  RoomingListReservation,
} from '../../src/pages/Availability/GroupBlockRoomingListPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Group stay: business date + 1 → business date + 4, i.e. 3 block nights (BD+1, BD+2, BD+3). */
const GROUP_ARRIVAL_OFFSET = 1;
const GROUP_DEPARTURE_OFFSET = 4;
/** Three blocks, one per room type, each with this many rooms per night. */
const BLOCK_COUNT = 3;
const ROOMS_PER_BLOCK = 2;
/** The modified reservation: BD+2 → BD+3 (1 night, inside the block). */
const NEW_ARRIVAL_OFFSET = 2;
const NEW_DEPARTURE_OFFSET = 3;
/** Departure beyond the group's departure: the app must refuse it (no block on that night). */
const OUT_OF_BLOCK_DEPARTURE_OFFSET = GROUP_DEPARTURE_OFFSET + 1;
/** The group is then extended by one night: BD+1 → BD+5. */
const EXTENDED_DEPARTURE_OFFSET = GROUP_DEPARTURE_OFFSET + 1;
const GROUP_CHOICES: GroupDropdownChoices = {
  rateCode: 'BARRO',
  marketSegment: 'CORPORATE GROUPS',
  businessSource: 'BRAND WEBSITE',
  domicile: 'India',
};
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const ROOMING_LIST_MESSAGE = 'Guest(s) reservation successfull.'; // the app's own spelling
const OUT_OF_BLOCK_MESSAGE = /Group Block not available \(7005\)/;

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so the tests share one logged-in page in-process.
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;

/** Handoff between the serial tests. Dates are DD/MM/YYYY. */
interface GroupFlowState {
  businessDate: string;
  groupName: string;
  groupId: string;
  confirmationNo: string;
  arrivalDate: string;
  departureDate: string;
  /** Nights holding ROOMS_PER_BLOCK rooms per block (the original group nights; an extension adds 0-room nights). */
  blockedNights: string[];
  /** The three blocked room types (grid / dropdown names). */
  roomTypes: string[];
  /** Availability per room type before anything was created, indexed by grid column (column 0 = business date). */
  baseline: Map<string, number[]>;
  baselineTotal: number[];
  baselineBusinessDate: string;
  reservations: RoomingListReservation[];
  modified: RoomingListReservation | null;
}
let state: GroupFlowState | null = null;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    logger.info('Created shared browser session for the serial group block tests');
  }
  return { context: sharedContext, page: sharedPage };
}

/** Whole days from `from` to `to` (both DD/MM/YYYY). */
function daysBetween(from: string, to: string): number {
  const toUtc = (d: string) => {
    const [day, month, year] = d.split('/').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

/** The block nights as DD/MM/YYYY (the group's departure day is not a night). */
function blockNights(s: GroupFlowState): string[] {
  return Array.from({ length: daysBetween(s.arrivalDate, s.departureDate) }, (_, i) => addDaysToDate(s.arrivalDate, i));
}

/**
 * Re-capture the grid and assert, by DATE (the shared QC business date can roll forward during a run), that every
 * blocked room type is `ROOMS_PER_BLOCK` below its baseline on the block nights and on its baseline on every other day,
 * and that Total Available is `BLOCK_COUNT × ROOMS_PER_BLOCK` below on the block nights.
 */
async function verifyBlockedAvailability(groupPage: GroupBlockRoomingListPage, label: string): Promise<AvailabilityGridWithDays> {
  const s = state!;
  const grid: AvailabilityGridWithDays = await groupPage.future.captureAvailability();
  // Map today's grid columns onto the baseline columns
  const shift = daysBetween(s.baselineBusinessDate, grid.businessDate);
  const nights = new Set(s.blockedNights);
  // Business date … the day after the last blocked night (the original departure day, which an extension turns into a 0-room
  // night). Later days are left out: other QC users book there during the run.
  const lastBlockedNight = s.blockedNights[s.blockedNights.length - 1];
  const days = Math.min(grid.totalAvailable.length, s.baselineTotal.length - shift, daysBetween(grid.businessDate, lastBlockedNight) + 2);

  // Build and log every row first, then assert, so a failure still shows the whole table
  const checks: { name: string; expected: number[]; actual: number[] }[] = [];
  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: block nights ${[...nights].join(', ')} (business date ${grid.businessDate})`);
  for (const roomType of s.roomTypes) {
    const row = grid.roomTypes.find(r => r.roomType === roomType);
    expect(row, `Room type "${roomType}" should be present in the availability grid`).toBeDefined();
    const base = s.baseline.get(roomType)!;
    const check = { name: `${roomType} availability per day`, expected: [] as number[], actual: [] as number[] };
    for (let i = 0; i < days; i++) {
      const date = addDaysToDate(grid.businessDate, i);
      check.expected.push(base[i + shift] - (nights.has(date) ? ROOMS_PER_BLOCK : 0));
      check.actual.push(row!.availableRooms[i]);
      logger.info(
        `  ${roomType.padEnd(20)} ${date}${nights.has(date) ? ' [block]' : '        '}: ` +
          `base ${base[i + shift]} → expected ${check.expected[i]}, actual ${check.actual[i]}`
      );
    }
    checks.push(check);
  }
  const total = { name: 'Total Available per day', expected: [] as number[], actual: [] as number[] };
  for (let i = 0; i < days; i++) {
    const date = addDaysToDate(grid.businessDate, i);
    total.expected.push(s.baselineTotal[i + shift] - (nights.has(date) ? BLOCK_COUNT * ROOMS_PER_BLOCK : 0));
    total.actual.push(grid.totalAvailable[i]);
    logger.info(`  Total Available      ${date}: base ${s.baselineTotal[i + shift]} → expected ${total.expected[i]}, actual ${total.actual[i]}`);
  }
  checks.push(total);
  logger.info('═══════════════════════════════════════════════');

  for (const check of checks) expect(check.actual, `${label}: ${check.name}`).toEqual(check.expected);
  return grid;
}

/**
 * Group with three group blocks, a rooming list per block, then one group reservation's arrival and departure changed.
 *
 * GRP_BLK_001  login, capture the availability baseline, choose 3 room types with headroom, create the group (No-Block)
 * GRP_BLK_002  add 3 group blocks (one per room type, ROOMS_PER_BLOCK rooms per night): availability drops on the block nights
 * GRP_BLK_003  create one rooming-list reservation per block: rooms are picked up from the block, availability unchanged
 * GRP_BLK_004  open one of the reservations: it carries the group's confirmation number and dates
 * GRP_BLK_005  try to move its departure past the group's departure: refused with "Group Block not available (7005)"
 * GRP_BLK_006  change its arrival AND departure inside the block: stay updated, nights go back to the block, availability unchanged
 * GRP_BLK_007  extend the group departure by one night: every block gets the new night with 0 rooms, stays and availability unchanged
 *
 * Nothing is cleaned up (the group, blocks and reservations stay on QC); the ids are logged in afterAll.
 */
test.describe.serial('Availability - Group blocks, rooming list and a modified group reservation', () => {
  test.afterAll(async () => {
    if (state) {
      logger.info(
        `Left on QC (no cleanup): group ${state.groupId} "${state.groupName}", confirmation ${state.confirmationNo}, ` +
          `reservations ${state.reservations.map(r => `${r.reservationId} (${r.roomTypeName})`).join(', ')}`
      );
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true' && sharedPage && !sharedPage.isClosed()) {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
    await sharedContext?.close();
    sharedContext = null;
    sharedPage = null;
  });

  test('GRP_BLK_001: Capture availability and create a group', async ({ browser }) => {
    test.setTimeout(10 * 60 * 1000);
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);

    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user).toBeDefined();
    expect(property).toBeDefined();

    await test.step('Step 1: Login with user + property from Excel', async () => {
      await new LoginPage(page, context).loginWithPropertySelection(user!.username, user!.password, property!.index);
    });

    await test.step(`Step 2: Capture the grid and choose ${BLOCK_COUNT} room types with headroom on the block nights`, async () => {
      const grid = await groupPage.future.captureAvailability();
      expect(grid.totalAvailable.length, 'Grid must cover the group departure day').toBeGreaterThan(GROUP_DEPARTURE_OFFSET);

      const columns = Array.from({ length: GROUP_DEPARTURE_OFFSET - GROUP_ARRIVAL_OFFSET }, (_, i) => GROUP_ARRIVAL_OFFSET + i);
      // Most headroom first, so other users' bookings during the run can't sell the type out
      const candidates = grid.roomTypes
        .filter(r => columns.every(c => r.availableRooms[c] >= ROOMS_PER_BLOCK + 2))
        .sort((a, b) => Math.min(...columns.map(c => b.availableRooms[c])) - Math.min(...columns.map(c => a.availableRooms[c])));
      expect(candidates.length, `${BLOCK_COUNT} room types with ≥ ${ROOMS_PER_BLOCK + 2} rooms on every block night`).toBeGreaterThanOrEqual(BLOCK_COUNT);

      const stamp = Date.now();
      state = {
        businessDate: grid.businessDate,
        groupName: `GRPBLK_${stamp}`,
        groupId: '',
        confirmationNo: '',
        arrivalDate: addDaysToDate(grid.businessDate, GROUP_ARRIVAL_OFFSET),
        departureDate: addDaysToDate(grid.businessDate, GROUP_DEPARTURE_OFFSET),
        blockedNights: columns.map(c => addDaysToDate(grid.businessDate, c)),
        roomTypes: candidates.slice(0, BLOCK_COUNT).map(r => r.roomType),
        baseline: new Map(grid.roomTypes.map(r => [r.roomType, [...r.availableRooms]])),
        baselineTotal: [...grid.totalAvailable],
        baselineBusinessDate: grid.businessDate,
        reservations: [],
        modified: null,
      };
      for (const roomType of state.roomTypes) {
        logger.info(`Baseline "${roomType}" on ${blockNights(state).join(', ')}: ${columns.map(c => state!.baseline.get(roomType)![c]).join(', ')}`);
      }
    });

    await test.step('Step 3: Create the group with No-Block', async () => {
      const s = state!;
      await groupPage.navigateToGroupManagement();
      const { groupId, message } = await groupPage.createGroup(s.groupName, s.arrivalDate, s.departureDate, s.businessDate, GROUP_CHOICES);
      expect(message).toBe(SUCCESS_MESSAGE);
      expect(groupId).toMatch(/^\d+$/);
      s.groupId = groupId;
    });

    await test.step('Step 4: Verify the group is listed with its dates, status NB and nothing blocked', async () => {
      const s = state!;
      const row = await groupPage.getGroupGridRow(s.groupId);
      expect.soft(row.groupName).toBe(s.groupName);
      expect.soft(row.arrivalDate).toBe(s.arrivalDate);
      expect.soft(row.departureDate).toBe(s.departureDate);
      expect.soft(row.reserveStatus).toBe('NB');
      expect(row.totalBlocked).toBe(0);
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_001.png', fullPage: true });
  });

  test('GRP_BLK_002: Add three group blocks and verify availability drops on the block nights', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.groupId, 'GRP_BLK_001 must create the group first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;

    await test.step(`Step 1: Open group ${s.groupId}`, async () => {
      await groupPage.openGroup(s.groupId);
    });

    for (const [i, roomType] of s.roomTypes.entries()) {
      await test.step(`Step ${i + 2}: Block ${ROOMS_PER_BLOCK} × "${roomType}" for every group night`, async () => {
        const { nights, message } = await groupPage.addGroupBlock(roomType, ROOMS_PER_BLOCK);
        expect(message).toBe(SUCCESS_MESSAGE);
        expect(nights.map(n => n.date), 'Generated nights = group arrival … day before departure').toEqual(blockNights(s));
        expect(nights.every(n => n.rooms === ROOMS_PER_BLOCK), 'Every night holds the requested rooms').toBe(true);
      });
    }

    await test.step('Step 5: Verify each block on the group: rooms per night, nothing picked up yet, group CONFIRMED', async () => {
      for (const roomType of s.roomTypes) {
        const nights = await groupPage.getBlockNights(roomType);
        expect.soft(nights.map(n => n.date), `${roomType} block nights`).toEqual(blockNights(s));
        expect.soft(nights.map(n => n.rooms), `${roomType} rooms per night`).toEqual(blockNights(s).map(() => ROOMS_PER_BLOCK));
        expect.soft(nights.map(n => n.pickedUp), `${roomType} picked up`).toEqual(blockNights(s).map(() => 0));
      }
      const header = await groupPage.getGroupHeader();
      expect.soft(header.status).toBe('CONFIRMED');
      expect(header.confirmationNo).toMatch(/^\d+$/);
      s.confirmationNo = header.confirmationNo;
      logger.info(`Group confirmation number: ${s.confirmationNo}`);
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_002.png', fullPage: true });

    await test.step('Step 6: Verify availability: each blocked type and Total Available reduced on the block nights only', async () => {
      await verifyBlockedAvailability(groupPage, 'GRP_BLK_002 After the group blocks');
    });
  });

  test('GRP_BLK_003: Create a rooming list for each block and verify the rooms are picked up from the block', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.confirmationNo, 'GRP_BLK_002 must create the blocks first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;
    const nightCount = blockNights(s).length;

    await test.step(`Step 1: Open group ${s.groupId}`, async () => {
      await groupPage.openGroup(s.groupId);
    });

    for (const [i, roomType] of s.roomTypes.entries()) {
      await test.step(`Step ${i + 2}: Rooming list for "${roomType}": one guest`, async () => {
        const lastName = `RL${i + 1}${Date.now().toString().slice(-6)}`;
        const { reservation, message } = await groupPage.createRoomingListReservation(roomType, lastName, 'Group');
        expect(message).toBe(ROOMING_LIST_MESSAGE);
        expect(reservation.reservationId).toMatch(/^\d{12}$/);
        expect.soft(reservation.arrivalDate).toBe(s.arrivalDate);
        expect.soft(reservation.departureDate).toBe(s.departureDate);
        expect.soft(reservation.status).toBe('CF');
        s.reservations.push(reservation);

        const rows = await groupPage.getRoomingList(roomType);
        expect(rows.map(r => r.lastName), `${roomType} rooming list`).toContain(lastName);
      });
    }

    await test.step('Step 5: Verify each block shows 1 room picked up on every night', async () => {
      for (const roomType of s.roomTypes) {
        const nights = await groupPage.getBlockNights(roomType);
        expect.soft(nights.map(n => n.pickedUp), `${roomType} picked up`).toEqual(blockNights(s).map(() => 1));
        expect.soft(nights.map(n => n.rooms), `${roomType} rooms per night`).toEqual(blockNights(s).map(() => ROOMS_PER_BLOCK));
      }
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_003.png', fullPage: true });

    await test.step('Step 6: Verify the group totals: blocked / picked up / yet to pick up (room-nights)', async () => {
      const row = await groupPage.getGroupGridRow(s.groupId);
      expect.soft(row.reserveStatus).toBe('CF');
      expect.soft(row.totalBlocked).toBe(BLOCK_COUNT * ROOMS_PER_BLOCK * nightCount);
      expect.soft(row.totalPickup).toBe(BLOCK_COUNT * nightCount);
      expect(row.yetToPickup).toBe(BLOCK_COUNT * (ROOMS_PER_BLOCK - 1) * nightCount);
    });

    await test.step('Step 7: Verify availability did not change again (the reservations use the blocked rooms)', async () => {
      await verifyBlockedAvailability(groupPage, 'GRP_BLK_003 After the rooming lists');
    });
  });

  test('GRP_BLK_004: Open one reservation of the group block', async ({ browser }) => {
    test.setTimeout(10 * 60 * 1000);
    expect(state?.reservations.length, 'GRP_BLK_003 must create the reservations first').toBe(BLOCK_COUNT);
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;
    s.modified = s.reservations[0];
    const reservation = s.modified;

    await test.step(`Step 1: Open reservation ${reservation.reservationId} (${reservation.roomTypeName}) from Guest Management`, async () => {
      await groupPage.openGroupReservation(reservation.reservationId);
    });

    await test.step('Step 2: Verify it carries the group confirmation number, the group dates and CONFIRMED', async () => {
      const stay = await groupPage.getGroupStayDetails();
      expect.soft(stay.reservationId).toBe(reservation.reservationId);
      expect.soft(stay.confirmationNo).toBe(s.confirmationNo);
      expect.soft(stay.roomTypeCode).toBe(reservation.roomTypeCode);
      expect.soft(stay.arrivalDate).toBe(s.arrivalDate);
      expect.soft(stay.departureDate).toBe(s.departureDate);
      expect.soft(stay.nights).toBe(blockNights(s).length);
      expect(stay.status).toBe('CONFIRMED');
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_004.png', fullPage: true });
  });

  test('GRP_BLK_005: Moving the stay past the group departure is refused', async ({ browser }) => {
    test.setTimeout(10 * 60 * 1000);
    expect(state?.modified, 'GRP_BLK_004 must pick the reservation first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;
    const newArrival = addDaysToDate(s.businessDate, NEW_ARRIVAL_OFFSET);
    const outOfBlockDeparture = addDaysToDate(s.businessDate, OUT_OF_BLOCK_DEPARTURE_OFFSET);

    await test.step(`Step 1: Change the stay to ${newArrival} → ${outOfBlockDeparture} (beyond ${s.departureDate})`, async () => {
      const result = await groupPage.changeStayDates(newArrival, outOfBlockDeparture);
      expect(result.ok, 'Update_GuestStayDetails must be rejected').toBe(false);
      expect(result.httpStatus).toBe(400);
      expect(result.message).toMatch(OUT_OF_BLOCK_MESSAGE);
    });

    await test.step('Step 2: Verify the stay still has the group dates', async () => {
      await groupPage.openGroupReservation(s.modified!.reservationId);
      const stay = await groupPage.getGroupStayDetails();
      expect.soft(stay.arrivalDate).toBe(s.arrivalDate);
      expect(stay.departureDate).toBe(s.departureDate);
    });
  });

  test('GRP_BLK_006: Change the arrival and departure inside the block and verify stay, block and availability', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.modified, 'GRP_BLK_004 must pick the reservation first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;
    const reservation = s.modified!;
    const newArrival = addDaysToDate(s.businessDate, NEW_ARRIVAL_OFFSET);
    const newDeparture = addDaysToDate(s.businessDate, NEW_DEPARTURE_OFFSET);
    const newNights = Array.from({ length: NEW_DEPARTURE_OFFSET - NEW_ARRIVAL_OFFSET }, (_, i) => addDaysToDate(newArrival, i));

    await test.step(`Step 1: Change ${reservation.reservationId} from ${s.arrivalDate} → ${s.departureDate} to ${newArrival} → ${newDeparture}`, async () => {
      if (!page.url().includes(`/DE/${reservation.reservationId}`)) await groupPage.openGroupReservation(reservation.reservationId);
      const result = await groupPage.changeStayDates(newArrival, newDeparture);
      expect(result.ok, `Update_GuestStayDetails HTTP ${result.httpStatus}: ${result.message}`).toBe(true);
      expect(result.message).toBe(SUCCESS_MESSAGE);
    });

    await test.step(`Step 2: Verify the stay shows ${newArrival} → ${newDeparture}, ${newNights.length} night(s), CONFIRMED`, async () => {
      const stay = await groupPage.getGroupStayDetails();
      expect.soft(stay.arrivalDate).toBe(newArrival);
      expect.soft(stay.departureDate).toBe(newDeparture);
      expect.soft(stay.nights).toBe(newNights.length);
      expect.soft(stay.confirmationNo).toBe(s.confirmationNo);
      expect(stay.status).toBe('CONFIRMED');
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_006.png', fullPage: true });

    await test.step('Step 3: Verify the block picked-up count follows the new nights, the other blocks are unchanged', async () => {
      await groupPage.reloadGroup(s.groupId);
      for (const roomType of s.roomTypes) {
        const nights = await groupPage.getBlockNights(roomType);
        const expected = blockNights(s).map(d => (roomType !== reservation.roomTypeName || newNights.includes(d) ? 1 : 0));
        expect.soft(nights.map(n => n.pickedUp), `${roomType} picked up per night`).toEqual(expected);
      }
      const rows = await groupPage.getRoomingList(reservation.roomTypeName);
      const row = rows.find(r => r.lastName === reservation.lastName);
      expect.soft(row?.arrivalDate, 'Rooming list arrival').toBe(newArrival);
      expect(row?.departureDate, 'Rooming list departure').toBe(newDeparture);
    });

    await test.step('Step 4: Verify the group totals: the released nights are back to "yet to pick up"', async () => {
      const nightCount = blockNights(s).length;
      const released = nightCount - newNights.length;
      const row = await groupPage.getGroupGridRow(s.groupId);
      expect.soft(row.totalBlocked).toBe(BLOCK_COUNT * ROOMS_PER_BLOCK * nightCount);
      expect.soft(row.totalPickup).toBe(BLOCK_COUNT * nightCount - released);
      expect(row.yetToPickup).toBe(BLOCK_COUNT * (ROOMS_PER_BLOCK - 1) * nightCount + released);
    });

    await test.step('Step 5: Verify availability is unchanged (the released nights stay in the block)', async () => {
      await verifyBlockedAvailability(groupPage, 'GRP_BLK_006 After changing the stay dates');
    });
  });

  test('GRP_BLK_007: Extend the group departure by one night and verify blocks, stays and availability', async ({ browser }) => {
    test.setTimeout(15 * 60 * 1000);
    expect(state?.modified, 'GRP_BLK_006 must run first').toBeTruthy();
    const { context, page } = await getSharedSession(browser);
    const groupPage = new GroupBlockRoomingListPage(page, context);
    const s = state!;
    const oldDeparture = s.departureDate;
    const newDeparture = addDaysToDate(s.businessDate, EXTENDED_DEPARTURE_OFFSET);
    const modifiedNights = Array.from({ length: NEW_DEPARTURE_OFFSET - NEW_ARRIVAL_OFFSET }, (_, i) =>
      addDaysToDate(s.businessDate, NEW_ARRIVAL_OFFSET + i)
    );

    await test.step(`Step 1: Change the group dates from ${s.arrivalDate} → ${oldDeparture} to ${s.arrivalDate} → ${newDeparture}`, async () => {
      await groupPage.openGroup(s.groupId);
      const message = await groupPage.changeGroupDates(s.arrivalDate, newDeparture);
      expect(message).toBe(SUCCESS_MESSAGE);
      s.departureDate = newDeparture;
    });

    await test.step('Step 2: Verify the group details show the new departure', async () => {
      const dates = await groupPage.getGroupDates();
      expect.soft(dates.arrivalDate).toBe(s.arrivalDate);
      expect(dates.departureDate).toBe(newDeparture);
    });

    await test.step(`Step 3: Verify every block now covers ${oldDeparture} with 0 rooms, earlier nights unchanged`, async () => {
      for (const roomType of s.roomTypes) {
        const nights = await groupPage.getBlockNights(roomType);
        expect.soft(nights.map(n => n.date), `${roomType} block nights`).toEqual(blockNights(s));
        expect.soft(nights.map(n => n.rooms), `${roomType} rooms per night`).toEqual(
          blockNights(s).map(d => (s.blockedNights.includes(d) ? ROOMS_PER_BLOCK : 0))
        );
        expect.soft(nights.map(n => n.pickedUp), `${roomType} picked up per night`).toEqual(
          blockNights(s).map(d =>
            !s.blockedNights.includes(d) ? 0 : roomType !== s.modified!.roomTypeName || modifiedNights.includes(d) ? 1 : 0
          )
        );
      }
    });

    await test.step('Step 4: Verify the rooming-list stays kept their dates', async () => {
      for (const reservation of s.reservations) {
        const row = (await groupPage.getRoomingList(reservation.roomTypeName)).find(r => r.lastName === reservation.lastName);
        const modified = reservation.reservationId === s.modified!.reservationId;
        expect.soft(row?.arrivalDate, `${reservation.lastName} arrival`).toBe(modified ? modifiedNights[0] : reservation.arrivalDate);
        expect.soft(row?.departureDate, `${reservation.lastName} departure`).toBe(
          modified ? addDaysToDate(s.businessDate, NEW_DEPARTURE_OFFSET) : reservation.departureDate
        );
      }
    });

    await page.screenshot({ path: 'screenshots/GRP_BLK_007.png', fullPage: true });

    await test.step('Step 5: Verify Group Management lists the new departure with unchanged room-night totals', async () => {
      const nightCount = s.blockedNights.length;
      const released = nightCount - modifiedNights.length;
      const row = await groupPage.getGroupGridRow(s.groupId, r => r.departureDate === newDeparture);
      expect.soft(row.arrivalDate).toBe(s.arrivalDate);
      expect.soft(row.departureDate).toBe(newDeparture);
      expect.soft(row.totalBlocked).toBe(BLOCK_COUNT * ROOMS_PER_BLOCK * nightCount);
      expect.soft(row.totalPickup).toBe(BLOCK_COUNT * nightCount - released);
      expect(row.yetToPickup).toBe(BLOCK_COUNT * (ROOMS_PER_BLOCK - 1) * nightCount + released);
    });

    await test.step(`Step 6: Verify availability is unchanged, including the new night ${oldDeparture}`, async () => {
      await verifyBlockedAvailability(groupPage, 'GRP_BLK_007 After extending the group');
    });
  });
});
