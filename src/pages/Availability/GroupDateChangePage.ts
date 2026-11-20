import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { FutureReservationAvailabilityPage } from './FutureReservationAvailabilityPage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { GroupBlockNight, GroupBlockRoomingListPage } from './GroupBlockRoomingListPage';
import { GroupCancellationPage } from './GroupCancellationPage';

const UPDATE_GROUP_MASTER_API = '/GroupReservation/UpdateGroupMaster';
const UPDATE_GROUP_BLOCK_API = '/GroupReservation/UpdateGroupBlock';
const GET_GROUP_BLOCK_API = '/GroupReservation/GetGroupBlock';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Result of {@link GroupDateChangePage.changeGroupDates}. */
export interface GroupDateChangeResult {
  /** True when the app saved the new dates. */
  changed: boolean;
  /** HTTP status of `GroupReservation/UpdateGroupMaster`. */
  httpStatus: number;
  /** SweetAlert text: the success message, or the app's reason for refusing. */
  message: string;
  /** Dates shown on the group afterwards (DD/MM/YYYY). */
  arrivalDate: string;
  departureDate: string;
}

/** Result of {@link GroupDateChangePage.setBlockRooms} / {@link GroupDateChangePage.setBlockRoomsOnNight}. */
export interface BlockUpdateResult {
  /** True when the app saved the block. */
  updated: boolean;
  /** HTTP status of `GroupReservation/UpdateGroupBlock` (0 when the app answered before any request). */
  httpStatus: number;
  /** SweetAlert text(s): the success message, or the app's reason for refusing. */
  message: string;
  /** The "Availability" figure the dialog showed per night (DD/MM/YYYY → rooms) before the change. */
  dialogAvailability: Record<string, number>;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** DD/MM/YYYY → YYYY-MM-DD. */
function toIso(ddmmyyyy: string): string {
  return ddmmyyyy.split('/').reverse().join('-');
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Change the dates of a group and re-block its rooms
// ──────────────────────────────────────────────────────────────

/**
 * Changes a group's arrival / departure and adjusts its block afterwards.
 * Creating the group, its blocks and rooming lists comes from {@link GroupBlockRoomingListPage}; cancelling from
 * {@link GroupCancellationPage}.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-11):
 * - **Group dates:** Group Details header pencil → the group form titled "Group Details" (Arrival/Departure is a
 *   `date-range-control`: type `DD/MM/YYYY to DD/MM/YYYY` + Enter) → Save → POST `GroupReservation/UpdateGroupMaster`
 *   → swal "Details created/updated successfully.". The dialog stays open after OK: close it with its footer Close.
 * - **What the block does on a date change:** nights that fall out of the new range are released at once (availability
 *   goes back up); nights that stay in the range keep their rooms; nights that are NEW in the range are added to every
 *   block with **0 rooms**, so they are NOT blocked until the block is updated.
 * - **Blocking the new nights:** block panel pencil → modal "Group Block": top fields "No of Rooms" / "Adult" +
 *   **Update to all dates** (copies them into every night row), a table with one row per night
 *   (Date, Availability, No of Rooms, Picked Up, Adult; the row inputs can also be edited one by one),
 *   Validate Availability / View Availability / **Update** / Delete / Close. Update → POST `UpdateGroupBlock` → swal.
 */
export class GroupDateChangePage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Cancel a group, delete its blocks, cancel its members. */
  readonly cancellation: GroupCancellationPage;
  /** Create a group, blocks and rooming-list reservations; open a group; read its block nights. */
  readonly groups: GroupBlockRoomingListPage;
  /** Availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel reservations. */
  readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Group Details ── */
  private readonly groupDetailsHeading: Locator;
  private readonly groupEditButton: Locator;
  private readonly groupBlockCard: Locator;
  private readonly blockPanels: Locator;

  /* ── Group Details (edit) dialog ── */
  private readonly groupDialog: Locator;
  private readonly groupDateRangeInput: Locator;
  private readonly groupDateRangeValue: Locator;
  private readonly groupSaveButton: Locator;
  private readonly groupCloseButton: Locator;

  /* ── Group Block (edit) dialog ── */
  private readonly blockEditDialog: Locator;
  private readonly blockRoomsInput: Locator;
  private readonly updateAllDatesButton: Locator;
  private readonly blockNightRows: Locator;
  private readonly blockUpdateButton: Locator;
  private readonly blockCloseButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.cancellation = new GroupCancellationPage(page, context);
    this.groups = this.cancellation.groups;
    this.future = this.cancellation.future;
    this.reservations = this.cancellation.reservations;

    // Group Details
    this.groupDetailsHeading = this.page.locator('h5').filter({ hasText: /Group Details - \d+/ });
    this.groupEditButton = this.page
      .locator('div.row')
      .filter({ has: this.groupDetailsHeading })
      .last()
      .locator('button:has(i.mdi-pencil)')
      .first();
    this.groupBlockCard = this.page.locator('.card').filter({ has: this.page.locator('h5', { hasText: /^\s*Group Block\s*$/ }) }).last();
    this.blockPanels = this.groupBlockCard.locator('.accordion-item');

    // Group Details (edit) dialog: the only dialog with the Rate Code dropdown of the group master
    this.groupDialog = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('app-smart-dropdown[formcontrolname="rate_grp_master"]') })
      .last();
    this.groupDateRangeInput = this.groupDialog.locator('date-range-control input[type="text"]');
    this.groupDateRangeValue = this.groupDialog.locator('date-range-control input[type="hidden"]');
    this.groupSaveButton = this.groupDialog.getByRole('button', { name: 'Save', exact: true });
    this.groupCloseButton = this.groupDialog.locator('button.btn-light', { hasText: 'Close' });

    // Group Block (edit) dialog: the only dialog with "Validate Availability"
    this.blockEditDialog = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('button', { hasText: /^\s*Validate Availability\s*$/ }) })
      .last();
    this.blockRoomsInput = this.blockEditDialog
      .locator('label-control')
      .filter({ hasText: /^\s*No of Rooms\s*$/ })
      .locator('xpath=..')
      .locator('input[type="number"]');
    this.updateAllDatesButton = this.blockEditDialog.locator('button').filter({ hasText: /^\s*Update to all dates\s*$/ });
    this.blockNightRows = this.blockEditDialog.locator('table tbody tr');
    this.blockUpdateButton = this.blockEditDialog.locator('button').filter({ hasText: /^\s*Update\s*$/ });
    this.blockCloseButton = this.blockEditDialog.locator('button.btn-light').filter({ hasText: /^\s*Close\s*$/ });

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  // ──────────────────────────────────────────────────────────────
  //  Helpers
  // ──────────────────────────────────────────────────────────────

  /** Read the visible SweetAlert message, click its confirm button (OK / Yes) and wait for it to close. */
  private async confirmSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    await this.elementActions.click(this.swalConfirmButton, `SweetAlert confirm ("${message}")`);
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  /** Accordion panel of the block for `roomTypeName` on the open group. */
  private blockPanel(roomTypeName: string): Locator {
    return this.blockPanels.filter({
      has: this.page.locator('.accordion-header span', { hasText: new RegExp(`^\\s*${escapeRegExp(roomTypeName)}\\s*$`) }),
    });
  }

  // ──────────────────────────────────────────────────────────────
  //  Group dates
  // ──────────────────────────────────────────────────────────────

  /**
   * Open group `groupId` and change its stay: header pencil → Arrival/Departure → Save → swal OK → Close.
   * A refusal by the app is returned (`changed` false, `message` = the app's reason), not thrown.
   * @param newArrival / newDeparture DD/MM/YYYY
   */
  async changeGroupDates(groupId: string, newArrival: string, newDeparture: string): Promise<GroupDateChangeResult> {
    await this.groups.openGroup(groupId);
    const before = await this.groups.getGroupDates();
    logger.info(`Group ${groupId}: dates ${before.arrivalDate} → ${before.departureDate} changing to ${newArrival} → ${newDeparture}`);

    await this.elementActions.click(this.groupEditButton, 'Group Details edit (pencil)');
    await this.groupDateRangeInput.waitFor({ state: 'visible', timeout: 30000 });
    // The form is filled from GetGroupMaster; wait for the current range before replacing it
    for (let i = 0; i < 30 && !(await this.groupDateRangeValue.inputValue().catch(() => '')); i++) {
      await this.page.waitForTimeout(1000);
    }
    await this.groupDateRangeInput.click();
    await this.groupDateRangeInput.fill('');
    await this.groupDateRangeInput.pressSequentially(`${newArrival} to ${newDeparture}`, { delay: 20 });
    await this.groupDateRangeInput.press('Enter'); // commits the flatpickr range
    const expectedRange = `${toIso(newArrival)} to ${toIso(newDeparture)}`;
    const typedRange = await this.groupDateRangeValue.inputValue();
    if (typedRange !== expectedRange) {
      throw new Error(`Group dates not applied in the form: expected "${expectedRange}", field holds "${typedRange}"`);
    }

    const saved = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_MASTER_API), { timeout: 60000 });
    const blockReloaded = this.page.waitForResponse(r => r.url().includes(GET_GROUP_BLOCK_API), { timeout: 30000 }).catch(() => null);
    await this.elementActions.click(this.groupSaveButton, 'Save (Group Details)');
    const response = await saved;
    const message = await this.confirmSwal();
    if (await this.groupDialog.isVisible().catch(() => false)) {
      await this.groupCloseButton.click({ timeout: 5000 }).catch(() => {});
    }
    await this.groupDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});

    let shown = await this.groups.getGroupDates();
    if (response.ok()) {
      await blockReloaded;
      for (let i = 0; i < 30 && (shown.arrivalDate !== newArrival || shown.departureDate !== newDeparture); i++) {
        await this.page.waitForTimeout(1000);
        shown = await this.groups.getGroupDates();
      }
    }
    const result: GroupDateChangeResult = { changed: response.ok(), httpStatus: response.status(), message, ...shown };
    logger.info(`Group ${groupId} date change: HTTP ${result.httpStatus} "${result.message}" → ${result.arrivalDate} → ${result.departureDate}`);
    return result;
  }

  // ──────────────────────────────────────────────────────────────
  //  Group block
  // ──────────────────────────────────────────────────────────────

  /** Per-night rooms / picked up of the block for `roomTypeName` on the open group. */
  async getBlockNights(roomTypeName: string): Promise<GroupBlockNight[]> {
    return this.groups.getBlockNights(roomTypeName);
  }

  /** Open the edit dialog of the block for `roomTypeName` and read the Availability column (DD/MM/YYYY → rooms). */
  private async openBlockEdit(roomTypeName: string): Promise<Record<string, number>> {
    const panel = this.blockPanel(roomTypeName);
    await panel.waitFor({ state: 'visible', timeout: 30000 });
    await this.elementActions.click(panel.locator('.accordion-header a:has(i.mdi-pencil)').first(), `Edit block "${roomTypeName}" (pencil)`);
    await this.blockUpdateButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.blockNightRows.first().waitFor({ state: 'visible', timeout: 30000 });

    const availability: Record<string, number> = {};
    for (const row of await this.blockNightRows.all()) {
      const cells = row.locator('td');
      const date = ((await cells.nth(0).textContent()) ?? '').trim();
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) availability[date] = parseInt(((await cells.nth(1).textContent()) ?? '').trim(), 10);
    }
    return availability;
  }

  /** Update → `UpdateGroupBlock` → swal(s). A refusal is returned, and the dialog is closed either way. */
  private async saveBlockEdit(dialogAvailability: Record<string, number>): Promise<BlockUpdateResult> {
    const update = this.page
      .waitForResponse(r => r.url().includes(UPDATE_GROUP_BLOCK_API), { timeout: 60000 })
      .then(r => r, () => null);
    await this.elementActions.click(this.blockUpdateButton, 'Update (Group Block)');

    // The app can answer with a message (validation / confirm) before, or instead of, sending the request
    const messages: string[] = [];
    let response = await Promise.race([update, this.swalPopup.waitFor({ state: 'visible', timeout: 60000 }).then(() => null, () => null)]);
    for (let i = 0; i < 3 && !response && (await this.swalPopup.isVisible().catch(() => false)); i++) {
      messages.push(await this.confirmSwal());
      response = await Promise.race([update, this.swalPopup.waitFor({ state: 'visible', timeout: 8000 }).then(() => null, () => null)]);
    }
    if (response && (await this.swalPopup.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false))) {
      messages.push(await this.confirmSwal());
    }
    if (await this.blockEditDialog.isVisible().catch(() => false)) {
      await this.blockCloseButton.click({ timeout: 5000 }).catch(() => {});
    }
    await this.blockEditDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1500);

    const result: BlockUpdateResult = {
      updated: !!response && response.ok(),
      httpStatus: response ? response.status() : 0,
      message: messages.join(' | '),
      dialogAvailability,
    };
    logger.info(`Block update: HTTP ${result.httpStatus} "${result.message}"`);
    return result;
  }

  /**
   * On the open group: set `rooms` rooms on EVERY night of the block for `roomTypeName`
   * (pencil → No of Rooms → Update to all dates → Update). This is how nights added by a date change get blocked.
   */
  async setBlockRooms(roomTypeName: string, rooms: number): Promise<BlockUpdateResult> {
    logger.info(`Block "${roomTypeName}": setting ${rooms} room(s) on every night`);
    const availability = await this.openBlockEdit(roomTypeName);
    await this.blockRoomsInput.fill(String(rooms));
    await this.elementActions.click(this.updateAllDatesButton, 'Update to all dates');
    return this.saveBlockEdit(availability);
  }

  /**
   * On the open group: set `rooms` rooms on ONE night (DD/MM/YYYY) of the block for `roomTypeName`
   * (pencil → that night's "No of Rooms" → Update).
   */
  async setBlockRoomsOnNight(roomTypeName: string, night: string, rooms: number): Promise<BlockUpdateResult> {
    logger.info(`Block "${roomTypeName}": setting ${rooms} room(s) on ${night}`);
    const availability = await this.openBlockEdit(roomTypeName);
    const row = this.blockNightRows.filter({ has: this.page.locator('td', { hasText: new RegExp(`^\\s*${escapeRegExp(night)}\\s*$`) }) }).first();
    await row.waitFor({ state: 'visible', timeout: 15000 });
    const input = row.locator('td').nth(2).locator('input');
    await input.fill(String(rooms));
    await input.press('Tab');
    return this.saveBlockEdit(availability);
  }
}
