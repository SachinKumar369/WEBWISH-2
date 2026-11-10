import { test, expect } from '@playwright/test';
import logger from '../../src/core/Logger';
import { LoginPage } from '../../src/pages/LoginPage';
import { HousekeepingOperationsPage } from '../../src/pages/Availability/HousekeepingOperationsPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';
import { getPropertyByIndexFromExcel } from '../../src/utils/PropertyDataProvider';

const timestamp = Date.now();
const remarks = `HK_OOO_${timestamp}`;

/**
 * Parse a date string in DD/MM/YYYY format and return a Date object.
 */
function parseBusinessDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('/').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Format a Date object back to DD/MM/YYYY string.
 */
function formatDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * P-OOO window: Date From must be AFTER the business date (error 774), so OOO runs
 * business date + 1 … business date + 6. It removes the room for nights From … To−1, so the
 * availability check uses column 1 (business date + 1) of the Quick Access availability grid,
 * whose column 0 is the business date.
 */
const OOO_CHECK_COL = 1;
function oooWindow(businessDate: Date): { from: string; to: string } {
  const from = new Date(businessDate);
  from.setDate(from.getDate() + 1);
  const to = new Date(businessDate);
  to.setDate(to.getDate() + 6);
  return { from: formatDate(from), to: formatDate(to) };
}

/**
 * Test: Housekeeping Permanent Out of Order flow.
 * Navigates to Housekeeping Operations, fetches availability,
 * filters by room type, sets a vacant room as Permanent Out of Order,
 * and verifies availability decreased by 1.
 *
 * All room types and dates are dynamically derived — nothing is hardcoded.
 */
