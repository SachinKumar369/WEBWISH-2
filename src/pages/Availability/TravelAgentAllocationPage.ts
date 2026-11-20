import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { AgentMaintenancePage, NewAgentDetails } from './AgentMaintenancePage';
import { AgentAllotmentPage } from './AgentAllotmentPage';
import { ExtendDepartureDatePage } from './ExtendDepartureDatePage';
import { FutureReservationAvailabilityPage, FutureStay } from './FutureReservationAvailabilityPage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';

const CREATE_ALLOTMENT_API = '/Marketing/Allotments/CreateAllotments';
const DELETE_ALLOTMENT_API = '/Marketing/Allotments/DeleteAllotments';
const ALLOTMENT_LIST_API = '/Marketing/Allotments/GetAllotmentsList';
const SPLIT_ALLOTMENT_API = '/Marketing/Allotments/UpdateRangeSplitAllotments';
const ALLOTMENT_USAGE_API = '/Marketing/Allotments/GetAllotmentsUsage';
const CREATE_RESERVATION_API = '/GuestReservation/CreateReservation';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** One row of an agent's Allotment list. Dates are DD/MM/YYYY, both inclusive. */
export interface AllotmentRow {
  dateFrom: string;
  dateTo: string;
  /** Room type CODE (the list shows the code, e.g. "BTRM"). */
  roomTypeCode: string;
  blocked: number;
}

/** Outcome of an allotment save / update / delete. A refusal by the app is returned, not thrown. */
export interface AllotmentActionResult {
  /** True when the app accepted the change. */
  ok: boolean;
  /** HTTP status of the allotment API call (0 when the app answered before sending a request). */
  httpStatus: number;
  /** SweetAlert text: the success message, or the app's reason for refusing. */
  message: string;
}

/** One day of an allotment row's Usage dialog. */
export interface AllotmentUsageDay {
  /** DD/MM/YYYY */
  date: string;
  blocked: number;
  released: number;
  pickedUp: number;
  available: number;
}

