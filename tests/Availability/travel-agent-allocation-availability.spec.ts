import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { PageFactory } from '../../src/core/PageFactory';
import { LoginPage } from '../../src/pages/LoginPage';
import { addDaysToDate, buildFutureStay } from '../../src/pages/Availability/FutureReservationAvailabilityPage';
import { AgentBookingResult, TravelAgentAllocationPage } from '../../src/pages/Availability/TravelAgentAllocationPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

/** Grid columns compared (0 = business date). The allocations use columns 1…4; later days are left to other QC users. */
const COMPARED_DAYS = 6;
/** First and last grid column of the default allocation (business date + 1 … + 3, both inclusive). */
const FROM_COLUMN = 1;
const TO_COLUMN = 3;
/** Free rooms the chosen room type must have on every compared day. */
const MIN_FREE_ROOMS = 25;
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const DELETED_MESSAGE = 'Data Deleted Successfully.';
const BELOW_PICKUP_MESSAGE = /Blocked cannot be less than Picked Up.*\(7634\)/;

// ── Shared LIVE browser session (the app rejects deep links / storageState restore) ───────────────────────
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;
let loggedIn = false;

/** One test's agent, the availability it started from and what it created. */
interface AllocationFlow {
  label: string;
  agentCode: string;
  agentName: string;
  businessDate: string;
  roomType: string;
  /** Availability per room type and grid column (column 0 = business date) before anything was allocated. */
  baseline: Map<string, number[]>;
  baselineTotal: number[];
  /** Reservations booked for the agent that are still active. */
  reservations: { confirmationNo: string; stays: number }[];
  /** True once the reservations are cancelled and the allotments hold no rooms. */
  released: boolean;
}
/** Every flow of the run, for the cleanup and the final log. */
const flows: AllocationFlow[] = [];

async function getSharedSession(browser: Browser): Promise<{ page: Page; agentPage: TravelAgentAllocationPage }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    // Headless ignores --start-maximized and would render the narrow layout
    const headed = process.env.HEADED !== 'false';
    sharedContext = await browser.newContext({ viewport: headed ? null : { width: 1920, height: 1080 } });
    sharedPage = await sharedContext.newPage();
    loggedIn = false;
    logger.info('Created shared browser session for the travel agent allocation tests');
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
  return { page: sharedPage, agentPage: PageFactory.create(sharedPage, sharedContext, TravelAgentAllocationPage) };
}

/** The date (DD/MM/YYYY) of grid column `column`. */
function dateOf(flow: AllocationFlow, column: number): string {
  return addDaysToDate(flow.businessDate, column);
}

/** Rooms held per compared grid column: `rooms` on `fromColumn` … `toColumn`, 0 elsewhere. */
function heldOn(fromColumn: number, toColumn: number, rooms: number): number[] {
  return Array.from({ length: COMPARED_DAYS }, (_, column) => (column >= fromColumn && column <= toColumn ? rooms : 0));
}

/**
 * Create a new travel agent, open it, capture the availability baseline and pick the room type with the most
 * free rooms on the compared days.
 */
async function startFlow(agentPage: TravelAgentAllocationPage, label: string): Promise<AllocationFlow> {
  // The Id field keeps 8 characters only (a longer code is cut off silently)
  const stamp = Date.now().toString().slice(-6);
  const agentCode = `TA${stamp}`;
  const agentName = `TAAlloc_${stamp}`;
  await agentPage.createAgent({ agentCode, agentName, legalName: `${agentName} Legal`, country: 'India' });

  const grid = await agentPage.future.captureAvailability();
  expect(grid.totalAvailable.length, 'Grid must cover every compared day').toBeGreaterThanOrEqual(COMPARED_DAYS);
  expect(grid.headerDays[0], 'Grid column 0 should be the business date').toBe(Number(grid.businessDate.split('/')[0]));

  const minFree = (available: number[]) => Math.min(...available.slice(0, COMPARED_DAYS));
  const candidate = [...grid.roomTypes].sort((a, b) => minFree(b.availableRooms) - minFree(a.availableRooms))[0];
  expect(minFree(candidate.availableRooms), `"${candidate.roomType}" must have ≥ ${MIN_FREE_ROOMS} rooms free on every compared day`).toBeGreaterThanOrEqual(
    MIN_FREE_ROOMS
  );

  const flow: AllocationFlow = {
    label,
    agentCode,
    agentName,
    businessDate: grid.businessDate,
    roomType: candidate.roomType,
    baseline: new Map(grid.roomTypes.map(r => [r.roomType, r.availableRooms.slice(0, COMPARED_DAYS)])),
    baselineTotal: grid.totalAvailable.slice(0, COMPARED_DAYS),
    reservations: [],
    released: false,
  };
  flows.push(flow);
  logger.info(`${label}: agent ${agentCode} "${agentName}", room type "${flow.roomType}", business date ${flow.businessDate}`);
  return flow;
}

