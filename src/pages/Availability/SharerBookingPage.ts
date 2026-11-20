import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { PostAdvancePage } from '../Cashiering/PostAdvancePage';
import { RecreateAvailabilityPage } from './RecreateAvailabilityPage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { addDaysToDate, FutureReservationAvailabilityPage, FutureStay } from './FutureReservationAvailabilityPage';
import { MultiNightReservationPage } from './MultiNightReservationPage';
import { ChangeArrivalDatePage } from './ChangeArrivalDatePage';
import { InHouseCancelAfterRoomTypeChangePage } from './InHouseCancelAfterRoomTypeChangePage';

const GET_SHARER_API = '/GuestReservationSectional/GetSharer';
const CREATE_SHARER_API = '/GuestReservationSectional/CreateSharerReservation';
const UPDATE_SHARER_API = '/GuestReservationSectional/UpdateSharerInfo';
const VALIDATE_CHECKIN_API = '/ReservationCheckin/Validate_ChekinMandatoryFields';
const CHECKIN_API = '/ReservationCheckin/Checkin_MultiReservations';
const CHARGE_POSTING_API = '/ReservationCheckout/GetChargePostingDetails';
const CHECKOUT_API = '/ReservationCheckout/GuestCheckout';
const SETTLE_API = '/Cashiering/Posting/UpdateOtherCharges';
const DELINK_API = '/ReservationActions/DelinkSharer';

/**
 * `message` of a refused add when the room is full: the app shows no error, the Sharer Details dialog just stops
 * offering the ⊕ button (4 guests on WEBMI "Classic Heritage", verified 2026-11-10).
 */
export const ADD_SHARER_NOT_OFFERED = 'Add sharer (+) is not offered: the room has reached its occupancy limit';

// ──────────────────────────────────────────────────────────────
//  Types & helpers
// ──────────────────────────────────────────────────────────────

/** A guest who shares the room of an existing reservation. Dates are DD/MM/YYYY (see {@link FutureStay}). */
export interface SharerGuest {
  lastName: string;
  firstName?: string;
  stay: FutureStay;
  /** Expected arrival time (HH:MM). Required by the form. */
  arrivalTime?: string;
  /** Expected departure time (HH:MM). Required by the form. */
  departureTime?: string;
}

/** One row of the "Sharer Details" grid (the primary guest is row 1). */
export interface SharerRow {
  name: string;
  arrivalDate: string;
  departureDate: string;
  guestRate: number;
  /** Status code: CF confirmed, IH in-house, … */
  status: string;
}

/** Result of {@link SharerBookingPage.addSharer}. */
export interface AddSharerResult {
  /** SweetAlert after the sharer was created. */
  message: string;
  /** True when the departure was extended past the primary guest's in a second step (the sharer's Stay Details). */
  departureExtended: boolean;
  /** Sharer Details grid after the save. */
  rows: SharerRow[];
}

/** What the app answered to one add-sharer form (internal to the page object). */
interface SharerFormResult {
  added: boolean;
  message: string;
  httpStatus: number;
  /** Departure typed into the form (DD/MM/YYYY). */
  departureInForm: string;
  /** The requested departure is later than the form accepts and still has to be set on the sharer's own stay. */
  departurePending: boolean;
}

/** Result of {@link SharerBookingPage.tryAddSharer} / {@link SharerBookingPage.addSharerOnOpenGuestView}. */
export interface TryAddSharerResult {
  /** False when the app refused the sharer. */
  added: boolean;
  /** SweetAlert / API message: the success text, or the app's reason for refusing. */
  message: string;
  /** HTTP status of `CreateSharerReservation` (0 when the app refused before any request). */
  httpStatus: number;
  /** Sharer Details grid afterwards. */
  rows: SharerRow[];
}

/** Result of {@link SharerBookingPage.checkInGuest}. */
export interface SharerCheckInResult {
  roomNo: string;
  message: string;
  status: string;
}

/** Result of {@link SharerBookingPage.checkOutGuest}. */
export interface SharerCheckOutResult {
  /** True when the app asked which guest(s) of the shared room to check out. */
  guestPickerShown: boolean;
  /** Amount settled in cash because the app refused the check-out with "Account not balanced" (0 when none). */
  settledAmount: number;
  /** HTTP status of `ReservationCheckout/GuestCheckout`. */
  httpStatus: number;
  /** `message` of the API response. */
  apiMessage: string;
  /** SweetAlert text shown afterwards, '' when none. */
  popupMessage: string;
}

/** Availability grid columns (0 = business date) on which at least one of `stays` occupies the room. */
export function unionNightColumns(stays: FutureStay[]): number[] {
  const columns = new Set<number>();
  for (const stay of stays) {
    for (let night = 0; night < stay.nights; night++) columns.add(stay.offsetDays + night);
  }
  return [...columns].sort((a, b) => a - b);
}

/** DD/MM/YYYY → YYYY-MM-DD (flatpickr hidden-input format, also sortable as text). */
function toIso(ddmmyyyy: string): string {
  return ddmmyyyy.split('/').reverse().join('-');
}