/** Result of {@link TravelAgentAllocationPage.bookForAgent}. */
export interface AgentBookingResult {
  confirmationNo: string;
  roomType: string;
  roomsBooked: number;
  lastName: string;
  stay: FutureStay;
  /** `allot_Id` the app sent with the reservation: the agent code when the booking draws on the allotment, '' otherwise. */
  allotmentId: string;
  /** True when the app asked "Room not available from Allotment. Allot from General?" (answered Yes). */
  generalInventoryPrompt: boolean;
  /** `travel_Agent_Id` the app sent with the reservation. */
  travelAgentId: string;
  /** "N Rooms" per stay night on the room selection page, before the rooms were added. */
  selectionPageAvailability: number[];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** DD/MM/YYYY → YYYY-MM-DD. */
function toIso(ddmmyyyy: string): string {
  return ddmmyyyy.split('/').reverse().join('-');
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Travel agent allocation (allotment) and agent bookings
// ──────────────────────────────────────────────────────────────

/**
 * Allocates rooms to a travel agent (Marketing → Agent Maintenance → agent → Sections → Allotment), changes and
 * removes the allocation, reads its usage, and books reservations for the agent against it.
 * Creating the agent comes from {@link AgentMaintenancePage}, opening it from {@link AgentAllotmentPage}, booking /
 * cancelling / stay edits from the reservation page objects.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-11):
 * - **Agent Maintenance** (`…/Marketing/MKTG_MKT25A`): header search "agent main" → "Agent Maintenance". Card view;
 *   the toolbar can render twice (`button[title="New Account"]`). Agent detail: `…/MKTG_MKT25A/T/<id>`, toolbar
 *   Sections → Allotment / Reservation Details / Contact Details / Contracts / Call Logs / Language Setup / Discount Mask.
 * - **Allotment list** (`app-allotments-list`, title "Allotment"): header buttons "+" (`i.mdi-plus-circle`), delete,
 *   refresh; a plain `<table>` Date From | Date To | Room Type (CODE) | Blocked; row icons Edit (`bx-edit-alt`),
 *   Exceptions (`bx-block`, rooms per weekday), RangeSplit (`bx-cut`), Auto Release (`bxs-up-arrow-circle`),
 *   Usage (`bx-shopping-bag`).
 * - **Add** (`app-allotments-input`, title "Allotments"): `date-control[formcontrolname="date_From" | "date_To"]`
 *   (flatpickr: type DD/MM/YYYY + Enter), Room Type ng-select (`drop-down-searchable[formcontrolname="room_Type"]`,
 *   options "CODE  Name"), Blocked (`webwish-input[formcontrolname="blocked"] input`). Save → POST
 *   `Marketing/Allotments/CreateAllotments` (`update_Ind: false`) → swal "Details created/updated successfully." →
 *   the form closes. Date To is INCLUSIVE: 01/11 → 05/11 blocks five grid days.
 * - **Edit** (pencil): the same form with both dates DISABLED (only Room Type and Blocked can change); buttons
 *   Update / Delete / Close. Update → `CreateAllotments` (`update_Ind: true`) → swal; the form STAYS OPEN.
 *   Delete → swal "Do you want to delete the selected record?" (Yes/No) → POST `DeleteAllotments` → swal
 *   "Data Deleted Successfully."; the form closes.
 * - **Dates of an allotment cannot be edited.** They change only by deleting the row and adding a new one
 *   ({@link changeAllotmentDates}), or by RangeSplit (splits one row into up to three with the same Blocked).
 * - **Availability:** the Quick Access grid drops by Blocked on every day From…To for that room type and in Total
 *   Available (Total Booked rises, Total Saleable doesn't move); an update moves it by the difference; a delete
 *   gives everything back at once.
 * - **Usage** (`app-allotments-usage-list`): Date | days | Blocked | Released | Picked Up | Available per day.
 * - **Refusals:** Blocked below the picked-up rooms → HTTP 400 "Blocked cannot be less than Picked Up (7634)";
 *   deleting a row with pick-up → HTTP 400 "Picked-Up exists! (839)".
 * - **Booking for the agent:** New Reservation → Stay Details → "Booked Thru" (`bookthru-control`, an ngbDropdown)
 *   → Agent `app-smart-dropdown` (type the name into `.sdd-search__input`, options show name + code) and the
 *   unlabeled CHECKBOX beside it. Only with that checkbox ticked does the reservation draw on the allotment
 *   (`CreateReservation` carries `allot_Id` = agent code, `allot_Type: "T"`); unticked, the agent is only recorded
 *   (`travel_Agent_Id`) and the rooms come from general inventory. Set the dates BEFORE picking the agent.
 * - **Pick-up:** an allotment booking leaves the grid unchanged on the stay nights (the rooms were already blocked)
 *   and raises Picked Up in Usage.
 * - **More rooms than the allotment has left** (checkbox ticked): the app asks "Room not available from Allotment.
 *   Allot from General?" (Yes/No). After Yes the booking is saved, nothing is picked up and all rooms come from
 *   general inventory (grid − rooms).
 * - **A range split resets Picked Up** of the split rows to 0 (seen 2026-11-11), which makes them deletable again.
 *   Blocked 0 is rejected: "Blocked Count must be greater than zero".
 * - **Defects seen on QC2 (2026-11-11):** (1) the pick-up is also counted on the DEPARTURE day, so the grid rises
 *   by the booked rooms on that day; (2) cancelling the reservation does not reduce Picked Up, so the grid ends
 *   above "baseline − Blocked" and the row can no longer be deleted (839). {@link releaseAllotment} then splits
 *   off and deletes the days without pick-up and lowers Blocked of the rest to the picked-up count.
 * - Adding a night to an agent reservation asks "The new agreed rate is zero. Do you want to Continue..?" (Yes/No)
 *   before `Update_GuestStayDetails` ({@link changeAgentStayDeparture} answers Yes).
 * - The room list sometimes doesn't load after Next: reload, go back to Stay Details and repeat the step
 *   ({@link bookForAgent} retries that way).
 */
export class TravelAgentAllocationPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Create an agent (Profile Details dialog). */
  readonly agents: AgentMaintenancePage;
  /** Open an agent from the Agent Maintenance grid. */
  readonly agentGrid: AgentAllotmentPage;
  /** Stay Details edit dialog (`stayEdit`) and the shared reservation page objects. */
  readonly extendStay: ExtendDepartureDatePage;
  /** Booking steps + availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel reservations. */
  readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Header search / Agent Maintenance ── */
  private readonly headerSearchInput: Locator;
  private readonly agentMaintenanceResult: Locator;
  private readonly guestManagementResult: Locator;
  private readonly newAccountButton: Locator;
  private readonly sectionsButton: Locator;
  private readonly allotmentMenuItem: Locator;

  /* ── Allotment list dialog ── */
  private readonly allotmentListDialog: Locator;
  private readonly allotmentRows: Locator;
  private readonly addAllotmentButton: Locator;
  private readonly allotmentListCloseButton: Locator;

  /* ── Allotment add / edit form ── */
  private readonly allotmentForm: Locator;
  private readonly dateFromInput: Locator;
  private readonly dateFromValue: Locator;
  private readonly dateToInput: Locator;
  private readonly dateToValue: Locator;
  private readonly roomTypeSelect: Locator;
  private readonly roomTypeOptions: Locator;
  private readonly blockedInput: Locator;
  private readonly formSaveButton: Locator;
  private readonly formUpdateButton: Locator;
  private readonly formDeleteButton: Locator;
  private readonly formCloseButton: Locator;

  /* ── Allotment usage dialog ── */
  private readonly usageDialog: Locator;
  private readonly usageRows: Locator;
  private readonly usageCloseButton: Locator;

  /* ── Allotment range split dialog ── */
  private readonly splitDialog: Locator;
  private readonly splitDateFromInput: Locator;
  private readonly splitDateFromValue: Locator;
  private readonly splitDateToInput: Locator;
  private readonly splitDateToValue: Locator;
  private readonly splitSaveButton: Locator;
  private readonly splitCloseButton: Locator;

  /* ── New Reservation: Booked Thru ── */
  private readonly bookedThru: Locator;
  private readonly bookedThruToggle: Locator;
  private readonly bookedThruMenu: Locator;
  private readonly bookedThruAgentField: Locator;
  private readonly agentDropdown: Locator;
  private readonly agentAllotmentCheckbox: Locator;
  private readonly smartDropdownSearch: Locator;
  private readonly smartDropdownOptions: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.agents = new AgentMaintenancePage(page, context);
    this.agentGrid = new AgentAllotmentPage(page, context);
    this.extendStay = new ExtendDepartureDatePage(page, context);
    this.future = this.extendStay.future;
    this.reservations = this.extendStay.reservations;

    // Header search / Agent Maintenance
    this.headerSearchInput = this.page.locator('#search-options');
    this.agentMaintenanceResult = this.page.locator('#page-topbar').getByText('Agent Maintenance', { exact: true }).first();
    this.guestManagementResult = this.page.locator('#page-topbar').getByText('Guest Management', { exact: true }).first();
    this.newAccountButton = this.page.locator('button[title="New Account"]:visible').first();
    this.sectionsButton = this.page.locator('button').filter({ hasText: /^\s*Sections\s*$/ }).first();
    this.allotmentMenuItem = this.page.locator('.dropdown-menu.show').getByText('Allotment', { exact: true });

    // Allotment list dialog
    this.allotmentListDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-allotments-list') });
    this.allotmentRows = this.allotmentListDialog.locator('table tbody tr');
    this.addAllotmentButton = this.allotmentListDialog.locator('list-header-button button:has(i.mdi-plus-circle)');
    this.allotmentListCloseButton = this.allotmentListDialog.locator('input-footer-button button').filter({ hasText: /^\s*Close\s*$/ });

    // Allotment add / edit form
    this.allotmentForm = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-allotments-input') });
    this.dateFromInput = this.allotmentForm.locator('date-control[formcontrolname="date_From"] input[type="text"]');
    this.dateFromValue = this.allotmentForm.locator('date-control[formcontrolname="date_From"] input[type="hidden"]');
    this.dateToInput = this.allotmentForm.locator('date-control[formcontrolname="date_To"] input[type="text"]');
    this.dateToValue = this.allotmentForm.locator('date-control[formcontrolname="date_To"] input[type="hidden"]');
    this.roomTypeSelect = this.allotmentForm.locator('drop-down-searchable[formcontrolname="room_Type"] ng-select');
    this.roomTypeOptions = this.page.locator('ng-dropdown-panel .ng-option');
    this.blockedInput = this.allotmentForm.locator('webwish-input[formcontrolname="blocked"] input');
    const formButtons = this.allotmentForm.locator('input-footer-button button');
    this.formSaveButton = formButtons.filter({ hasText: /^\s*Save\s*$/ });
    this.formUpdateButton = formButtons.filter({ hasText: /^\s*Update\s*$/ });
    this.formDeleteButton = formButtons.filter({ hasText: /^\s*Delete\s*$/ });
    this.formCloseButton = formButtons.filter({ hasText: /^\s*Close\s*$/ });

    // Allotment usage dialog
    this.usageDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-allotments-usage-list') });
    this.usageRows = this.usageDialog.locator('table tbody tr');
    this.usageCloseButton = this.usageDialog.locator('input-footer-button button').filter({ hasText: /^\s*Close\s*$/ });

    // Allotment range split dialog
    this.splitDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-allotment-range-split') });
    this.splitDateFromInput = this.splitDialog.locator('date-control[formcontrolname="date_From"] input[type="text"]');
    this.splitDateFromValue = this.splitDialog.locator('date-control[formcontrolname="date_From"] input[type="hidden"]');
    this.splitDateToInput = this.splitDialog.locator('date-control[formcontrolname="date_To"] input[type="text"]');
    this.splitDateToValue = this.splitDialog.locator('date-control[formcontrolname="date_To"] input[type="hidden"]');
    this.splitSaveButton = this.splitDialog.locator('input-footer-button button').filter({ hasText: /^\s*Save\s*$/ });
    this.splitCloseButton = this.splitDialog.locator('input-footer-button button').filter({ hasText: /^\s*Close\s*$/ });

    // New Reservation: Booked Thru
    this.bookedThru = this.page.locator('bookthru-control');
    this.bookedThruToggle = this.bookedThru.locator('[ngbdropdowntoggle]');
    this.bookedThruMenu = this.bookedThru.locator('.dropdown-menu.show');
    this.bookedThruAgentField = this.bookedThru.locator('.col-12').filter({ has: this.page.locator('label', { hasText: /^\s*Agent\s*$/ }) });
    this.agentDropdown = this.bookedThruAgentField.locator('.sdd-control');
    this.agentAllotmentCheckbox = this.bookedThruAgentField.locator('input[type="checkbox"]');
    this.smartDropdownSearch = this.page.locator('.cdk-overlay-container .sdd-search__input').first();
    this.smartDropdownOptions = this.page.locator('.cdk-overlay-container [role="option"].sdd-option');

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  // ──────────────────────────────────────────────────────────────
  //  Helpers
  // ──────────────────────────────────────────────────────────────

  /** Read the visible SweetAlert (title + text), click its confirm button (OK / Yes) and wait for it to close. */
  private async confirmSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
    await this.elementActions.click(this.swalConfirmButton, `SweetAlert confirm ("${message}")`);
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  /** Type a DD/MM/YYYY date into a flatpickr input, commit it and check the hidden ISO value. */
  private async typeDate(input: Locator, value: Locator, date: string, description: string): Promise<void> {
    await this.elementActions.click(input, description);
    await input.fill('');
    await input.pressSequentially(date, { delay: 20 });
    await input.press('Enter'); // commits the flatpickr date
    const actual = await value.inputValue();
    if (actual !== toIso(date)) {
      throw new Error(`${description} not applied: expected "${toIso(date)}", field holds "${actual}"`);
    }
  }

  /** The Allotment list row for `dateFrom` → `dateTo` (DD/MM/YYYY). */
  private allotmentRow(dateFrom: string, dateTo: string): Locator {
    return this.allotmentRows
      .filter({ has: this.page.locator('td:nth-child(2)', { hasText: new RegExp(`^\\s*${escapeRegExp(dateFrom)}\\s*$`) }) })
      .filter({ has: this.page.locator('td:nth-child(3)', { hasText: new RegExp(`^\\s*${escapeRegExp(dateTo)}\\s*$`) }) })
      .first();
  }

  /**
   * Click a button of the allotment form, wait for `api` and the SweetAlert(s) that follow, and report the outcome.
   * A leading question swal (delete confirmation) is answered with Yes.
   */
  private async submitAllotmentForm(button: Locator, description: string, api: string): Promise<AllotmentActionResult> {
    const responsePromise = this.page.waitForResponse(r => r.url().includes(api), { timeout: 60000 }).then(r => r, () => null);
    const listReloaded = this.page.waitForResponse(r => r.url().includes(ALLOTMENT_LIST_API), { timeout: 20000 }).then(r => r, () => null);
    await this.elementActions.click(button, description);

    let message = await this.confirmSwal();
    if (/do you want to delete/i.test(message)) {
      message = await this.confirmSwal(60000);
    }
    const response = await Promise.race([responsePromise, this.page.waitForTimeout(5000).then(() => null)]);
    const result: AllotmentActionResult = { ok: !!response && response.ok(), httpStatus: response ? response.status() : 0, message };
    if (result.ok) await listReloaded;

    // Update leaves the form open (also after a refusal); Save and Delete close it
    if (await this.allotmentForm.isVisible().catch(() => false)) {
      await this.formCloseButton.click({ timeout: 5000 }).catch(() => {});
    }
    await this.allotmentForm.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1000);
    logger.info(`${description}: HTTP ${result.httpStatus} "${result.message}"`);
    return result;
  }