/** Allocate `rooms` rooms to the flow's agent for grid columns `fromColumn` … `toColumn` and check the list row. */
async function allocate(agentPage: TravelAgentAllocationPage, flow: AllocationFlow, fromColumn: number, toColumn: number, rooms: number): Promise<void> {
  await agentPage.openAgent(flow.agentName);
  const result = await agentPage.addAllotment(dateOf(flow, fromColumn), dateOf(flow, toColumn), flow.roomType, rooms);
  expect(result.ok, `Allotment save answered: "${result.message}"`).toBe(true);
  expect(result.message).toBe(SUCCESS_MESSAGE);
  const row = (await agentPage.getAllotments()).find(r => r.dateFrom === dateOf(flow, fromColumn) && r.dateTo === dateOf(flow, toColumn));
  expect(row, 'The allotment is listed').toBeDefined();
  expect(row!.blocked).toBe(rooms);
}

/**
 * Re-capture the grid and compare, on each compared day: the flow's room type = baseline − held[column],
 * every other room type = its baseline, Total Available = baseline − held[column].
 * @param soft record a mismatch and carry on (used where the app is known to deviate, so the cleanup still runs)
 */
async function verifyAvailability(agentPage: TravelAgentAllocationPage, flow: AllocationFlow, label: string, held: number[], soft = false): Promise<void> {
  await agentPage.closeAllotments();
  const grid = await agentPage.future.captureAvailability();
  const check = soft ? expect.soft : expect;

  logger.info('═══════════════════════════════════════════════');
  logger.info(`${label}: ${flow.roomType}, rooms held per day [${held.join(', ')}] (business date ${grid.businessDate})`);
  const checks: { name: string; expected: number[]; actual: number[] }[] = [];
  for (const [roomType, base] of flow.baseline) {
    const row = grid.roomTypes.find(r => r.roomType === roomType);
    expect(row, `Room type "${roomType}" should be present in the availability grid`).toBeDefined();
    const isAllocatedType = roomType === flow.roomType;
    const expected = base.map((v, i) => v - (isAllocatedType ? held[i] : 0));
    const actual = row!.availableRooms.slice(0, COMPARED_DAYS);
    if (isAllocatedType) {
      for (let i = 0; i < COMPARED_DAYS; i++) {
        logger.info(`  day ${i} (${dateOf(flow, i)}) held ${held[i]}: base ${base[i]} → expected ${expected[i]}, actual ${actual[i]}`);
      }
    }
    checks.push({ name: `${roomType} availability per day`, expected, actual });
  }
  const expectedTotal = flow.baselineTotal.map((v, i) => v - held[i]);
  const actualTotal = grid.totalAvailable.slice(0, COMPARED_DAYS);
  logger.info(`  Total Available: expected [${expectedTotal.join(', ')}], actual [${actualTotal.join(', ')}]`);
  logger.info('═══════════════════════════════════════════════');
  checks.push({ name: 'Total Available per day', expected: expectedTotal, actual: actualTotal });

  for (const c of checks) check(c.actual, `${label}: ${c.name}`).toEqual(c.expected);
}

/** Book `rooms` room(s) of the flow's room type for the agent, arriving on grid column `arrivalColumn` for `nights`. */
async function bookForAgent(
  agentPage: TravelAgentAllocationPage,
  flow: AllocationFlow,
  rooms: number,
  arrivalColumn: number,
  nights: number,
  useAllotment = true
): Promise<AgentBookingResult> {
  const stay = buildFutureStay(flow.businessDate, arrivalColumn, nights);
  const booking = await agentPage.bookForAgent(flow.agentName, flow.roomType, rooms, stay, `TAG${Date.now().toString().slice(-7)}`, useAllotment);
  expect(booking.confirmationNo).toMatch(/^\d+$/);
  flow.reservations.push({ confirmationNo: booking.confirmationNo, stays: rooms });
  expect(booking.travelAgentId, 'The reservation is booked through the agent').toBe(flow.agentCode);
  return booking;
}

