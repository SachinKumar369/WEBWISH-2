import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { addDaysToDate, buildFutureStay, FutureBookingResult } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { GroupDropdownChoices } from '../../src/pages/Availability/GroupBlockRoomingListPage';
import { GroupCancellationPage } from '../../src/pages/Availability/GroupCancellationPage';
import { MultiNightReservationPage } from '../../src/pages/Availability/MultiNightReservationPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Grid columns compared (0 = business date). Later days are left to other QC users. */
const COMPARED_DAYS = 9;
/** Default group stay: BD+1 → BD+4, i.e. 3 block nights. */
const ARRIVAL_OFFSET = 1;
const DEPARTURE_OFFSET = 4;
/** GC-001 / GC-003: rooms in the block. GC-003: rooms picked up through the rooming list. */
const BIG_BLOCK_ROOMS = 10;
const PICKED_UP_ROOMS = 4;
/** GC-004: nights of the long group. */
const LONG_GROUP_NIGHTS = 5;
/** Free rooms a room type must keep on every compared day after the block. */
const HEADROOM_AFTER_BLOCK = 3;
/** New Group dropdown values that exist on WEBMI (verified 2026-11-10). */
const GROUP_CHOICES: GroupDropdownChoices = {
  rateCode: 'Rack Rate',
  marketSegment: 'Celebration',
  businessSource: 'Others',
  domicile: 'India',
};
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const BLOCK_DELETED_MESSAGE = 'Data Deleted Successfully.';
const ROOMING_LIST_MESSAGE = 'Guest(s) reservation successfull.'; // the app's own spelling
const BLOCK_EXISTS_MESSAGE = /Cannot Cancel Group Because Group Block Exists.*\(7628\)/;

// Always run this suite in a headed, maximized window (ignores HEADED / MAXIMIZE_BROWSER)
test.use({ headless: false, viewport: null, launchOptions: { args: ['--start-maximized'] } });

// ── Shared LIVE browser session (the app rejects deep links / storageState restore) ───────────────────────
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;
let loggedIn = false;

/** One group and the availability it started from. */
interface GroupFlow {
  label: string;
  businessDate: string;
  /** Availability per room type and grid column (column 0 = business date) before the group existed. */
  baseline: Map<string, number[]>;
  baselineTotal: number[];
  groupName: string;
  groupId: string;
  confirmationNo: string;
  arrivalOffset: number;
  departureOffset: number;
  /** Rooms blocked per room type. */
  blocks: Map<string, number>;
  /** Member reservations still active. */
  members: number;
  cancelled: boolean;
}
/** Every group of the run, for the cleanup and the final log. */
const flows: GroupFlow[] = [];
/** GC-008: the individual reservation that must survive the group cancellation. */
let otherReservation: FutureBookingResult | null = null;
let otherReservationCancelled = false;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page; groupPage: GroupCancellationPage }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // viewport: null → the page takes the size of the maximized window
    sharedContext = await browser.newContext({ viewport: null });
    sharedPage = await sharedContext.newPage();
    loggedIn = false;
    logger.info('Created shared browser session for the group cancellation tests');
  }
  if (!loggedIn) {
    const user = getUserByIndexFromExcel(1);
    const property = getPropertyByIndexFromExcel(3);
    expect(user, 'User at index 1 must exist in test-data/users.xlsx').toBeDefined();
    expect(property, 'Property at index 3 must exist in test-data/properties.xlsx').toBeDefined();
    await new LoginPage(sharedPage, sharedContext).loginWithPropertySelection(user!.username, user!.password, property!.index);
    loggedIn = true;
  }
  return { context: sharedContext, page: sharedPage, groupPage: new GroupCancellationPage(sharedPage, sharedContext) };
}

/** Columns of the group's nights (the departure day is not a night). */
function nightColumns(arrivalOffset: number, departureOffset: number): number[] {
  return Array.from({ length: departureOffset - arrivalOffset }, (_, i) => arrivalOffset + i);
}

/** Rooms held per grid column: `rooms` on `columns`, 0 elsewhere. */
function heldOn(columns: number[], rooms: number): number[] {
  return Array.from({ length: COMPARED_DAYS }, (_, column) => (columns.includes(column) ? rooms : 0));
}

const NOTHING_HELD = heldOn([], 0);