  /** Open the edit form (pencil) of the allotment row `dateFrom` → `dateTo`. */
  private async openAllotmentEdit(dateFrom: string, dateTo: string): Promise<void> {
    await this.openAllotments();
    const row = this.allotmentRow(dateFrom, dateTo);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await this.elementActions.click(row.locator('i.bx-edit-alt'), `Edit allotment ${dateFrom} → ${dateTo} (pencil)`);
    await this.formUpdateButton.waitFor({ state: 'visible', timeout: 20000 });
    // The form is filled from the row; wait for its Blocked value
    for (let i = 0; i < 20 && !(await this.blockedInput.inputValue().catch(() => '')); i++) {
      await this.page.waitForTimeout(500);
    }
  }

  // ──────────────────────────────────────────────────────────────
  //  Agent
  // ──────────────────────────────────────────────────────────────

  /** Open Marketing → Agent Maintenance through the header search. */
  async navigateToAgentMaintenance(): Promise<void> {
    logger.info('Navigating to Agent Maintenance (header search)');
    if (/MKTG_MKT25A/.test(this.page.url())) {
      // Re-selecting the screen you are on doesn't reload it, so an open agent would stay open: leave the screen first
      await this.elementActions.click(this.headerSearchInput, 'Header search');
      await this.headerSearchInput.fill('');
      await this.headerSearchInput.pressSequentially('guest mana', { delay: 60 });
      await this.elementActions.click(this.guestManagementResult, 'Header search result "Guest Management"');
      await this.page.waitForURL(url => !/MKTG_MKT25A/.test(url.toString()), { timeout: 30000 });
      await this.page.waitForTimeout(1500);
    }
    await this.elementActions.click(this.headerSearchInput, 'Header search');
    await this.headerSearchInput.fill('');
    await this.headerSearchInput.pressSequentially('agent main', { delay: 60 }); // fill() shows no results
    await this.elementActions.click(this.agentMaintenanceResult, 'Header search result "Agent Maintenance"');
    await this.newAccountButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.page.waitForTimeout(1500);
  }

