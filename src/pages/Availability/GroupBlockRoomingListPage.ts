import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { ChangeArrivalDatePage } from './ChangeArrivalDatePage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { FutureReservationAvailabilityPage } from './FutureReservationAvailabilityPage';

const UPDATE_GROUP_MASTER_API = '/GroupReservation/UpdateGroupMaster';
const GROUP_SEARCH_API = '/FrontDesk/Advance/GetGroupSearchData';
const GET_GROUP_BLOCK_API = '/GroupReservation/GetGroupBlock';
const UPDATE_GROUP_BLOCK_API = '/GroupReservation/UpdateGroupBlock';
const CREATE_ROOMING_LIST_API = '/GroupReservation/CreateRoomingList';
const UPDATE_STAY_API = '/GuestReservationSectional/Update_GuestStayDetails';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Mandatory New Group dropdowns, by the option LABEL shown in the list (the code is the secondary text). */
export interface GroupDropdownChoices {
  rateCode: string; // e.g. "BARRO" (code BRRO)
  marketSegment: string; // e.g. "CORPORATE GROUPS" (COGP)
  businessSource: string; // e.g. "BRAND WEBSITE" (IBE)
  domicile: string; // e.g. "India" (IN)
}

/** A group as created from Group Management. Dates are DD/MM/YYYY. */
export interface GroupRecord {
  groupId: string; // e.g. "200968261003"
  /** Confirmation number shared by the group and every rooming-list reservation, e.g. "10146524". */
  confirmationNo: string;
  groupName: string;
  arrivalDate: string;
  departureDate: string;
  releaseBlockOn: string;
}

/** One row of the Group Management grid. */
export interface GroupGridRow {
  groupId: string;
  groupName: string;
  arrivalDate: string;
  departureDate: string;
  reserveStatus: string; // NB (no block) | CF | …
  totalBlocked: number; // room-nights
  totalPickup: number; // room-nights
  yetToPickup: number; // room-nights
}

/** One night of a group block. `date` is DD/MM/YYYY. */
export interface GroupBlockNight {
  date: string;
  rooms: number;
  pickedUp: number;
  pax: number;
}

/** One night generated in the Group Block dialog before saving (Availability = rooms free before this block). */
export interface GeneratedBlockNight {
  date: string;
  availability: number;
  rooms: number;
}

/** A reservation created from a block's Rooming List. Dates are DD/MM/YYYY. */
export interface RoomingListReservation {
  roomTypeName: string;
  roomTypeCode: string;
  /** 12-digit reservation (stay) id, `guest_Id` in the API and in the Guest Management grid. */
  reservationId: string;
  lastName: string;
  firstName: string;
  arrivalDate: string;
  departureDate: string;
  status: string; // CF
}

/** One row of a block's Rooming List table. */
export interface RoomingListRow {
  lastName: string;
  firstName: string;
  arrivalDate: string;
  departureDate: string;
  roomTypeCode: string;
  rateCode: string;
  status: string;
}

/** Stay #1 on the per-stay Reservation Details view (…/DE/<reservation id>). Dates are DD/MM/YYYY. */
export interface GroupStayDetails {
  reservationId: string;
  confirmationNo: string;
  status: string;
  arrivalDate: string;
  departureDate: string;
  nights: number;
  roomTypeCode: string;
}

