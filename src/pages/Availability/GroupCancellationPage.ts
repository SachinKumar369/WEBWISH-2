import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { FutureReservationAvailabilityPage } from './FutureReservationAvailabilityPage';
import { CancellationResult, ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { GroupBlockRoomingListPage } from './GroupBlockRoomingListPage';

const CANCEL_GROUP_API = '/GroupReservationActions/CancelReservation';
const UPDATE_GROUP_BLOCK_API = '/GroupReservation/UpdateGroupBlock';
const GET_GROUP_BLOCK_API = '/GroupReservation/GetGroupBlock';
const GET_GROUP_MASTER_API = '/GroupReservation/GetGroupMaster';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Result of {@link GroupCancellationPage.cancelGroup}. */
export interface GroupCancelResult {
  /** True when the app cancelled the group. */
  cancelled: boolean;
  /** HTTP status of `GroupReservationActions/CancelReservation`. */
  httpStatus: number;
  /** SweetAlert text: the success message, or the app's reason for refusing. */
  message: string;
  /** Group status badge afterwards (CONFIRMED, CANCELLED, …). */
  status: string;
}

/** Result of {@link GroupCancellationPage.deleteGroupBlock}. */
export interface BlockDeleteResult {
  /** The confirm question the app asked. */
  question: string;
  /** HTTP status of `GroupReservation/UpdateGroupBlock`. */
  httpStatus: number;
  /** SweetAlert text after the delete. */
  message: string;
  /** True when the block panel of that room type is still on the group afterwards (it keeps the picked-up rooms). */
  panelRemains: boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Cancel a group (release its blocks, cancel its members, cancel the group)
// ──────────────────────────────────────────────────────────────

/**
 * Cancels a group in Group Management. Creating the group, its blocks and its rooming-list reservations comes from
 * {@link GroupBlockRoomingListPage}; cancelling the member reservations from {@link ReservationCancelAvailabilityPage}.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-11):
 * - Group Details (`…/FDSK_QWGRP01/RC/<group id>`) → toolbar **More** (`button[aria-label="More"]`) → Cancel Group /
 *   Checkin Group / Copy Group / View Cashiering. **Cancel Group** opens the NGB modal "Cancel Group"
 *   (`app-group-cancellation-reason`): Reason* ng-select (`****  No Reason Specified`, `R001 …`) + Remarks* textarea →
 *   Save → POST `GroupReservationActions/CancelReservation` → swal "Details created/updated successfully." → the status
 *   badge reads CANCELLED.
 * - **A group that still has a block cannot be cancelled:** HTTP 400, swal "Cannot Cancel Group Because Group Block
 *   Exists, (7628)"; the dialog stays open and nothing changes. The blocks have to be deleted first.
 * - **Delete a block:** block panel header pencil (`.accordion-header a:has(i.mdi-pencil)`) → modal "Group Block"
 *   (Update to all dates / Validate Availability / View Availability / Update / **Delete** / Close) → Delete → swal
 *   question "Do you want to delete the selected record?" Yes → POST `UpdateGroupBlock` (`delete_Flg: "Y"`) → swal
 *   "Data Deleted Successfully.". The rooms nobody picked up go back to availability at once and the panel disappears.
 * - **Picked-up rooms survive the delete:** with N rooms picked up, the panel stays with N rooms per night and the grid
 *   keeps −N. Cancel the member reservations first (their rooms go back to the BLOCK, the grid does not move), then
 *   delete the block again (now everything is released) and cancel the group.
 * - All rooming-list reservations share the group's confirmation number, so
 *   `ReservationCancelAvailabilityPage.cancelReservation(<group conf no>, <members>)` cancels them stay by stay.
 * - **A cancelled group** offers More → Copy Group / Link Guest / Re-Checkin Group / View Cashiering: no "Cancel Group".
 * - Group Management lists only "Status: Reserved" groups. Its legend buttons (Confirmed / Inhouse / Checked-out /
 *   Cancelled / No Show) switch the filter and it STAYS switched (a new group is then missing from the grid) until the
 *   screen is left and opened again. This page object therefore never touches the legend: a cancelled group is read on
 *   its own details page.
 * - Changing the group dates with a block: nights that fall out of the new range are released, nights inside it keep
 *   their rooms, new nights are added with 0 rooms. A rooming list can no longer be created then (HTTP 400), because
 *   its stay would include a 0-room night.
 */
export class GroupCancellationPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Create a group, its blocks and rooming-list reservations; open a group; change its dates. */
  readonly groups: GroupBlockRoomingListPage;
  /** Availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel reservations (group members and individual ones). */
  readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Group Details ── */
  private readonly groupDetailsHeading: Locator;
  private readonly moreButton: Locator;
  private readonly openMenuItems: Locator;
  private readonly detailsRefreshButton: Locator;
  private readonly groupBlockCard: Locator;
  private readonly blockPanels: Locator;

  /* ── Cancel Group dialog ── */
  private readonly cancelDialog: Locator;
  private readonly cancelReasonSelect: Locator;
  private readonly reasonOptions: Locator;
  private readonly cancelRemarksInput: Locator;
  private readonly cancelSaveButton: Locator;
  private readonly cancelCloseButton: Locator;

  /* ── Group Block (edit) dialog ── */
  private readonly blockEditDialog: Locator;
  private readonly blockDeleteButton: Locator;
  private readonly blockDateRows: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.groups = new GroupBlockRoomingListPage(page, context);
    this.future = this.groups.future;
    this.reservations = this.groups.reservations;

    // Group Details
    this.groupDetailsHeading = this.page.locator('h5').filter({ hasText: /Group Details - \d+/ });
    this.moreButton = this.page.locator('button[aria-label="More"]:visible').first();
    this.openMenuItems = this.page.locator('.dropdown-menu.show').locator('a, button');
    this.detailsRefreshButton = this.page.locator('button.app-toolbar__btn[title="Refresh"]:visible').first();
    this.groupBlockCard = this.page.locator('.card').filter({ has: this.page.locator('h5', { hasText: /^\s*Group Block\s*$/ }) }).last();
    this.blockPanels = this.groupBlockCard.locator('.accordion-item');

    // Cancel Group dialog
    this.cancelDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-group-cancellation-reason') }).last();
    this.cancelReasonSelect = this.cancelDialog.locator('drop-down-searchable[formcontrolname="reason"] ng-select');
    this.reasonOptions = this.page.locator('ng-dropdown-panel .ng-option');
    this.cancelRemarksInput = this.cancelDialog.locator('text-area-control[formcontrolname="remarks"] textarea');
    this.cancelSaveButton = this.cancelDialog.locator('button[type="submit"]').filter({ hasText: /^\s*Save\s*$/ });
    this.cancelCloseButton = this.cancelDialog.locator('button.btn-light').filter({ hasText: /^\s*Close\s*$/ });

    // Group Block (edit) dialog: the only dialog with "Validate Availability"
    this.blockEditDialog = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('button', { hasText: /^\s*Validate Availability\s*$/ }) })
      .last();
    this.blockDeleteButton = this.blockEditDialog.locator('button').filter({ hasText: /^\s*Delete\s*$/ });
    this.blockDateRows = this.blockEditDialog.locator('table tbody tr');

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
  //  Group Details
  // ──────────────────────────────────────────────────────────────

  /** Status badge of the open group (CONFIRMED, CANCELLED, …). */
  async getGroupStatus(): Promise<string> {
    await this.groupDetailsHeading.waitFor({ state: 'visible', timeout: 60000 });
    return (await this.groups.getGroupHeader()).status;
  }

  /** Toolbar Refresh on the open group and wait until its details are back. */
  async refreshGroupDetails(): Promise<void> {
    const reloaded = this.page.waitForResponse(r => r.url().includes(GET_GROUP_MASTER_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.detailsRefreshButton, 'Refresh (Group Details)');
    await reloaded;
    await this.groupDetailsHeading.waitFor({ state: 'visible', timeout: 60000 });
    await this.page.waitForTimeout(1500);
  }

  /** Items of the open group's toolbar More menu (the menu is closed again). */
  async getMoreMenuItems(): Promise<string[]> {
    await this.elementActions.click(this.moreButton, 'More');
    await this.openMenuItems.first().waitFor({ state: 'visible', timeout: 15000 });
    const items = (await this.openMenuItems.allTextContents()).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
    await this.page.keyboard.press('Escape');
    // Escape doesn't always close an NGB dropdown: toggle it when it is still open
    if (await this.openMenuItems.first().isVisible().catch(() => false)) await this.moreButton.click().catch(() => {});
    logger.info(`More menu: ${items.join(' | ')}`);
    return items;
  }

  /** Room types that have a block panel on the open group. */
  async getBlockedRoomTypes(): Promise<string[]> {
    const names = await this.blockPanels.locator('.accordion-header span').evaluateAll(spans =>
      spans.map(s => (s.textContent ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    );
    // The header holds only the room type name in a plain span; menu items are links
    return [...new Set(names)];
  }

  // ──────────────────────────────────────────────────────────────
  //  Group block
  // ──────────────────────────────────────────────────────────────

  /**
   * On the open group: block panel `roomTypeName` → pencil → Delete → Yes → swal OK.
   * Rooms that were not picked up are released; picked-up rooms stay in the block (the panel then remains).
   */
  async deleteGroupBlock(roomTypeName: string): Promise<BlockDeleteResult> {
    logger.info(`Deleting group block "${roomTypeName}"`);
    const panel = this.blockPanel(roomTypeName);
    await panel.waitFor({ state: 'visible', timeout: 30000 });
    await this.elementActions.click(panel.locator('.accordion-header a:has(i.mdi-pencil)').first(), `Edit block "${roomTypeName}" (pencil)`);
    await this.blockDeleteButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.blockDateRows.first().waitFor({ state: 'visible', timeout: 30000 });

    const deleted = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_BLOCK_API), { timeout: 60000 });
    const reloaded = this.page.waitForResponse(r => r.url().includes(GET_GROUP_BLOCK_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.blockDeleteButton, 'Delete (Group Block)');
    const question = await this.confirmSwal(); // "Do you want to delete the selected record?" → Yes
    const response = await deleted;
    const message = await this.confirmSwal();
    await reloaded;
    await this.blockEditDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1500);

    const panelRemains = (await this.blockPanel(roomTypeName).count()) > 0;
    logger.info(`Block "${roomTypeName}" delete: HTTP ${response.status()} "${message}" (panel ${panelRemains ? 'remains' : 'gone'})`);
    return { question, httpStatus: response.status(), message, panelRemains };
  }

  /** Delete every block of the open group. Returns one result per room type. */
  async deleteAllGroupBlocks(): Promise<Map<string, BlockDeleteResult>> {
    const results = new Map<string, BlockDeleteResult>();
    for (const roomType of await this.getBlockedRoomTypes()) {
      results.set(roomType, await this.deleteGroupBlock(roomType));
    }
    return results;
  }

  // ──────────────────────────────────────────────────────────────
  //  Cancel
  // ──────────────────────────────────────────────────────────────

  /**
   * On the open group: More → Cancel Group → reason + remarks → Save. A refusal by the app is returned, not thrown
   * (`cancelled` false, `message` = the app's reason); the dialog is closed either way.
   * @param reason option text to pick (defaults to the first option)
   */
  async cancelGroup(reason?: string, remarks = 'Automation: availability check after group cancellation'): Promise<GroupCancelResult> {
    await this.elementActions.click(this.moreButton, 'More');
    const item = this.openMenuItems.filter({ hasText: /^\s*Cancel Group\s*$/ }).first();
    if (!(await item.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false))) {
      await this.page.keyboard.press('Escape');
      if (await this.openMenuItems.first().isVisible().catch(() => false)) await this.moreButton.click().catch(() => {});
      const status = await this.getGroupStatus();
      logger.warn(`"Cancel Group" is not offered (group is ${status})`);
      return { cancelled: false, httpStatus: 0, message: 'Cancel Group is not offered in the More menu', status };
    }
    await this.elementActions.click(item, 'More → Cancel Group');
    await this.cancelDialog.waitFor({ state: 'visible', timeout: 30000 });

    await this.elementActions.click(this.cancelReasonSelect, 'Cancel Group reason dropdown');
    const option = reason ? this.reasonOptions.filter({ hasText: reason }).first() : this.reasonOptions.first();
    logger.info(`Group cancellation reason: ${((await option.textContent()) ?? '').replace(/\s+/g, ' ').trim()}`);
    await this.elementActions.click(option, 'Cancel Group reason option');
    await this.cancelRemarksInput.fill(remarks);

    const cancelResponse = this.page.waitForResponse(r => r.url().includes(CANCEL_GROUP_API), { timeout: 60000 });
    await this.elementActions.click(this.cancelSaveButton, 'Save (Cancel Group)');
    const response = await cancelResponse;
    const message = await this.confirmSwal();

    if (await this.cancelDialog.isVisible().catch(() => false)) {
      await this.cancelCloseButton.click({ timeout: 5000 }).catch(() => {});
    }
    await this.cancelDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});

    let status = await this.getGroupStatus();
    for (let i = 0; i < 15 && response.ok() && status !== 'CANCELLED'; i++) {
      await this.page.waitForTimeout(1000);
      status = await this.getGroupStatus();
    }
    const result: GroupCancelResult = { cancelled: response.ok(), httpStatus: response.status(), message, status };
    logger.info(`Cancel Group: HTTP ${result.httpStatus} "${result.message}" → ${result.status}`);
    return result;
  }

  /** Cancel every rooming-list reservation of the group (they all carry the group's confirmation number). */
  async cancelGroupMembers(groupConfirmationNo: string, members: number): Promise<CancellationResult> {
    logger.info(`Cancelling ${members} member reservation(s) of group confirmation ${groupConfirmationNo}`);
    return this.reservations.cancelReservation(groupConfirmationNo, members, undefined, 'Automation: group cancellation');
  }

  /**
   * The whole cancellation: cancel the member reservations (when there are any), delete every block, cancel the group.
   * @returns the result of the final Cancel Group
   */
  async releaseAndCancelGroup(groupId: string, groupConfirmationNo: string, members: number): Promise<GroupCancelResult> {
    if (members > 0) await this.cancelGroupMembers(groupConfirmationNo, members);
    await this.groups.openGroup(groupId);
    await this.deleteAllGroupBlocks();
    return this.cancelGroup();
  }
}