/** Picked Up per date (DD/MM/YYYY) of the allotment on grid columns `fromColumn` … `toColumn`. */
async function pickedUpPerDay(agentPage: TravelAgentAllocationPage, flow: AllocationFlow, fromColumn = FROM_COLUMN, toColumn = TO_COLUMN): Promise<number[]> {
  await agentPage.openAgent(flow.agentName);
  const usage = await agentPage.getAllotmentUsage(dateOf(flow, fromColumn), dateOf(flow, toColumn));
  expect(usage.map(u => u.date), 'Usage lists every day of the allotment').toEqual(
    Array.from({ length: toColumn - fromColumn + 1 }, (_, i) => dateOf(flow, fromColumn + i))
  );
  return usage.map(u => u.pickedUp);
}

/** Cancel the flow's active reservations. */
async function cancelReservations(agentPage: TravelAgentAllocationPage, flow: AllocationFlow): Promise<void> {
  await agentPage.closeAllotments(); // an open allotment dialog blocks the navigation
  for (const reservation of [...flow.reservations]) {
    const result = await agentPage.reservations.cancelReservation(reservation.confirmationNo, reservation.stays);
    expect(result.statuses.map(s => s.status), `Reservation ${reservation.confirmationNo} is cancelled`).toEqual(Array(reservation.stays).fill('CANCELLED'));
    flow.reservations = flow.reservations.filter(r => r !== reservation);
  }
}

/**
 * Leave nothing behind: cancel the agent's reservations, release every allotment (delete it, or lower Blocked to
 * the picked-up count when the app refuses the delete) and check availability is back on the baseline.
 */
async function releaseEverything(agentPage: TravelAgentAllocationPage, flow: AllocationFlow, label: string, soft = false): Promise<void> {
  await cancelReservations(agentPage, flow);
  await agentPage.openAgent(flow.agentName);
  for (const row of await agentPage.getAllotments()) {
    const result = await agentPage.releaseAllotment(row.dateFrom, row.dateTo);
    expect(result.ok, `Releasing allotment ${row.dateFrom} → ${row.dateTo} answered: "${result.message}"`).toBe(true);
  }
  flow.released = true;
  await verifyAvailability(agentPage, flow, label, heldOn(0, -1, 0), soft);
}

/** Record on the test where the app deviates from the expected result. */
function noteAppBehaviour(description: string): void {
  test.info().annotations.push({ type: 'app behaviour', description });
}