/** Outcome of a Stay Details Update: HTTP status of Update_GuestStayDetails and the SweetAlert text. */
export interface StayUpdateResult {
  ok: boolean;
  httpStatus: number;
  message: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "3 Oct, 2026" (block card) → "03/10/2026". */
function blockCardDateToDdMmYyyy(text: string): string {
  const match = text.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*,?\s+(\d{4})$/);
  if (!match) throw new Error(`Unexpected block date "${text}"`);
  const month = MONTHS.indexOf(match[2]) + 1;
  return `${match[1].padStart(2, '0')}/${String(month).padStart(2, '0')}/${match[3]}`;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Group → Group Blocks → Rooming List → modify a group reservation
// ──────────────────────────────────────────────────────────────

/**
 * Creates a group in Group Management, blocks rooms per room type, picks them up with Rooming List
 * reservations, and changes the stay dates of one of those reservations.
 * Availability grid capture comes from {@link FutureReservationAvailabilityPage}, Guest Management navigation from
 * {@link ReservationCancelAvailabilityPage}, and the Stay Details modal from {@link ChangeArrivalDatePage}.
 *
 * UI flow and quirks (verified live on QC2 / BDAR, 2026-11-06):
 * - Header search "group" → "Group Management" (`…/FDSK_QWGRP01`): an `app-data-grid` with `[data-col-field]` cells
 *   (`group_Id`, `group_Name`, `date_Arrive`, `date_Depart`, `reserve_Status`, `total_Blocked`, `total_Pickup`,
 *   `yet_To_Pickup`), grid search `input.search` (type + Enter), row `[title="Open"]` → `…/FDSK_QWGRP01/RC/<group id>`.
 *   The toolbar renders twice, so the New Group button is `button.app-toolbar__btn[title="New Group"]:visible`.
 * - New Group dialog: Group Name `input`, Arrival/Departure `date-range-control` (type `DD/MM/YYYY to DD/MM/YYYY` + Enter),
 *   Release Block On `date-control`, and `app-smart-dropdown`s (not ng-select) `[formcontrolname]` rate_grp_master,
 *   market_segment, business_source, member_domicile (Currency AED, Group Class REG and Payment CASH are pre-filled).
 *   A smart dropdown opens a CDK overlay with a search box `.sdd-search__input` and a VIRTUAL list (only ~20 options are
 *   rendered), so type the option label first. "No-Block" → POST `UpdateGroupMaster` → swal "Details created/updated
 *   successfully.". The group is listed with status NB and 0 blocked; it becomes CONFIRMED (CF) once a block is saved.
 * - Group Details header: `h5` "Group Details - <group id>", then badges: the confirmation number and the status.
 *   **Every rooming-list reservation gets this same confirmation number**; each has its own 12-digit reservation id.
 * - Group Block card "+" (`i.mdi-plus-circle`) → dialog: Room Type smart dropdown, "No of Rooms" + "Adult" number inputs
 *   (each in a plain div with its own `label-control`), "Generate dates" → one `tr#trYYYY-MM-DD` per NIGHT (the group's
 *   departure day is not blocked) with Availability / No of Rooms / Picked Up / Adult. Save → POST `UpdateGroupBlock` → swal.
 *   "Save & Add New" keeps the stale date table and a later swal OK raises "Please Enter Room Type", so use Save and
 *   reopen "+" for every room type.
 * - Each blocked room type is an accordion panel (`.accordion-item`, one open at a time) with per-night rows
 *   ("3 Oct, 2026", rooms, picked up, PAX) and its own `app-roominglist`: "+ Rooming List" → dialog "Rooming List" →
 *   "+" (`i.mdi-plus-circle`) → entry dialog pre-filled from the group (Last Name = group name, group dates, the block's
 *   room type, 1 room) → Ok adds a row → Save → POST `CreateRoomingList` (response `data[].guest_Id` = reservation id) →
 *   swal "Guest(s) reservation successfull." (sic). Its footer Close is `button.btn-light` (the header X is also "Close").
 * - Availability: a block takes its rooms off the grid at once (room type and Total Available, block nights only);
 *   picking them up with the rooming list does not change the grid again.
 * - Guest Management lists each rooming-list reservation as its own row (green "G" badge, `guest_Id` = reservation id,
 *   all with the group's confirmation number). Open goes straight to the per-stay view `…/FDSK_QWGST01/DE/<reservation id>`,
 *   not to `…/SE/<conf no>`, and shows "Stay #1 - <first> <last> <reservation id>" with the badge and the pencil.
 * - The Stay Details modal is the same `app-stay-edit` as for individual reservations. Moving a group stay outside the
 *   block's nights → HTTP 400 "Group Block not available (7005)". Inside the block, Update succeeds; the released nights
 *   go back to the BLOCK (Picked Up −1), not to general availability, so the grid does not change.
 * - Changing the group dates: header pencil (beside the status badge) → the same group form titled "Group Details", pre-filled,
 *   with Save instead of No-Block → POST `UpdateGroupMaster` → swal "Details created/updated successfully.". No confirm prompt,
 *   and **the dialog stays open after OK**: close it with its footer Close. Extending the departure adds the new night to every
 *   block with **0 rooms** (Block Summary gets an extra "<date> to <date> 0" line); blocked rooms, pickups, the rooming-list
 *   stays and the availability grid do not change.
 */
export class GroupBlockRoomingListPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Stay Details modal (set dates + Update). */
  readonly stayEdit: ChangeArrivalDatePage;
  /** Availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Guest Management navigation + filters. */
  readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Header search ── */
  private readonly globalSearchInput: Locator;

  /* ── Group Management grid ── */
  private readonly newGroupButton: Locator;
  private readonly gridRefreshButton: Locator;
  private readonly gridSearchInput: Locator;
  private readonly listViewRadio: Locator;
  private readonly listViewToggle: Locator;
  private readonly gridRows: Locator;

  /* ── New Group dialog ── */
  private readonly groupDialog: Locator;
  private readonly groupNameInput: Locator;
  private readonly groupDateRangeInput: Locator;
  private readonly releaseBlockOnInput: Locator;
  private readonly noBlockButton: Locator;
  private readonly groupSaveButton: Locator;
  private readonly groupCloseButton: Locator;

  /* ── Group Details ── */
  private readonly groupDetailsHeading: Locator;
  private readonly groupHeaderBadges: Locator;
  private readonly groupEditButton: Locator;
  private readonly groupArrivalDeparture: Locator;
  private readonly groupBlockCard: Locator;
  private readonly addBlockButton: Locator;
  private readonly blockPanels: Locator;

  /* ── Group Block dialog ── */
  private readonly blockDialog: Locator;
  private readonly blockRoomsInput: Locator;
  private readonly blockAdultInput: Locator;
  private readonly generateDatesButton: Locator;
  private readonly blockDateRows: Locator;
  private readonly blockSaveButton: Locator;

  /* ── Rooming List dialogs ── */
  private readonly roomingListDialog: Locator;
  private readonly roomingListAddButton: Locator;
  private readonly roomingListSaveButton: Locator;
  private readonly roomingListCloseButton: Locator;
  private readonly roomingEntryDialog: Locator;

  /* ── Smart dropdown overlay ── */
  private readonly dropdownSearchInput: Locator;
  private readonly dropdownOptions: Locator;

  /* ── Reservation Details (per stay) ── */
  private readonly guestDetailsHeading: Locator;
  private readonly stayHeading: Locator;
  private readonly stayEditButton: Locator;
  private readonly stayEditModal: Locator;
  private readonly stayArrivalValue: Locator;
  private readonly stayUpdateButton: Locator;
  private readonly stayCloseButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.stayEdit = new ChangeArrivalDatePage(page, context);
    this.future = this.stayEdit.future;
    this.reservations = this.stayEdit.reservations;