  /** Whether the detail page of `agentName` is the current page. */
  async isOnAgent(agentName: string): Promise<boolean> {
    if (!/MKTG_MKT25A\/T\//.test(this.page.url())) return false;
    const name = this.page.locator('h4, h5, h6').filter({ hasText: new RegExp(`^\\s*${escapeRegExp(agentName)}\\s*$`) }).first();
    return (await name.isVisible().catch(() => false)) && (await this.sectionsButton.isVisible().catch(() => false));
  }

  /** Create a travel agent (Agent Maintenance → New Account → Save) and open its detail page. */
  async createAgent(details: NewAgentDetails): Promise<void> {
    await this.navigateToAgentMaintenance();
    await this.agents.createAgentAndConfirm(details);
    await this.page.waitForTimeout(1500);
    await this.openAgent(details.agentName);
  }

  /** Open the detail page of `agentName` (no-op when it is already open). */
  async openAgent(agentName: string): Promise<void> {
    if (await this.isOnAgent(agentName)) return;
    if (!(await this.newAccountButton.isVisible().catch(() => false)) || /MKTG_MKT25A\/T\//.test(this.page.url())) {
      await this.navigateToAgentMaintenance();
    }
    await this.agentGrid.openAgent(agentName);
    await this.sectionsButton.waitFor({ state: 'visible', timeout: 30000 });
    if (!(await this.isOnAgent(agentName))) {
      throw new Error(`Agent "${agentName}" was not opened (page: ${this.page.url()})`);
    }
  }

  // ──────────────────────────────────────────────────────────────
  //  Allotment list
  // ──────────────────────────────────────────────────────────────

  /** On the agent detail page: Sections → Allotment (no-op when the list is already open). */
  async openAllotments(): Promise<void> {
    if (await this.allotmentListDialog.isVisible().catch(() => false)) return;
    const listLoaded = this.page.waitForResponse(r => r.url().includes(ALLOTMENT_LIST_API), { timeout: 30000 }).then(r => r, () => null);
    await this.elementActions.click(this.sectionsButton, 'Sections');
    await this.elementActions.click(this.allotmentMenuItem, 'Sections → Allotment');
    await this.allotmentListDialog.waitFor({ state: 'visible', timeout: 20000 });
    await listLoaded;
    await this.page.waitForTimeout(800);
  }

  /** Close the Allotment list (and any allotment dialog left on top of it). */
  async closeAllotments(): Promise<void> {
    if (await this.usageDialog.isVisible().catch(() => false)) await this.usageCloseButton.click({ timeout: 5000 }).catch(() => {});
    if (await this.allotmentForm.isVisible().catch(() => false)) await this.formCloseButton.click({ timeout: 5000 }).catch(() => {});
    if (await this.allotmentListDialog.isVisible().catch(() => false)) {
      await this.elementActions.click(this.allotmentListCloseButton, 'Allotment list Close');
    }
    // The dialog fades out; the Quick Access button behind it is clickable only once it is gone
    await this.allotmentListDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  }

  /** The agent's allotment rows, as listed. */
  async getAllotments(): Promise<AllotmentRow[]> {
    await this.openAllotments();
    const rows: AllotmentRow[] = [];
    for (const row of await this.allotmentRows.all()) {
      const cells = (await row.locator('td').allTextContents()).map(c => c.trim());
      // [checkbox, Date From, Date To, Room Type, Blocked, actions]
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(cells[1] ?? '')) {
        rows.push({ dateFrom: cells[1], dateTo: cells[2], roomTypeCode: cells[3], blocked: parseInt(cells[4], 10) });
      }
    }
    return rows;
  }