test.afterAll(async () => {
  // Hooks get the 30 s default timeout; cancelling reservations takes longer
  test.setTimeout(20 * 60 * 1000);
  if (sharedPage && !sharedPage.isClosed()) {
    const agentPage = PageFactory.create(sharedPage, sharedContext!, TravelAgentAllocationPage);
    for (const flow of flows.filter(f => !f.released)) {
      // A failed test must not leave rooms blocked on QC
      logger.warn(`Cleanup: releasing what ${flow.label} left for agent "${flow.agentName}"`);
      try {
        await agentPage.closeAllotments();
        for (const reservation of flow.reservations) {
          await agentPage.reservations.cancelReservation(reservation.confirmationNo, reservation.stays);
        }
        flow.reservations = [];
        await agentPage.openAgent(flow.agentName);
        for (const row of await agentPage.getAllotments()) await agentPage.releaseAllotment(row.dateFrom, row.dateTo);
        await agentPage.closeAllotments();
        flow.released = true;
      } catch (e) {
        logger.error(`Cleanup of ${flow.label} (agent "${flow.agentName}") failed: ${(e as Error).message}`);
      }
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true') {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
  }
  for (const flow of flows) {
    logger.info(`${flow.label}: agent ${flow.agentCode} "${flow.agentName}" ${flow.released ? 'holds no rooms' : 'NOT released'}`);
  }
  await sharedContext?.close();
  sharedContext = null;
  sharedPage = null;
  loggedIn = false;
});

/**
 * Travel agent allocation (allotment) and availability. Each test creates its own travel agent, allocates rooms of
 * one room type for business date + 1 … + 3, asserts the Quick Access availability grid per day, and releases
 * everything again (reservations cancelled, allotments deleted) so availability ends on the baseline.
 *
 * How the app treats an allotment (verified live on QC2 / WEBMI, 2026-11-11):
 *   - allocating N rooms lowers the room type and Total Available by N on every day Date From … Date To (inclusive);
 *   - a reservation booked through the agent with the allotment checkbox ticked is picked up from the allotment:
 *     the grid doesn't move on the stay nights, Picked Up rises in the allotment's Usage;
 *   - a booking for more rooms than the allotment has left is accepted and taken from general inventory;
 *   - the dates of an allotment can't be edited: it is deleted and added again for the new dates.
 *
 * TA-001  allocate 10 rooms: availability −10 on the allocated days
 * TA-002  allocate 5 more rooms (10 → 15): availability −5 more
 * TA-003  release 5 allocated rooms (10 → 5): availability +5
 * TA-004  the agent books within the allocation: the allocation is consumed (picked up), no further drop
 * TA-005  the agent's booking exceeds the allocation: general inventory is used
 * TA-006  cancel the agent's reservation: the room goes back to the allocation
 * TA-007  extend the agent's reservation: the additional night is picked up from the allocation
 * TA-008  shorten the agent's reservation: the removed night goes back to the allocation
 * TA-009  cancel (delete) the allocation: the unused rooms are released
 * TA-010  allocation for selected dates only: no other day and no other room type is affected
 * TA-011  change the allocation dates: the old dates are restored, the new dates are blocked
 * TA-012  reduce the allocation below the picked-up rooms: refused, nothing changes
 *
 * The agents stay on QC (an agent with history can't be removed); they hold no rooms after a test.
 */
test.describe('Availability - Travel agent allocation', () => {
  test.only('TA-001: Allocate 10 rooms to travel agent', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 10;
    let flow!: AllocationFlow;

    await test.step('Step 1: Create a travel agent and capture the availability baseline', async () => {
      flow = await startFlow(agentPage, 'TA-001');
    });

    await test.step(`Step 2: Allocate ${ROOMS} rooms for business date + 1 … + 3`, async () => {
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      expect((await pickedUpPerDay(agentPage, flow)), 'Nothing is picked up yet').toEqual([0, 0, 0]);
    });

    await test.step(`Step 3: Verify availability dropped by ${ROOMS} on the allocated days only`, async () => {
      await verifyAvailability(agentPage, flow, 'TA-001 After allocating 10 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS));
    });

    await page.screenshot({ path: 'screenshots/TA-001.png', fullPage: true });

    await test.step('Step 4: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-001 After releasing the allocation');
    });
  });

  test('TA-002: Allocate additional 5 rooms to travel agent', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 10;
    const ADDITIONAL = 5;
    let flow!: AllocationFlow;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms`, async () => {
      flow = await startFlow(agentPage, 'TA-002');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      await verifyAvailability(agentPage, flow, 'TA-002 After allocating 10 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS));
    });

    await test.step(`Step 2: Allocate ${ADDITIONAL} more rooms (Blocked ${ROOMS} → ${ROOMS + ADDITIONAL})`, async () => {
      await agentPage.openAgent(flow.agentName);
      const result = await agentPage.updateAllotmentBlocked(dateOf(flow, FROM_COLUMN), dateOf(flow, TO_COLUMN), ROOMS + ADDITIONAL);
      expect(result.ok, `Allotment update answered: "${result.message}"`).toBe(true);
      expect(result.message).toBe(SUCCESS_MESSAGE);
      expect((await agentPage.getAllotments()).map(r => r.blocked)).toEqual([ROOMS + ADDITIONAL]);
    });

    await test.step(`Step 3: Verify availability dropped by ${ADDITIONAL} more rooms`, async () => {
      await verifyAvailability(agentPage, flow, 'TA-002 After allocating 5 more rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS + ADDITIONAL));
    });

    await page.screenshot({ path: 'screenshots/TA-002.png', fullPage: true });

    await test.step('Step 4: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-002 After releasing the allocation');
    });
  });

  test('TA-003: Release 5 allocated rooms from travel agent', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 10;
    const RELEASED = 5;
    let flow!: AllocationFlow;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms`, async () => {
      flow = await startFlow(agentPage, 'TA-003');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      await verifyAvailability(agentPage, flow, 'TA-003 After allocating 10 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS));
    });

    await test.step(`Step 2: Release ${RELEASED} of the allocated rooms (Blocked ${ROOMS} → ${ROOMS - RELEASED})`, async () => {
      await agentPage.openAgent(flow.agentName);
      const result = await agentPage.updateAllotmentBlocked(dateOf(flow, FROM_COLUMN), dateOf(flow, TO_COLUMN), ROOMS - RELEASED);
      expect(result.ok, `Allotment update answered: "${result.message}"`).toBe(true);
      expect(result.message).toBe(SUCCESS_MESSAGE);
      expect((await agentPage.getAllotments()).map(r => r.blocked)).toEqual([ROOMS - RELEASED]);
    });

    await test.step(`Step 3: Verify availability rose by ${RELEASED}`, async () => {
      await verifyAvailability(agentPage, flow, 'TA-003 After releasing 5 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS - RELEASED));
    });

    await page.screenshot({ path: 'screenshots/TA-003.png', fullPage: true });

    await test.step('Step 4: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-003 After releasing the allocation');
    });
  });

  test('TA-004: Travel agent books within allocation', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    const BOOKED = 2;
    let flow!: AllocationFlow;
    let booking!: AgentBookingResult;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms`, async () => {
      flow = await startFlow(agentPage, 'TA-004');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      await verifyAvailability(agentPage, flow, 'TA-004 After allocating 5 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS));
    });

    await test.step(`Step 2: Book ${BOOKED} rooms for the agent from the allotment (1 night on business date + 1)`, async () => {
      booking = await bookForAgent(agentPage, flow, BOOKED, FROM_COLUMN, 1);
      expect(booking.allotmentId, 'The reservation draws on the agent allotment').toBe(flow.agentCode);
    });

    await test.step('Step 3: Verify the allocation is consumed: picked up on the stay night', async () => {
      const pickedUp = await pickedUpPerDay(agentPage, flow);
      expect(pickedUp[0], `Picked Up on the stay night ${dateOf(flow, FROM_COLUMN)}`).toBe(BOOKED);
      expect.soft(pickedUp.slice(1), `Nothing is picked up after the stay night (departure ${booking.stay.departureDate} is not a night)`).toEqual([0, 0]);
      if (pickedUp[1] !== 0) noteAppBehaviour(`TA-004: the app also counts the pick-up on the departure day ${booking.stay.departureDate} (Picked Up ${pickedUp[1]})`);
    });

    await test.step('Step 4: Verify availability did not drop again: the booked rooms come out of the allocation', async () => {
      await verifyAvailability(agentPage, flow, 'TA-004 After the agent booked within the allocation', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS), true);
    });

    await page.screenshot({ path: 'screenshots/TA-004.png', fullPage: true });

    await test.step('Step 5: Cancel the reservation and release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-004 After releasing everything', true);
    });
  });

  test('TA-005: Travel agent booking exceeds allocation', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 2;
    const BOOKED = 3;
    let flow!: AllocationFlow;
    let pickedUpOnStayNight = 0;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms`, async () => {
      flow = await startFlow(agentPage, 'TA-005');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
    });

    await test.step(`Step 2: Book ${BOOKED} rooms for the agent from the allotment (more than the ${ROOMS} allocated)`, async () => {
      const booking = await bookForAgent(agentPage, flow, BOOKED, FROM_COLUMN, 1);
      logger.info(`Booking of ${BOOKED} rooms against ${ROOMS} allocated: accepted as ${booking.confirmationNo}, allot_Id "${booking.allotmentId}"`);
      expect(booking.generalInventoryPrompt, 'The app asks "Room not available from Allotment. Allot from General?"').toBe(true);
    });

    await test.step('Step 3: Verify the allocation is never over-used', async () => {
      const pickedUp = await pickedUpPerDay(agentPage, flow);
      pickedUpOnStayNight = pickedUp[0];
      expect(pickedUpOnStayNight, 'Picked Up cannot exceed the allocated rooms').toBeLessThanOrEqual(ROOMS);
      noteAppBehaviour(
        `TA-005: ${BOOKED} rooms booked against ${ROOMS} allocated were accepted; ${pickedUpOnStayNight} picked up from the allocation, ` +
          `${BOOKED - pickedUpOnStayNight} taken from general inventory`
      );
    });

    await test.step('Step 4: Verify the rooms beyond the allocation came out of general inventory', async () => {
      const held = heldOn(FROM_COLUMN, TO_COLUMN, ROOMS);
      held[FROM_COLUMN] += BOOKED - pickedUpOnStayNight;
      await verifyAvailability(agentPage, flow, 'TA-005 After the booking that exceeds the allocation', held);
    });

    await page.screenshot({ path: 'screenshots/TA-005.png', fullPage: true });

    await test.step('Step 5: Cancel the reservation: only the allocation is still held', async () => {
      await cancelReservations(agentPage, flow);
      await verifyAvailability(agentPage, flow, 'TA-005 After cancelling the reservation', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS), true);
    });

    await test.step('Step 6: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-005 After releasing everything', true);
    });
  });

  test('TA-006: Cancel travel agent reservation', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    const BOOKED = 2;
    let flow!: AllocationFlow;

    await test.step(`Step 1: Create a travel agent, allocate ${ROOMS} rooms and book ${BOOKED} of them for the agent`, async () => {
      flow = await startFlow(agentPage, 'TA-006');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      const booking = await bookForAgent(agentPage, flow, BOOKED, FROM_COLUMN, 1);
      expect(booking.allotmentId, 'The reservation draws on the agent allotment').toBe(flow.agentCode);
      expect((await pickedUpPerDay(agentPage, flow))[0], 'Picked Up on the stay night').toBe(BOOKED);
    });

    await test.step('Step 2: Cancel the agent reservation', async () => {
      await cancelReservations(agentPage, flow);
    });

    await test.step('Step 3: Verify the rooms are back in the allocation: nothing picked up', async () => {
      const pickedUp = await pickedUpPerDay(agentPage, flow);
      expect.soft(pickedUp, 'Picked Up is 0 again on every day after the cancellation').toEqual([0, 0, 0]);
      if (pickedUp.some(p => p !== 0)) noteAppBehaviour(`TA-006: Picked Up stays [${pickedUp.join(', ')}] after the reservation is cancelled`);
    });

    await test.step('Step 4: Verify availability: the whole allocation is held again, nothing more and nothing less', async () => {
      await verifyAvailability(agentPage, flow, 'TA-006 After cancelling the agent reservation', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS), true);
    });

    await page.screenshot({ path: 'screenshots/TA-006.png', fullPage: true });

    await test.step('Step 5: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-006 After releasing everything', true);
    });
  });

  test('TA-007: Modify travel agent reservation upward', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    let flow!: AllocationFlow;
    let booking!: AgentBookingResult;

    await test.step(`Step 1: Create a travel agent, allocate ${ROOMS} rooms and book 1 room for 1 night from the allotment`, async () => {
      flow = await startFlow(agentPage, 'TA-007');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      booking = await bookForAgent(agentPage, flow, 1, FROM_COLUMN, 1);
      expect(booking.allotmentId, 'The reservation draws on the agent allotment').toBe(flow.agentCode);
    });

    await test.step('Step 2: Extend the reservation by one night (departure business date + 2 → + 3)', async () => {
      const changed = await agentPage.changeAgentStayDeparture(booking.confirmationNo, dateOf(flow, FROM_COLUMN + 2));
      expect(changed.message).toBe(SUCCESS_MESSAGE);
      if (changed.zeroRatePrompt) noteAppBehaviour('TA-007: extending the stay asked "The new agreed rate is zero. Do you want to Continue..?"; answered Yes');
    });

    await test.step('Step 3: Verify the additional night is picked up from the allocation', async () => {
      const pickedUp = await pickedUpPerDay(agentPage, flow);
      expect.soft(pickedUp, 'Picked Up 1 on both stay nights, 0 on the departure day').toEqual([1, 1, 0]);
      if (pickedUp.join() !== '1,1,0') noteAppBehaviour(`TA-007: Picked Up is [${pickedUp.join(', ')}] after extending the stay to two nights`);
    });

    await test.step('Step 4: Verify availability: still only the allocation is held', async () => {
      await verifyAvailability(agentPage, flow, 'TA-007 After extending the agent reservation', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS), true);
    });

    await page.screenshot({ path: 'screenshots/TA-007.png', fullPage: true });

    await test.step('Step 5: Cancel the reservation and release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-007 After releasing everything', true);
    });
  });

  test('TA-008: Modify travel agent reservation downward', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    let flow!: AllocationFlow;
    let booking!: AgentBookingResult;

    await test.step(`Step 1: Create a travel agent, allocate ${ROOMS} rooms and book 1 room for 2 nights from the allotment`, async () => {
      flow = await startFlow(agentPage, 'TA-008');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      booking = await bookForAgent(agentPage, flow, 1, FROM_COLUMN, 2);
      expect(booking.allotmentId, 'The reservation draws on the agent allotment').toBe(flow.agentCode);
    });

    await test.step('Step 2: Shorten the reservation by one night (departure business date + 3 → + 2)', async () => {
      const changed = await agentPage.changeAgentStayDeparture(booking.confirmationNo, dateOf(flow, FROM_COLUMN + 1));
      expect(changed.message).toBe(SUCCESS_MESSAGE);
    });

    await test.step('Step 3: Verify the removed night went back to the allocation', async () => {
      const pickedUp = await pickedUpPerDay(agentPage, flow);
      expect.soft(pickedUp, 'Picked Up 1 on the remaining night only').toEqual([1, 0, 0]);
      if (pickedUp.join() !== '1,0,0') noteAppBehaviour(`TA-008: Picked Up is [${pickedUp.join(', ')}] after shortening the stay to one night`);
    });

    await test.step('Step 4: Verify availability: still only the allocation is held', async () => {
      await verifyAvailability(agentPage, flow, 'TA-008 After shortening the agent reservation', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS), true);
    });

    await page.screenshot({ path: 'screenshots/TA-008.png', fullPage: true });

    await test.step('Step 5: Cancel the reservation and release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-008 After releasing everything', true);
    });
  });

  test('TA-009: Cancel travel agent allocation', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 10;
    let flow!: AllocationFlow;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms`, async () => {
      flow = await startFlow(agentPage, 'TA-009');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      await verifyAvailability(agentPage, flow, 'TA-009 After allocating 10 rooms', heldOn(FROM_COLUMN, TO_COLUMN, ROOMS));
    });

    await test.step('Step 2: Cancel the allocation (delete the allotment)', async () => {
      await agentPage.openAgent(flow.agentName);
      const result = await agentPage.deleteAllotment(dateOf(flow, FROM_COLUMN), dateOf(flow, TO_COLUMN));
      expect(result.ok, `Allotment delete answered: "${result.message}"`).toBe(true);
      expect(result.message).toBe(DELETED_MESSAGE);
      expect(await agentPage.getAllotments(), 'The agent has no allotment left').toEqual([]);
      flow.released = true;
    });

    await test.step('Step 3: Verify the unused allocation is released: availability back on the baseline', async () => {
      await verifyAvailability(agentPage, flow, 'TA-009 After cancelling the allocation', heldOn(0, -1, 0));
    });

    await page.screenshot({ path: 'screenshots/TA-009.png', fullPage: true });
  });

  test('TA-010: Allocation for selected dates only', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    const SELECTED_COLUMN = 2;
    let flow!: AllocationFlow;

    await test.step('Step 1: Create a travel agent and capture the availability baseline', async () => {
      flow = await startFlow(agentPage, 'TA-010');
    });

    await test.step(`Step 2: Allocate ${ROOMS} rooms for one date only (business date + ${SELECTED_COLUMN})`, async () => {
      await allocate(agentPage, flow, SELECTED_COLUMN, SELECTED_COLUMN, ROOMS);
    });

    await test.step('Step 3: Verify only the selected date and room type are affected', async () => {
      const held = heldOn(SELECTED_COLUMN, SELECTED_COLUMN, ROOMS);
      expect(held).toEqual([0, 0, ROOMS, 0, 0, 0]);
      await verifyAvailability(agentPage, flow, 'TA-010 After allocating one date', held);
    });

    await page.screenshot({ path: 'screenshots/TA-010.png', fullPage: true });

    await test.step('Step 4: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-010 After releasing the allocation');
    });
  });

  test('TA-011: Change travel agent allocation dates', async ({ browser }) => {
    test.setTimeout(20 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    let flow!: AllocationFlow;

    await test.step(`Step 1: Create a travel agent and allocate ${ROOMS} rooms for business date + 1 … + 2`, async () => {
      flow = await startFlow(agentPage, 'TA-011');
      await allocate(agentPage, flow, 1, 2, ROOMS);
      await verifyAvailability(agentPage, flow, 'TA-011 After allocating the old dates', heldOn(1, 2, ROOMS));
    });

    await test.step('Step 2: Change the allocation dates to business date + 3 … + 4', async () => {
      await agentPage.openAgent(flow.agentName);
      const moved = await agentPage.changeAllotmentDates(dateOf(flow, 1), dateOf(flow, 2), dateOf(flow, 3), dateOf(flow, 4), flow.roomType, ROOMS);
      expect(moved.removed.ok, `Removing the old dates answered: "${moved.removed.message}"`).toBe(true);
      expect(moved.added?.ok, `Adding the new dates answered: "${moved.added?.message}"`).toBe(true);
      const rows = await agentPage.getAllotments();
      expect(rows.map(r => `${r.dateFrom} → ${r.dateTo}: ${r.blocked}`)).toEqual([`${dateOf(flow, 3)} → ${dateOf(flow, 4)}: ${ROOMS}`]);
      noteAppBehaviour('TA-011: the allotment form keeps its dates read-only; the dates were changed by deleting the allotment and adding it for the new dates');
    });

    await test.step('Step 3: Verify the old dates are restored and the new dates are adjusted', async () => {
      const held = heldOn(3, 4, ROOMS);
      expect(held).toEqual([0, 0, 0, ROOMS, ROOMS, 0]);
      await verifyAvailability(agentPage, flow, 'TA-011 After changing the allocation dates', held);
    });

    await page.screenshot({ path: 'screenshots/TA-011.png', fullPage: true });

    await test.step('Step 4: Release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-011 After releasing the allocation');
    });
  });

  test('TA-012: Reduce travel agent allocation below existing bookings', async ({ browser }) => {
    test.setTimeout(25 * 60 * 1000);
    const { page, agentPage } = await getSharedSession(browser);
    const ROOMS = 5;
    const BOOKED = 2;
    let flow!: AllocationFlow;
    let before: Record<string, number[]> = {};

    /** The compared days of every room type and Total Available, as the grid shows them now. */
    const snapshot = async (): Promise<Record<string, number[]>> => {
      await agentPage.closeAllotments();
      const grid = await agentPage.future.captureAvailability();
      const values: Record<string, number[]> = { 'Total Available': grid.totalAvailable.slice(0, COMPARED_DAYS) };
      for (const row of grid.roomTypes) values[row.roomType] = row.availableRooms.slice(0, COMPARED_DAYS);
      return values;
    };

    await test.step(`Step 1: Create a travel agent, allocate ${ROOMS} rooms and book ${BOOKED} of them for the agent`, async () => {
      flow = await startFlow(agentPage, 'TA-012');
      await allocate(agentPage, flow, FROM_COLUMN, TO_COLUMN, ROOMS);
      const booking = await bookForAgent(agentPage, flow, BOOKED, FROM_COLUMN, 1);
      expect(booking.allotmentId, 'The reservation draws on the agent allotment').toBe(flow.agentCode);
      expect((await pickedUpPerDay(agentPage, flow))[0], 'Picked Up on the stay night').toBe(BOOKED);
      before = await snapshot();
    });

    await test.step(`Step 2: Reduce the allocation to ${BOOKED - 1} room (below the ${BOOKED} picked up): the app refuses`, async () => {
      await agentPage.openAgent(flow.agentName);
      const refused = await agentPage.updateAllotmentBlocked(dateOf(flow, FROM_COLUMN), dateOf(flow, TO_COLUMN), BOOKED - 1);
      logger.info(`Reducing Blocked to ${BOOKED - 1} with ${BOOKED} picked up: HTTP ${refused.httpStatus} "${refused.message}"`);
      expect(refused.ok, 'An allocation below the picked-up rooms must be refused').toBe(false);
      expect(refused.httpStatus).toBe(400);
      expect(refused.message).toMatch(BELOW_PICKUP_MESSAGE);
    });

    await test.step('Step 3: Verify the refused change altered nothing: allocation and availability as before', async () => {
      expect((await agentPage.getAllotments()).map(r => r.blocked), 'Blocked is unchanged').toEqual([ROOMS]);
      expect(await snapshot(), 'Availability is unchanged').toEqual(before);
    });

    await test.step(`Step 4: Reducing the allocation to exactly the ${BOOKED} picked-up rooms is accepted`, async () => {
      await agentPage.openAgent(flow.agentName);
      const result = await agentPage.updateAllotmentBlocked(dateOf(flow, FROM_COLUMN), dateOf(flow, TO_COLUMN), BOOKED);
      expect(result.ok, `Allotment update answered: "${result.message}"`).toBe(true);
      expect((await agentPage.getAllotments()).map(r => r.blocked)).toEqual([BOOKED]);
    });

    await page.screenshot({ path: 'screenshots/TA-012.png', fullPage: true });

    await test.step('Step 5: Cancel the reservation and release the allocation: availability back on the baseline', async () => {
      await releaseEverything(agentPage, flow, 'TA-012 After releasing everything', true);
    });
  });
});
