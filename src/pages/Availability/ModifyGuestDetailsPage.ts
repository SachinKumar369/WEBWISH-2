import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { RecreateAvailabilityPage } from './RecreateAvailabilityPage';
import { ReservationCancelAvailabilityPage } from './ReservationCancelAvailabilityPage';
import { FutureReservationAvailabilityPage } from './FutureReservationAvailabilityPage';
import { MultiNightReservationPage } from './MultiNightReservationPage';

const GET_GUEST_API = '/GuestReservationSectional/Get_GuestDetail';
const UPDATE_GUEST_API = '/GuestReservationSectional/Update_GuestDetail';
const CANCEL_API = '/ReservationActions/CancelationReservation';
/** How long to watch for a reaction (dialog / popup) after trying to cancel again. */
const RECANCEL_REACTION_TIMEOUT = 8000;

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Editable guest fields of the "Guest Details" dialog, keyed by their label. Fields left undefined are not touched. */
export interface GuestDetailChanges {
  lastName?: string;
  firstName?: string;
  contactNumber?: string;
  remarks?: string;
}

/** Guest values shown in the Guest Details section of Reservation Details. */
export type GuestDetails = Required<GuestDetailChanges>;

/** What Reservation Details offers / does when cancelling a reservation that is already CANCELLED. */
export interface RecancelAttempt {
  /** The red Cancel button of the stay view is shown. */
  cancelButtonShown: boolean;
  /** Toolbar More menu lists a "Cancel" item. */
  moreMenuCancelOffered: boolean;
  /** More → Cancel opened the "Cancel Reservation" dialog (closed again without submitting). */
  cancelDialogOpened: boolean;
  /** `ReservationActions/CancelationReservation` was requested. */
  cancelApiCalled: boolean;
  /** SweetAlert text shown after More → Cancel, '' when none. */
  message: string;
  /** Stay #1 status after reopening the reservation. */
  statusAfter: string;
}

/** The Guest Management row of a reservation and the action bar shown when it is ticked. */
export interface GridRowActions {
  rowText: string;
  /** Button labels of the bottom action bar, e.g. ["Reservation Details", "View Cashiering", "Close"]. */
  actions: string[];
}

/** Field label for each {@link GuestDetailChanges} key (the Last Name label also carries a red "*"). */
const GUEST_FIELD_LABELS: Record<keyof GuestDetailChanges, string> = {
  lastName: 'Last Name',
  firstName: 'First Name',
  contactNumber: 'Contact Number',
  remarks: 'Remarks',
};

// ──────────────────────────────────────────────────────────────
//  Page Object – Modify a reservation's guest details (no room/date change)
// ──────────────────────────────────────────────────────────────

/**
 * Edits the guest details of an existing reservation (name, contact number, remarks) without touching its stay,
 * so availability must not change. Booking comes from {@link FutureReservationAvailabilityPage}, reading the stay
 * back from {@link MultiNightReservationPage}, and cancelling from {@link ReservationCancelAvailabilityPage}.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-09):
 * - Reservation Details (`…/SE/<conf no>`) → the pencil (`button:has(i.mdi-pencil)`) in the heading row of
 *   "Guest Details <conf no>" opens an NGB modal "Guest Details" (`app-guest-edit-details`) and POSTs
 *   `GuestReservationSectional/Get_GuestDetail`.
 * - The dialog's fields are `col-md-4` / `col-md-3` / `col-md-6` divs with a `label-control > label` and an `<input>`
 *   (Last Name*, First Name, Contact Number, …) or `<textarea>` (Comments, Remarks). Email Id is a `readonly`
 *   anti-autofill input that `fill()` can't edit, so it isn't used here.
 * - Changing the Last Name here does NOT open the "Advance Search" profile look-up (unlike New Reservation).
 * - Update → POST `GuestReservationSectional/Update_GuestDetail` → SweetAlert "Details created/updated successfully."
 *   → OK. **The dialog stays open after OK**: close it with its footer Close.
 * - The section on the page then shows the new values: names / contact as readonly inputs, Comments / Remarks as `h6`.
 *   The "Stay #1 - <name>" heading keeps the old name until the reservation is reopened, then reads
 *   "Stay #1 - <first name> <last name>".
 * - No availability API is called and the stay (dates, nights, room type, rate) is not changed.
 *
 * Cancelling an already CANCELLED reservation (verified 2026-11-09, single stay):
 * - Reservation Details no longer shows the red Cancel (`.card.hstack` only holds "View Cashiering").
 * - The toolbar **More** dropdown (`button.dropdown-toggle.app-toolbar__btn`, rendered twice) still lists "Cancel", but
 *   clicking it does nothing: no dialog, no popup, no API request.
 * - Guest Management (status "All"): ticking the CANCELLED row shows the action bar with only Reservation Details,
 *   View Cashiering and Close (no "Cancel Confirm", no Checkin).
 */
