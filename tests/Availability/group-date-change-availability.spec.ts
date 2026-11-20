import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { PageFactory } from '../../src/core/PageFactory';
import { LoginPage } from '../../src/pages/LoginPage';
import { addDaysToDate } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { GroupDropdownChoices } from '../../src/pages/Availability/GroupBlockRoomingListPage';
import { GroupDateChangePage } from '../../src/pages/Availability/GroupDateChangePage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Grid columns compared by default (0 = business date). Later days are left to other QC users. */
const COMPARED_DAYS = 10;
/** Rooms blocked per night by default. */
const BLOCK_ROOMS = 3;
/** Free rooms a room type must keep on every compared day after the block. */
const HEADROOM_AFTER_BLOCK = 3;
/** GD-006: rooms asked for beyond what the night has free. */
const OVER_AVAILABILITY_BY = 10;
/** New Group dropdown values that exist on WEBMI (verified 2026-11-10). */
const GROUP_CHOICES: GroupDropdownChoices = {
  rateCode: 'Rack Rate',
  marketSegment: 'Celebration',
  businessSource: 'Others',
  domicile: 'India',
};
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const ROOMING_LIST_MESSAGE = 'Guest(s) reservation successfull.'; // the app's own spelling
const AVAILABILITY_FAILED_MESSAGE = /Availability Failed for date -> \{\d{4}-\d{2}-\d{2}\}\. \(866\)/;
const MEMBER_OUTSIDE_STAY_MESSAGE = /\(7669\)/;

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session (the app rejects deep links / storageState restore) ───────────────────────
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;
let loggedIn = false;

/** One group, its single block and the availability it started from. */
interface GroupFlow {
  label: string;
  businessDate: string;
  /** Grid columns compared for this flow. */
  days: number;
  /** Availability per room type and grid column (column 0 = business date) before the group existed. */
  baseline: Map<string, number[]>;
  baselineTotal: number[];
  roomType: string;
  groupName: string;
  groupId: string;
  confirmationNo: string;
  /** Current stay of the group, as offsets from the business date (the departure day is not a night). */
  arrivalOffset: number;
  departureOffset: number;
  /** Rooms the block is expected to hold per grid column right now. */
  held: number[];
  /** Member (rooming-list) reservations still active. */
  members: number;
  cancelled: boolean;
}
/** Every group of the run, for the cleanup and the final log. */
const flows: GroupFlow[] = [];

async function getSharedSession(browser: Browser): Promise<{ page: Page; groupPage: GroupDateChangePage }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    loggedIn = false;
    logger.info('Created shared browser session for the group date change tests');
  }
  if (!loggedIn) {
    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user, 'User at index 1 must exist in test-data/users.xlsx').toBeDefined();
    expect(property, 'Property at index 3 must exist in test-data/properties.xlsx').toBeDefined();
    const loginPage = PageFactory.create(sharedPage, sharedContext, LoginPage);
    await loginPage.loginWithPropertySelection(user!.username, user!.password, property!.index);
    loggedIn = true;
  }
  return { page: sharedPage, groupPage: PageFactory.create(sharedPage, sharedContext, GroupDateChangePage) };
}

/** Grid columns of the nights of a stay (the departure day is not a night). */
function nightColumns(arrivalOffset: number, departureOffset: number): number[] {
  return Array.from({ length: departureOffset - arrivalOffset }, (_, i) => arrivalOffset + i);
}

/** The dates (DD/MM/YYYY) of `columns`. */
function datesOf(flow: GroupFlow, columns: number[]): string[] {
  return columns.map(c => addDaysToDate(flow.businessDate, c));
}

/**
 * Capture the availability baseline, pick the room type with the most headroom, create the group for
 * `arrivalOffset` → `departureOffset` and block `rooms` rooms on every night.
 * @param days grid columns this flow compares (defaults to {@link COMPARED_DAYS})
 */