    // Header search
    this.globalSearchInput = this.page.locator('#search-options');

    // Group Management grid
    this.newGroupButton = this.page.locator('button.app-toolbar__btn[title="New Group"]:visible').first();
    this.gridRefreshButton = this.page.locator('button.app-toolbar__btn[title="Refresh"]:visible').first();
    this.gridSearchInput = this.page.locator('input.search').first();
    // View switch next to "Total: n": radio #CRD (cards) / #LST (list), each clicked through its label
    this.listViewRadio = this.page.locator('radio-button-list input#LST');
    this.listViewToggle = this.page.locator('radio-button-list label[for="LST"]');
    this.gridRows = this.page.locator('app-data-grid .dg-row');

    // New Group dialog
    this.groupDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-smart-dropdown[formcontrolname="rate_grp_master"]') }).last();
    this.groupNameInput = this.formField(this.groupDialog, 'Group Name').locator('input[type="text"]');
    this.groupDateRangeInput = this.groupDialog.locator('date-range-control input[type="text"]');
    this.releaseBlockOnInput = this.groupDialog.locator('date-control[formcontrolname="release_Block_On"] input[type="text"]');
    this.noBlockButton = this.groupDialog.getByRole('button', { name: 'No-Block', exact: true });
    this.groupSaveButton = this.groupDialog.getByRole('button', { name: 'Save', exact: true });
    this.groupCloseButton = this.groupDialog.locator('button.btn-light', { hasText: 'Close' });

