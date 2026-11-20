import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { ReservationCancelAvailabilityPage } from '../Availability/ReservationCancelAvailabilityPage';

const GET_BILLING_API = '/GuestReservationSectional/Get_BillingDetails';
const UPDATE_BILLING_API = '/GuestReservationSectional/Update_BillingDetails';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Values of the reservation's Billing Details form used for the GST invoice (per property in test-data/gst-invoice.json). */
export interface GstBillingDetails {
  billingInstructions: string;
  billTo: string;
  address1: string;
  country: string;
  state: string;
  city: string;
  zip: string;
  gstNo: string;
}

/** Form label of each {@link GstBillingDetails} field, exactly as shown in the dialog. */
const FIELD_LABELS: Record<keyof GstBillingDetails, string> = {
  billingInstructions: 'Billing Instructions',
  billTo: 'Bill To',
  address1: 'Address 1',
  country: 'Country',
  state: 'State',
  city: 'City',
  zip: 'zip',
  gstNo: 'GST No',
};

// ──────────────────────────────────────────────────────────────
//  Page Object – Reservation → Sections → Billing Details
// ──────────────────────────────────────────────────────────────

/**
 * Billing Details of a guest reservation (Reservation Details → Sections → Billing Details).
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-17):
 * - Reservation Details `…/SE/<conf no>` toolbar → `button[aria-label="Sections"]` (its title is "Search") → dropdown
 *   `.dropdown-menu.show button.dropdown-item` "Billing Details" → NGB modal holding `app-reservation-billing-details`
 *   (loads POST `GuestReservationSectional/Get_BillingDetails`).
 * - Fields are `div.col-*` blocks with a `label-control > label` and an `input-control > input` (Billing Instructions is a
 *   `text-area-control > textarea`). **Country, State and City are plain text inputs** here (`country-state-city-control`),
 *   not ng-selects as in Group Billing Details. The zip label reads "zip". GST No is in "Other Details" (maxlength 20).
 * - Update (`button[type=submit]`) → POST `GuestReservationSectional/Update_BillingDetails` → swal
 *   "Details created/updated successfully." The modal stays OPEN after Update; close it with its Close button.
 * - The saved Billing Instructions show on Cashiering as "Billing Inst".
 */
export class GstBillingDetailsPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Guest Management search / open reservation. */
  private readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Reservation Details toolbar ── */
  private readonly sectionsButton: Locator;
  private readonly billingDetailsMenuItem: Locator;

  /* ── Billing Details modal ── */
  private readonly billingDialog: Locator;
  private readonly updateButton: Locator;
  private readonly closeButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.reservations = new ReservationCancelAvailabilityPage(page, context);

    // Reservation Details toolbar
    this.sectionsButton = this.page.locator('button[aria-label="Sections"]:visible').first();
    this.billingDetailsMenuItem = this.page
      .locator('.dropdown-menu.show button.dropdown-item')
      .filter({ hasText: /^\s*Billing Details\s*$/ });

    // Billing Details modal
    this.billingDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-reservation-billing-details') }).last();
    this.updateButton = this.billingDialog.locator('button[type="submit"]').filter({ hasText: /^\s*Update\s*$/ });
    this.closeButton = this.billingDialog.locator('button').filter({ hasText: /^\s*Close\s*$/ }).last();

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  // ──────────────────────────────────────────────────────────────
  //  Helpers
  // ──────────────────────────────────────────────────────────────

  /** Input (or textarea) of the form field labelled `label` inside the Billing Details dialog. */
  private field(key: keyof GstBillingDetails): Locator {
    const label = FIELD_LABELS[key];
    return this.billingDialog
      .locator('div[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*$`) }) })
      .last()
      .locator(key === 'billingInstructions' ? 'textarea' : 'input')
      .first();
  }

  /** Read the visible SweetAlert message, click OK and wait for it to close. */
  private async confirmSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    await this.elementActions.click(this.swalConfirmButton, `SweetAlert OK ("${message}")`);
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  // ──────────────────────────────────────────────────────────────
  //  Actions
  // ──────────────────────────────────────────────────────────────

  /**
   * Open the Billing Details dialog of reservation `confirmationNo`. Opens the reservation first unless its
   * Reservation Details view (`…/SE/<conf no>`) is already shown.
   */
  async openBillingDetails(confirmationNo: string): Promise<void> {
    if (!this.page.url().includes(`/SE/${confirmationNo}`) || !(await this.sectionsButton.isVisible().catch(() => false))) {
      await this.reservations.openReservation(confirmationNo);
    }
    await this.sectionsButton.waitFor({ state: 'visible', timeout: 60000 });
    await this.elementActions.click(this.sectionsButton, 'Sections');
    const loaded = this.page.waitForResponse(r => r.url().includes(GET_BILLING_API) && r.ok(), { timeout: 60000 });
    await this.elementActions.click(this.billingDetailsMenuItem, 'Sections → Billing Details');
    await this.billingDialog.waitFor({ state: 'visible', timeout: 30000 });
    await loaded;
    logger.info(`✅ Billing Details of reservation ${confirmationNo} opened`);
  }

  /** Fill every field of `data` into the open Billing Details dialog. */
  async fillBillingDetails(data: GstBillingDetails): Promise<void> {
    for (const key of Object.keys(FIELD_LABELS) as (keyof GstBillingDetails)[]) {
      await this.elementActions.sendKeys(this.field(key), data[key], FIELD_LABELS[key]);
    }
    logger.info(`Billing Details filled: Bill To "${data.billTo}", GST No ${data.gstNo}, ${data.city} ${data.zip}`);
  }

  /** Click Update and return the swal message (expected "Details created/updated successfully."). */
  async clickUpdate(): Promise<string> {
    const update = this.page.waitForResponse(r => r.url().includes(UPDATE_BILLING_API), { timeout: 60000 });
    await this.elementActions.click(this.updateButton, 'Update (Billing Details)');
    const response = await update;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`Update_BillingDetails failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    logger.info(`✅ Billing Details updated: ${message}`);
    return message;
  }

  /** Read the current values of all {@link GstBillingDetails} fields from the open dialog. */
  async readBillingDetails(): Promise<GstBillingDetails> {
    const values = {} as GstBillingDetails;
    for (const key of Object.keys(FIELD_LABELS) as (keyof GstBillingDetails)[]) {
      values[key] = (await this.field(key).inputValue()).trim();
    }
    return values;
  }

  /** Close the Billing Details dialog. */
  async closeBillingDetails(): Promise<void> {
    await this.elementActions.click(this.closeButton, 'Close (Billing Details)');
    await this.billingDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  }

  /**
   * Full step: open the Billing Details of `confirmationNo`, fill `data`, Update, then close and reopen the dialog and read
   * the saved values back from the server.
   * @returns the Update swal message and the values read back after reopening
   */
  async addBillingDetails(confirmationNo: string, data: GstBillingDetails): Promise<{ message: string; saved: GstBillingDetails }> {
    await this.openBillingDetails(confirmationNo);
    await this.fillBillingDetails(data);
    const message = await this.clickUpdate();
    await this.closeBillingDetails();

    await this.openBillingDetails(confirmationNo);
    const saved = await this.readBillingDetails();
    await this.closeBillingDetails();
    return { message, saved };
  }
}