async function createBlockedGroup(
  groupPage: GroupDateChangePage,
  label: string,
  arrivalOffset: number,
  departureOffset: number,
  rooms = BLOCK_ROOMS,
  days = COMPARED_DAYS
): Promise<GroupFlow> {
  const grid = await groupPage.future.captureAvailability();
  expect(grid.totalAvailable.length, 'Grid must cover every compared day').toBeGreaterThanOrEqual(days);
  expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

  // Most headroom first, so other users' bookings during the run can't sell the type out
  const minFree = (available: number[]) => Math.min(...available.slice(0, days));
  const candidate = [...grid.roomTypes].sort((a, b) => minFree(b.availableRooms) - minFree(a.availableRooms))[0];
  expect(minFree(candidate.availableRooms), `"${candidate.roomType}" must have ≥ ${rooms + HEADROOM_AFTER_BLOCK} rooms free on every compared day`).toBeGreaterThanOrEqual(
    rooms + HEADROOM_AFTER_BLOCK
  );

  const flow: GroupFlow = {
    label,
    businessDate: grid.businessDate,
    days,
    baseline: new Map(grid.roomTypes.map(r => [r.roomType, r.availableRooms.slice(0, days)])),
    baselineTotal: grid.totalAvailable.slice(0, days),
    roomType: candidate.roomType,
    groupName: `GRPDT_${Date.now()}`,
    groupId: '',
    confirmationNo: '',
    arrivalOffset,
    departureOffset,
    held: Array(days).fill(0),
    members: 0,
    cancelled: false,
  };

  await groupPage.groups.navigateToGroupManagement();
  const created = await groupPage.groups.createGroup(
    flow.groupName,
    addDaysToDate(flow.businessDate, arrivalOffset),
    addDaysToDate(flow.businessDate, departureOffset),
    flow.businessDate,
    GROUP_CHOICES
  );
  expect(created.message).toBe(SUCCESS_MESSAGE);
  expect(created.groupId).toMatch(/^\d+$/);
  flow.groupId = created.groupId;
  flows.push(flow);

  await groupPage.groups.openGroup(flow.groupId);
  const block = await groupPage.groups.addGroupBlock(flow.roomType, rooms);
  expect(block.message).toBe(SUCCESS_MESSAGE);
  expect(block.nights.map(n => n.date), 'Block nights = group arrival … day before departure').toEqual(datesOf(flow, nightColumns(arrivalOffset, departureOffset)));
  flow.confirmationNo = (await groupPage.groups.getGroupHeader()).confirmationNo;
  expect(flow.confirmationNo).toMatch(/^\d+$/);
  for (const column of nightColumns(arrivalOffset, departureOffset)) flow.held[column] = rooms;

  logger.info(
    `${label}: group ${flow.groupId} "${flow.groupName}" ${addDaysToDate(flow.businessDate, arrivalOffset)} → ` +
      `${addDaysToDate(flow.businessDate, departureOffset)}, ${rooms} × "${flow.roomType}" per night (business date ${flow.businessDate})`
  );
  return flow;
}

/**
 * Re-capture the grid and assert the group's room type equals baseline − held[column], every other room type equals
 * its baseline and Total Available equals baseline − held[column], on each compared day.
 */