  // ──────────────────────────────────────────────────────────────
  //  Allocate / change / release
  // ──────────────────────────────────────────────────────────────

  /**
   * Allocate `blocked` rooms of `roomTypeName` to the open agent for `dateFrom` … `dateTo` (both inclusive):
   * "+" → dates → Room Type → Blocked → Save.
   * @param roomTypeName room type NAME as the availability grid shows it (the option reads "CODE  Name")
   */
  async addAllotment(dateFrom: string, dateTo: string, roomTypeName: string, blocked: number): Promise<AllotmentActionResult> {
    logger.info(`Allotment: ${blocked} × "${roomTypeName}" for ${dateFrom} → ${dateTo}`);
    await this.openAllotments();
    await this.elementActions.click(this.addAllotmentButton, 'Add allotment (+)');
    await this.formSaveButton.waitFor({ state: 'visible', timeout: 20000 });

    await this.typeDate(this.dateFromInput, this.dateFromValue, dateFrom, 'Date From');
    await this.typeDate(this.dateToInput, this.dateToValue, dateTo, 'Date To');

    await this.elementActions.click(this.roomTypeSelect, 'Room Type dropdown');
    const option = this.roomTypeOptions.filter({ hasText: new RegExp(`\\s${escapeRegExp(roomTypeName)}\\s*$`) }).first();
    await this.elementActions.click(option, `Room Type option "${roomTypeName}"`);

    await this.blockedInput.fill(String(blocked));
    await this.blockedInput.press('Tab');
    return this.submitAllotmentForm(this.formSaveButton, 'Save allotment', CREATE_ALLOTMENT_API);
  }

  /** Change the Blocked count of the allotment row `dateFrom` → `dateTo` (pencil → Blocked → Update). */
  async updateAllotmentBlocked(dateFrom: string, dateTo: string, blocked: number): Promise<AllotmentActionResult> {
    logger.info(`Allotment ${dateFrom} → ${dateTo}: setting Blocked to ${blocked}`);
    await this.openAllotmentEdit(dateFrom, dateTo);
    await this.blockedInput.fill(String(blocked));
    await this.blockedInput.press('Tab');
    return this.submitAllotmentForm(this.formUpdateButton, `Update allotment (Blocked ${blocked})`, CREATE_ALLOTMENT_API);
  }

  /** Delete the allotment row `dateFrom` → `dateTo` (pencil → Delete → Yes). */
  async deleteAllotment(dateFrom: string, dateTo: string): Promise<AllotmentActionResult> {
    logger.info(`Allotment ${dateFrom} → ${dateTo}: deleting`);
    await this.openAllotmentEdit(dateFrom, dateTo);
    return this.submitAllotmentForm(this.formDeleteButton, 'Delete allotment', DELETE_ALLOTMENT_API);
  }