test.describe.serial('Housekeeping Permanent Out of Order', () => {

  test.beforeEach(async ({ page }) => {
    page.on('dialog', async (dialog) => {
      logger.info(`Handling dialog: ${dialog.type()} - ${dialog.message()}`);
      await dialog.accept();
    });
  });

  test.skip('Set room as Permanent Out of Order and verify availability', async ({ page, context }) => {
    test.setTimeout(30 * 60 * 1000);

    const loginPage = new LoginPage(page, context);
    const hkOps = new HousekeepingOperationsPage(page, context);

    const user = getUserByIndexFromExcel(0);
    expect(user).toBeDefined();

    // ── Step 1: Login with user + property from Excel ──
    await test.step('Login with user + property from Excel', async () => {
      logger.info('Logging in and selecting property for Housekeeping OOO flow');
      const prop = getPropertyByIndexFromExcel(3); // WEBWE property
      await loginPage.loginWithPropertySelection(user!.username, user!.password, prop!.index);
    });

    // ── Step 2: Navigate to Housekeeping Operations ──
    await test.step('Navigate to Housekeeping Operations', async () => {
      await hkOps.navigateToHousekeepingOperations();
      const loaded = await hkOps.verifyPageLoaded();
      expect(loaded).toBeTruthy();
      logger.info('Housekeeping Operations page opened');
    });

    // ── Step 3: Get business date ──
    let businessDate = '';
    let businessDateObj: Date;

    await test.step('Get business date', async () => {
      businessDate = await hkOps.getBusinessDate();
      expect(businessDate).toBeTruthy();
      businessDateObj = parseBusinessDate(businessDate);
      logger.info(`Business Date: ${businessDate}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-ooo-page-loaded.png',
      fullPage: true,
    });

    // ── Steps 4-5: Find a room type with eligible vacant rooms ──
    let availabilityBefore: Map<string, number[]>;
    let roomTypeToTest = '';
    let roomTypeAvailBefore = 0;
    let vacantRoom = '';

    await test.step('Find a room type with eligible vacant rooms', async () => {
      // Step 4: Fetch baseline room availability
      availabilityBefore = await hkOps.fetchAvailability();
      expect(availabilityBefore.size).toBeGreaterThan(0);
      logger.info(`Baseline availability fetched for ${availabilityBefore.size} room types`);

      // Log availability for each room type
      availabilityBefore.forEach((counts, roomType) => {
        logger.info(`  ${roomType}: business date = ${counts[0]}`);
      });

      // Build list of eligible room types (availability > 0), skipping zero-availability ones
      const eligibleRoomTypes: { name: string; avail: number }[] = [];
      availabilityBefore.forEach((counts, roomType) => {
        if (roomType && counts[OOO_CHECK_COL] > 0) {
          eligibleRoomTypes.push({ name: roomType, avail: counts[OOO_CHECK_COL] });
        }
      });

      logger.info(`Found ${eligibleRoomTypes.length} room types with availability > 0: ${eligibleRoomTypes.map(r => `${r.name}(${r.avail})`).join(', ')}`);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();

      await page.screenshot({
        path: 'screenshots/hk-ooo-availability-before.png',
        fullPage: true,
      });

      // Try each eligible room type until we find one with a vacant room (no booking)
      for (const candidate of eligibleRoomTypes) {
        logger.info(`\n--- Trying room type: ${candidate.name} (availability: ${candidate.avail}) ---`);

        // Apply filter for this room type + Vacant
        await hkOps.filterByRoomTypeAndSellingStatus(candidate.name, 'Vacant');

        // Get visible room count
        const visibleCount = await hkOps.getVisibleRoomCount();
        logger.info(`Visible vacant ${candidate.name} rooms: ${visibleCount}`);

        if (visibleCount === 0) {
          logger.info(`⚠️ Room type ${candidate.name}: no visible rooms after filter. Trying next room type...`);
          await hkOps.closeFilterDialog();
          await page.waitForTimeout(500);
          continue;
        }

        // Pick the first room that does NOT have a booking (no mdi-account icon)
        const availableRooms = await hkOps.getRoomNumbersWithoutBooking(1);

        if (availableRooms.length > 0) {
          // Found a valid room — use this room type
          roomTypeToTest = candidate.name;
          roomTypeAvailBefore = candidate.avail;
          vacantRoom = availableRooms[0];
          logger.info(`✅ Room type ${roomTypeToTest}: found vacant room ${vacantRoom} (availability: ${roomTypeAvailBefore})`);
          break;
        }

        // No eligible rooms without bookings — try next room type
        logger.info(`⚠️ Room type ${candidate.name}: no vacant rooms without bookings. Trying next room type...`);
        await hkOps.closeFilterDialog();
        await page.waitForTimeout(500);
      }

      // Final check — we must have found a valid room
      expect(roomTypeToTest).toBeTruthy();
      expect(roomTypeAvailBefore).toBeGreaterThan(0);
      expect(vacantRoom).toBeTruthy();
    });

    logger.info(`${roomTypeToTest} availability BEFORE OOO: ${roomTypeAvailBefore}`);
    logger.info(`Selected vacant room: ${vacantRoom}`);

    await page.screenshot({
      path: 'screenshots/hk-ooo-filtered.png',
      fullPage: true,
    });

    // ── Step 6: Set room as Permanent Out of Order ──
    let oooResult: any;

    await test.step(`Set room ${vacantRoom} as Permanent Out of Order`, async () => {
      const { from, to } = oooWindow(businessDateObj!);
      logger.info(`P-OOO window: ${from} → ${to}`);

      oooResult = await hkOps.setRoomPermanentOutOfOrder(vacantRoom, from, to, remarks);

      expect(oooResult.success).toBeTruthy();
      logger.info(`Room ${vacantRoom} successfully set as Permanent Out of Order`);
      logger.info(`OOO Result: ${JSON.stringify(oooResult)}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-ooo-applied.png',
      fullPage: true,
    });

    // ── Step 7: Verify availability decreased by 1 ──
    await test.step(`Verify ${roomTypeToTest} availability decreased by 1`, async () => {
      const availabilityAfter = await hkOps.fetchAvailability();
      const roomTypeAvailAfter = availabilityAfter.get(roomTypeToTest)?.[OOO_CHECK_COL] ?? 0;

      logger.info(`${roomTypeToTest} availability AFTER OOO: ${roomTypeAvailAfter}`);
      logger.info(`Expected: ${roomTypeAvailBefore - 1}`);

      // The availability should have decreased by 1
      expect(roomTypeAvailAfter).toBe(roomTypeAvailBefore - 1);
      logger.info(`✅ ${roomTypeToTest} availability decreased from ${roomTypeAvailBefore} to ${roomTypeAvailAfter} (as expected)`);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();
    });

    await page.screenshot({      path: 'screenshots/hk-ooo-availability-after.png',
      fullPage: true,
    });
  });

  test('Set 5 rooms as Permanent Out of Order at once and verify availability', async ({ page, context }) => {
    test.setTimeout(30 * 60 * 1000);

    const loginPage = new LoginPage(page, context);
    const hkOps = new HousekeepingOperationsPage(page, context);
    const roomsToSetOoo = 5;

    const user = getUserByIndexFromExcel(0);
    expect(user).toBeDefined();

    // ── Step 1: Login with user + property from Excel ──
    await test.step('Login with user + property from Excel', async () => {
      logger.info('Logging in and selecting property for Housekeeping Multi-Room OOO flow');
      const prop = getPropertyByIndexFromExcel(3);
      await loginPage.loginWithPropertySelection(user!.username, user!.password, prop!.index);
    });

    // ── Step 2: Navigate to Housekeeping Operations ──
    await test.step('Navigate to Housekeeping Operations', async () => {
      await hkOps.navigateToHousekeepingOperations();
      const loaded = await hkOps.verifyPageLoaded();
      expect(loaded).toBeTruthy();
      logger.info('Housekeeping Operations page opened');
    });

    // ── Step 3: Get business date ──
    let businessDate = '';
    let businessDateObj: Date;

    await test.step('Get business date', async () => {
      businessDate = await hkOps.getBusinessDate();
      expect(businessDate).toBeTruthy();
      businessDateObj = parseBusinessDate(businessDate);
      logger.info(`Business Date: ${businessDate}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-multi-ooo-page-loaded.png',
      fullPage: true,
    });

    // ── Steps 4-6: Find a room type with enough eligible vacant rooms ──
    let availabilityBefore: Map<string, number[]>;
    let roomTypeToTest = '';
    let roomTypeAvailBefore = 0;
    let vacantRoomNumbers: string[] = [];

    await test.step('Find a room type with enough eligible vacant rooms', async () => {
      // Step 4: Fetch baseline room availability
      availabilityBefore = await hkOps.fetchAvailability();
      expect(availabilityBefore.size).toBeGreaterThan(0);

      // Build sorted list of room types with enough availability
      const eligibleRoomTypes: { name: string; avail: number }[] = [];
      availabilityBefore.forEach((counts, roomType) => {
        if (roomType && counts[OOO_CHECK_COL] >= roomsToSetOoo) {
          eligibleRoomTypes.push({ name: roomType, avail: counts[OOO_CHECK_COL] });
        }
      });

      expect(eligibleRoomTypes.length).toBeGreaterThan(0);
      logger.info(`Found ${eligibleRoomTypes.length} room types with availability >= ${roomsToSetOoo}: ${eligibleRoomTypes.map(r => `${r.name}(${r.avail})`).join(', ')}`);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();

      await page.screenshot({
        path: 'screenshots/hk-multi-ooo-availability-before.png',
        fullPage: true,
      });

      // Step 5-6: Try each room type until we find enough eligible vacant rooms
      for (const candidate of eligibleRoomTypes) {
        logger.info(`\n--- Trying room type: ${candidate.name} (availability: ${candidate.avail}) ---`);

        // Apply filter for this room type + Vacant
        await hkOps.filterByRoomTypeAndSellingStatus(candidate.name, 'Vacant');

        // Count rooms without bookings
        const eligibleRooms = await hkOps.getRoomNumbersWithoutBooking(roomsToSetOoo + 2);

        if (eligibleRooms.length >= roomsToSetOoo) {
          // Found enough rooms — use this room type
          roomTypeToTest = candidate.name;
          roomTypeAvailBefore = candidate.avail;
          vacantRoomNumbers = eligibleRooms.slice(0, roomsToSetOoo);
          logger.info(`✅ Room type ${roomTypeToTest}: ${eligibleRooms.length} eligible rooms found (need ${roomsToSetOoo}). Selected: ${vacantRoomNumbers.join(', ')}`);
          break;
        }

        // Not enough rooms — close filter, try next room type
        logger.info(`⚠️ Room type ${candidate.name}: only ${eligibleRooms.length} eligible rooms (need ${roomsToSetOoo}). Trying next room type...`);
        await hkOps.closeFilterDialog();
        await page.waitForTimeout(500);
      }

      // Final check — we must have found a room type
      expect(roomTypeToTest).toBeTruthy();
      expect(vacantRoomNumbers.length).toBeGreaterThanOrEqual(roomsToSetOoo);
    });

    logger.info(`\nFinal selection: room type ${roomTypeToTest}, availability: ${roomTypeAvailBefore}`);
    logger.info(`Rooms to process: ${vacantRoomNumbers.join(', ')}`);

    await page.screenshot({
      path: 'screenshots/hk-multi-ooo-filtered.png',
      fullPage: true,
    });

    // ── Step 7: Process each room one at a time ──
    const remarksMulti = `HK_MULTI_OOO_${timestamp}`;
    let roomsProcessed = 0;

    await test.step(`Set ${roomsToSetOoo} rooms as Permanent Out of Order`, async () => {
      const { from, to } = oooWindow(businessDateObj!);
      logger.info(`P-OOO window: ${from} → ${to}`);

      for (let i = 0; i < roomsToSetOoo; i++) {
        const roomNumber = vacantRoomNumbers[i];
        logger.info(`\n--- Processing room ${i + 1}/${roomsToSetOoo}: ${roomNumber} ---`);

        const result = await hkOps.setRoomPermanentOutOfOrder(roomNumber, from, to, remarksMulti);
        logger.info(`Room ${roomNumber} OOO result: success=${result.success}, message=${result.message}`);
        expect(result.success, `P-OOO save for room ${roomNumber}: ${result.message}`).toBeTruthy();

        roomsProcessed++;
        logger.info(`Room ${roomNumber} processed successfully (${roomsProcessed}/${roomsToSetOoo})`);
      }

      expect(roomsProcessed).toBe(roomsToSetOoo);
      logger.info(`\nAll ${roomsToSetOoo} rooms processed successfully`);
    });

    await page.screenshot({
      path: 'screenshots/hk-multi-ooo-saved.png',
      fullPage: true,
    });

    // ── Step 8: Verify availability decreased by roomsToSetOoo ──
    await test.step(`Verify ${roomTypeToTest} availability decreased by ${roomsToSetOoo}`, async () => {
      const availabilityAfter = await hkOps.fetchAvailability();
      const roomTypeAvailAfter = availabilityAfter.get(roomTypeToTest)?.[OOO_CHECK_COL] ?? 0;

      logger.info(`${roomTypeToTest} availability AFTER multi-room OOO: ${roomTypeAvailAfter}`);
      logger.info(`Expected: ${roomTypeAvailBefore - roomsToSetOoo}`);

      // The availability should have decreased by the number of rooms set as OOO
      expect(roomTypeAvailAfter).toBe(roomTypeAvailBefore - roomsToSetOoo);
      logger.info(`✅ ${roomTypeToTest} availability decreased from ${roomTypeAvailBefore} to ${roomTypeAvailAfter} (decreased by ${roomsToSetOoo} as expected)`);

      await hkOps.closeAvailabilityDialog();
    });

    await page.screenshot({      path: 'screenshots/hk-ooo-availability-after.png',
      fullPage: true,
    });
  });

  test('Release 1 room from Permanent Out of Order and verify availability increased', async ({ page, context }) => {
    test.setTimeout(30 * 60 * 1000);

    const loginPage = new LoginPage(page, context);
    const hkOps = new HousekeepingOperationsPage(page, context);

    const user = getUserByIndexFromExcel(0);
    expect(user).toBeDefined();

    // ── Step 1: Login with user + property from Excel ──
    await test.step('Login with user + property from Excel', async () => {
      logger.info('Logging in and selecting property for Housekeeping Release OOO flow');
      const prop = getPropertyByIndexFromExcel(3); // WEBWE property
      await loginPage.loginWithPropertySelection(user!.username, user!.password, prop!.index);
    });

    // ── Step 2: Navigate to Housekeeping Operations ──
    await test.step('Navigate to Housekeeping Operations', async () => {
      await hkOps.navigateToHousekeepingOperations();
      const loaded = await hkOps.verifyPageLoaded();
      expect(loaded).toBeTruthy();
      logger.info('Housekeeping Operations page opened');
    });

    // ── Step 3: Get business date ──
    let businessDate = '';
    let businessDateObj: Date;

    await test.step('Get business date', async () => {
      businessDate = await hkOps.getBusinessDate();
      expect(businessDate).toBeTruthy();
      businessDateObj = parseBusinessDate(businessDate);
      logger.info(`Business Date: ${businessDate}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-release-ooo-page-loaded.png',
      fullPage: true,
    });

    // ── Step 4: Fetch baseline room availability for a room type with P-OOO rooms ──
    let availabilityBefore: Map<string, number[]>;
    let roomTypeToTest = '';
    let roomTypeAvailBefore = 0;

    await test.step('Fetch baseline availability', async () => {
      availabilityBefore = await hkOps.fetchAvailability();
      expect(availabilityBefore.size).toBeGreaterThan(0);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();
    });

    await page.screenshot({
      path: 'screenshots/hk-release-ooo-availability-before.png',
      fullPage: true,
    });

    // ── Step 5: Filter each room type by P-OOO selling status until an OOO room is found ──
    // The list's selling status is TODAY's, so these rooms are P-OOO on the business date
    // and releasing one raises column 0 (business date) of the availability grid.
    let oooRoom = '';

    await test.step('Find a room that is Permanent Out of Order today', async () => {
      for (const [roomType, counts] of availabilityBefore!) {
        await hkOps.filterByRoomTypeAndSellingStatus(roomType, 'Permanent Out Of Order');
        oooRoom = await hkOps.getRoomWithSellingStatus('PO', 50);
        logger.info(`${roomType}: P-OOO room ${oooRoom || 'none'}`);
        if (oooRoom) {
          roomTypeToTest = roomType;
          roomTypeAvailBefore = counts[0];
          break;
        }
      }

      expect(oooRoom, 'no room type has a room that is P-OOO today').toBeTruthy();
      logger.info(`Selected room ${oooRoom} (${roomTypeToTest}), availability BEFORE release: ${roomTypeAvailBefore}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-release-ooo-filtered.png',
      fullPage: true,
    });

    // ── Step 6: Release the room from Permanent Out of Order ──
    let releaseResult: { success: boolean; message: string };

    await test.step(`Release room ${oooRoom} from Permanent Out of Order`, async () => {
      releaseResult = await hkOps.releaseRoomFromPermanentOoo(oooRoom);
      expect(releaseResult.success).toBeTruthy();
      logger.info(`Room ${oooRoom} successfully released from Permanent Out of Order`);
      logger.info(`Release Result: ${JSON.stringify(releaseResult)}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-release-ooo-released.png',
      fullPage: true,
    });

    // ── Step 7: Verify availability increased by 1 ──
    await test.step(`Verify ${roomTypeToTest} availability increased by 1`, async () => {
      const availabilityAfter = await hkOps.fetchAvailability();
      const roomTypeAvailAfter = availabilityAfter.get(roomTypeToTest)?.[0] ?? 0;

      logger.info(`${roomTypeToTest} availability AFTER release: ${roomTypeAvailAfter}`);
      logger.info(`Expected: ${roomTypeAvailBefore + 1}`);

      // The availability should have increased by 1 (room is no longer OOO)
      expect(roomTypeAvailAfter).toBe(roomTypeAvailBefore + 1);
      logger.info(`✅ ${roomTypeToTest} availability increased from ${roomTypeAvailBefore} to ${roomTypeAvailAfter} (increased by 1 as expected)`);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();
    });

    await page.screenshot({
      path: 'screenshots/hk-release-ooo-availability-after.png',
      fullPage: true,
    });
  });

  test('Attempt to set Occupied room as Permanent Out of Order - system should reject', async ({ page, context }) => {
    test.setTimeout(30 * 60 * 1000);

    const loginPage = new LoginPage(page, context);
    const hkOps = new HousekeepingOperationsPage(page, context);

    const user = getUserByIndexFromExcel(0);
    expect(user).toBeDefined();

    // ── Step 1: Login with user + property from Excel ──
    await test.step('Login with user + property from Excel', async () => {
      logger.info('Logging in and selecting property for Housekeeping Occupied Room OOO test');
      const prop = getPropertyByIndexFromExcel(3); // WEBWE property
      await loginPage.loginWithPropertySelection(user!.username, user!.password, prop!.index);
    });

    // ── Step 2: Navigate to Housekeeping Operations ──
    await test.step('Navigate to Housekeeping Operations', async () => {
      await hkOps.navigateToHousekeepingOperations();
      const loaded = await hkOps.verifyPageLoaded();
      expect(loaded).toBeTruthy();
      logger.info('Housekeeping Operations page opened');
    });

    // ── Step 3: Get business date ──
    let businessDate = '';
    let businessDateObj: Date;

    await test.step('Get business date', async () => {
      businessDate = await hkOps.getBusinessDate();
      expect(businessDate).toBeTruthy();
      businessDateObj = parseBusinessDate(businessDate);
      logger.info(`Business Date: ${businessDate}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-occupied-ooo-page-loaded.png',
      fullPage: true,
    });

    // ── Step 4: Find a room type and locate an occupied room ──
    let roomTypeToTest = '';
    let occupiedRoom = '';

    await test.step('Find an occupied room to test OOO rejection', async () => {
      // First fetch availability to get room types
      const availabilityBefore = await hkOps.fetchAvailability();
      expect(availabilityBefore.size).toBeGreaterThan(0);

      // Close the availability dialog
      await hkOps.closeAvailabilityDialog();

      await page.screenshot({
        path: 'screenshots/hk-occupied-ooo-availability.png',
        fullPage: true,
      });

      // The OOO starts tomorrow, so the guest must still be in the room on the night after that:
      // departure ("21 Sep - 22 Nov 2026" → 22 Nov 2026) later than business date + 2
      const minDeparture = new Date(businessDateObj!);
      minDeparture.setDate(minDeparture.getDate() + 2);

      for (const roomType of availabilityBefore.keys()) {
        await hkOps.filterByRoomTypeAndSellingStatus(roomType, 'Occupied');
        const rows = await hkOps.getRoomRows();
        const match = rows.find(r => {
          if (r.selling !== 'OC' || !r.stayDates) return false;
          const departure = new Date(r.stayDates.split('-').pop()!.trim());
          return !isNaN(departure.getTime()) && departure > minDeparture;
        });
        logger.info(`${roomType}: ${rows.length} occupied row(s), long-stay match: ${match ? `${match.room} (${match.stayDates})` : 'none'}`);
        if (match) {
          roomTypeToTest = roomType;
          occupiedRoom = match.room;
          break;
        }
      }

      expect(occupiedRoom, 'no occupied room whose stay covers the OOO window').toBeTruthy();
      logger.info(`Found occupied room: ${occupiedRoom} (${roomTypeToTest})`);
    });

    await page.screenshot({
      path: 'screenshots/hk-occupied-ooo-filtered.png',
      fullPage: true,
    });

    // ── Step 5: Attempt to set the occupied room as Permanent Out of Order ──
    let oooResult: any;

    await test.step(`Attempt to set occupied room ${occupiedRoom} as Permanent Out of Order`, async () => {
      const timestamp = Date.now();
      const occupiedRemarks = `HK_OCCUPIED_OOO_${timestamp}`;

      const { from, to } = oooWindow(businessDateObj!);
      logger.info(`P-OOO window: ${from} → ${to}`);

      oooResult = await hkOps.setRoomPermanentOutOfOrder(occupiedRoom, from, to, occupiedRemarks);

      logger.info(`OOO Result for occupied room: ${JSON.stringify(oooResult)}`);
    });

    await page.screenshot({
      path: 'screenshots/hk-occupied-ooo-result.png',
      fullPage: true,
    });

    // ── Step 6: Verify the system rejected the OOO request ──
    await test.step('Verify system rejected setting occupied room as OOO', async () => {
      // The system should have rejected the request
      expect(oooResult.success).toBeFalsy();
      logger.info(`✅ System correctly rejected setting occupied room as OOO`);

      // Verify the error message mentions the room is occupied
      const message = oooResult.message.toLowerCase();
      const isOccupiedError = message.includes('occupied') || message.includes('already');
      expect(isOccupiedError).toBeTruthy();
      logger.info(`✅ Error message confirms room is occupied: "${oooResult.message}"`);
    });
  });
});