    // Group Details
    this.groupDetailsHeading = this.page.locator('h5').filter({ hasText: /Group Details - \d+/ });
    const groupHeaderRow = this.page.locator('div.row').filter({ has: this.groupDetailsHeading }).last();
    this.groupHeaderBadges = groupHeaderRow.locator('span.badge');
    this.groupEditButton = groupHeaderRow.locator('button:has(i.mdi-pencil)').first();
    this.groupArrivalDeparture = this.page
      .locator('readonly-field')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Arrival\/Departure\s*$/ }) })
      .first()
      .locator('h6');
    this.groupBlockCard = this.page.locator('.card').filter({ has: this.page.locator('h5', { hasText: /^\s*Group Block\s*$/ }) }).last();
    this.addBlockButton = this.groupBlockCard.locator('button:has(i.mdi-plus-circle)').first();
    this.blockPanels = this.groupBlockCard.locator('.accordion-item');

    // Group Block dialog
    this.blockDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.getByRole('button', { name: 'Generate dates' }) }).last();
    this.blockRoomsInput = this.labelledNumberInput(this.blockDialog, 'No of Rooms');
    this.blockAdultInput = this.labelledNumberInput(this.blockDialog, 'Adult');
    this.generateDatesButton = this.blockDialog.getByRole('button', { name: 'Generate dates' });
    this.blockDateRows = this.blockDialog.locator('table tbody tr[id^="tr"]');
    this.blockSaveButton = this.blockDialog.getByRole('button', { name: 'Save', exact: true });

    // Rooming List dialogs (the list dialog and, on top of it, the entry dialog)
    this.roomingListDialog = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('th', { hasText: /^\s*Leader\s*$/ }) })
      .last();
    this.roomingListAddButton = this.roomingListDialog.locator('button:has(i.mdi-plus-circle)').first();
    this.roomingListSaveButton = this.roomingListDialog.getByRole('button', { name: 'Save', exact: true });
    this.roomingListCloseButton = this.roomingListDialog.locator('button.btn-light', { hasText: 'Close' });
    this.roomingEntryDialog = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Pay By\*?\s*$/ }) })
      .last();

    // Smart dropdown overlay (CDK)
    this.dropdownSearchInput = this.page.locator('.cdk-overlay-container .sdd-search__input');
    this.dropdownOptions = this.page.locator('.cdk-overlay-container [role="option"].sdd-option');

    // Reservation Details (per stay, …/DE/<reservation id>)
    this.guestDetailsHeading = this.page.locator('h5', { hasText: /Guest Details\s*\d+/ }).first();
    this.stayHeading = this.page.locator('h5').filter({ hasText: /^\s*Stay #1\b/ }).first();
    this.stayEditButton = this.page
      .locator('div.row')
      .filter({ has: this.page.locator('h5', { hasText: /^\s*Stay #1\b/ }) })
      .filter({ has: this.page.locator('span.badge') })
      .last()
      .locator('button:has(i.mdi-pencil)')
      .first();
    this.stayEditModal = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-stay-edit') }).last();
    this.stayArrivalValue = this.stayEditModal.locator('date-control[formcontrolname="startDate"] input[type="hidden"]');
    this.stayUpdateButton = this.stayEditModal.locator('button').filter({ hasText: /^\s*Update\s*$/ });
    this.stayCloseButton = this.stayEditModal.locator('button').filter({ hasText: /^\s*Close\s*$/ });

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  /** Form column (`col-*`) whose `label` reads `label` (optionally with the required "*"). */
  private formField(container: Locator, label: string): Locator {
    return container
      .locator('[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\*?\\s*$`) }) })
      .last();
  }

  /** Number input next to its own `label-control` (Group Block dialog: "No of Rooms", "Adult"). */
  private labelledNumberInput(container: Locator, label: string): Locator {
    return container
      .locator('label-control')
      .filter({ hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\s*$`) })
      .locator('xpath=..')
      .locator('input[type="number"]');
  }

  /** Accordion panel of the block for `roomTypeName`. */
  private blockPanel(roomTypeName: string): Locator {
    return this.blockPanels.filter({
      has: this.page.locator('.accordion-header span', { hasText: new RegExp(`^\\s*${escapeRegExp(roomTypeName)}\\s*$`) }),
    });
  }

  // ──────────────────────────────────────────────────────────────
  //  Shared helpers
  // ──────────────────────────────────────────────────────────────

  /**
   * Open `dropdown` (an `app-smart-dropdown`), type `label` into its search box and pick the option whose label is
   * exactly `label`. The list is virtual, so options further down are not rendered until searched for.
   */
  private async selectSmartDropdown(dropdown: Locator, label: string, description: string): Promise<void> {
    await this.elementActions.click(dropdown.locator('.sdd-control'), `${description} dropdown`);
    await this.dropdownSearchInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.dropdownSearchInput.fill(label);
    const option = this.dropdownOptions
      .filter({ has: this.page.locator('.sdd-option__label', { hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\s*$`) }) })
      .first();
    await this.elementActions.click(option, `${description} option "${label}"`);
    await this.dropdownSearchInput.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
  }

  /** Type `DD/MM/YYYY` (or a range) into a flatpickr text input and commit it with Enter. */
  private async typeDate(input: Locator, value: string): Promise<void> {
    await input.click();
    await input.fill('');
    await input.pressSequentially(value, { delay: 20 });
    await input.press('Enter');
  }

  /** Wait for the SweetAlert, read its message and click OK. */
  private async acknowledgeSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent()) ?? '').trim();
    await this.elementActions.click(this.swalConfirmButton, 'SweetAlert OK');
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  // ──────────────────────────────────────────────────────────────
  //  Group Management
  // ──────────────────────────────────────────────────────────────

  /** Header search "group" → Group Management, and wait for the grid. */
  async navigateToGroupManagement(): Promise<void> {
    // Typing (not fill) is needed for the header search to show its results
    await this.elementActions.click(this.globalSearchInput, 'Global search input');
    await this.globalSearchInput.fill('');
    await this.globalSearchInput.pressSequentially('group', { delay: 50 });
    await this.elementActions.click(this.page.locator('#page-topbar').getByText('Group Management', { exact: true }).first(), 'Group Management menu item');
    await this.page.waitForURL(/\/FDSK_QWGRP01(\?|$)/, { timeout: 60000 });
    await this.gridSearchInput.waitFor({ state: 'visible', timeout: 30000 });
    await this.ensureListView();
    logger.info('✅ Group Management loaded');
  }

  /**
   * Group Management can open in CARD view (seen on WEBMI, 2026-11-10), where there is no `app-data-grid` and none of
   * the `[data-col-field]` cells this page object reads. Switch to the list view when it is not selected.
   */
  private async ensureListView(): Promise<void> {
    if (!(await this.listViewToggle.isVisible().catch(() => false))) return;
    if (await this.listViewRadio.isChecked().catch(() => false)) return;
    await this.elementActions.click(this.listViewToggle, 'List view');
    await this.page.locator('app-data-grid').first().waitFor({ state: 'visible', timeout: 30000 });
    logger.info('Group Management switched to list view');
  }

  /**
   * Toolbar Refresh on Group Management. Coming back from a group's details, the grid shows the list loaded earlier
   * (stale status and totals, verified 2026-11-06), so reload it before reading values.
   */
  private async refreshGroupGrid(): Promise<void> {
    const reload = this.page.waitForResponse(r => r.url().includes(GROUP_SEARCH_API) && r.ok(), { timeout: 60000 });
    await this.gridRefreshButton.evaluate(el => (el as { click: () => void }).click());
    await reload;
  }

  /** Search the Group Management grid for `text` (group name or id) and return the matching row. */
  private async searchGroup(text: string): Promise<Locator> {
    const row = this.gridRows.filter({ hasText: text }).first();
    const search = async () => {
      await this.ensureListView();
      await this.gridSearchInput.fill('');
      await this.gridSearchInput.pressSequentially(text, { delay: 20 });
      await this.gridSearchInput.press('Enter');
    };
    await search();
    // Right after a save the grid can be back in card view or still hold the list loaded before (WEBMI, 2026-11-11):
    // reload it and search once more
    if (!(await row.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false))) {
      logger.warn(`Group "${text}" not in the grid yet. Refreshing Group Management and searching again`);
      await this.refreshGroupGrid().catch(() => {});
      await search();
      await row.waitFor({ state: 'visible', timeout: 30000 });
    }
    return row;
  }

  /**
   * Read the Group Management grid row of `groupNameOrId` (navigates to Group Management first).
   * Right after a group edit the row can still show the old values even after Refresh (verified 2026-11-06), so pass
   * `until` to refresh and re-read (up to ~30 s) until the row reflects the change; the last row read is returned either way.
   */
  async getGroupGridRow(groupNameOrId: string, until?: (row: GroupGridRow) => boolean): Promise<GroupGridRow> {
    await this.navigateToGroupManagement();
    let result: GroupGridRow;
    for (let attempt = 1; ; attempt++) {
      await this.refreshGroupGrid();
      const row = await this.searchGroup(groupNameOrId);
      const cell = async (field: string) => ((await row.locator(`[data-col-field="${field}"]`).textContent()) ?? '').trim();
      result = {
        groupId: await cell('group_Id'),
        groupName: await cell('group_Name'),
        arrivalDate: await cell('date_Arrive'),
        departureDate: await cell('date_Depart'),
        reserveStatus: await cell('reserve_Status'),
        totalBlocked: Number(await cell('total_Blocked')),
        totalPickup: Number(await cell('total_Pickup')),
        yetToPickup: Number(await cell('yet_To_Pickup')),
      };
      if (!until || until(result) || attempt === 6) break;
      logger.warn(`Group ${result.groupId} row not updated yet (attempt ${attempt}), refreshing again`);
      await this.page.waitForTimeout(5000);
    }
    logger.info(
      `Group ${result.groupId} "${result.groupName}" ${result.arrivalDate} → ${result.departureDate} ${result.reserveStatus}: ` +
        `blocked ${result.totalBlocked}, picked up ${result.totalPickup}, yet to pick up ${result.yetToPickup}`
    );
    return result;
  }

  /**
   * New Group → name, Arrival/Departure, Release Block On and the mandatory dropdowns → No-Block → swal OK.
   * Then reads the new group's id from the grid.
   * @param arrivalDate / departureDate / releaseBlockOn DD/MM/YYYY
   */
  async createGroup(
    groupName: string,
    arrivalDate: string,
    departureDate: string,
    releaseBlockOn: string,
    choices: GroupDropdownChoices
  ): Promise<{ groupId: string; message: string }> {
    logger.info(`Creating group "${groupName}" ${arrivalDate} → ${departureDate} (release block on ${releaseBlockOn})`);
    await this.elementActions.click(this.newGroupButton, 'New Group');
    await this.groupNameInput.waitFor({ state: 'visible', timeout: 30000 });

    await this.elementActions.sendKeys(this.groupNameInput, groupName, 'Group Name');
    await this.typeDate(this.groupDateRangeInput, `${arrivalDate} to ${departureDate}`);
    await this.typeDate(this.releaseBlockOnInput, releaseBlockOn);
    await this.selectSmartDropdown(this.groupDialog.locator('app-smart-dropdown[formcontrolname="rate_grp_master"]'), choices.rateCode, 'Rate Code');
    await this.selectSmartDropdown(this.groupDialog.locator('app-smart-dropdown[formcontrolname="market_segment"]'), choices.marketSegment, 'Market Segment');
    await this.selectSmartDropdown(this.groupDialog.locator('app-smart-dropdown[formcontrolname="business_source"]'), choices.businessSource, 'Business Source');
    await this.selectSmartDropdown(this.groupDialog.locator('app-smart-dropdown[formcontrolname="member_domicile"]'), choices.domicile, 'Domicile Code');

    const saved = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_MASTER_API), { timeout: 60000 });
    await this.elementActions.click(this.noBlockButton, 'No-Block');
    const response = await saved;
    if (!response.ok()) throw new Error(`UpdateGroupMaster returned HTTP ${response.status()}`);
    const message = await this.acknowledgeSwal();
    await this.groupDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});

    const row = await this.searchGroup(groupName);
    const groupId = ((await row.locator('[data-col-field="group_Id"]').textContent()) ?? '').trim();
    logger.info(`✅ Group "${groupName}" created: ${groupId} (${message})`);
    return { groupId, message };
  }

  /**
   * Open group `groupId` from Group Management (…/RC/<group id>).
   * @param statusLegend status legend to click first (its `li.legend__item` title, e.g. "Inhouse") for a group the default
   *   "Status: Reserved" filter hides. The legend sticks until Group Management is left and reopened (verified 2026-11-11).
   */
  async openGroup(groupId: string, statusLegend = ''): Promise<void> {
    if (this.page.url().includes(`/RC/${groupId}`) && (await this.groupDetailsHeading.isVisible().catch(() => false))) return;
    await this.navigateToGroupManagement();
    if (statusLegend) {
      const reload = this.page.waitForResponse(r => r.url().includes(GROUP_SEARCH_API) && r.ok(), { timeout: 30000 }).catch(() => null);
      await this.elementActions.click(
        this.page.locator(`li.legend__item[title="${statusLegend}"] button.legend__button`),
        `${statusLegend} legend (Group Management)`
      );
      await reload;
    }
    const row = await this.searchGroup(groupId);
    const blockLoaded = this.page.waitForResponse(r => r.url().includes(GET_GROUP_BLOCK_API) && r.ok(), { timeout: 60000 }).catch(() => null);
    // Row action icons can be covered by the grid overlay → JS click
    await row.locator('[title="Open"]').first().evaluate(el => (el as { click: () => void }).click());
    await this.page.waitForURL(url => url.href.includes(`/RC/${groupId}`), { timeout: 60000 });
    await this.groupDetailsHeading.waitFor({ state: 'visible', timeout: 60000 });
    await blockLoaded;
    logger.info(`✅ Group ${groupId} opened`);
  }

  /** Confirmation number and status badges of the open group (e.g. { "10146524", "CONFIRMED" }). */
  async getGroupHeader(): Promise<{ confirmationNo: string; status: string }> {
    const badges = (await this.groupHeaderBadges.allTextContents()).map(t => t.trim());
    const confirmationNo = badges.find(b => /^\d+$/.test(b)) ?? '';
    // In-house groups show "IH-HOUSE" (sic, 2026-11-26), hence the hyphen
    const status = badges.find(b => /^[A-Z][A-Z -]+$/.test(b)) ?? '';
    return { confirmationNo, status };
  }

  /** Arrival and departure (DD/MM/YYYY) shown in the open group's details. */
  async getGroupDates(): Promise<{ arrivalDate: string; departureDate: string }> {
    const text = ((await this.groupArrivalDeparture.textContent()) ?? '').trim();
    const [arrivalDate = '', departureDate = ''] = text.split(/\s+to\s+/);
    return { arrivalDate, departureDate };
  }

  /**
   * On the open group: header pencil → Arrival/Departure → Save → swal OK → Close (the edit dialog stays open after
   * saving), then wait until the details show the new dates.
   * @param newArrival / newDeparture DD/MM/YYYY
   * @returns the swal message
   */
  async changeGroupDates(newArrival: string, newDeparture: string): Promise<string> {
    const current = await this.getGroupDates();
    logger.info(`Group dates ${current.arrivalDate} → ${current.departureDate} changing to ${newArrival} → ${newDeparture}`);
    await this.elementActions.click(this.groupEditButton, 'Group Details edit (pencil)');
    await this.groupDateRangeInput.waitFor({ state: 'visible', timeout: 30000 });
    // The form is filled from GetGroupMaster; wait for the current range before replacing it
    const rangeValue = this.groupDialog.locator('date-range-control input[type="hidden"]');
    for (let i = 0; i < 30 && !(await rangeValue.inputValue().catch(() => '')); i++) await this.page.waitForTimeout(1000);
    await this.typeDate(this.groupDateRangeInput, `${newArrival} to ${newDeparture}`);

    const saved = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_MASTER_API), { timeout: 60000 });
    await this.elementActions.click(this.groupSaveButton, 'Save (Group Details)');
    const response = await saved;
    if (!response.ok()) throw new Error(`UpdateGroupMaster returned HTTP ${response.status()}`);
    const message = await this.acknowledgeSwal();
    if (await this.groupDialog.isVisible().catch(() => false)) {
      await this.elementActions.click(this.groupCloseButton, 'Close (Group Details)');
    }
    await this.groupDialog.waitFor({ state: 'detached', timeout: 15000 });

    for (let i = 0; i < 30; i++) {
      const shown = await this.getGroupDates();
      if (shown.arrivalDate === newArrival && shown.departureDate === newDeparture) break;
      await this.page.waitForTimeout(1000);
    }
    logger.info(`✅ Group dates saved: ${message}`);
    return message;
  }

  // ──────────────────────────────────────────────────────────────
  //  Group Block
  // ──────────────────────────────────────────────────────────────

  /**
   * On the open group: Group Block "+" → room type, rooms and adults → Generate dates → Save → swal OK.
   * @returns the nights generated in the dialog (with the availability it showed) and the swal message
   */
  async addGroupBlock(roomTypeName: string, rooms: number, adults = 1): Promise<{ nights: GeneratedBlockNight[]; message: string }> {
    logger.info(`Adding group block: ${rooms} × "${roomTypeName}"`);
    await this.elementActions.click(this.addBlockButton, 'Group Block +');
    await this.generateDatesButton.waitFor({ state: 'visible', timeout: 30000 });

    await this.selectSmartDropdown(this.blockDialog.locator('app-smart-dropdown').first(), roomTypeName, 'Room Type');
    await this.blockRoomsInput.fill(String(rooms));
    await this.blockAdultInput.fill(String(adults));
    await this.elementActions.click(this.generateDatesButton, 'Generate dates');
    await this.blockDateRows.first().waitFor({ state: 'visible', timeout: 30000 });

    const nights: GeneratedBlockNight[] = [];
    for (const row of await this.blockDateRows.all()) {
      const cells = row.locator('td');
      nights.push({
        date: ((await cells.nth(0).textContent()) ?? '').trim(),
        availability: parseInt(((await cells.nth(1).textContent()) ?? '').trim(), 10),
        rooms: Number(await cells.nth(2).locator('input').inputValue()),
      });
    }
    logger.info(`Generated nights: ${nights.map(n => `${n.date} avail ${n.availability} rooms ${n.rooms}`).join('; ')}`);

    const saved = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_BLOCK_API), { timeout: 60000 });
    await this.elementActions.click(this.blockSaveButton, 'Save (Group Block)');
    const response = await saved;
    if (!response.ok()) throw new Error(`UpdateGroupBlock returned HTTP ${response.status()}`);
    const message = await this.acknowledgeSwal();
    await this.blockDialog.waitFor({ state: 'detached', timeout: 15000 });
    await this.blockPanel(roomTypeName).waitFor({ state: 'visible', timeout: 30000 });
    logger.info(`✅ Block "${roomTypeName}" saved: ${message}`);
    return { nights, message };
  }

  /** Expand the block panel of `roomTypeName` (only one panel is open at a time). */
  private async expandBlockPanel(roomTypeName: string): Promise<Locator> {
    const panel = this.blockPanel(roomTypeName);
    await panel.waitFor({ state: 'visible', timeout: 30000 });
    const header = panel.locator('.accordion-button').first();
    if ((await header.getAttribute('aria-expanded')) !== 'true') {
      await this.elementActions.click(panel.locator('.accordion-header span', { hasText: roomTypeName }).first(), `Block panel "${roomTypeName}"`);
      await panel.locator('app-roominglist').waitFor({ state: 'visible', timeout: 15000 });
    }
    return panel;
  }

  /** Per-night rooms / picked up / PAX of the block for `roomTypeName` on the open group. */
  async getBlockNights(roomTypeName: string): Promise<GroupBlockNight[]> {
    const panel = await this.expandBlockPanel(roomTypeName);
    const rows = panel.locator('.accordion-body > .row.border-top').filter({ hasNot: this.page.locator('h5') });
    const nights: GroupBlockNight[] = [];
    for (const row of await rows.all()) {
      const values = (await row.locator('span').allTextContents()).map(v => v.trim());
      nights.push({
        date: blockCardDateToDdMmYyyy(values[0]),
        rooms: Number(values[1]),
        pickedUp: Number(values[2]),
        pax: Number(values[3]),
      });
    }
    logger.info(`Block "${roomTypeName}": ${nights.map(n => `${n.date} ${n.pickedUp}/${n.rooms}`).join(', ')} (picked up/rooms)`);
    return nights;
  }

  /** Reload the block card (it is refreshed after saves, but not after a stay is changed elsewhere). */
  async reloadGroup(groupId: string): Promise<void> {
    await this.navigateToGroupManagement();
    await this.openGroup(groupId);
  }

  // ──────────────────────────────────────────────────────────────
  //  Rooming List
  // ──────────────────────────────────────────────────────────────

  /**
   * Block panel `roomTypeName` → "+ Rooming List" → "+" → last/first name (rest pre-filled from the group and block) →
   * Ok → Save → swal OK → Close. Creates one reservation for one room of that block.
   */
  async createRoomingListReservation(roomTypeName: string, lastName: string, firstName: string): Promise<{ reservation: RoomingListReservation; message: string }> {
    logger.info(`Rooming list for "${roomTypeName}": ${firstName} ${lastName}`);
    const panel = await this.expandBlockPanel(roomTypeName);
    await this.elementActions.click(panel.locator('app-roominglist button', { hasText: '+ Rooming List' }), '+ Rooming List');
    await this.roomingListAddButton.waitFor({ state: 'visible', timeout: 30000 });

    // QC2 sometimes fails the rate lookup behind "+" with a swal "The service is unavailable." and no entry form
    // (verified 2026-11-06): acknowledge it and press "+" again
    const lastNameInput = this.formField(this.roomingEntryDialog, 'Last Name').locator('input');
    for (let attempt = 1; ; attempt++) {
      await this.elementActions.click(this.roomingListAddButton, 'Rooming List +');
      await lastNameInput.or(this.swalPopup).first().waitFor({ state: 'visible', timeout: 30000 });
      if (!(await this.swalPopup.isVisible())) break;
      const error = await this.acknowledgeSwal();
      if (attempt === 3) throw new Error(`Rooming list entry form did not open: "${error}"`);
      logger.warn(`Rooming list entry form did not open ("${error}"), retrying`);
    }
    // The room type shows its code first and its name once the dropdown data has loaded
    const roomTypeLabel = this.formField(this.roomingEntryDialog, 'Room Type').locator('.sdd-single__label');
    let entryRoomType = '';
    for (let i = 0; i < 20 && entryRoomType !== roomTypeName; i++) {
      if (i > 0) await this.page.waitForTimeout(500);
      entryRoomType = ((await roomTypeLabel.textContent()) ?? '').trim();
    }
    if (entryRoomType !== roomTypeName) {
      throw new Error(`Rooming list entry is pre-filled with room type "${entryRoomType}", expected "${roomTypeName}"`);
    }
    await this.elementActions.sendKeys(lastNameInput, lastName, 'Last Name');
    await this.elementActions.sendKeys(this.formField(this.roomingEntryDialog, 'First Name').locator('input'), firstName, 'First Name');
    await this.elementActions.click(this.roomingEntryDialog.getByRole('button', { name: 'Ok', exact: true }), 'Ok (rooming list entry)');
    await this.roomingEntryDialog.waitFor({ state: 'detached', timeout: 15000 });

    const created = this.page.waitForResponse(r => r.url().includes(CREATE_ROOMING_LIST_API), { timeout: 60000 });
    await this.elementActions.click(this.roomingListSaveButton, 'Save (Rooming List)');
    const response = await created;
    if (!response.ok()) throw new Error(`CreateRoomingList returned HTTP ${response.status()}`);
    const body = (await response.json()) as {
      data?: { guest_Id: string; last_Name: string; first_Name: string; date_Arrive: string; date_Depart: string; reserve_Status: string }[];
    };
    const guest = body.data?.find(g => g.last_Name === lastName);
    if (!guest) throw new Error(`CreateRoomingList response has no reservation for "${lastName}"`);
    const message = await this.acknowledgeSwal();
    await this.elementActions.click(this.roomingListCloseButton, 'Close (Rooming List)');
    await this.roomingListDialog.waitFor({ state: 'detached', timeout: 15000 });

    const isoToDdMmYyyy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
    const reservation: RoomingListReservation = {
      roomTypeName,
      roomTypeCode: '',
      reservationId: guest.guest_Id,
      lastName,
      firstName,
      arrivalDate: isoToDdMmYyyy(guest.date_Arrive),
      departureDate: isoToDdMmYyyy(guest.date_Depart),
      status: guest.reserve_Status,
    };
    const [row] = (await this.getRoomingList(roomTypeName)).filter(r => r.lastName === lastName);
    reservation.roomTypeCode = row?.roomTypeCode ?? '';
    logger.info(`✅ Reservation ${reservation.reservationId} ${reservation.arrivalDate} → ${reservation.departureDate} ${reservation.status}: ${message}`);
    return { reservation, message };
  }

  /** Rows of the Rooming List table in the block panel of `roomTypeName`. */
  async getRoomingList(roomTypeName: string): Promise<RoomingListRow[]> {
    const panel = await this.expandBlockPanel(roomTypeName);
    const rows: RoomingListRow[] = [];
    for (const row of await panel.locator('app-roominglist table tbody tr').all()) {
      const cells = (await row.locator('td').allTextContents()).map(c => c.trim());
      rows.push({
        lastName: cells[1],
        firstName: cells[2],
        arrivalDate: cells[3],
        departureDate: cells[4],
        roomTypeCode: cells[5].split('/')[0].trim(),
        rateCode: cells[6],
        status: cells[7],
      });
    }
    return rows;
  }

  // ──────────────────────────────────────────────────────────────
  //  Group reservation (per-stay Reservation Details)
  // ──────────────────────────────────────────────────────────────

  /** Guest Management → search `reservationId` → Open → …/DE/<reservation id>. */
  async openGroupReservation(reservationId: string): Promise<void> {
    logger.info(`Opening group reservation ${reservationId} from Guest Management`);
    await this.reservations.navigateToGuestManagement();
    await this.reservations.clearQuickSearchFilter();
    await this.reservations.selectAllStatusFilter();

    const row = this.gridRows.filter({ has: this.page.locator('[data-col-field="guest_Id"]', { hasText: reservationId }) }).first();
    await this.gridSearchInput.fill('');
    await this.gridSearchInput.pressSequentially(reservationId, { delay: 30 });
    await this.gridSearchInput.press('Enter');
    await row.waitFor({ state: 'visible', timeout: 30000 });
    // Row action icons are covered by overlays → JS click
    await row.locator('[title="Open"]').first().evaluate(el => (el as { click: () => void }).click());
    await this.page.waitForURL(url => url.href.includes(`/DE/${reservationId}`), { timeout: 60000 });
    await this.stayHeading.waitFor({ state: 'visible', timeout: 90000 });
    logger.info(`✅ Reservation ${reservationId} opened`);
  }

  /** Value (`h6`) of the `readonly-field` labelled `label` in the Stay #1 section. */
  private async readStayField(label: string): Promise<string> {
    const field = this.page
      .locator('readonly-field')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\s*$`) }) })
      .first();
    return ((await field.locator('h6').first().textContent({ timeout: 15000 })) ?? '').replace(/\s+/g, ' ').trim();
  }

  /** Read Stay #1 (dates, nights, status, room type code) and the confirmation number of the open per-stay view. */
  async getGroupStayDetails(): Promise<GroupStayDetails> {
    await this.stayHeading.waitFor({ state: 'visible', timeout: 60000 });
    const headingRow = this.page.locator('div.row').filter({ has: this.stayHeading }).filter({ has: this.page.locator('span.badge') }).last();
    const [arrivalDate = '', departureDate = ''] = (await this.readStayField('Arrival/Departure')).split(/\s+to\s+/);
    const details: GroupStayDetails = {
      reservationId: ((await headingRow.textContent()) ?? '').match(/\b(\d{12})\b/)?.[1] ?? '',
      confirmationNo: ((await this.guestDetailsHeading.textContent()) ?? '').match(/(\d+)/)?.[1] ?? '',
      status: ((await headingRow.locator('span.badge').first().textContent()) ?? '').trim(),
      arrivalDate,
      departureDate,
      nights: parseInt(await this.readStayField('Nights'), 10),
      roomTypeCode: ((await this.page.locator('app-checkin-assign-room .room-type').first().textContent()) ?? '').trim(),
    };
    logger.info(
      `Stay ${details.reservationId} (conf ${details.confirmationNo}) ${details.status}: ${details.roomTypeCode}, ` +
        `${details.arrivalDate} → ${details.departureDate}, ${details.nights} night(s)`
    );
    return details;
  }

  /**
   * On the open per-stay view: pencil → Stay Details → set Arrival and Departure → Update.
   * Never throws on a rejected update: the result carries the HTTP status and swal text, and a rejected edit is
   * closed without saving.
   * @param newArrival / newDeparture DD/MM/YYYY
   */
  async changeStayDates(newArrival: string, newDeparture: string): Promise<StayUpdateResult> {
    await this.elementActions.click(this.stayEditButton, 'Stay #1 edit (pencil)');
    // The form is filled from Get_GuestStayDetails; wait until Arrival holds a date before changing anything
    let currentArrival = '';
    for (let i = 0; i < 30 && !/^\d{4}-\d{2}-\d{2}$/.test(currentArrival); i++) {
      if (i > 0) await this.page.waitForTimeout(1000);
      currentArrival = await this.stayArrivalValue.inputValue().catch(() => '');
    }
    if (!currentArrival) throw new Error('Stay Details modal never loaded the current Arrival date');

    // Keep arrival < departure after every single change: move the departure first when the stay moves later
    const toIso = (d: string) => d.split('/').reverse().join('-');
    if (toIso(newArrival) > currentArrival) {
      await this.stayEdit.setStayDate('departure', newDeparture);
      await this.stayEdit.setStayDate('arrival', newArrival);
    } else {
      await this.stayEdit.setStayDate('arrival', newArrival);
      await this.stayEdit.setStayDate('departure', newDeparture);
    }
    logger.info(`Stay dates set to ${newArrival} → ${newDeparture}; updating`);

    const updated = this.page.waitForResponse(r => r.url().includes(UPDATE_STAY_API), { timeout: 60000 });
    await this.elementActions.click(this.stayUpdateButton, 'Update (Stay Details)');
    const response = await updated;
    const message = await this.acknowledgeSwal();
    if (response.ok()) {
      await this.stayEditModal.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    } else {
      await this.elementActions.click(this.stayCloseButton, 'Close (Stay Details)');
      await this.stayEditModal.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    }
    logger.info(`Update_GuestStayDetails HTTP ${response.status()}: ${message}`);
    return { ok: response.ok(), httpStatus: response.status(), message };
  }
}