  /**
   * Move an allotment to other dates. The edit form keeps both dates read-only, so the row is deleted and a new
   * one with the same room type and Blocked count is added for the new dates.
   * @returns the outcome of the delete and of the add (the add is skipped when the delete is refused)
   */
  async changeAllotmentDates(
    oldDateFrom: string,
    oldDateTo: string,
    newDateFrom: string,
    newDateTo: string,
    roomTypeName: string,
    blocked: number
  ): Promise<{ removed: AllotmentActionResult; added: AllotmentActionResult | null }> {
    logger.info(`Allotment ${oldDateFrom} → ${oldDateTo}: moving to ${newDateFrom} → ${newDateTo}`);
    const removed = await this.deleteAllotment(oldDateFrom, oldDateTo);
    const added = removed.ok ? await this.addAllotment(newDateFrom, newDateTo, roomTypeName, blocked) : null;
    return { removed, added };
  }

  /** Per-day usage (Blocked / Released / Picked Up / Available) of the allotment row `dateFrom` → `dateTo`. */
  async getAllotmentUsage(dateFrom: string, dateTo: string): Promise<AllotmentUsageDay[]> {
    await this.openAllotments();
    const row = this.allotmentRow(dateFrom, dateTo);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    const loaded = this.page.waitForResponse(r => r.url().includes(ALLOTMENT_USAGE_API), { timeout: 30000 }).then(r => r, () => null);
    await this.elementActions.click(row.locator('i.bx-shopping-bag'), `Usage of allotment ${dateFrom} → ${dateTo}`);
    await this.usageDialog.waitFor({ state: 'visible', timeout: 20000 });
    await loaded;
    await this.usageRows.first().waitFor({ state: 'visible', timeout: 20000 });

    const usage: AllotmentUsageDay[] = [];
    for (const usageRow of await this.usageRows.all()) {
      const cells = (await usageRow.locator('td').allTextContents()).map(c => c.trim()).filter(c => c !== '');
      // [Date, day name, Blocked, Released, Picked Up, Available]
      const dateIndex = cells.findIndex(c => /^\d{2}\/\d{2}\/\d{4}$/.test(c));
      if (dateIndex === -1) continue;
      const [blocked, released, pickedUp, available] = cells.slice(dateIndex + 2, dateIndex + 6).map(c => parseInt(c, 10));
      usage.push({ date: cells[dateIndex], blocked, released, pickedUp, available });
    }
    await this.elementActions.click(this.usageCloseButton, 'Allotment Usage Close');
    await this.usageDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    logger.info(`Usage ${dateFrom} → ${dateTo}: ${usage.map(u => `${u.date} blocked ${u.blocked}, picked up ${u.pickedUp}, available ${u.available}`).join(' | ')}`);
    return usage;
  }

  /**
   * Split the allotment row `dateFrom` → `dateTo` so that `splitFrom` … `splitTo` becomes a row of its own
   * (row icon RangeSplit → Date From / Date To → Save). Every resulting row keeps the Blocked count; availability
   * doesn't move.
   */
  async splitAllotment(dateFrom: string, dateTo: string, splitFrom: string, splitTo: string): Promise<AllotmentActionResult> {
    logger.info(`Allotment ${dateFrom} → ${dateTo}: splitting off ${splitFrom} → ${splitTo}`);
    await this.openAllotments();
    const row = this.allotmentRow(dateFrom, dateTo);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await this.elementActions.click(row.locator('i.bx-cut'), `RangeSplit of allotment ${dateFrom} → ${dateTo}`);
    await this.splitSaveButton.waitFor({ state: 'visible', timeout: 20000 });
    await this.typeDate(this.splitDateFromInput, this.splitDateFromValue, splitFrom, 'Range Split Date From');
    await this.typeDate(this.splitDateToInput, this.splitDateToValue, splitTo, 'Range Split Date To');

    const responsePromise = this.page.waitForResponse(r => r.url().includes(SPLIT_ALLOTMENT_API), { timeout: 60000 }).then(r => r, () => null);
    await this.elementActions.click(this.splitSaveButton, 'Save (Range Split)');
    const message = await this.confirmSwal();
    const response = await Promise.race([responsePromise, this.page.waitForTimeout(5000).then(() => null)]);
    if (await this.splitDialog.isVisible().catch(() => false)) {
      await this.splitCloseButton.click({ timeout: 5000 }).catch(() => {});
    }
    await this.splitDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(1000);
    const result: AllotmentActionResult = { ok: !!response && response.ok(), httpStatus: response ? response.status() : 0, message };
    logger.info(`Range split: HTTP ${result.httpStatus} "${result.message}"`);
    return result;
  }

