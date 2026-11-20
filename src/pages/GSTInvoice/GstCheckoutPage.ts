import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { GstCashieringPage, SettlementOptions } from './GstCashieringPage';

const CHARGE_POSTING_API = '/ReservationCheckout/GetChargePostingDetails';
const CHECKOUT_API = '/ReservationCheckout/GuestCheckout';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Options of {@link GstCheckoutPage.checkOut}. */
export interface CheckoutOptions {
  /** Mandatory Reference of the "late-checkout postings" box. */
  reference: string;
  /** Used only when the app refuses the check-out with "Account not balanced". */
  settlement: SettlementOptions;
}

/** Result of {@link GstCheckoutPage.checkOut}. */
export interface CheckoutResult {
  /** HTTP status of `ReservationCheckout/GuestCheckout`. */
  httpStatus: number;
  /** API message, e.g. "Guest Checked out.". */
  apiMessage: string;
  /** Swal after the check-out, e.g. "Guest Checked out.". */
  popupMessage: string;
  /** Amount settled because the app answered "Account not balanced" (0 when not needed). */
  settledAmount: number;
  /** True when the app opened the printed Guest Invoice (PDF) in a new tab; the tab is closed. */
  invoiceTabOpened: boolean;
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Check-out from Cashiering
// ──────────────────────────────────────────────────────────────

/**
 * Check-out of a single guest from the open Cashiering screen.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-17):
 * - Cashiering ⋮ (`button.dropdown-toggle:has(i.mdi-dots-vertical)`) → menu: Add Charge, Adhoc Discount, Collect Payment,
 *   Currency Exchange, Future Postings, Invoice/Credit Voucher, Open Reservation, Paid Out, Post Refund,
 *   **Process Checkout**, Settlement, Special Settlement.
 * - Process Checkout → `…/DO/<reservation id>` (loads `ReservationCheckout/GetChargePostingDetails`). When the day's room
 *   charge is still due, a box "This booking qualifies for late-checkout postings — Room Charge amount to be posted …,
 *   Post Charge at Night Audit Yes/No, **Reference***" (textarea) is shown. Next → POST
 *   `ReservationCheckout/LateCheckout_Postings` (room charge + CGST/SGST posted) → step 2 with the Checkout button
 *   (`button.btn-separation`) and View Cashiering / Special Settlement / Settlement / Adhoc Discount.
 * - Next before the page has loaded answers swal "Please Select atleast 1 guest to checkout." → retried.
 * - Checkout → `ReservationCheckout/ValidateLeaseTransactionsInDB` → POST `ReservationCheckout/GuestCheckout`
 *   ("Guest Checked out.") → swal "Guest Checked out." → OK → back to Guest Management. With an **Ar Id** on the reservation
 *   the open balance (the late room charge) goes to the AR account, so no settlement is needed; without one the app answers
 *   "Check out Failed. Account not balanced…" → settle in cash and Checkout again.
 * - The check-out opens the printed "Guest Invoice — Final Folio" PDF in a NEW TAB (`blob:` URL). Its "Invoice No" is
 *   WRONG (repo owner, 2026-11-17: ignore it); the invoice number is read from View all transactions instead.
 *   The tab is closed here so the app tab stays the active page.
 * - Known QC defect (see SharerBookingPage): `GuestCheckout` may answer HTTP 400 "Mobile No cannot be empty (189)" although
 *   the guest IS checked out — verify the stay status afterwards instead of trusting the response.
 */
export class GstCheckoutPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Settlement panel (same on the check-out page). */
  private readonly cashiering: GstCashieringPage;

  /* ── Cashiering ── */
  private readonly cashieringMoreButton: Locator;
  private readonly processCheckoutMenuItem: Locator;

  /* ── Check-out page (…/DO/<id>) ── */
  private readonly referenceInput: Locator;
  private readonly nextButton: Locator;
  private readonly checkoutButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.cashiering = new GstCashieringPage(page, context);

    // Cashiering
    this.cashieringMoreButton = this.page.locator('button.dropdown-toggle:visible:has(i.mdi-dots-vertical)').last();
    this.processCheckoutMenuItem = this.page
      .locator('.dropdown-menu.show a.dropdown-item')
      .filter({ hasText: /^\s*Process Checkout\s*$/ });