export class ModifyGuestDetailsPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Stay details (dates, nights, status, room type code, agreed rate) on Reservation Details. */
  readonly stayDetails: MultiNightReservationPage;
  /** Stay date entry + booking + availability grid with header days. */
  readonly future: FutureReservationAvailabilityPage;
  /** Open / cancel a reservation. */
  readonly reservations: ReservationCancelAvailabilityPage;
  /** Shared Quick Access availability grid + booking steps. */
  readonly availability: RecreateAvailabilityPage;

  /* ── Reservation Details (Guest Details section) ── */
  private readonly guestEditButton: Locator;

  /* ── Guest Details modal ── */
  private readonly guestEditModal: Locator;
  private readonly updateButton: Locator;
  private readonly closeButton: Locator;

  /* ── Reservation Details (cancel) ── */
  private readonly cancelStayButton: Locator;
  private readonly moreMenuButton: Locator;
  private readonly moreMenuCancelItem: Locator;
  private readonly cancelDialog: Locator;

  /* ── Guest Management grid ── */
  private readonly gridSearchInput: Locator;
  private readonly gridRows: Locator;
  private readonly gridActionBar: Locator;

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

    // Reservation Details: the heading row of "Guest Details <conf no>" holds the pencil
    this.guestEditButton = this.page
      .locator('div.row')
      .filter({ has: this.page.locator('h5', { hasText: /^\s*Guest Details\b/ }) })
      .filter({ has: this.page.locator('button:has(i.mdi-pencil)') })
      .last()
      .locator('button:has(i.mdi-pencil)')
      .first();

    // Guest Details modal
    this.guestEditModal = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-guest-edit-details') }).last();
    this.updateButton = this.guestEditModal.locator('button').filter({ hasText: /^\s*Update\s*$/ });
    this.closeButton = this.guestEditModal.locator('button').filter({ hasText: /^\s*Close\s*$/ });

    // Reservation Details: red Cancel of the stay view, toolbar More (rendered twice) and the cancel dialog
    this.cancelStayButton = this.page.locator('.card.hstack button.btn-soft-danger:visible').filter({ hasText: /^\s*Cancel\s*$/ }).first();
    this.moreMenuButton = this.page.locator('button.dropdown-toggle.app-toolbar__btn:visible').filter({ hasText: /^\s*More\s*$/ }).first();
    this.moreMenuCancelItem = this.page.locator('.dropdown-menu.show button.dropdown-item').filter({ hasText: /^\s*Cancel\s*$/ }).first();
    this.cancelDialog = this.page.locator('ngb-modal-window').filter({ hasText: 'Cancel Reservation' }).last();

    // Guest Management grid
    this.gridSearchInput = this.page.locator('input.search').first();
    this.gridRows = this.page.locator('app-data-grid .dg-row');
    this.gridActionBar = this.page.locator('.card.actionButtons');

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  /**
   * The `<input>` / `<textarea>` of the field labelled `label` inside `scope`. Filtering `col-*` divs by their label
   * matches every ancestor column too; `.last()` is the innermost one (document order).
   */
  private fieldInput(scope: Page | Locator, label: string): Locator {
    return this.fieldBox(scope, label).locator('input, textarea').first();
  }

  /** The innermost `col-*` div holding the label `label` (and its value). */
  private fieldBox(scope: Page | Locator, label: string): Locator {
    return scope
      .locator('div[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*\\*?\\s*$`) }) })
      .last();
  }

  // ──────────────────────────────────────────────────────────────
  //  Guest Details modal
  // ──────────────────────────────────────────────────────────────

  /** Open `confirmationNo` and its Guest Details dialog, and wait until the form holds the current Last Name. */
  async openGuestEdit(confirmationNo: string): Promise<void> {
    await this.reservations.openReservation(confirmationNo);
    const guestLoaded = this.page.waitForResponse(r => r.url().includes(GET_GUEST_API), { timeout: 30000 }).catch(() => null);
    await this.elementActions.click(this.guestEditButton, 'Guest Details edit (pencil)');
    await this.guestEditModal.waitFor({ state: 'visible', timeout: 30000 });
    await guestLoaded;

    // Last Name is required, so a loaded form always has one
    const lastName = this.fieldInput(this.guestEditModal, GUEST_FIELD_LABELS.lastName);
    let value = '';
    for (let i = 0; i < 30 && !value; i++) {
      if (i > 0) await this.page.waitForTimeout(1000);
      value = (await lastName.inputValue()).trim();
    }
    if (!value) throw new Error('Guest Details dialog never loaded the current Last Name');
  }

  /** Type the given values into the open Guest Details dialog and check each one was taken. */
  async setGuestFields(changes: GuestDetailChanges): Promise<void> {
    for (const [key, value] of Object.entries(changes) as [keyof GuestDetailChanges, string | undefined][]) {
      if (value === undefined) continue;
      const input = this.fieldInput(this.guestEditModal, GUEST_FIELD_LABELS[key]);
      await this.elementActions.sendKeys(input, value, GUEST_FIELD_LABELS[key]);
      const applied = await input.inputValue();
      if (applied !== value) {
        throw new Error(`${GUEST_FIELD_LABELS[key]} not applied: expected "${value}", field holds "${applied}"`);
      }
    }
  }

  /**
   * Update → wait for Update_GuestDetail → SweetAlert OK → Close (the dialog stays open after OK).
   * @returns the SweetAlert message
   */
  async saveGuestEdit(): Promise<string> {
    const updateResponse = this.page.waitForResponse(r => r.url().includes(UPDATE_GUEST_API), { timeout: 60000 });
    await this.elementActions.click(this.updateButton, 'Update (Guest Details)');
    const response = await updateResponse;
    if (!response.ok()) {
      throw new Error(`Update_GuestDetail returned HTTP ${response.status()}`);
    }

    await this.swalPopup.waitFor({ state: 'visible', timeout: 30000 });
    const message = ((await this.swalMessage.textContent()) ?? '').trim();
    await this.elementActions.click(this.swalConfirmButton, 'SweetAlert OK');
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});

    await this.elementActions.click(this.closeButton, 'Close (Guest Details)');
    await this.guestEditModal.waitFor({ state: 'detached', timeout: 15000 });
    return message;
  }

  // ──────────────────────────────────────────────────────────────
  //  Modify guest details
  // ──────────────────────────────────────────────────────────────

  /**
   * Open `confirmationNo`, edit its guest details with `changes` and save. Rooms and dates are not touched.
   * @returns the SweetAlert message after Update
   */
  async modifyGuestDetails(confirmationNo: string, changes: GuestDetailChanges): Promise<string> {
    await this.openGuestEdit(confirmationNo);
    logger.info(`Reservation ${confirmationNo}: modifying guest details ${JSON.stringify(changes)}`);
    await this.setGuestFields(changes);
    const message = await this.saveGuestEdit();
    logger.info(`✅ Guest details updated: ${message}`);
    return message;
  }

  /** Read the guest values shown in the Guest Details section of the reservation that is open (dialog closed). */
  async getGuestDetails(): Promise<GuestDetails> {
    const lastName = this.fieldInput(this.page, GUEST_FIELD_LABELS.lastName);
    await lastName.waitFor({ state: 'attached', timeout: 30000 });

    const details = {} as GuestDetails;
    for (const key of Object.keys(GUEST_FIELD_LABELS) as (keyof GuestDetails)[]) {
      // Names / contact are readonly inputs; Comments / Remarks are shown as an h6
      const box = this.fieldBox(this.page, GUEST_FIELD_LABELS[key]);
      const input = box.locator('input, textarea');
      const value = (await input.count()) > 0 ? await input.first().inputValue() : (await box.locator('h6').first().textContent()) ?? '';
      details[key] = value.trim();
    }
    logger.info(`Guest details on the page: ${JSON.stringify(details)}`);
    return details;
  }

  // ──────────────────────────────────────────────────────────────
  //  Cancel an already cancelled reservation
  // ──────────────────────────────────────────────────────────────

  /**
   * Open the (already cancelled) single-stay reservation `confirmationNo` and try to cancel it again: look for the red
   * Cancel, then use toolbar More → Cancel and watch for a dialog, a popup or the cancel API. A dialog that opens is closed
   * with Escape, never submitted. Finally reopen the reservation and read the stay status.
   */
  async tryCancelAgain(confirmationNo: string): Promise<RecancelAttempt> {
    await this.reservations.openReservation(confirmationNo);
    await this.reservations.getStayStatuses(1); // waits until the stay has rendered

    const cancelButtonShown = await this.cancelStayButton.isVisible().catch(() => false);
    logger.info(`Red Cancel button shown: ${cancelButtonShown}`);

    let cancelApiCalled = false;
    const onRequest = (request: { url: () => string }) => {
      if (request.url().includes(CANCEL_API)) cancelApiCalled = true;
    };
    this.page.on('request', onRequest);

    let moreMenuCancelOffered = false;
    let cancelDialogOpened = false;
    let message = '';
    try {
      await this.elementActions.click(this.moreMenuButton, 'Toolbar More');
      moreMenuCancelOffered = await this.moreMenuCancelItem
        .waitFor({ state: 'visible', timeout: 5000 })
        .then(() => true, () => false);
      logger.info(`More menu offers Cancel: ${moreMenuCancelOffered}`);

      if (moreMenuCancelOffered) {
        await this.elementActions.click(this.moreMenuCancelItem, 'More → Cancel');
        // Whichever reaction comes first; both give up after the same timeout when nothing happens
        await Promise.race([
          this.cancelDialog.waitFor({ state: 'visible', timeout: RECANCEL_REACTION_TIMEOUT }).catch(() => {}),
          this.swalPopup.waitFor({ state: 'visible', timeout: RECANCEL_REACTION_TIMEOUT }).catch(() => {}),
        ]);

        cancelDialogOpened = await this.cancelDialog.isVisible().catch(() => false);
        if (await this.swalPopup.isVisible().catch(() => false)) {
          message = ((await this.swalMessage.textContent()) ?? '').trim();
          await this.elementActions.click(this.swalConfirmButton, 'SweetAlert OK');
          await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
        }
        if (cancelDialogOpened) {
          logger.warn('"Cancel Reservation" dialog opened for a cancelled reservation. Closing it without submitting');
          await this.page.keyboard.press('Escape');
          await this.cancelDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
        }
      } else {
        await this.page.keyboard.press('Escape'); // close the More menu
      }
    } finally {
      this.page.off('request', onRequest);
    }

    await this.reservations.openReservation(confirmationNo);
    const [stay] = await this.reservations.getStayStatuses(1);
    const attempt: RecancelAttempt = {
      cancelButtonShown,
      moreMenuCancelOffered,
      cancelDialogOpened,
      cancelApiCalled,
      message,
      statusAfter: stay?.status ?? '',
    };
    logger.info(`Cancel-again attempt on ${confirmationNo}: ${JSON.stringify(attempt)}`);
    return attempt;
  }

  /**
   * Find `confirmationNo` in Guest Management (every status), tick its row and read the action bar, then untick it.
   * Single-stay reservations only (one row).
   */
  async getGridRowActions(confirmationNo: string): Promise<GridRowActions> {
    await this.reservations.navigateToGuestManagement();
    await this.reservations.clearQuickSearchFilter();
    await this.reservations.selectAllStatusFilter();

    await this.gridSearchInput.fill('');
    await this.gridSearchInput.pressSequentially(confirmationNo, { delay: 30 });
    await this.gridSearchInput.press('Enter');
    const row = this.gridRows.filter({ hasText: confirmationNo }).first();
    await row.waitFor({ state: 'visible', timeout: 30000 });
    const rowText = ((await row.textContent()) ?? '').replace(/\s+/g, ' ').trim();

    const checkbox = row.locator('[data-col-field="__dg_select__"] input.dg-select-checkbox');
    await checkbox.check({ force: true });
    await this.gridActionBar.waitFor({ state: 'visible', timeout: 15000 });
    const actions = (await this.gridActionBar.locator('button').allTextContents()).map(t => t.trim()).filter(Boolean);
    await checkbox.uncheck({ force: true });

    logger.info(`Guest Management row ${confirmationNo}: "${rowText}" → actions ${JSON.stringify(actions)}`);
    return { rowText, actions };
  }
}