  /**
   * Give back the rooms of the allotment row `dateFrom` → `dateTo`: delete it. When the app refuses because of
   * pick-up ("Picked-Up exists! (839)"), the row is range-split first (a split row starts again with Picked Up 0,
   * so it can be deleted) and every resulting row is deleted; a row that still can't be deleted gets its Blocked
   * lowered to the picked-up count (the lowest the app accepts), so it holds no free rooms.
   */
  async releaseAllotment(dateFrom: string, dateTo: string): Promise<AllotmentActionResult> {
    let result = await this.deleteAllotment(dateFrom, dateTo);
    if (result.ok) return result;
    logger.warn(`Allotment ${dateFrom} → ${dateTo} can't be deleted ("${result.message}"); splitting it and releasing the parts`);

    if (dateFrom !== dateTo) {
      // Split off the days without pick-up when they are one block, the first day otherwise
      const usage = await this.getAllotmentUsage(dateFrom, dateTo);
      const unused = usage.map((u, i) => (u.pickedUp === 0 ? i : -1)).filter(i => i !== -1);
      const oneBlock = unused.length > 0 && unused.length < usage.length && unused[unused.length - 1] - unused[0] === unused.length - 1;
      const [splitFrom, splitTo] = oneBlock ? [usage[unused[0]].date, usage[unused[unused.length - 1]].date] : [dateFrom, dateFrom];
      await this.splitAllotment(dateFrom, dateTo, splitFrom, splitTo);
    }

    const [isoFrom, isoTo] = [toIso(dateFrom), toIso(dateTo)];
    for (const row of await this.getAllotments()) {
      if (toIso(row.dateFrom) < isoFrom || toIso(row.dateTo) > isoTo) continue;
      result = await this.deleteAllotment(row.dateFrom, row.dateTo);
      if (result.ok) continue;
      const pickedUp = Math.max(0, ...(await this.getAllotmentUsage(row.dateFrom, row.dateTo)).map(u => u.pickedUp));
      // Blocked 0 is rejected ("Blocked Count must be greater than zero"), and so is Blocked below the pick-up (7634)
      if (pickedUp > 0 && row.blocked !== pickedUp) result = await this.updateAllotmentBlocked(row.dateFrom, row.dateTo, pickedUp);
      else if (pickedUp > 0) result = { ok: true, httpStatus: result.httpStatus, message: `${result.message}; Blocked already equals Picked Up (${pickedUp})` };
    }
    return result;
  }

  // ──────────────────────────────────────────────────────────────
  //  Stay of an agent reservation
  // ──────────────────────────────────────────────────────────────

  /**
   * Change the departure date of single-stay reservation `confirmationNo` (Stay Details pencil → Departure → Update).
   * An agent reservation can answer Update with the question "The new agreed rate is zero. Do you want to
   * Continue..?" before it saves (seen when a night is added, 2026-11-11); it is answered with Yes.
   * @param newDeparture DD/MM/YYYY
   * @returns the save message and whether the zero-rate question was asked
   */
  async changeAgentStayDeparture(confirmationNo: string, newDeparture: string): Promise<{ message: string; zeroRatePrompt: boolean }> {
    await this.closeAllotments();
    const stayEdit = this.extendStay.stayEdit;
    const current = await stayEdit.openStayEdit(confirmationNo);
    logger.info(`Reservation ${confirmationNo}: departure ${current.departure} → ${toIso(newDeparture)} (arrival ${current.arrival})`);
    await stayEdit.setStayDate('departure', newDeparture);

    const saving = stayEdit.saveStayEdit(); // waits for Update_GuestStayDetails, then confirms the result popup
    saving.catch(() => {}); // awaited below
    const question = this.swalPopup.filter({ hasText: /agreed rate is zero/i });
    const zeroRatePrompt = await question.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
    if (zeroRatePrompt) {
      await this.elementActions.click(this.swalConfirmButton, 'Yes ("The new agreed rate is zero. Do you want to Continue..?")');
    }
    const message = await saving;
    logger.info(`Reservation ${confirmationNo}: departure changed ("${message}"${zeroRatePrompt ? ', zero-rate question answered Yes' : ''})`);
    return { message, zeroRatePrompt };
  }

  // ──────────────────────────────────────────────────────────────
  //  Reservation for the agent
  // ──────────────────────────────────────────────────────────────