/** YYYY-MM-DD → DD/MM/YYYY. */
function fromIso(iso: string): string {
  return iso.split('-').reverse().join('/');
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Sharer booking (several guests in one room)
// ──────────────────────────────────────────────────────────────

/**
 * Adds sharers to a reservation, cancels / checks in / checks out the guests of a shared room one by one.
 * Booking, the availability grid and cancelling come from {@link MultiNightReservationPage}, room assignment from
 * {@link InHouseCancelAfterRoomTypeChangePage} and the cashiering password dialog from {@link PostAdvancePage}.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-10):
 * - **Sharers dialog:** Reservation Details → toolbar **Sections → Sharers** → NGB modal "Sharer Details"
 *   (`app-sharers-list`, loads via POST `GuestReservationSectional/GetSharer`): an "Agreed Rate" amount input, an
 *   `app-data-grid` with one row per guest (`[data-col-field]`: `last_name`, `date_Arrive`, `date_Depart`, `guest_Rate`,
 *   `domicile`, `reserve_Status` = CF / IH) and a footer Link / Delink / Checkin / Save / Close. Before the first sharer
 *   exists the grid is empty ("No sharers found"); afterwards it also lists the primary guest (row 1).
 * - **Add:** ⊕ (`button:has(i.mdi-plus-circle)`) → modal "Sharers" (`app-sharers-input`): Last Name*, First Name,
 *   Arrival*, Expected arrival*, Time*, Departure*, Expected departure*, Time*, PAX, Domicile Code*, Pay By*
 *   (`app-smart-dropdown`, options in the CDK overlay). The dates are pre-filled with the primary guest's. Save → POST
 *   `CreateSharerReservation` → swal "Details created/updated successfully." → the add modal closes, the list reloads.
 * - **Date limits:** a sharer may ARRIVE later than the primary guest, but the add form does not accept a DEPARTURE after
 *   the primary guest's: the save fails with HTTP 400 "…unknown problem… Status = (10)". A later departure is set in a
 *   second step on the sharer's OWN guest view: Stay Details pencil → Departure → Update (`Update_GuestStayDetails`), which
 *   takes any later date. {@link addSharer} does both steps.
 * - **Inline edit in the grid:** double-click a Departure cell (inline flatpickr: click the input, type, Enter), then footer
 *   **Save** → POST `UpdateSharerInfo` → swal. It moves the departure at most ONE day past the stay's expected departure;
 *   a second day fails with "Expected Departure Date can only be one day less than Departure (7044)".
 * - **Availability:** the room is counted once. Overlapping nights stay at −1; a night only a sharer occupies is taken
 *   (−1) as soon as that sharer is saved, and released when that sharer is cancelled.
 * - **After the first sharer** the reservation is a multi-guest one: `…/SE/<conf no>` shows a green **M** badge and one
 *   "Stay #n" card per guest (sharers have their own 12-digit id and an "S" badge), each with a ⋮ menu. The summary has
 *   no Sections / Cancel / Checkin; those are on each guest's own view: ⋮ → Reservation Details (`…/DE/<guest id>`),
 *   where the heading always reads "Stay #1". Guest Management lists only the primary guest's row.
 *   A sharer is cancelled like any stay: `reservations.cancelStays(confNo, stays, [stayNo])`.
 * - **Rates:** the app refuses check-in with "Sum of guest rates is not equal to manual room rate" when the dialog's
 *   Agreed Rate differs from the sum of the Guest Rate column (seen after a sharer was added: 2,000 vs 1,000 + 0).
 *   {@link alignAgreedRate} sets the Agreed Rate to that sum and saves. The same rule blocks a check-out: once the guest
 *   who carries the rate has left, the dialog lists only the guests still in-house, so align again before the next one
 *   (an Agreed Rate of 0 is accepted).
 * - **Check-in** is per guest: guest view → Checkin → `…/DC/<guest id>` → Next → Checkin. The first guest needs Assign
 *   Room; every sharer's check-in page already shows that room. Check-in does not change availability.
 *   Clicking Next before the "Guest 1 of 1" card (`app-stay-guest-details`) has loaded gives the swal
 *   "Please Select atleast 1 guest to checkin." and sends no request.
 * - **In-house guests are read-only:** their Guest Details dialog only has Close (no Update).
 * - **Check-out:** guest view → View Cashiering → "Validate Password" (login password, asked once per session) → Cashiering
 *   (`…/FOCN_QFCN37/GC/<guest id>`) → toolbar ⋮ → Process Checkout → `…/DO/<guest id>`: Reference* → Next → Checkout.
 *   For a shared room the Sharer Details dialog opens with a checkbox per guest and its own Checkout button: tick the
 *   guest(s) leaving → Checkout → POST `ReservationCheckout/GuestCheckout`. Status afterwards: CHECKED OUT. The dialog
 *   is shown for the last guest of the room as well. Clicking Next on the first step before the page has loaded gives
 *   swal "Please Select atleast 1 guest to checkout.".
 * - **Availability at check-out:** while another guest is still in the room nothing changes; when the LAST guest checks
 *   out, every night the room was held (business date included) goes back to the baseline.
 * - **Occupancy limit:** when the room is full (4 guests on "Classic Heritage") the dialog no longer shows ⊕; there is
 *   no message. Delinking or cancelling a guest brings it back. See {@link ADD_SHARER_NOT_OFFERED}.
 * - **Delink:** tick a sharer's row → footer Delink → `ReservationActions/DelinkSharer` → swal "Delinked Successfully".
 *   The guest keeps his stay on the reservation but takes a room of his own: availability −1 more on his nights.
 * - **Dates:** a guest's Stay Details accepts a new arrival and departure in one Update (also for a sharer, also past
 *   the primary guest's dates); availability follows the union of nights.
 * - **Cancelling the primary guest** is allowed while sharers remain: they stay CONFIRMED and keep holding the room.
 * - **In-house room:** a sharer can be added to a room whose guest is already checked in (new sharer CF, the other IH)
 *   and then checked in to that same room; availability does not change.
 * - **Group reservation:** a rooming-list guest opens as a normal single-stay view under the group's confirmation
 *   number, so sharers are added the usual way; the block's Picked Up stays 1 and the grid does not change.
 * - **Check-out posts the day's room charge** for the guest who carries the rate ("This booking qualifies for
 *   late-checkout postings"); Checkout then answers swal "Check out Failed. Account not balanced. Please settle account or
 *   give Master A/R Id." Settle first: Settlement → floating panel → Cash → Next → Reference* → Settle (Amount pre-filled
 *   with the due amount) → POST `Cashiering/Posting/UpdateOtherCharges` → swal. Guests with Guest Rate 0 have nothing due.
 * - **QC defect seen on every check-out:** `GuestCheckout` answers HTTP 400 "Mobile No cannot be empty (189)" (also with a
 *   Contact Number on the guest), yet the guest IS checked out. Trust the stay status, not the response.
 */
export class SharerBookingPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Booking a stay + reading stay details. */
  readonly stayDetails: MultiNightReservationPage;
  /** Stay date entry + availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel a reservation, stay statuses. */
  readonly reservations: ReservationCancelAvailabilityPage;
  /** Shared Quick Access availability grid + booking steps. */
  readonly availability: RecreateAvailabilityPage;
  /** Stay Details dialog (date fields + Update). */
  readonly stayEdit: ChangeArrivalDatePage;
  /** Assign Room on the check-in page. */
  readonly inHouse: InHouseCancelAfterRoomTypeChangePage;
  /** "Validate Password" dialog in front of Cashiering. */
  readonly cashiering: PostAdvancePage;

  /* ── Reservation Details ── */
  private readonly stayHeadings: Locator;
  private readonly openDropdownMenu: Locator;
  private readonly sectionsButton: Locator;
  private readonly guestViewStatusBadge: Locator;
  private readonly stayEditButton: Locator;
  private readonly stayEditArrivalValue: Locator;
  private readonly checkinStartButton: Locator;
  private readonly viewCashieringButton: Locator;

  /* ── Sharer Details dialog ── */
  private readonly sharerListModal: Locator;
  private readonly sharerRows: Locator;
  private readonly agreedRateInput: Locator;
  private readonly addSharerButton: Locator;
  private readonly sharerListSaveButton: Locator;
  private readonly sharerListCheckoutButton: Locator;
  private readonly sharerListDelinkButton: Locator;
  private readonly sharerListCloseButton: Locator;

  /* ── Sharers (add) dialog ── */
  private readonly sharerForm: Locator;
  private readonly sharerFormSaveButton: Locator;
  private readonly sharerFormCloseButton: Locator;
  private readonly smartDropdownOptions: Locator;

  /* ── Check-in page (…/DC/<guest id>) ── */
  private readonly checkinNextButton: Locator;
  private readonly checkinSubmitButton: Locator;
  private readonly roomCard: Locator;
  private readonly checkinGuestLastName: Locator;

  /* ── Cashiering + check-out page (…/DO/<guest id>) ── */
  private readonly passwordDialog: Locator;
  private readonly cashieringMoreButton: Locator;
  private readonly checkoutReferenceInput: Locator;
  private readonly checkoutNextButton: Locator;
  private readonly checkoutSubmitButton: Locator;
  private readonly settlementButton: Locator;
  private readonly settlementPanel: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.stayDetails = new MultiNightReservationPage(page, context);
    this.future = this.stayDetails.future;
    this.reservations = this.stayDetails.reservations;
    this.availability = this.stayDetails.availability;
    this.stayEdit = new ChangeArrivalDatePage(page, context);
    this.inHouse = new InHouseCancelAfterRoomTypeChangePage(page, context);
    this.cashiering = new PostAdvancePage(page, context);

    // Reservation Details
    this.stayHeadings = this.page.locator('h5').filter({ hasText: /^\s*Stay #\d+/ });
    this.openDropdownMenu = this.page.locator('.dropdown-menu.show');
    this.sectionsButton = this.page.locator('button[aria-label="Sections"]:visible').first();
    // A guest's own view always titles its stay "Stay #1"
    this.guestViewStatusBadge = this.page
      .locator('div.row')
      .filter({ has: this.page.locator('h5', { hasText: /^\s*Stay #1\b/ }) })
      .filter({ has: this.page.locator('span.badge') })
      .last()
      .locator('span.badge')
      .first();
    this.stayEditButton = this.page
      .locator('div.row')
      .filter({ has: this.page.locator('h5', { hasText: /^\s*Stay #1\b/ }) })
      .filter({ has: this.page.locator('span.badge') })
      .last()
      .locator('button:has(i.mdi-pencil)')
      .first();
    this.stayEditArrivalValue = this.page
      .locator('ngb-modal-window')
      .filter({ has: this.page.locator('app-stay-edit') })
      .last()
      .locator('date-control[formcontrolname="startDate"] input[type="hidden"]');
    this.checkinStartButton = this.page.locator('.card.hstack button:visible').filter({ hasText: /^\s*Checkin\s*$/ }).first();
    this.viewCashieringButton = this.page.locator('.card.hstack button:visible').filter({ hasText: /^\s*View Cashiering\s*$/ }).first();

    // Sharer Details dialog
    this.sharerListModal = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-sharers-list') }).last();
    this.sharerRows = this.sharerListModal.locator('app-data-grid .dg-row');
    this.agreedRateInput = this.sharerListModal.locator('amount-control input').first();
    this.addSharerButton = this.sharerListModal.locator('button:has(i.mdi-plus-circle)').first();
    this.sharerListSaveButton = this.sharerListModal.locator('button').filter({ hasText: /^\s*Save\s*$/ });
    this.sharerListCheckoutButton = this.sharerListModal.locator('button').filter({ hasText: /^\s*Checkout\s*$/ });
    this.sharerListDelinkButton = this.sharerListModal.locator('button').filter({ hasText: /^\s*Delink\s*$/ });
    this.sharerListCloseButton = this.sharerListModal.locator('button').filter({ hasText: /^\s*Close\s*$/ });

    // Sharers (add) dialog
    this.sharerForm = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-sharers-input') }).last();
    this.sharerFormSaveButton = this.sharerForm.locator('button[type="submit"]').filter({ hasText: /^\s*Save\s*$/ });
    this.sharerFormCloseButton = this.sharerForm.locator('button').filter({ hasText: /^\s*Close\s*$/ });
    this.smartDropdownOptions = this.page.locator('.cdk-overlay-container [role="option"].sdd-option');

    // Check-in page
    this.checkinNextButton = this.page.locator('button.btn-info:visible').filter({ hasText: /^\s*Next\s*$/ }).last();
    this.checkinSubmitButton = this.page.locator('button.btn-info:visible').filter({ hasText: /^\s*Checkin\s*$/ }).last();
    this.roomCard = this.page.locator('app-checkin-assign-room').first();
    this.checkinGuestLastName = this.page
      .locator('app-stay-guest-details div[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Last Name\s*\*?\s*$/ }) })
      .first()
      .locator('input')
      .first();

    // Cashiering + check-out page
    this.passwordDialog = this.page.locator('ngb-modal-window').filter({ hasText: 'Validate Password' }).last();
    this.cashieringMoreButton = this.page.locator('button.dropdown-toggle:visible:has(i.mdi-dots-vertical)').last();
    this.checkoutReferenceInput = this.page
      .locator('div[class*="col-md-"]')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Reference\s*\*?\s*$/ }) })
      .last()
      .locator('textarea');
    this.checkoutNextButton = this.page.locator('button.btn-info:visible').filter({ hasText: /^\s*Next\s*$/ }).last();
    this.checkoutSubmitButton = this.page.locator('button.btn-separation:visible').filter({ hasText: /^\s*Checkout\s*$/ }).first();
    this.settlementButton = this.page.locator('button.btn-soft-info:visible').filter({ hasText: /^\s*Settlement\s*$/ }).first();
    this.settlementPanel = this.page.locator('ngb-modal-window.wish-floating-panel').filter({ hasText: 'Settlement' }).last();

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

  /** The innermost `col-md-*` div of the add-sharer form holding the label `label` and its control. */
  private formField(label: string): Locator {
    return this.sharerForm
      .locator('div[class*="col-md-"]')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*\\*?\\s*$`) }) })
      .last();
  }

  /**
   * Type `date` (DD/MM/YYYY) into the flatpickr inside `scope` (a `date-control` or an element holding one) and
   * check that the hidden input took it.
   */
  private async typeDate(scope: Locator, date: string, description: string): Promise<void> {
    const input = scope.locator('input.flatpickr-input[type="text"]').first();
    await input.click();
    await input.fill('');
    await input.pressSequentially(date, { delay: 20 });
    await input.press('Enter'); // commits the flatpickr date
    const applied = await scope.locator('input[type="hidden"]').first().inputValue();
    if (applied !== toIso(date)) {
      throw new Error(`${description} not applied: expected "${toIso(date)}", field holds "${applied}"`);
    }
  }

  /** Open the `app-smart-dropdown` of the add-sharer field `label` and pick its first option. */
  private async selectFirstOption(label: string): Promise<string> {
    await this.elementActions.click(this.formField(label).locator('.sdd-control'), `${label} dropdown`);
    const option = this.smartDropdownOptions.first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    const text = ((await option.locator('.sdd-option__label').textContent().catch(() => '')) ?? '').trim();
    await this.elementActions.click(option, `${label} option "${text}"`);
    return text;
  }

  /** Text of the cell `field` of a Sharer Details grid row. */
  private async cellText(row: Locator, field: string): Promise<string> {
    return ((await row.locator(`[data-col-field="${field}"]`).textContent()) ?? '').replace(/\s+/g, ' ').trim();
  }

  // ──────────────────────────────────────────────────────────────
  //  A guest's own Reservation Details view
  // ──────────────────────────────────────────────────────────────

  /**
   * Open `confirmationNo` and the Reservation Details view of the guest shown as "Stay #stayNo".
   * A reservation without sharers (`totalStays` = 1) already opens in that view; with sharers it opens the multi-guest
   * summary, from where the stay's ⋮ → Reservation Details leads to `…/DE/<guest id>`.
   * @param totalStays number of "Stay #n" cards on the summary (cancelled and checked-out guests keep theirs)
   */
  async openGuestView(confirmationNo: string, stayNo: number, totalStays: number): Promise<void> {
    await this.reservations.openReservation(confirmationNo);
    await this.stayHeadings.nth(totalStays - 1).waitFor({ state: 'visible', timeout: 60000 });

    if (totalStays > 1) {
      const card = this.page
        .locator('div.row')
        .filter({ has: this.page.locator('h5', { hasText: new RegExp(`^\\s*Stay #${stayNo}\\b`) }) })
        .filter({ has: this.page.locator('i.mdi-dots-vertical') })
        .last();
      await this.elementActions.click(card.locator('button.dropdown-toggle:has(i.mdi-dots-vertical)'), `Stay #${stayNo} ⋮ menu`);
      await this.elementActions.click(
        this.openDropdownMenu.locator('a').filter({ hasText: /^\s*Reservation Details\s*$/ }),
        'Reservation Details menu item'
      );
      await this.page.waitForURL(/\/DE\/\d+/, { timeout: 60000 });
    }
    await this.sectionsButton.waitFor({ state: 'visible', timeout: 90000 });
    await this.guestViewStatusBadge.waitFor({ state: 'visible', timeout: 60000 });
    logger.info(`Guest view of stay #${stayNo} of reservation ${confirmationNo} opened (${this.page.url()})`);
  }

  /** Status badge on the guest view / check-in page that is open (CONFIRMED, IH-HOUSE, CHECKED OUT, …). */
  async getGuestViewStatus(): Promise<string> {
    await this.guestViewStatusBadge.waitFor({ state: 'visible', timeout: 60000 });
    return ((await this.guestViewStatusBadge.textContent()) ?? '').trim();
  }

  // ──────────────────────────────────────────────────────────────
  //  Sharer Details dialog
  // ──────────────────────────────────────────────────────────────

  /** Open the primary guest's view of `confirmationNo` and its Sections → Sharers dialog, loaded. */
  async openSharerDetails(confirmationNo: string, totalStays: number): Promise<void> {
    await this.openGuestView(confirmationNo, 1, totalStays);
    await this.openSharerDetailsOnGuestView();
  }

  /** Close the Sharer Details dialog (and a left-over add form) and wait until it is gone. */
  async closeSharerDetails(): Promise<void> {
    if (await this.sharerForm.isVisible().catch(() => false)) {
      await this.elementActions.click(this.sharerFormCloseButton, 'Close (Sharers add form)');
      await this.sharerForm.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    }
    if (await this.sharerListModal.isVisible().catch(() => false)) {
      // The dialog can be closing by itself already (after a Delink it does): a plain click, no retries
      await this.sharerListCloseButton.click({ timeout: 5000 }).catch(() => {});
      await this.sharerListModal.waitFor({ state: 'detached', timeout: 15000 });
    }
  }

  /** Rows of the open Sharer Details grid (row 1 = primary guest). */
  async readSharerRows(): Promise<SharerRow[]> {
    const rows: SharerRow[] = [];
    const count = await this.sharerRows.count();
    for (let i = 0; i < count; i++) {
      const row = this.sharerRows.nth(i);
      rows.push({
        name: await this.cellText(row, 'last_name'),
        arrivalDate: await this.cellText(row, 'date_Arrive'),
        departureDate: await this.cellText(row, 'date_Depart'),
        guestRate: parseFloat((await this.cellText(row, 'guest_Rate')).replace(/,/g, '')) || 0,
        status: await this.cellText(row, 'reserve_Status'),
      });
    }
    logger.info(`Sharer Details: ${rows.map(r => `${r.name} ${r.arrivalDate} → ${r.departureDate} [${r.status}] rate ${r.guestRate}`).join(' | ')}`);
    return rows;
  }

  /** Open `confirmationNo`'s Sharer Details, read its rows and close it again. */
  async getSharers(confirmationNo: string, totalStays: number): Promise<SharerRow[]> {
    await this.openSharerDetails(confirmationNo, totalStays);
    const rows = await this.readSharerRows();
    await this.closeSharerDetails();
    return rows;
  }

  /** Footer Save of the Sharer Details dialog → `UpdateSharerInfo` → SweetAlert OK. Returns the SweetAlert message. */
  private async saveSharerList(): Promise<string> {
    const update = this.page.waitForResponse(r => r.url().includes(UPDATE_SHARER_API), { timeout: 60000 });
    const reload = this.page.waitForResponse(r => r.url().includes(GET_SHARER_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.sharerListSaveButton, 'Save (Sharer Details)');
    const response = await update;
    if (!response.ok()) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      await this.confirmSwal(10000).catch(() => '');
      throw new Error(`UpdateSharerInfo returned HTTP ${response.status()}: ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await reload;
    return message;
  }

  /** From the guest view that is open: Sections → Sharers, and wait until the dialog has loaded. */
  async openSharerDetailsOnGuestView(): Promise<void> {
    await this.sectionsButton.waitFor({ state: 'visible', timeout: 90000 });
    await this.elementActions.click(this.sectionsButton, 'Sections');
    const loaded = this.page.waitForResponse(r => r.url().includes(GET_SHARER_API), { timeout: 60000 });
    await this.elementActions.click(
      this.openDropdownMenu.locator('button.dropdown-item').filter({ hasText: /^\s*Sharers\s*$/ }),
      'Sections → Sharers'
    );
    await this.sharerListModal.waitFor({ state: 'visible', timeout: 30000 });
    await loaded;
    // Without sharers the grid has no rows at all (not even the primary guest): "No sharers found"
    await this.sharerRows
      .first()
      .or(this.sharerListModal.getByText('No sharers found'))
      .first()
      .waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * In the open Sharer Details dialog: ⊕ → fill the form for `guest` → Save. A departure after the primary guest's is
   * replaced by the primary guest's (the form refuses a later one); the caller extends it afterwards.
   * A refusal by the app is not thrown: `added` is false and `message` holds the app's answer; the form is closed.
   */
  private async submitSharerForm(guest: SharerGuest): Promise<SharerFormResult> {
    // Occupancy limit: once the room is full the dialog simply no longer offers ⊕ (only the refresh button stays)
    if (!(await this.addSharerButton.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false))) {
      logger.warn(`Sharer "${guest.lastName}" cannot be added: ${ADD_SHARER_NOT_OFFERED}`);
      return { added: false, message: ADD_SHARER_NOT_OFFERED, httpStatus: 0, departureInForm: '', departurePending: false };
    }
    // The ⊕ button is a popover toggle that can swallow the first click
    await this.elementActions.click(this.addSharerButton, 'Add sharer (+)');
    if (!(await this.sharerForm.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false))) {
      // The app can answer the + itself, before any form
      if (await this.swalPopup.isVisible().catch(() => false)) {
        return { added: false, message: await this.confirmSwal(), httpStatus: 0, departureInForm: '', departurePending: false };
      }
      await this.elementActions.click(this.addSharerButton, 'Add sharer (+), second try');
      await this.sharerForm.waitFor({ state: 'visible', timeout: 15000 });
    }

    // The form is pre-filled with the primary guest's dates
    const departureField = this.formField('Departure').locator('date-control');
    const primaryDeparture = await departureField.locator('input[type="hidden"]').inputValue();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(primaryDeparture)) {
      throw new Error(`Add-sharer form did not load the primary guest's departure (holds "${primaryDeparture}")`);
    }
    const departurePending = toIso(guest.stay.departureDate) > primaryDeparture;
    const departureInForm = departurePending ? fromIso(primaryDeparture) : guest.stay.departureDate;
    if (toIso(guest.stay.arrivalDate) >= toIso(departureInForm)) {
      throw new Error(
        `Sharer arrival ${guest.stay.arrivalDate} must be before the primary guest's departure ${fromIso(primaryDeparture)}`
      );
    }

    await this.elementActions.sendKeys(this.formField('Last Name').locator('input'), guest.lastName, 'Sharer Last Name');
    if (guest.firstName) {
      await this.elementActions.sendKeys(this.formField('First Name').locator('input'), guest.firstName, 'Sharer First Name');
    }
    // Departure first: the Arrival picker is limited to dates up to the departure
    await this.typeDate(departureField, departureInForm, 'Sharer Departure');
    await this.typeDate(this.formField('Expected departure').locator('date-control'), departureInForm, 'Sharer Expected departure');
    await this.typeDate(this.formField('Arrival').locator('date-control'), guest.stay.arrivalDate, 'Sharer Arrival');
    await this.typeDate(this.formField('Expected arrival').locator('date-control'), guest.stay.arrivalDate, 'Sharer Expected arrival');
    await this.sharerForm.locator('input[formcontrolname="arrival_expected_time"]').fill(guest.arrivalTime ?? '12:00');
    await this.sharerForm.locator('input[formcontrolname="departure_expected_time"]').fill(guest.departureTime ?? '11:30');
    const domicile = await this.selectFirstOption('Domicile Code');
    const payBy = await this.selectFirstOption('Pay By');
    logger.info(`Sharer form: domicile "${domicile}", pay by "${payBy}", departure in form ${departureInForm}`);

    const create = this.page.waitForResponse(r => r.url().includes(CREATE_SHARER_API), { timeout: 60000 });
    const reload = this.page.waitForResponse(r => r.url().includes(GET_SHARER_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.sharerFormSaveButton, 'Save (Sharers add form)');
    const response = await create;
    if (!response.ok()) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      const popup = await this.confirmSwal(10000).catch(() => '');
      if (await this.sharerForm.isVisible().catch(() => false)) {
        await this.elementActions.click(this.sharerFormCloseButton, 'Close (Sharers add form)');
        await this.sharerForm.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      }
      const message = (popup || body.message || '').replace(/\s+/g, ' ').trim();
      logger.warn(`Sharer "${guest.lastName}" was refused: HTTP ${response.status()} "${message}"`);
      return { added: false, message, httpStatus: response.status(), departureInForm, departurePending };
    }
    const message = await this.confirmSwal();
    await this.sharerForm.waitFor({ state: 'detached', timeout: 15000 });
    await reload;
    await this.sharerRows.filter({ hasText: guest.lastName }).first().waitFor({ state: 'visible', timeout: 30000 });
    return { added: true, message, httpStatus: response.status(), departureInForm, departurePending };
  }

  /**
   * Add `guest` as a sharer from the guest view that is already open (e.g. a group reservation, which
   * `openReservation(confNo)` cannot reach). The departure is NOT extended past the primary guest's here.
   * A refusal by the app is returned (`added` false), not thrown.
   */
  async addSharerOnOpenGuestView(guest: SharerGuest): Promise<TryAddSharerResult> {
    await this.openSharerDetailsOnGuestView();
    const form = await this.submitSharerForm(guest);
    const rows = await this.readSharerRows();
    await this.closeSharerDetails();
    return { added: form.added, message: form.message, httpStatus: form.httpStatus, rows };
  }

  /**
   * Try to add `guest` as a sharer of `confirmationNo` and report the app's answer instead of throwing when it refuses.
   * The departure is not extended past the primary guest's.
   * @param totalStays "Stay #n" cards the reservation has BEFORE this sharer is added
   */
  async tryAddSharer(confirmationNo: string, guest: SharerGuest, totalStays: number): Promise<TryAddSharerResult> {
    logger.info(`Reservation ${confirmationNo}: trying to add sharer "${guest.lastName}" (guest no. ${totalStays + 1} of the room)`);
    await this.openGuestView(confirmationNo, 1, totalStays);
    return this.addSharerOnOpenGuestView(guest);
  }

  /**
   * Add `guest` as a sharer of `confirmationNo`.
   *
   * The add form refuses a departure after the primary guest's, so such a guest is created with the primary guest's
   * departure and then extended to `guest.stay.departureDate` through his own Stay Details dialog.
   * The arrival may be any date from the business date up to the primary guest's departure.
   * @param totalStays "Stay #n" cards the reservation has BEFORE this sharer is added
   */
  async addSharer(confirmationNo: string, guest: SharerGuest, totalStays: number): Promise<AddSharerResult> {
    logger.info(`Reservation ${confirmationNo}: adding sharer "${guest.lastName}" ${guest.stay.arrivalDate} → ${guest.stay.departureDate}`);
    await this.openSharerDetails(confirmationNo, totalStays);
    const form = await this.submitSharerForm(guest);
    await this.readSharerRows();
    await this.closeSharerDetails();
    if (!form.added) {
      throw new Error(`CreateSharerReservation returned HTTP ${form.httpStatus}: ${form.message}`);
    }
    logger.info(`✅ Sharer "${guest.lastName}" added to reservation ${confirmationNo}: ${form.message}`);

    const stays = totalStays + 1;
    if (form.departurePending) {
      logger.info(`Extending "${guest.lastName}" departure ${form.departureInForm} → ${guest.stay.departureDate} (own Stay Details)`);
      const saveMessage = await this.changeGuestDeparture(confirmationNo, stays, stays, guest.stay.departureDate);
      logger.info(`Sharer departure extended: ${saveMessage}`);
    }
    return { message: form.message, departureExtended: form.departurePending, rows: await this.getSharers(confirmationNo, stays) };
  }

  /**
   * Change the arrival and/or departure of the guest shown as "Stay #stayNo" through his own Stay Details dialog
   * (guest view → pencil → dates → Update). Works for the primary guest and for sharers, and is how a sharer gets to
   * stay longer than the primary guest. A refusal by the app is thrown with the app's message.
   * @returns the SweetAlert message after Update
   */
  async changeGuestStayDates(
    confirmationNo: string,
    stayNo: number,
    totalStays: number,
    dates: { arrival?: string; departure?: string }
  ): Promise<string> {
    await this.openGuestView(confirmationNo, stayNo, totalStays);
    return this.changeStayDatesOnOpenGuestView(dates, `stay #${stayNo} of ${confirmationNo}`);
  }

  /** {@link changeGuestStayDates} for the guest view that is already open. */
  async changeStayDatesOnOpenGuestView(dates: { arrival?: string; departure?: string }, label = 'the open stay'): Promise<string> {
    await this.elementActions.click(this.stayEditButton, 'Stay edit (pencil)');

    // The form is filled from Get_GuestStayDetails; wait until Arrival holds a date before changing anything
    let arrival = '';
    for (let i = 0; i < 30 && !/^\d{4}-\d{2}-\d{2}$/.test(arrival); i++) {
      if (i > 0) await this.page.waitForTimeout(1000);
      arrival = await this.stayEditArrivalValue.inputValue().catch(() => '');
    }
    if (!arrival) throw new Error('Stay Details dialog never loaded the current Arrival date');

    // Keep arrival < departure at every step: when the arrival moves later, set the departure first
    const laterArrival = dates.arrival !== undefined && toIso(dates.arrival) > arrival;
    const order: ('arrival' | 'departure')[] = laterArrival ? ['departure', 'arrival'] : ['arrival', 'departure'];
    for (const field of order) {
      const value = dates[field];
      if (value !== undefined) await this.stayEdit.setStayDate(field, value);
    }
    try {
      const message = await this.stayEdit.saveStayEdit();
      logger.info(`✅ Dates of ${label} changed (${JSON.stringify(dates)}): ${message}`);
      return message;
    } catch (error) {
      const refused = await this.confirmSwal(10000).catch(() => '');
      throw new Error(`Dates ${JSON.stringify(dates)} for ${label} were refused: ${refused || (error as Error).message}`);
    }
  }

  /** Change only the departure date of the guest shown as "Stay #stayNo" (see {@link changeGuestStayDates}). */
  async changeGuestDeparture(confirmationNo: string, stayNo: number, totalStays: number, departure: string): Promise<string> {
    return this.changeGuestStayDates(confirmationNo, stayNo, totalStays, { departure });
  }

  /**
   * In the open Sharer Details grid: move the Departure of the guest `lastName` to `departure` (DD/MM/YYYY) by inline
   * edits + footer Save, one day per save when it moves later.
   * @returns the SweetAlert message of the last save
   */
  private async editSharerDepartureInGrid(lastName: string, departure: string): Promise<string> {
    const row = this.sharerRows.filter({ hasText: lastName }).first();
    // A later departure is accepted one day per save only: a bigger jump fails with HTTP 400
    // "Expected Departure Date can only be one day less than Departure"
    let current = await this.cellText(row, 'date_Depart');
    let message = '';
    if (toIso(departure) <= toIso(current)) return this.setSharerDepartureCell(lastName, departure);
    while (toIso(current) < toIso(departure)) {
      current = addDaysToDate(current, 1);
      message = await this.setSharerDepartureCell(lastName, current);
    }
    return message;
  }

  /** One inline edit of the Departure cell of the guest `lastName` + footer Save. Returns the SweetAlert message. */
  private async setSharerDepartureCell(lastName: string, departure: string): Promise<string> {
    const row = this.sharerRows.filter({ hasText: lastName }).first();
    const cell = row.locator('[data-col-field="date_Depart"]');
    await cell.dblclick();
    const input = cell.locator('date-control input.flatpickr-input[type="text"]');
    await input.waitFor({ state: 'visible', timeout: 10000 });
    await input.click(); // opens the flatpickr; without it Enter does not commit the typed date
    await input.fill('');
    await input.pressSequentially(departure, { delay: 20 });
    await input.press('Enter'); // commits the date
    await this.page.waitForTimeout(500);
    await this.page.keyboard.press('Tab'); // leaves the cell editor

    await cell.locator('.dg-cell-text').waitFor({ state: 'visible', timeout: 10000 });
    const shown = await this.cellText(row, 'date_Depart');
    if (shown !== departure) {
      throw new Error(`Departure of "${lastName}" not applied in the grid: expected "${departure}", cell shows "${shown}"`);
    }
    const message = await this.saveSharerList();
    await this.sharerRows.filter({ hasText: lastName }).first().waitFor({ state: 'visible', timeout: 30000 });
    return message;
  }

  /**
   * Change the departure date of the guest `lastName` of `confirmationNo` in the Sharer Details grid (inline edit + Save).
   * The grid accepts at most one day past the stay's expected departure; use {@link changeGuestDeparture} for more.
   * @returns the SweetAlert message of the save
   */
  async changeSharerDeparture(confirmationNo: string, totalStays: number, lastName: string, departure: string): Promise<string> {
    await this.openSharerDetails(confirmationNo, totalStays);
    const message = await this.editSharerDepartureInGrid(lastName, departure);
    await this.readSharerRows();
    await this.closeSharerDetails();
    logger.info(`✅ Departure of "${lastName}" changed to ${departure}: ${message}`);
    return message;
  }

  /**
   * Make the room's Agreed Rate equal to the sum of the guests' Guest Rate (the app refuses check-in otherwise:
   * "Sum of guest rates is not equal to manual room rate").
   * @returns the agreed rate before and after
   */
  async alignAgreedRate(confirmationNo: string, totalStays: number): Promise<{ before: number; after: number }> {
    await this.openSharerDetails(confirmationNo, totalStays);
    const rows = await this.readSharerRows();
    const guestRateSum = rows.reduce((sum, r) => sum + r.guestRate, 0);
    const before = parseFloat((await this.agreedRateInput.inputValue()).replace(/,/g, '')) || 0;

    if (before !== guestRateSum) {
      logger.info(`Agreed Rate ${before} ≠ sum of guest rates ${guestRateSum}. Setting it to ${guestRateSum}`);
      await this.agreedRateInput.click();
      await this.agreedRateInput.fill(guestRateSum.toFixed(2));
      await this.agreedRateInput.press('Tab');
      await this.saveSharerList();
    }
    await this.closeSharerDetails();
    return { before, after: guestRateSum };
  }

  /**
   * Split the sharer `lastName` out of the shared room: Sharer Details → tick his row → footer **Delink** →
   * POST `ReservationActions/DelinkSharer` → swal "Delinked Successfully". He keeps his "Stay #n" on the same
   * reservation but holds a room of his own from then on (one more room taken on his nights) and drops off the list.
   * @returns the SweetAlert message and the Sharer Details rows afterwards
   */
  async delinkSharer(confirmationNo: string, totalStays: number, lastName: string): Promise<{ message: string; rows: SharerRow[] }> {
    logger.info(`Reservation ${confirmationNo}: delinking sharer "${lastName}" into his own room`);
    await this.openSharerDetails(confirmationNo, totalStays);
    const row = this.sharerRows.filter({ hasText: lastName }).first();
    await row.waitFor({ state: 'visible', timeout: 30000 });
    await row.locator('input.dg-select-checkbox').check();

    const delinked = this.page.waitForResponse(r => r.url().includes(DELINK_API), { timeout: 60000 });
    await this.elementActions.click(this.sharerListDelinkButton, 'Delink (Sharer Details)');
    const response = await delinked;
    const message = await this.confirmSwal();
    if (!response.ok()) {
      await this.closeSharerDetails();
      throw new Error(`DelinkSharer returned HTTP ${response.status()}: ${message}`);
    }
    // After the OK the dialog closes by itself (or keeps showing the old rows): wait for it to go, close it if it stays
    await this.sharerListModal.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
    await this.closeSharerDetails();
    const rows = await this.getSharers(confirmationNo, totalStays);
    logger.info(`✅ Sharer "${lastName}" delinked: ${message}`);
    return { message, rows };
  }

  // ──────────────────────────────────────────────────────────────
  //  Check in
  // ──────────────────────────────────────────────────────────────

  /**
   * Check in the guest shown as "Stay #stayNo" (CONFIRMED, arriving on the business date). The first guest of the room
   * gets an inspected vacant room assigned; a sharer's check-in page already shows that room.
   */
  async checkInGuest(confirmationNo: string, stayNo: number, totalStays: number): Promise<SharerCheckInResult> {
    logger.info(`Checking in stay #${stayNo} of reservation ${confirmationNo}`);
    await this.openGuestView(confirmationNo, stayNo, totalStays);
    await this.elementActions.click(this.checkinStartButton, 'Checkin (Reservation Details)');
    await this.page.waitForURL(/\/DC\/\d+/, { timeout: 60000 });

    // The first load sometimes fails with "Unable to reach the server": OK + reload fixes it
    const loaded = await Promise.race([
      this.checkinNextButton.waitFor({ state: 'visible', timeout: 60000 }).then(() => 'next' as const),
      this.swalPopup.waitFor({ state: 'visible', timeout: 60000 }).then(() => 'swal' as const),
    ]);
    if (loaded === 'swal') {
      logger.warn(`Check-in page showed "${await this.confirmSwal()}", reloading it`);
      await this.page.reload();
      await this.checkinNextButton.waitFor({ state: 'visible', timeout: 90000 });
    }
    // Next before the "Guest 1 of 1" card has its data → swal "Please Select atleast 1 guest to checkin." and no request
    let lastName = '';
    for (let i = 0; i < 30 && !lastName; i++) {
      if (i > 0) await this.page.waitForTimeout(1000);
      lastName = (await this.checkinGuestLastName.inputValue().catch(() => '')).trim();
    }
    let validated = false;
    for (let attempt = 1; attempt <= 3 && !validated; attempt++) {
      const validate = this.page
        .waitForResponse(r => r.url().includes(VALIDATE_CHECKIN_API), { timeout: 60000 })
        .then(() => 'validated' as const, () => 'timeout' as const);
      await this.elementActions.click(this.checkinNextButton, 'Next (check-in guest details)');
      const outcome = await Promise.race([validate, this.swalPopup.waitFor({ state: 'visible', timeout: 60000 }).then(() => 'swal' as const, () => 'timeout' as const)]);
      if (outcome === 'validated') {
        validated = true;
      } else if (outcome === 'swal') {
        logger.warn(`Check-in Next (attempt ${attempt}) answered "${await this.confirmSwal()}", retrying`);
        await this.page.waitForTimeout(2000);
      }
    }
    if (!validated) throw new Error(`Check-in page of stay #${stayNo} did not get past its guest details (Next)`);
    await this.checkinSubmitButton.waitFor({ state: 'visible', timeout: 60000 });

    const assignButton = this.roomCard.locator('button').filter({ hasText: /^\s*Assign Room\s*$/ });
    await this.roomCard.waitFor({ state: 'visible', timeout: 30000 });
    let roomNo: string;
    if (await assignButton.isVisible().catch(() => false)) {
      roomNo = (await this.inHouse.assignRoom()).roomNo;
    } else {
      roomNo = ((await this.roomCard.locator('.room-number').textContent()) ?? '').trim();
      logger.info(`Room ${roomNo} is already assigned (shared room)`);
    }

    const checkin = this.page.waitForResponse(r => r.url().includes(CHECKIN_API), { timeout: 90000 });
    await this.elementActions.click(this.checkinSubmitButton, 'Checkin (submit)');
    // Optional confirm prompt(s) before the API call, e.g. the missing key encoder
    let response = await Promise.race([checkin, this.swalPopup.waitFor({ state: 'visible', timeout: 90000 }).then(() => null)]);
    while (!response) {
      logger.info(`Check-in prompt answered Yes: "${await this.confirmSwal()}"`);
      response = await Promise.race([checkin, this.swalPopup.waitFor({ state: 'visible', timeout: 90000 }).then(() => null)]);
    }
    if (!response.ok()) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      await this.confirmSwal(10000).catch(() => '');
      throw new Error(`Check-in of stay #${stayNo} returned HTTP ${response.status()}: ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    const status = await this.getGuestViewStatus();
    logger.info(`✅ Stay #${stayNo} of ${confirmationNo} checked in to room ${roomNo}: ${message} (${status})`);
    return { roomNo, message, status };
  }

  // ──────────────────────────────────────────────────────────────
  //  Check out
  // ──────────────────────────────────────────────────────────────

  /**
   * Check out the in-house guest shown as "Stay #stayNo": View Cashiering → password → ⋮ → Process Checkout →
   * Reference → Next → Checkout, and, when the room is shared, tick only this guest in the Sharer Details dialog.
   * @param guestLastName last name of the guest (row to tick in the dialog)
   * @param password the logged-in user's password (Cashiering asks for it)
   */
  async checkOutGuest(
    confirmationNo: string,
    stayNo: number,
    totalStays: number,
    guestLastName: string,
    password: string,
    reference = 'Automation: sharer check-out'
  ): Promise<SharerCheckOutResult> {
    logger.info(`Checking out stay #${stayNo} ("${guestLastName}") of reservation ${confirmationNo}`);
    await this.openGuestView(confirmationNo, stayNo, totalStays);
    await this.elementActions.click(this.viewCashieringButton, 'View Cashiering');
    // "Validate Password" is asked once per session; afterwards Cashiering opens directly
    const landed = await Promise.race([
      this.passwordDialog.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'password' as const, () => 'timeout' as const),
      this.page.waitForURL(/\/GC\/\d+/, { timeout: 30000 }).then(() => 'cashiering' as const, () => 'timeout' as const),
    ]);
    if (landed === 'password') await this.cashiering.validatePassword(password);
    await this.page.waitForURL(/\/GC\/\d+/, { timeout: 60000 });
    await this.cashieringMoreButton.waitFor({ state: 'visible', timeout: 60000 });

    await this.elementActions.click(this.cashieringMoreButton, 'Cashiering ⋮ menu');
    const postingLoaded = this.page.waitForResponse(r => r.url().includes(CHARGE_POSTING_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(
      this.openDropdownMenu.locator('a.dropdown-item').filter({ hasText: /^\s*Process Checkout\s*$/ }),
      'Process Checkout'
    );
    await this.page.waitForURL(/\/DO\/\d+/, { timeout: 60000 });
    await postingLoaded;
    await this.checkoutNextButton.waitFor({ state: 'visible', timeout: 90000 });

    // Next before the page has its guest → swal "Please Select atleast 1 guest to checkout." and nothing happens
    let onSecondStep = false;
    for (let attempt = 1; attempt <= 3 && !onSecondStep; attempt++) {
      // "This booking qualifies for late-checkout postings" box with the mandatory Reference
      if (await this.checkoutReferenceInput.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
        await this.checkoutReferenceInput.fill(reference);
      }
      await this.elementActions.click(this.checkoutNextButton, 'Next (check-out)');
      const outcome = await Promise.race([
        this.checkoutSubmitButton.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'next' as const, () => 'timeout' as const),
        this.swalPopup.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'swal' as const, () => 'timeout' as const),
      ]);
      if (outcome === 'next') {
        onSecondStep = true;
      } else if (outcome === 'swal') {
        logger.warn(`Check-out Next (attempt ${attempt}) answered "${await this.confirmSwal()}", retrying`);
        await this.page.waitForTimeout(2000);
      }
    }
    if (!onSecondStep) throw new Error(`Check-out page of stay #${stayNo} did not get past its first step (Next)`);

    const checkout = this.page
      .waitForResponse(r => r.url().includes(CHECKOUT_API), { timeout: 180000 })
      .then(r => r, () => null);
    let guestPickerShown = false;
    let settledAmount = 0;
    let response: Awaited<typeof checkout> = null;

    // Checkout → (a) "Account not balanced" → settle and click again, (b) guest picker of a shared room, (c) the request
    for (let attempt = 1; attempt <= 3 && !response; attempt++) {
      await this.elementActions.click(this.checkoutSubmitButton, 'Checkout');
      const outcome = await Promise.race([
        checkout.then(() => 'response' as const),
        this.sharerListModal.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'picker' as const, () => 'timeout' as const),
        this.swalPopup.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'swal' as const, () => 'timeout' as const),
      ]);

      if (outcome === 'swal') {
        const message = await this.confirmSwal();
        if (!/not balanced/i.test(message)) throw new Error(`Check-out of stay #${stayNo} was refused: ${message}`);
        logger.info(`Check-out says "${message}". Settling the due amount in cash`);
        settledAmount += await this.settleDueAmount();
        continue;
      }
      if (outcome === 'picker') {
        guestPickerShown = true;
        await this.sharerRows.first().waitFor({ state: 'visible', timeout: 30000 });
        const count = await this.sharerRows.count();
        for (let i = 0; i < count; i++) {
          const row = this.sharerRows.nth(i);
          const leaving = (await this.cellText(row, 'last_name')).includes(guestLastName);
          await row.locator('input.dg-select-checkbox').setChecked(leaving);
        }
        await this.elementActions.click(this.sharerListCheckoutButton, 'Checkout (Sharer Details)');

        // Either the request goes out, or the dialog refuses first (e.g. "Sum of guest rates is not equal to manual room rate")
        const afterPick = await Promise.race([
          checkout.then(() => 'response' as const),
          this.swalPopup.waitFor({ state: 'visible', timeout: 60000 }).then(() => 'swal' as const, () => 'timeout' as const),
        ]);
        if (afterPick !== 'response') {
          const message = afterPick === 'swal' ? await this.confirmSwal() : 'no reaction';
          await this.closeSharerDetails();
          if (/not balanced/i.test(message)) {
            logger.info(`Check-out says "${message}". Settling the due amount in cash`);
            settledAmount += await this.settleDueAmount();
            continue;
          }
          throw new Error(`Check-out of stay #${stayNo} was refused: ${message}`);
        }
      }
      response = await checkout;
    }
    if (!response) throw new Error(`Check-out of stay #${stayNo}: no ${CHECKOUT_API} request was sent`);

    const body = (await response.json().catch(() => ({}))) as { message?: string };
    const popupMessage = (await this.swalPopup.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false))
      ? await this.confirmSwal()
      : '';
    const result: SharerCheckOutResult = {
      guestPickerShown,
      settledAmount,
      httpStatus: response.status(),
      apiMessage: (body.message ?? '').replace(/\s+/g, ' ').trim(),
      popupMessage,
    };
    logger.info(
      `Check-out of stay #${stayNo}: HTTP ${result.httpStatus} "${result.apiMessage}", popup "${result.popupMessage}", settled ${settledAmount}`
    );
    await this.closeSharerDetails();
    return result;
  }

  /**
   * On the check-out page: Settlement → Cash → Next → Reference → Settle (the Amount is pre-filled with the due amount).
   * @returns the amount settled
   */
  private async settleDueAmount(reference = 'Automation: settle before check-out'): Promise<number> {
    await this.elementActions.click(this.settlementButton, 'Settlement');
    await this.settlementPanel.waitFor({ state: 'visible', timeout: 30000 });
    await this.elementActions.click(this.settlementPanel.locator('h6').filter({ hasText: /^\s*Cash\s*$/ }).first(), 'Settlement mode Cash');
    await this.elementActions.click(this.settlementPanel.locator('button').filter({ hasText: /^\s*Next\s*$/ }), 'Next (Settlement)');

    const referenceInput = this.settlementPanel.locator('input-control[formcontrolname="reference"] input');
    await referenceInput.waitFor({ state: 'visible', timeout: 30000 });
    const amountInput = this.settlementPanel
      .locator('div[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Amount\s*\*?\s*$/ }) })
      .last()
      .locator('input')
      .first();
    // The Amount is filled from Cashiering/Posting/GetFolioRate shortly after the form shows
    let amount = 0;
    for (let i = 0; i < 20 && !amount; i++) {
      if (i > 0) await this.page.waitForTimeout(500);
      amount = parseFloat((await amountInput.inputValue()).replace(/,/g, '')) || 0;
    }
    await referenceInput.fill(reference);

    const posted = this.page.waitForResponse(r => r.url().includes(SETTLE_API), { timeout: 60000 });
    await this.elementActions.click(this.settlementPanel.locator('button').filter({ hasText: /^\s*Settle\s*$/ }), 'Settle');
    const response = await posted;
    if (!response.ok()) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new Error(`Settlement returned HTTP ${response.status()}: ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await this.settlementPanel.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    logger.info(`Settled ${amount} in cash: ${message}`);
    return amount;
  }
}