    // Check-out page
    this.referenceInput = this.page
      .locator('div[class*="col-md-"]')
      .filter({ has: this.page.locator('label', { hasText: /^\s*Reference\s*\*?\s*$/ }) })
      .last()
      .locator('textarea');
    this.nextButton = this.page.locator('button.btn-info:visible').filter({ hasText: /^\s*Next\s*$/ }).last();
    this.checkoutButton = this.page.locator('button.btn-separation:visible').filter({ hasText: /^\s*Checkout\s*$/ }).first();

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  /** Read the visible SweetAlert message, click OK and wait for it to close. */
  private async confirmSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    await this.elementActions.click(this.swalConfirmButton, `SweetAlert OK ("${message}")`);
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  /** Cashiering ⋮ → Process Checkout → check-out page, past its first step (Reference → Next). */
  private async openCheckoutPage(reference: string): Promise<void> {
    await this.elementActions.click(this.cashieringMoreButton, 'Cashiering ⋮ menu');
    const postingLoaded = this.page.waitForResponse(r => r.url().includes(CHARGE_POSTING_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.processCheckoutMenuItem, 'Process Checkout');
    await this.page.waitForURL(/\/DO\/\d+/, { timeout: 60000 });
    await postingLoaded;
    await this.nextButton.waitFor({ state: 'visible', timeout: 90000 });

    for (let attempt = 1; attempt <= 3; attempt++) {
      // "This booking qualifies for late-checkout postings" box with the mandatory Reference
      if (await this.referenceInput.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) {
        await this.referenceInput.fill(reference);
      }
      await this.elementActions.click(this.nextButton, 'Next (check-out)');
      const outcome = await Promise.race([
        this.checkoutButton.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'next' as const, () => 'timeout' as const),
        this.swalPopup.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'swal' as const, () => 'timeout' as const),
      ]);
      if (outcome === 'next') return;
      if (outcome === 'swal') {
        logger.warn(`Check-out Next (attempt ${attempt}) answered "${await this.confirmSwal()}", retrying`);
        await this.page.waitForTimeout(2000);
      }
    }
    throw new Error('Check-out page did not get past its first step (Next)');
  }

  /**
   * Check out the guest whose Cashiering is open: Process Checkout → Reference → Next → Checkout (settling in cash and
   * retrying when the app says "Account not balanced") → "Guest Checked out." The invoice PDF tab the app opens is closed.
   */
  async checkOut(options: CheckoutOptions): Promise<CheckoutResult> {
    await this.openCheckoutPage(options.reference);

    // The printed invoice opens in a new tab after the check-out
    const invoiceTab = this.context.waitForEvent('page', { timeout: 30000 }).catch(() => null);
    const checkout = this.page
      .waitForResponse(r => r.url().includes(CHECKOUT_API), { timeout: 120000 })
      .then(r => r, () => null);

    let settledAmount = 0;
    let response: Awaited<typeof checkout> = null;
    for (let attempt = 1; attempt <= 3 && !response; attempt++) {
      await this.elementActions.click(this.checkoutButton, 'Checkout');
      const outcome = await Promise.race([
        checkout.then(() => 'response' as const),
        this.swalPopup.waitFor({ state: 'visible', timeout: 60000 }).then(() => 'swal' as const, () => 'timeout' as const),
      ]);
      if (outcome === 'swal') {
        const message = await this.confirmSwal();
        if (!/not balanced/i.test(message)) throw new Error(`Check-out was refused: ${message}`);
        logger.info(`Check-out says "${message}". Settling the balance in cash`);
        settledAmount += (await this.cashiering.settleByCash(options.settlement)).amount;
        continue;
      }
      response = await checkout;
    }
    if (!response) throw new Error(`Check-out: no ${CHECKOUT_API} request was sent`);

    const body = (await response.json().catch(() => ({}))) as { message?: string };
    const popupMessage = (await this.swalPopup.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false))
      ? await this.confirmSwal()
      : '';

    const tab = await invoiceTab;
    if (tab) {
      logger.info(`Check-out opened the printed invoice in a new tab (${tab.url()}); closing it (its Invoice No is not used)`);
      await tab.close().catch(() => {});
      await this.page.bringToFront();
    }

    const result: CheckoutResult = {
      httpStatus: response.status(),
      apiMessage: (body.message ?? '').replace(/\s+/g, ' ').trim(),
      popupMessage,
      settledAmount,
      invoiceTabOpened: !!tab,
    };
    logger.info(`Check-out: HTTP ${result.httpStatus} "${result.apiMessage}", popup "${popupMessage}", settled ${settledAmount}`);
    return result;
  }
}