  /**
   * On New Reservation → Stay Details: Booked Thru → Agent = `agentName`, and tick (or leave unticked) the checkbox
   * beside it that makes the reservation draw on the agent's allotment.
   */
  async selectBookedThruAgent(agentName: string, useAllotment: boolean): Promise<void> {
    logger.info(`Booked Thru: agent "${agentName}", use allotment = ${useAllotment}`);
    await this.elementActions.click(this.bookedThruToggle, 'Booked Thru');
    await this.bookedThruMenu.waitFor({ state: 'visible', timeout: 10000 });
    await this.elementActions.click(this.agentDropdown, 'Booked Thru → Agent dropdown');
    await this.smartDropdownSearch.waitFor({ state: 'visible', timeout: 10000 });
    await this.smartDropdownSearch.pressSequentially(agentName, { delay: 30 });
    const option = this.smartDropdownOptions.filter({ hasText: agentName }).first();
    await option.waitFor({ state: 'visible', timeout: 20000 });
    await this.elementActions.click(option, `Agent option "${agentName}"`);
    await this.page.waitForTimeout(800);

    if ((await this.agentAllotmentCheckbox.isChecked()) !== useAllotment) {
      // Its label is empty and shares for="false" with the Corporate / Operator checkboxes: click the input itself
      await this.agentAllotmentCheckbox.click({ force: true });
    }
    if ((await this.agentAllotmentCheckbox.isChecked()) !== useAllotment) {
      throw new Error(`Agent allotment checkbox is not ${useAllotment ? 'ticked' : 'unticked'}`);
    }

    await this.elementActions.click(this.bookedThruToggle, 'Booked Thru (close)');
    await this.bookedThruMenu.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    const shown = ((await this.bookedThruToggle.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    if (!shown.includes(agentName)) {
      throw new Error(`Booked Thru shows "${shown}", expected agent "${agentName}"`);
    }
  }

  /**
   * Book `numberOfRooms` × `roomType` for `stay` through agent `agentName` in one reservation.
   * Guest Management → New Reservation → stay dates → Booked Thru agent (+ allotment checkbox) → Next → rooms →
   * guest details → confirm. When the room list doesn't load after Next, the page is reloaded and the Stay Details
   * step is repeated.
   * @param useAllotment tick the checkbox beside the agent, so the rooms are picked up from the agent's allotment
   */
  async bookForAgent(
    agentName: string,
    roomType: string,
    numberOfRooms: number,
    stay: FutureStay,
    lastName: string,
    useAllotment = true
  ): Promise<AgentBookingResult> {
    logger.info(
      `Booking ${numberOfRooms} × "${roomType}" for ${stay.arrivalDate} → ${stay.departureDate} through agent "${agentName}" ` +
        `(${useAllotment ? 'from the allotment' : 'general inventory'}), guest "${lastName}"`
    );
    const MAX_ATTEMPTS = 3;
    const booking = this.future.availability;
    await this.closeAllotments(); // an open allotment dialog blocks the header search
    await booking.navigateToGuestManagement();
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await booking.clickNewReservation();
      await this.future.setStayDates(stay); // before the agent: the date picker's Escape must not touch Booked Thru
      await this.selectBookedThruAgent(agentName, useAllotment);
      await booking.clickNextToRoomSelection();

      if ((await booking.isRoomListLoaded()) && !(await booking.isProcessingMessageVisible())) break;
      if (attempt === MAX_ATTEMPTS) {
        logger.warn('Room list still not loaded on the last attempt. Waiting for the table anyway...');
        break;
      }
      logger.warn(`Room list did not load (attempt ${attempt}). Reloading the page and repeating the Stay Details step...`);
      await this.page.reload();
      await booking.navigateToGuestManagement();
    }
    await booking.waitForRoomSelectionTableLoaded();

    const selectionPageAvailability = await this.future.getStayNightAvailability(roomType, stay);
    logger.info(`Room selection "${roomType}" per night: ${selectionPageAvailability.join(', ')}`);
    const createdRequest = this.page
      .waitForRequest(r => r.url().endsWith(CREATE_RESERVATION_API) && r.method() === 'POST', { timeout: 180000 })
      .then(r => r.postData() ?? '', () => '');
    const createdResponse = this.page
      .waitForResponse(r => r.url().endsWith(CREATE_RESERVATION_API) && r.request().method() === 'POST', { timeout: 180000 })
      .then(async r => ({ ok: r.ok(), body: await r.text().catch(() => '') }), () => null);

    // More rooms than the allotment has left: "Room not available from Allotment. Allot from General?" → Yes
    const fromGeneral = this.swalPopup.filter({ hasText: /Allot from General/i });
    let generalInventoryPrompt = false;
    let watching = true;
    const watcher = (async () => {
      while (watching) {
        if (await fromGeneral.isVisible().catch(() => false)) {
          generalInventoryPrompt = true;
          await this.swalConfirmButton.click({ timeout: 5000 }).catch(() => {});
        }
        await this.page.waitForTimeout(500);
      }
    })();

    let confirmationNo = '';
    try {
      if (!(await booking.selectRoomsByType(roomType, numberOfRooms))) {
        throw new Error(`Room type "${roomType}" not found on the room selection page`);
      }
      confirmationNo = await this.future.completeBooking(lastName);
    } catch (error) {
      watching = false;
      await watcher;
      // QC sometimes answers a follow-up request with an error popup although the reservation was created:
      // take the confirmation number from the CreateReservation response so the booking isn't left behind unnoticed
      const popup = (await this.swalPopup.isVisible().catch(() => false)) ? await this.confirmSwal(5000).catch(() => '') : '';
      const response = await Promise.race([createdResponse, this.page.waitForTimeout(5000).then(() => null)]);
      const reason = (error as Error).message.split('\n')[0];
      logger.warn(
        `Booking did not reach the confirmation panel (${reason}); popup: "${popup}"; ` +
          `CreateReservation: ${response ? response.body.slice(0, 300) : 'no response'}`
      );
      const created = response?.ok ? response.body.match(/confirmation[_a-z]*"\s*:\s*"?(\d{6,})/i)?.[1] : undefined;
      if (!created) throw error;
      confirmationNo = created;
    } finally {
      watching = false;
      await watcher;
    }
    const payload = await createdRequest;
    const field = (name: string) => payload.match(new RegExp(`"${name}":"([^"]*)"`))?.[1] ?? '';
    const result: AgentBookingResult = {
      confirmationNo,
      roomType,
      roomsBooked: numberOfRooms,
      lastName,
      stay,
      allotmentId: field('allot_Id'),
      generalInventoryPrompt,
      travelAgentId: field('travel_Agent_Id'),
      selectionPageAvailability,
    };
    logger.info(
      `Reservation ${confirmationNo}: ${numberOfRooms} × ${roomType}, ${stay.arrivalDate} → ${stay.departureDate}, ` +
        `travel_Agent_Id "${result.travelAgentId}", allot_Id "${result.allotmentId}"`
    );
    return result;
  }
}