/**
 * Capture the availability baseline, choose `roomTypeCount` room types that can give up `roomsNeeded` rooms on every
 * compared day, and create the group (No-Block).
 */
async function createGroup(
  groupPage: GroupCancellationPage,
  label: string,
  roomTypeCount: number,
  roomsNeeded: number,
  arrivalOffset = ARRIVAL_OFFSET,
  departureOffset = DEPARTURE_OFFSET
): Promise<{ flow: GroupFlow; roomTypes: string[] }> {
  const grid = await groupPage.future.captureAvailability();
  expect(grid.totalAvailable.length, 'Grid must cover every compared day').toBeGreaterThanOrEqual(COMPARED_DAYS);
  expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

  // Most headroom first, so other users' bookings during the run can't sell the type out
  const minFree = (rooms: number[]) => Math.min(...rooms.slice(0, COMPARED_DAYS));
  const candidates = grid.roomTypes
    .filter(r => minFree(r.availableRooms) >= roomsNeeded + HEADROOM_AFTER_BLOCK)
    .sort((a, b) => minFree(b.availableRooms) - minFree(a.availableRooms));
  expect(candidates.length, `${roomTypeCount} room type(s) with ≥ ${roomsNeeded + HEADROOM_AFTER_BLOCK} rooms free on every compared day`).toBeGreaterThanOrEqual(roomTypeCount);

  const flow: GroupFlow = {
    label,
    businessDate: grid.businessDate,
    baseline: new Map(grid.roomTypes.map(r => [r.roomType, r.availableRooms.slice(0, COMPARED_DAYS)])),
    baselineTotal: grid.totalAvailable.slice(0, COMPARED_DAYS),
    groupName: `GRPCXL_${Date.now()}`,
    groupId: '',
    confirmationNo: '',
    arrivalOffset,
    departureOffset,
    blocks: new Map(),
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
  logger.info(
    `${label}: group ${flow.groupId} "${flow.groupName}" ${addDaysToDate(flow.businessDate, arrivalOffset)} → ` +
      `${addDaysToDate(flow.businessDate, departureOffset)} (business date ${flow.businessDate})`
  );
  return { flow, roomTypes: candidates.slice(0, roomTypeCount).map(r => r.roomType) };
}

/** Block `rooms` × `roomType` for every night of the open group's stay and remember the confirmation number. */
async function addBlock(groupPage: GroupCancellationPage, flow: GroupFlow, roomType: string, rooms: number): Promise<void> {
  await groupPage.groups.openGroup(flow.groupId);
  const block = await groupPage.groups.addGroupBlock(roomType, rooms);
  expect(block.message).toBe(SUCCESS_MESSAGE);
  expect(block.nights.map(n => n.date), 'Block nights = group arrival … day before departure').toEqual(
    nightColumns(flow.arrivalOffset, flow.departureOffset).map(c => addDaysToDate(flow.businessDate, c))
  );
  flow.blocks.set(roomType, rooms);
  const header = await groupPage.groups.getGroupHeader();
  expect(header.confirmationNo).toMatch(/^\d+$/);
  expect.soft(header.status).toBe('CONFIRMED');
  flow.confirmationNo = header.confirmationNo;
}

/**
 * Re-capture the grid and assert every room type in `held` equals baseline − held[column], every other room type equals
 * its baseline, and Total Available equals baseline − the sum of `held`, on each compared day.
 */
async function verifyAvailability(groupPage: GroupCancellationPage, flow: GroupFlow, label: string, held: Map<string, number[]>): Promise<void> {
  const grid = await groupPage.future.captureAvailability();
  const checks: { name: string; expected: number[]; actual: number[] }[] = [];
  const totalHeld = Array.from({ length: COMPARED_DAYS }, (_, i) => [...held.values()].reduce((sum, rooms) => sum + rooms[i], 0));

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label} (business date ${grid.businessDate}, baseline of ${flow.businessDate})`);
  for (const [roomType, base] of flow.baseline) {
    const row = grid.roomTypes.find(r => r.roomType === roomType);
    expect(row, `Room type "${roomType}" should be present in the availability grid`).toBeDefined();
    const rooms = held.get(roomType) ?? NOTHING_HELD;
    const expected = base.map((v, i) => v - rooms[i]);
    const actual = row!.availableRooms.slice(0, COMPARED_DAYS);
    if (held.has(roomType)) {
      for (let i = 0; i < COMPARED_DAYS; i++) {
        logger.info(`  ${roomType.padEnd(24)} day ${i} (${grid.headerDays[i]}) held ${rooms[i]}: base ${base[i]} → expected ${expected[i]}, actual ${actual[i]}`);
      }
    }
    checks.push({ name: `${roomType} availability per day`, expected, actual });
  }
  const expectedTotal = flow.baselineTotal.map((v, i) => v - totalHeld[i]);
  const actualTotal = grid.totalAvailable.slice(0, COMPARED_DAYS);
  logger.info(`  Total Available: held [${totalHeld.join(', ')}], expected [${expectedTotal.join(', ')}], actual [${actualTotal.join(', ')}]`);
  logger.info('═══════════════════════════════════════════════');
  checks.push({ name: 'Total Available per day', expected: expectedTotal, actual: actualTotal });

  for (const check of checks) expect(check.actual, `${label}: ${check.name}`).toEqual(check.expected);
}

/** The blocks of `flow` as held rooms per room type on the group's nights. */
function blocksHeld(flow: GroupFlow): Map<string, number[]> {
  const columns = nightColumns(flow.arrivalOffset, flow.departureOffset);
  return new Map([...flow.blocks].map(([roomType, rooms]) => [roomType, heldOn(columns, rooms)]));
}

/** Delete every block of the open group and assert each delete released it completely. */
async function deleteBlocks(groupPage: GroupCancellationPage, flow: GroupFlow): Promise<void> {
  await groupPage.groups.openGroup(flow.groupId);
  for (const roomType of [...flow.blocks.keys()]) {
    const result = await groupPage.deleteGroupBlock(roomType);
    expect(result.question, 'The app asks before deleting').toContain('Do you want to delete the selected record?');
    expect(result.httpStatus).toBe(200);
    expect(result.message).toBe(BLOCK_DELETED_MESSAGE);
    expect(result.panelRemains, `Block "${roomType}" is gone from the group`).toBe(false);
    flow.blocks.delete(roomType);
  }
  expect(await groupPage.getBlockedRoomTypes(), 'No block left on the group').toEqual([]);
}

/** Cancel the open group and assert it is CANCELLED. */
async function cancelGroup(groupPage: GroupCancellationPage, flow: GroupFlow): Promise<void> {
  await groupPage.groups.openGroup(flow.groupId);
  const result = await groupPage.cancelGroup();
  expect(result.cancelled, `Cancel Group answered: "${result.message}"`).toBe(true);
  expect(result.message).toBe(SUCCESS_MESSAGE);
  expect(result.status).toBe('CANCELLED');
  flow.cancelled = true;
}

test.afterAll(async () => {
  // Hooks get the 30 s default timeout; cleaning up a group takes longer
  test.setTimeout(20 * 60 * 1000);
  if (sharedPage && !sharedPage.isClosed()) {
    const groupPage = new GroupCancellationPage(sharedPage, sharedContext!);
    for (const flow of flows.filter(f => f.groupId && !f.cancelled)) {
      // A failed run must not leave rooms blocked on QC
      logger.warn(`Cleanup: releasing and cancelling group ${flow.groupId} "${flow.groupName}" left by a failed test (${flow.label})`);
      await groupPage
        .releaseAndCancelGroup(flow.groupId, flow.confirmationNo, flow.members)
        .then(r => logger.info(`Cleanup of group ${flow.groupId}: ${r.status} (${r.message})`))
        .catch(e => logger.error(`Cleanup of group ${flow.groupId} failed: ${(e as Error).message}`));
    }
    if (otherReservation && !otherReservationCancelled) {
      logger.warn(`Cleanup: cancelling reservation ${otherReservation.confirmationNo} left by a failed test`);
      await groupPage.reservations
        .cancelReservation(otherReservation.confirmationNo, 1)
        .catch(e => logger.error(`Cleanup cancel failed: ${(e as Error).message}`));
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
 * Group cancellation and availability. On this app a group can only be cancelled once it holds no block
 * ("Cannot Cancel Group Because Group Block Exists (7628)"), so "cancel the group" means: cancel its member
 * reservations (if any) → delete its blocks → More → Cancel Group. Each test creates its own group and is independent.
 *
 * GC-001  cancel a complete 10-room group block: refused while the block exists; block deleted → rooms back; group cancelled
 * GC-002  cancel a group with no pick-up: the whole block is released
 * GC-003  block 10, pick up 4, cancel: deleting the block releases the 6 free rooms, the 4 picked-up rooms are released
 *         only after their reservations are cancelled and the block is deleted again
 * GC-004  cancel a group across 5 nights: every one of the 5 nights is released
 * GC-005  cancel a group with blocks on two room types: both room types are released
 * GC-006  cancel an already cancelled group: not offered, nothing changes
 * GC-007  cancel a group after its dates were changed: only the nights of the new stay were held, all are released
 * GC-008  cancel a group while another (individual) reservation exists: only the group's rooms are released
 *
 * The cancelled groups stay on QC as CANCELLED (a group cannot be deleted); they hold no rooms.
 */
test.describe('Availability - Group cancellation', () => {
  test(`GC-001: Cancel a complete ${BIG_BLOCK_ROOMS}-room group block`, async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;
    let roomType = '';

    await test.step(`Step 1: Create a group and block ${BIG_BLOCK_ROOMS} rooms for every night`, async () => {
      const created = await createGroup(groupPage, 'GC-001', 1, BIG_BLOCK_ROOMS);
      flow = created.flow;
      roomType = created.roomTypes[0];
      await addBlock(groupPage, flow, roomType, BIG_BLOCK_ROOMS);
      await verifyAvailability(groupPage, flow, `GC-001 After blocking ${BIG_BLOCK_ROOMS} × ${roomType}`, blocksHeld(flow));
    });

    await test.step('Step 2: Cancel Group while the block exists is refused and changes nothing', async () => {
      await groupPage.groups.openGroup(flow.groupId);
      const refused = await groupPage.cancelGroup();
      expect(refused.cancelled, 'A group with a block cannot be cancelled').toBe(false);
      expect(refused.httpStatus).toBe(400);
      expect(refused.message).toMatch(BLOCK_EXISTS_MESSAGE);
      expect(refused.status).toBe('CONFIRMED');
      await verifyAvailability(groupPage, flow, 'GC-001 After the refused cancellation', blocksHeld(flow));
    });

    await test.step(`Step 3: Delete the block: all ${BIG_BLOCK_ROOMS} rooms are back in availability`, async () => {
      await deleteBlocks(groupPage, flow);
      await verifyAvailability(groupPage, flow, 'GC-001 After deleting the block', new Map());
    });

    await test.step('Step 4: Cancel the group: CANCELLED, availability on the baseline', async () => {
      await cancelGroup(groupPage, flow);
      await verifyAvailability(groupPage, flow, 'GC-001 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-001.png', fullPage: true });
  });

  test('GC-002: Cancel a group with no pickup', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const ROOMS = 3;
    let flow!: GroupFlow;
    let roomType = '';

    await test.step(`Step 1: Create a group and block ${ROOMS} rooms; nothing is picked up`, async () => {
      const created = await createGroup(groupPage, 'GC-002', 1, ROOMS);
      flow = created.flow;
      roomType = created.roomTypes[0];
      await addBlock(groupPage, flow, roomType, ROOMS);
      const nights = await groupPage.groups.getBlockNights(roomType);
      expect(nights.map(n => n.rooms)).toEqual(nights.map(() => ROOMS));
      expect(nights.map(n => n.pickedUp), 'No room picked up').toEqual(nights.map(() => 0));
      await verifyAvailability(groupPage, flow, `GC-002 After blocking ${ROOMS} × ${roomType}`, blocksHeld(flow));
    });

    await test.step('Step 2: Release the block and cancel the group', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
    });

    await test.step('Step 3: Verify every blocked room is back in availability', async () => {
      await verifyAvailability(groupPage, flow, 'GC-002 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-002.png', fullPage: true });
  });

  test(`GC-003: Group block ${BIG_BLOCK_ROOMS}, pickup ${PICKED_UP_ROOMS}, cancel the group`, async ({ browser }) => {
    test.setTimeout(40 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const columns = nightColumns(ARRIVAL_OFFSET, DEPARTURE_OFFSET);
    let flow!: GroupFlow;
    let roomType = '';

    await test.step(`Step 1: Create a group and block ${BIG_BLOCK_ROOMS} rooms`, async () => {
      const created = await createGroup(groupPage, 'GC-003', 1, BIG_BLOCK_ROOMS);
      flow = created.flow;
      roomType = created.roomTypes[0];
      await addBlock(groupPage, flow, roomType, BIG_BLOCK_ROOMS);
    });

    await test.step(`Step 2: Pick up ${PICKED_UP_ROOMS} rooms through the rooming list: availability stays at −${BIG_BLOCK_ROOMS}`, async () => {
      for (let i = 1; i <= PICKED_UP_ROOMS; i++) {
        await groupPage.groups.openGroup(flow.groupId);
        const { message, reservation } = await groupPage.groups.createRoomingListReservation(roomType, `GCM${i}x${String(Date.now()).slice(-6)}`, 'Group');
        expect(message).toBe(ROOMING_LIST_MESSAGE);
        expect(reservation.reservationId).toMatch(/^\d{12}$/);
        flow.members = i;
      }
      const nights = await groupPage.groups.getBlockNights(roomType);
      expect(nights.map(n => n.pickedUp), `${PICKED_UP_ROOMS} rooms picked up on every night`).toEqual(nights.map(() => PICKED_UP_ROOMS));
      await verifyAvailability(groupPage, flow, 'GC-003 After the pick-up', blocksHeld(flow));
    });

    await test.step(`Step 3: Delete the block: the ${BIG_BLOCK_ROOMS - PICKED_UP_ROOMS} rooms not picked up are released, the picked-up rooms stay`, async () => {
      await groupPage.groups.openGroup(flow.groupId);
      const result = await groupPage.deleteGroupBlock(roomType);
      expect(result.message).toBe(BLOCK_DELETED_MESSAGE);
      expect(result.panelRemains, 'The block keeps the picked-up rooms').toBe(true);
      flow.blocks.set(roomType, PICKED_UP_ROOMS);
      const nights = await groupPage.groups.getBlockNights(roomType);
      expect(nights.map(n => n.rooms), 'Block reduced to the picked-up rooms').toEqual(nights.map(() => PICKED_UP_ROOMS));
      await verifyAvailability(groupPage, flow, 'GC-003 After deleting the block with pick-ups', new Map([[roomType, heldOn(columns, PICKED_UP_ROOMS)]]));
    });

    await test.step('Step 4: Cancel Group is still refused while the picked-up rooms are blocked', async () => {
      await groupPage.groups.openGroup(flow.groupId);
      const refused = await groupPage.cancelGroup();
      expect(refused.cancelled).toBe(false);
      expect(refused.message).toMatch(BLOCK_EXISTS_MESSAGE);
    });

    await test.step(`Step 5: Cancel the ${PICKED_UP_ROOMS} member reservations: their rooms return to the block, availability unchanged`, async () => {
      const result = await groupPage.cancelGroupMembers(flow.confirmationNo, PICKED_UP_ROOMS);
      expect(result.staysCancelled).toBe(PICKED_UP_ROOMS);
      expect(result.statuses.map(s => s.status)).toEqual(Array(PICKED_UP_ROOMS).fill('CANCELLED'));
      flow.members = 0;
      await verifyAvailability(groupPage, flow, 'GC-003 After cancelling the members', new Map([[roomType, heldOn(columns, PICKED_UP_ROOMS)]]));
    });

    await test.step('Step 6: Delete the block again and cancel the group: everything is released', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
      await verifyAvailability(groupPage, flow, 'GC-003 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-003.png', fullPage: true });
  });

  test(`GC-004: Cancel a group across ${LONG_GROUP_NIGHTS} nights`, async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const ROOMS = 2;
    const departureOffset = ARRIVAL_OFFSET + LONG_GROUP_NIGHTS;
    let flow!: GroupFlow;

    await test.step(`Step 1: Create a ${LONG_GROUP_NIGHTS}-night group and block ${ROOMS} rooms per night`, async () => {
      const created = await createGroup(groupPage, 'GC-004', 1, ROOMS, ARRIVAL_OFFSET, departureOffset);
      flow = created.flow;
      await addBlock(groupPage, flow, created.roomTypes[0], ROOMS);
      expect(nightColumns(ARRIVAL_OFFSET, departureOffset)).toHaveLength(LONG_GROUP_NIGHTS);
      await verifyAvailability(groupPage, flow, `GC-004 After blocking ${LONG_GROUP_NIGHTS} nights`, blocksHeld(flow));
    });

    await test.step('Step 2: Release the block and cancel the group', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
    });

    await test.step(`Step 3: Verify all ${LONG_GROUP_NIGHTS} nights are released`, async () => {
      await verifyAvailability(groupPage, flow, 'GC-004 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-004.png', fullPage: true });
  });

  test('GC-005: Cancel a group with multiple room types', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const ROOMS = 2;
    let flow!: GroupFlow;
    let roomTypes: string[] = [];

    await test.step(`Step 1: Create a group and block ${ROOMS} rooms on two room types`, async () => {
      const created = await createGroup(groupPage, 'GC-005', 2, ROOMS);
      flow = created.flow;
      roomTypes = created.roomTypes;
      for (const roomType of roomTypes) await addBlock(groupPage, flow, roomType, ROOMS);
      expect((await groupPage.getBlockedRoomTypes()).sort()).toEqual([...roomTypes].sort());
      await verifyAvailability(groupPage, flow, `GC-005 After blocking ${roomTypes.join(' + ')}`, blocksHeld(flow));
    });

    await test.step('Step 2: Release both blocks and cancel the group', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
    });

    await test.step('Step 3: Verify both room types and Total Available are back on the baseline', async () => {
      await verifyAvailability(groupPage, flow, 'GC-005 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-005.png', fullPage: true });
  });

  test('GC-006: Cancel an already cancelled group is not possible', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    let flow!: GroupFlow;

    await test.step('Step 1: Create a group with a block, release it and cancel the group', async () => {
      const created = await createGroup(groupPage, 'GC-006', 1, 1);
      flow = created.flow;
      await addBlock(groupPage, flow, created.roomTypes[0], 1);
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
    });

    await test.step('Step 2: The cancelled group no longer offers Cancel Group', async () => {
      await groupPage.refreshGroupDetails();
      expect(await groupPage.getGroupStatus()).toBe('CANCELLED');
      const items = await groupPage.getMoreMenuItems();
      expect(items, 'More menu of a cancelled group').not.toContain('Cancel Group');
      expect(items).toContain('View Cashiering');
    });

    await test.step('Step 3: Trying to cancel it again does nothing', async () => {
      const again = await groupPage.cancelGroup();
      expect(again.cancelled).toBe(false);
      expect(again.httpStatus, 'No cancel request is sent').toBe(0);
      expect(again.status).toBe('CANCELLED');
    });

    await test.step('Step 4: Verify availability is still on the baseline', async () => {
      await verifyAvailability(groupPage, flow, 'GC-006 After trying to cancel the cancelled group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-006.png', fullPage: true });
  });

  test('GC-007: Cancel a group after its dates were changed', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, groupPage } = await getSharedSession(browser);
    const ROOMS = 3;
    /** New stay: one day later on both ends (BD+2 → BD+5). */
    const NEW_ARRIVAL_OFFSET = ARRIVAL_OFFSET + 1;
    const NEW_DEPARTURE_OFFSET = DEPARTURE_OFFSET + 1;
    let flow!: GroupFlow;
    let roomType = '';

    await test.step(`Step 1: Create a group BD+${ARRIVAL_OFFSET} → BD+${DEPARTURE_OFFSET} and block ${ROOMS} rooms`, async () => {
      const created = await createGroup(groupPage, 'GC-007', 1, ROOMS);
      flow = created.flow;
      roomType = created.roomTypes[0];
      await addBlock(groupPage, flow, roomType, ROOMS);
      await verifyAvailability(groupPage, flow, 'GC-007 After the block', blocksHeld(flow));
    });

    let heldAfterChange!: Map<string, number[]>;
    await test.step(`Step 2: Move the group to BD+${NEW_ARRIVAL_OFFSET} → BD+${NEW_DEPARTURE_OFFSET}`, async () => {
      await groupPage.groups.openGroup(flow.groupId);
      const newArrival = addDaysToDate(flow.businessDate, NEW_ARRIVAL_OFFSET);
      const newDeparture = addDaysToDate(flow.businessDate, NEW_DEPARTURE_OFFSET);
      expect(await groupPage.groups.changeGroupDates(newArrival, newDeparture)).toBe(SUCCESS_MESSAGE);
      expect(await groupPage.groups.getGroupDates()).toEqual({ arrivalDate: newArrival, departureDate: newDeparture });
      flow.arrivalOffset = NEW_ARRIVAL_OFFSET;
      flow.departureOffset = NEW_DEPARTURE_OFFSET;

      // The block follows the new stay: nights kept from the old stay hold their rooms, the new night is added with 0 rooms
      const nights = await groupPage.groups.getBlockNights(roomType);
      const newColumns = nightColumns(NEW_ARRIVAL_OFFSET, NEW_DEPARTURE_OFFSET);
      expect(nights.map(n => n.date), 'Block nights = the new stay').toEqual(newColumns.map(c => addDaysToDate(flow.businessDate, c)));
      const oldColumns = nightColumns(ARRIVAL_OFFSET, DEPARTURE_OFFSET);
      expect(nights.map(n => n.rooms), 'Kept nights hold the rooms, the added night has none').toEqual(newColumns.map(c => (oldColumns.includes(c) ? ROOMS : 0)));

      heldAfterChange = new Map([[roomType, Array.from({ length: COMPARED_DAYS }, (_, c) => (newColumns.includes(c) && oldColumns.includes(c) ? ROOMS : 0))]]);
    });

    await test.step('Step 3: Verify the night that left the stay is released and the kept nights are still blocked', async () => {
      await verifyAvailability(groupPage, flow, 'GC-007 After the date change', heldAfterChange);
    });

    await test.step('Step 4: Release the block and cancel the group: every night is released', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
      await verifyAvailability(groupPage, flow, 'GC-007 After cancelling the group', new Map());
    });

    await page.screenshot({ path: 'screenshots/GC-007.png', fullPage: true });
  });

  test('GC-008: Cancel a group while other reservations exist', async ({ browser }) => {
    test.setTimeout(30 * 60 * 1000);
    const { context, page, groupPage } = await getSharedSession(browser);
    const stayPage = new MultiNightReservationPage(page, context);
    const ROOMS = 2;
    /** The individual reservation: BD+1 → BD+3 (2 nights), inside the group's nights. */
    const OTHER_NIGHTS = 2;
    const otherColumns = nightColumns(ARRIVAL_OFFSET, ARRIVAL_OFFSET + OTHER_NIGHTS);
    let flow!: GroupFlow;
    let roomType = '';
    const heldWith = (groupRooms: number, otherActive: boolean) =>
      new Map([
        [
          roomType,
          Array.from(
            { length: COMPARED_DAYS },
            (_, c) => (nightColumns(ARRIVAL_OFFSET, DEPARTURE_OFFSET).includes(c) ? groupRooms : 0) + (otherActive && otherColumns.includes(c) ? 1 : 0)
          ),
        ],
      ]);

    await test.step(`Step 1: Create a group and block ${ROOMS} rooms`, async () => {
      const created = await createGroup(groupPage, 'GC-008', 1, ROOMS + 1);
      flow = created.flow;
      roomType = created.roomTypes[0];
      await addBlock(groupPage, flow, roomType, ROOMS);
    });

    await test.step('Step 2: Book an individual reservation of the same room type on the same nights', async () => {
      const stay = buildFutureStay(flow.businessDate, ARRIVAL_OFFSET, OTHER_NIGHTS);
      otherReservation = await stayPage.bookMultiNightStay(roomType, `GCOther${String(Date.now()).slice(-7)}`, 1, stay);
      otherReservationCancelled = false;
      await verifyAvailability(groupPage, flow, 'GC-008 Group block + individual reservation', heldWith(ROOMS, true));
    });

    await test.step('Step 3: Release the block and cancel the group', async () => {
      await deleteBlocks(groupPage, flow);
      await cancelGroup(groupPage, flow);
    });

    await test.step('Step 4: Verify only the group rooms are released; the individual reservation still holds its room', async () => {
      await verifyAvailability(groupPage, flow, 'GC-008 After cancelling the group', heldWith(0, true));
      const stays = await stayPage.getStayDetails(otherReservation!.confirmationNo, 1);
      expect(stays[0].status, 'The other reservation is untouched').toBe('CONFIRMED');
    });

    await page.screenshot({ path: 'screenshots/GC-008.png', fullPage: true });

    await test.step('Step 5: Cancel the individual reservation: availability is back on the baseline', async () => {
      const result = await groupPage.reservations.cancelReservation(otherReservation!.confirmationNo, 1);
      expect(result.statuses.map(s => s.status)).toEqual(['CANCELLED']);
      otherReservationCancelled = true;
      await verifyAvailability(groupPage, flow, 'GC-008 After cancelling the individual reservation', new Map());
    });
  });
});