async function verifyAvailability(groupPage: GroupDateChangePage, flow: GroupFlow, label: string): Promise<void> {
  const grid = await groupPage.future.captureAvailability();
  const checks: { name: string; expected: number[]; actual: number[] }[] = [];

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${flow.roomType}, rooms blocked per day [${flow.held.join(', ')}] (business date ${grid.businessDate})`);
  for (const [roomType, base] of flow.baseline) {
    const row = grid.roomTypes.find(r => r.roomType === roomType);
    expect(row, `Room type "${roomType}" should be present in the availability grid`).toBeDefined();
    const isGroupType = roomType === flow.roomType;
    const expected = base.map((v, i) => v - (isGroupType ? flow.held[i] : 0));
    const actual = row!.availableRooms.slice(0, flow.days);
    if (isGroupType) {
      for (let i = 0; i < flow.days; i++) {
        logger.info(
          `  day ${i} (${addDaysToDate(flow.businessDate, i)}) blocked ${flow.held[i]}: base ${base[i]} → expected ${expected[i]}, actual ${actual[i]}`
        );
      }
    }
    checks.push({ name: `${roomType} availability per day`, expected, actual });
  }
  const expectedTotal = flow.baselineTotal.map((v, i) => v - flow.held[i]);
  const actualTotal = grid.totalAvailable.slice(0, flow.days);
  logger.info(`  Total Available: expected [${expectedTotal.join(', ')}], actual [${actualTotal.join(', ')}]`);
  logger.info('═══════════════════════════════════════════════');
  checks.push({ name: 'Total Available per day', expected: expectedTotal, actual: actualTotal });

  for (const check of checks) expect(check.actual, `${label}: ${check.name}`).toEqual(check.expected);
}

/**
 * Change the group's stay to `arrivalOffset` → `departureOffset` and assert what the app does with the block:
 * nights that leave the stay are released, nights that stay keep their rooms, nights that are new get 0 rooms.
 * Updates `flow.held` accordingly.
 */
async function changeDates(groupPage: GroupDateChangePage, flow: GroupFlow, arrivalOffset: number, departureOffset: number): Promise<void> {
  const newArrival = addDaysToDate(flow.businessDate, arrivalOffset);
  const newDeparture = addDaysToDate(flow.businessDate, departureOffset);
  const result = await groupPage.changeGroupDates(flow.groupId, newArrival, newDeparture);
  expect(result.changed, `Date change answered: "${result.message}"`).toBe(true);
  expect(result.message).toBe(SUCCESS_MESSAGE);
  expect({ arrivalDate: result.arrivalDate, departureDate: result.departureDate }, 'Group shows the new dates').toEqual({
    arrivalDate: newArrival,
    departureDate: newDeparture,
  });

  const newColumns = nightColumns(arrivalOffset, departureOffset);
  flow.held = flow.held.map((rooms, column) => (newColumns.includes(column) ? rooms : 0));
  flow.arrivalOffset = arrivalOffset;
  flow.departureOffset = departureOffset;

  const nights = await groupPage.getBlockNights(flow.roomType);
  expect(nights.map(n => n.date), 'Block nights = the new stay').toEqual(datesOf(flow, newColumns));
  expect(nights.map(n => n.rooms), 'Kept nights hold their rooms, added nights have none').toEqual(newColumns.map(c => flow.held[c]));
}

/** Block `rooms` rooms on every night of the group's current stay (how nights added by a date change get blocked). */
async function blockAllNights(groupPage: GroupDateChangePage, flow: GroupFlow, rooms = BLOCK_ROOMS): Promise<void> {
  await groupPage.groups.openGroup(flow.groupId);
  const result = await groupPage.setBlockRooms(flow.roomType, rooms);
  expect(result.updated, `Block update answered: "${result.message}"`).toBe(true);
  expect(result.message).toBe(SUCCESS_MESSAGE);
  const columns = nightColumns(flow.arrivalOffset, flow.departureOffset);
  for (const column of columns) flow.held[column] = rooms;
  const nights = await groupPage.getBlockNights(flow.roomType);
  expect(nights.map(n => n.rooms), 'Every night of the stay holds the rooms').toEqual(columns.map(() => rooms));
}

/**
 * The app adds the new nights of a changed stay with 0 rooms, so they are not blocked until the block is updated.
 * The sheet expects them blocked; record the difference on the test.
 */
function noteNewNightsNotBlockedAutomatically(flow: GroupFlow, columns: number[]): void {
  test.info().annotations.push({
    type: 'app behaviour',
    description:
      `${flow.label}: the date change added ${datesOf(flow, columns).join(', ')} to the block with 0 rooms ` +
      '(not blocked automatically); they were blocked afterwards with Group Block → Update to all dates',
  });
}

/** Cancel the group (members → blocks → Cancel Group) and assert availability is back on the baseline. */
async function cancelGroupAndVerifyBaseline(groupPage: GroupDateChangePage, flow: GroupFlow, label: string): Promise<void> {
  const result = await groupPage.cancellation.releaseAndCancelGroup(flow.groupId, flow.confirmationNo, flow.members);
  expect(result.cancelled, `Cancel Group answered: "${result.message}"`).toBe(true);
  expect(result.status).toBe('CANCELLED');
  flow.cancelled = true;
  flow.members = 0;
  flow.held = Array(flow.days).fill(0);
  await verifyAvailability(groupPage, flow, label);
}

test.afterAll(async () => {
  // Hooks get the 30 s default timeout; cleaning up a group takes longer
  test.setTimeout(20 * 60 * 1000);
  if (sharedPage && !sharedPage.isClosed()) {
    const groupPage = PageFactory.create(sharedPage, sharedContext!, GroupDateChangePage);
    for (const flow of flows.filter(f => f.groupId && !f.cancelled)) {
      // A failed test must not leave rooms blocked on QC
      logger.warn(`Cleanup: releasing and cancelling group ${flow.groupId} "${flow.groupName}" left by a failed test (${flow.label})`);
      await groupPage.cancellation
        .releaseAndCancelGroup(flow.groupId, flow.confirmationNo, flow.members)
        .then(r => {
          flow.cancelled = r.cancelled;
          logger.info(`Cleanup of group ${flow.groupId}: ${r.status} (${r.message})`);
        })
        .catch(e => logger.error(`Cleanup of group ${flow.groupId} failed: ${(e as Error).message}`));
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true') {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
  }
  for (const flow of flows.filter(f => f.groupId)) {
    logger.info(`Group ${flow.groupId} "${flow.groupName}" (${flow.label}): ${flow.cancelled ? 'CANCELLED, nothing blocked' : 'NOT cancelled'}`);
  }
  await sharedContext?.close();
  sharedContext = null;
  sharedPage = null;
  loggedIn = false;
});

/**
 * Group date change and availability. Each test creates its own group with one block, changes its dates, asserts the
 * availability grid per day, then cancels the group and asserts the baseline (so nothing is left blocked and no
 * inventory leaks).
 *
 * How the app treats a block when the group dates change (verified live 2026-11-11):
 *   - nights that leave the stay are released at once,
 *   - nights that stay keep their rooms,
 *   - nights that are new are added with 0 rooms: they are blocked only after Group Block → Update to all dates.
 *
 * GD-001  move the arrival later: the dropped night is restored, the remaining nights stay blocked
 * GD-002  move the arrival earlier: the earlier night is blocked (after the block update)
 * GD-003  move the departure later: the additional night is blocked (after the block update)
 * GD-004  move the departure earlier: the removed nights are restored
 * GD-005  move the entire group to another period: old nights restored, new nights blocked (after the block update)
 * GD-006  new dates have insufficient availability: the block update is rejected, nothing changes
 * GD-007  change dates after a partial pick-up: the picked-up room is untouched, the unused block follows the new stay;
 *         a change that would cut into the picked-up stay is refused
 * GD-008  change the group dates twice: only the latest stay is blocked, no leakage or double adjustment
 * GD-009  change dates across a month (and, when it is in the grid, year) boundary: every day is correct
 * GD-010  cancel the group after a date change: only the current block is reversed, availability on the baseline
 *
 * The groups stay on QC as CANCELLED (a group cannot be deleted); they hold no rooms.
 */
test.describe('Availability - Group date change', () => {
  test('GD-001: Move group arrival later', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+5 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-001', 1, 5);
      await verifyAvailability(groupPage, flow, 'GD-001 After the block');
    });

    await test.step('Step 2: Move the arrival one day later (BD+2 → BD+5)', async () => {
      await changeDates(groupPage, flow, 2, 5);
    });

    await test.step('Step 3: Verify the old first night is restored and the remaining nights are still blocked', async () => {
      expect(flow.held.slice(0, 6)).toEqual([0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-001 After moving the arrival later');
    });

    await page.screenshot({ path: 'screenshots/GD-001.png', fullPage: true });

    await test.step('Step 4: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-001 After cancelling the group');
    });
  });

  test('GD-002: Move group arrival earlier', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+2 → BD+5 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-002', 2, 5);
    });

    await test.step('Step 2: Move the arrival one day earlier (BD+1 → BD+5): the earlier night joins the block with 0 rooms', async () => {
      await changeDates(groupPage, flow, 1, 5);
      expect(flow.held.slice(0, 6)).toEqual([0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-002 After moving the arrival earlier (before the block update)');
      noteNewNightsNotBlockedAutomatically(flow, [1]);
    });

    await test.step('Step 3: Update the block for all dates: the earlier night is blocked', async () => {
      await blockAllNights(groupPage, flow);
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-002 After blocking the earlier night');
    });

    await page.screenshot({ path: 'screenshots/GD-002.png', fullPage: true });

    await test.step('Step 4: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-002 After cancelling the group');
    });
  });

  test('GD-003: Move group departure later', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+4 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-003', 1, 4);
    });

    await test.step('Step 2: Move the departure one day later (BD+1 → BD+5): the additional night joins the block with 0 rooms', async () => {
      await changeDates(groupPage, flow, 1, 5);
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0, 0]);
      await verifyAvailability(groupPage, flow, 'GD-003 After moving the departure later (before the block update)');
      noteNewNightsNotBlockedAutomatically(flow, [4]);
    });

    await test.step('Step 3: Update the block for all dates: the additional night is blocked', async () => {
      await blockAllNights(groupPage, flow);
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-003 After blocking the additional night');
    });

    await page.screenshot({ path: 'screenshots/GD-003.png', fullPage: true });

    await test.step('Step 4: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-003 After cancelling the group');
    });
  });

  test('GD-004: Move group departure earlier', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+5 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-004', 1, 5);
      await verifyAvailability(groupPage, flow, 'GD-004 After the block');
    });

    await test.step('Step 2: Move the departure two days earlier (BD+1 → BD+3)', async () => {
      await changeDates(groupPage, flow, 1, 3);
    });

    await test.step('Step 3: Verify the two removed nights are restored and the remaining nights are still blocked', async () => {
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, 0, 0, 0]);
      await verifyAvailability(groupPage, flow, 'GD-004 After moving the departure earlier');
    });

    await page.screenshot({ path: 'screenshots/GD-004.png', fullPage: true });

    await test.step('Step 4: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-004 After cancelling the group');
    });
  });

  test('GD-005: Move the entire group to another period', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+4 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-005', 1, 4);
      await verifyAvailability(groupPage, flow, 'GD-005 After the block');
    });

    await test.step('Step 2: Move the whole group to BD+5 → BD+8 (no night in common): the old inventory is restored', async () => {
      await changeDates(groupPage, flow, 5, 8);
      expect(flow.held).toEqual(Array(flow.days).fill(0));
      await verifyAvailability(groupPage, flow, 'GD-005 After moving the group (before the block update)');
      noteNewNightsNotBlockedAutomatically(flow, [5, 6, 7]);
    });

    await test.step('Step 3: Update the block for all dates: the new period is blocked, the old one stays free', async () => {
      await blockAllNights(groupPage, flow);
      expect(flow.held.slice(0, 9)).toEqual([0, 0, 0, 0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-005 After blocking the new period');
    });

    await page.screenshot({ path: 'screenshots/GD-005.png', fullPage: true });

    await test.step('Step 4: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-005 After cancelling the group');
    });
  });

  test('GD-006: New dates have insufficient availability', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const NEW_NIGHT_COLUMN = 4;
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+4, block ${BLOCK_ROOMS} rooms per night, and extend it to BD+5`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-006', 1, 4);
      await changeDates(groupPage, flow, 1, 5);
    });

    let tooMany = 0;
    await test.step('Step 2: Ask for more rooms on the new night than the room type has free: the app rejects it', async () => {
      const free = flow.baseline.get(flow.roomType)![NEW_NIGHT_COLUMN];
      tooMany = free + OVER_AVAILABILITY_BY;
      const night = addDaysToDate(flow.businessDate, NEW_NIGHT_COLUMN);
      await groupPage.groups.openGroup(flow.groupId);
      const result = await groupPage.setBlockRoomsOnNight(flow.roomType, night, tooMany);
      logger.info(`Asked for ${tooMany} rooms on ${night} (${free} free): "${result.message}"`);
      expect(result.updated, `${tooMany} rooms with ${free} free must be rejected`).toBe(false);
      expect(result.httpStatus).toBe(400);
      expect(result.message).toMatch(AVAILABILITY_FAILED_MESSAGE);
      expect(result.message, 'The message names the night that failed').toContain(night.split('/').reverse().join('-'));
    });

    await test.step('Step 3: Verify the rejected update changed nothing: block and availability as before', async () => {
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.rooms)).toEqual([BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0, 0]);
      await verifyAvailability(groupPage, flow, 'GD-006 After the rejected block update');
    });

    await test.step('Step 4: A number of rooms that is available is accepted on the same night', async () => {
      await blockAllNights(groupPage, flow);
      await verifyAvailability(groupPage, flow, 'GD-006 After blocking an available number of rooms');
    });

    await page.screenshot({ path: 'screenshots/GD-006.png', fullPage: true });

    await test.step('Step 5: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-006 After cancelling the group');
    });
  });

  test('GD-007: Change dates after a partial pickup', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;
    let memberName = '';
    let memberArrival = '';
    let memberDeparture = '';

    await test.step(`Step 1: Create a group BD+1 → BD+4, block ${BLOCK_ROOMS} rooms and pick up one through the rooming list`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-007', 1, 4);
      memberName = `GDM${String(Date.now()).slice(-7)}`;
      const { message, reservation } = await groupPage.groups.createRoomingListReservation(flow.roomType, memberName, 'Group');
      expect(message).toBe(ROOMING_LIST_MESSAGE);
      flow.members = 1;
      memberArrival = reservation.arrivalDate;
      memberDeparture = reservation.departureDate;
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.pickedUp)).toEqual([1, 1, 1]);
      await verifyAvailability(groupPage, flow, 'GD-007 After the pick-up');
    });

    await test.step('Step 2: Extend the group departure to BD+5: the picked-up room is untouched', async () => {
      await changeDates(groupPage, flow, 1, 5);
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.pickedUp), 'Picked up on the original nights only').toEqual([1, 1, 1, 0]);
      const member = (await groupPage.groups.getRoomingList(flow.roomType)).find(r => r.lastName === memberName);
      expect(member, 'The member is still on the rooming list').toBeDefined();
      expect.soft(member!.arrivalDate, 'Member arrival unchanged').toBe(memberArrival);
      expect.soft(member!.departureDate, 'Member departure unchanged').toBe(memberDeparture);
      expect.soft(member!.status).toBe('CF');
      await verifyAvailability(groupPage, flow, 'GD-007 After extending the departure (before the block update)');
      noteNewNightsNotBlockedAutomatically(flow, [4]);
    });

    await test.step('Step 3: Update the block for all dates: the unused rooms follow the new stay', async () => {
      await blockAllNights(groupPage, flow);
      const nights = await groupPage.getBlockNights(flow.roomType);
      expect(nights.map(n => n.pickedUp), 'The pick-up did not move').toEqual([1, 1, 1, 0]);
      expect(flow.held.slice(0, 6)).toEqual([0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-007 After blocking the new night');
    });

    await test.step('Step 4: A change that cuts into the picked-up stay (arrival BD+2) is refused and changes nothing', async () => {
      const refused = await groupPage.changeGroupDates(flow.groupId, addDaysToDate(flow.businessDate, 2), addDaysToDate(flow.businessDate, 5));
      expect(refused.changed, 'The app must not cut a picked-up stay').toBe(false);
      expect(refused.httpStatus).toBe(400);
      expect(refused.message).toMatch(MEMBER_OUTSIDE_STAY_MESSAGE);
      expect(refused.arrivalDate, 'Group arrival unchanged').toBe(addDaysToDate(flow.businessDate, 1));
      expect(refused.departureDate, 'Group departure unchanged').toBe(addDaysToDate(flow.businessDate, 5));
      await verifyAvailability(groupPage, flow, 'GD-007 After the refused date change');
    });

    await page.screenshot({ path: 'screenshots/GD-007.png', fullPage: true });

    await test.step('Step 5: Cancel the member and the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-007 After cancelling the group');
    });
  });

  test('GD-008: Change group dates twice', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+4 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-008', 1, 4);
    });

    await test.step('Step 2: First change to BD+2 → BD+5 and block all nights', async () => {
      await changeDates(groupPage, flow, 2, 5);
      await blockAllNights(groupPage, flow);
      expect(flow.held.slice(0, 7)).toEqual([0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0, 0]);
      await verifyAvailability(groupPage, flow, 'GD-008 After the first date change');
    });

    await test.step('Step 3: Second change to BD+3 → BD+6 and block all nights', async () => {
      await changeDates(groupPage, flow, 3, 6);
      await blockAllNights(groupPage, flow);
    });

    await test.step('Step 4: Verify only the latest stay is blocked, once: no leakage on the earlier nights, no double adjustment', async () => {
      expect(flow.held.slice(0, 7)).toEqual([0, 0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-008 After the second date change');
    });

    await page.screenshot({ path: 'screenshots/GD-008.png', fullPage: true });

    await test.step('Step 5: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-008 After cancelling the group');
    });
  });

  test('GD-009: Change dates across a month / year boundary', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);

    // The first day of the next month, as a grid column (the business date decides where the boundary is)
    const businessDate = await groupPage.groups.future.availability.getBusinessDate();
    let boundary = 1;
    while (!addDaysToDate(businessDate, boundary).startsWith('01/')) boundary++;
    const crossesYear = addDaysToDate(businessDate, boundary).startsWith('01/01/');
    const days = Math.max(COMPARED_DAYS, boundary + 5);
    // The Quick Access grid shows about 31 days from the business date
    test.skip(days > 30, `The next month boundary (${addDaysToDate(businessDate, boundary)}) is too far from the business date ${businessDate} to be in the grid`);
    test.info().annotations.push({
      type: 'boundary',
      description: `${addDaysToDate(businessDate, boundary - 1)} → ${addDaysToDate(businessDate, boundary)} (${crossesYear ? 'month and year end' : 'month end; the year end is not within the grid for this business date'})`,
    });
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group inside the next month (${addDaysToDate(businessDate, boundary)} → ${addDaysToDate(businessDate, boundary + 3)}) and block ${BLOCK_ROOMS} rooms`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-009', boundary, boundary + 3, BLOCK_ROOMS, days);
      expect(flow.businessDate, 'Business date did not change meanwhile').toBe(businessDate);
    });

    await test.step('Step 2: Move the arrival to the last day of the current month, so the stay crosses the boundary', async () => {
      await changeDates(groupPage, flow, boundary - 1, boundary + 3);
      noteNewNightsNotBlockedAutomatically(flow, [boundary - 1]);
      await blockAllNights(groupPage, flow);
    });

    await test.step('Step 3: Verify every day on both sides of the boundary', async () => {
      const expected = Array(days).fill(0);
      for (const column of nightColumns(boundary - 1, boundary + 3)) expected[column] = BLOCK_ROOMS;
      expect(flow.held).toEqual(expected);
      await verifyAvailability(groupPage, flow, 'GD-009 Stay crossing the month boundary');
    });

    await test.step('Step 4: Shorten the stay to one night on each side of the boundary: the later nights are restored', async () => {
      await changeDates(groupPage, flow, boundary - 1, boundary + 1);
      const expected = Array(days).fill(0);
      expected[boundary - 1] = BLOCK_ROOMS;
      expected[boundary] = BLOCK_ROOMS;
      expect(flow.held).toEqual(expected);
      await verifyAvailability(groupPage, flow, 'GD-009 After shortening across the boundary');
    });

    await page.screenshot({ path: 'screenshots/GD-009.png', fullPage: true });

    await test.step('Step 5: Cancel the group: availability back on the baseline', async () => {
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-009 After cancelling the group');
    });
  });

  test('GD-010: Cancel group after date change', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a group BD+1 → BD+4 and block ${BLOCK_ROOMS} rooms per night`, async () => {
      flow = await createBlockedGroup(groupPage, 'GD-010', 1, 4);
    });

    await test.step('Step 2: Move the group to BD+3 → BD+6 and block all nights', async () => {
      await changeDates(groupPage, flow, 3, 6);
      await blockAllNights(groupPage, flow);
      expect(flow.held.slice(0, 7)).toEqual([0, 0, 0, BLOCK_ROOMS, BLOCK_ROOMS, BLOCK_ROOMS, 0]);
      await verifyAvailability(groupPage, flow, 'GD-010 After the date change');
    });

    await test.step('Step 3: Cancel Group is refused while the block exists', async () => {
      await groupPage.groups.openGroup(flow.groupId);
      const refused = await groupPage.cancellation.cancelGroup();
      expect(refused.cancelled).toBe(false);
      expect(refused.message).toMatch(/Cannot Cancel Group Because Group Block Exists.*\(7628\)/);
    });

    await test.step('Step 4: Release the block and cancel the group: only the current block is reversed', async () => {
      // Baseline on EVERY day: the current nights are released once, the nights of the old stay are not released again
      await cancelGroupAndVerifyBaseline(groupPage, flow, 'GD-010 After cancelling the group');
      expect(await groupPage.cancellation.getGroupStatus()).toBe('CANCELLED');
    });

    await page.screenshot({ path: 'screenshots/GD-010.png', fullPage: true });
  });
});
