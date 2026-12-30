import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { PostAdvancePage } from '../Cashiering/PostAdvancePage';
import { ReservationCancelAvailabilityPage } from '../Availability/ReservationCancelAvailabilityPage';

const CHARGE_LIST_API = '/Cashiering/Posting/GetChargeList';
/** Used by Add Charge AND by Settlement. */
const POST_CHARGE_API = '/Cashiering/Posting/UpdateOtherCharges';
/** Add Charge of a Room Charge (RMCH) posts here instead, after the "Posted at Night Audit" question. */
const ROOM_CHARGE_API = '/Cashiering/Posting/UpdateRoomCharge';
const FOLIO_RATE_API = '/Cashiering/Posting/GetFolioRate';
const FOLIO_SUMMARY_API = '/Cashiering/GetFolioSummaryList';
const FOLIO_DETAILS_API = '/Cashiering/GetFolioDetailsData';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Options of {@link GstCashieringPage.postCharge}. */
export interface PostChargeOptions {
  /** Unit amount typed into "Amount". */
  amount: number;
  /** Charge code (e.g. "CFFF") or description to search for. Omitted → the first regular (non-red) charge tile. */
  charge?: string;
  /** Quantity (default 1). */
  quantity?: number;
  reference?: string;
  remarks?: string;
}

/** Result of {@link GstCashieringPage.postCharge}. */
export interface PostChargeResult {
  /** Charge code of the selected tile, e.g. "ACA2". */
  chargeCode: string;
  /** Full charge description from the Add Charge form heading. */
  description: string;
  amount: number;
  quantity: number;
  /** Swal after Post ("Details created/updated successfully."). */
  message: string;
}

/** Options of {@link GstCashieringPage.settleByCash}. */
export interface SettlementOptions {
  /** Mandatory "Reference*" of the settlement form. */
  reference: string;
  remarks?: string;
}

/** Result of {@link GstCashieringPage.settleByCash}. */
export interface SettlementResult {
  /** Amount settled (pre-filled by the app with the folio balance). */
  amount: number;
  /** Swal after Settle ("Details created/updated successfully."). */
  message: string;
}

/** One row of Cashiering → View all transactions. */
export interface FolioTransaction {
  chargeDescription: string;
  chargeCode: string;
  amount: number;
  /** Transaction type code, e.g. "RG". */
  transType: string;
  /** Invoice number of the posting ('0' for postings without an invoice, e.g. the cash payment). */
  invoiceNo: string;
  folioNo: string;
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Cashiering: open and post a charge
// ──────────────────────────────────────────────────────────────

/**
 * Cashiering of an in-house guest (Reservation Details → View Cashiering) and posting a charge with Add Charge.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-17):
 * - Reservation Details `.card.hstack` → **View Cashiering** → NGB modal "Validate Password" (login password, asked only
 *   the first time per session) → Cashiering `…/GC/<reservation id>` (loads `Cashiering/GetGuestDetail`,
 *   `GetFolioSummaryList`, `GetBillingSummary`). Action buttons: Add Charge / Collect Payment / Settlement.
 * - **Add Charge** → side panel `ngb-modal-window` "Add Charge" (loads POST `Cashiering/Posting/GetChargeList`): a search box
 *   (`input.search`) and a grid of `item-selection-control` tiles (`h6` description, code + `₹0.00`). Tiles with inline
 *   `style="color: red"` are allowances / discounts / corrections. Clicking a tile highlights it (`border-primary`) → Next.
 * - Form: Folio buttons 1–8 (folio 1 preselected), `amount-control[formcontrolname="charge_Rate"] input` (text, number-only),
 *   Quantity (number, default 1), INR, Tax Inclusive toggle, `input-control[formcontrolname="reference"] input`,
 *   `text-area-control[formcontrolname="remarks"] textarea`, Back / Post / Close.
 * - **Post** → POST `Cashiering/Posting/GetPanDetails` then `Cashiering/Posting/UpdateOtherCharges` → swal
 *   "Details created/updated successfully." → OK closes the panel and reloads the folio summary.
 * - Folio Summary: `h5` "Folio Total: <b>1,000.00</b>" and one `p` per posted charge description with its amount.
 * - The first regular tile on WEBMI is "Automation Description …" (ACA2), which has NO tax: it is booked as "Other Revenue".
 *   Pass `charge` to post a taxable (GST) charge code instead.
 * - **Settlement** (Cashiering button, also on the check-out page) → floating panel `ngb-modal-window.wish-floating-panel`
 *   "Settlement" with settle-mode tiles (`h6`: American Express, Cash, …) → Cash → Next → form: Settle Mode (Cash), Amount
 *   (`charge_Rate`, pre-filled with the folio balance via `Cashiering/Posting/GetFolioRate`), Quantity, **Reference***
 *   (`input-control[formcontrolname="reference"]`), Remarks → Settle → POST `Cashiering/Posting/UpdateOtherCharges` → swal
 *   "Details created/updated successfully." Folio then shows "Cash Collection -<amount>" and Balance 0.00.
 * - Posting a **Room Charge** (RMCH) first asks swal "Should Room Charge be Posted at Night Audit" (Yes/No): `postCharge`
 *   answers No (post now), and the posting goes to `Cashiering/Posting/UpdateRoomCharge` (`ws_Room_Charge:"Y"`) instead of
 *   `UpdateOtherCharges`; RMCH 1000 adds room CGST 60 + Room SGST 60. (Verified 2026-11-26 on a group folio.)
 * - A **checked-out** guest's Cashiering has no Add Charge / Collect Payment / Settlement buttons: wait for the folio total.
 * - **View all transactions** (`h6` link under the folio balance) expands an `app-data-grid` in place (POST
 *   `Cashiering/GetFolioDetailsData`). Columns via `[data-col-field]`: charge_Description, ws_Description, amount,
 *   charge_Code, date_Business, time, reference, trans_Type, user_Name, remarks, xfer_Remark, date_System, **invoice_No**
 *   (far right, needs horizontal scroll), quantity, shift_No, …, folio_No. After check-out every charge row (incl. the room
 *   charge and its CGST/SGST) carries the same invoice number (e.g. 326); the cash payment row has 0.
 */
export class GstCashieringPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Validate Password dialog. */
  private readonly postAdvance: PostAdvancePage;
  /** Guest Management search / open reservation. */
  private readonly reservations: ReservationCancelAvailabilityPage;

  /* ── Reservation Details ── */
  private readonly viewCashieringButton: Locator;
  private readonly passwordDialog: Locator;

  /* ── Cashiering ── */
  private readonly addChargeButton: Locator;
  private readonly folioTotal: Locator;
  private readonly folioSummary: Locator;
  private readonly folioBalance: Locator;
  private readonly settlementButton: Locator;
  private readonly viewAllTransactionsLink: Locator;

  /* ── Settlement panel ── */
  private readonly settlementPanel: Locator;
  private readonly settlementNextButton: Locator;
  private readonly settlementAmountInput: Locator;
  private readonly settlementReferenceInput: Locator;
  private readonly settlementRemarksInput: Locator;
  private readonly settleButton: Locator;

  /* ── View all transactions grid ── */
  private readonly transactionRows: Locator;

  /* ── Add Charge panel ── */
  private readonly addChargePanel: Locator;
  private readonly chargeSearchInput: Locator;
  private readonly chargeTiles: Locator;
  private readonly nextButton: Locator;
  private readonly chargeHeading: Locator;
  private readonly amountInput: Locator;
  private readonly quantityInput: Locator;
  private readonly referenceInput: Locator;
  private readonly remarksInput: Locator;
  private readonly postButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;
  private readonly swalNoButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.postAdvance = new PostAdvancePage(page, context);
    this.reservations = new ReservationCancelAvailabilityPage(page, context);

    // Reservation Details
    this.viewCashieringButton = this.page.locator('.card.hstack button:visible').filter({ hasText: /^\s*View Cashiering\s*$/ }).first();
    this.passwordDialog = this.page.locator('ngb-modal-window').filter({ hasText: 'Validate Password' }).last();

    // Cashiering
    this.addChargeButton = this.page.locator('button:visible').filter({ hasText: /^\s*Add Charge\s*$/ }).first();
    this.folioTotal = this.page.locator('h5').filter({ hasText: /Folio Total:/ }).locator('b').first();
    this.folioSummary = this.page.locator('app-folio-summary-list');
    this.folioBalance = this.folioSummary.locator('.folio-summary-footer b').first();
    // Cashiering shows it as a plain button, the check-out page as btn-soft-info: match the text only
    this.settlementButton = this.page.locator('button:visible').filter({ hasText: /^\s*Settlement\s*$/ }).first();
    this.viewAllTransactionsLink = this.page.locator('h6').filter({ hasText: /^\s*View all transactions\s*$/ }).first();

    // Settlement panel
    this.settlementPanel = this.page.locator('ngb-modal-window.wish-floating-panel').filter({ hasText: 'Settlement' }).last();
    this.settlementNextButton = this.settlementPanel.locator('button').filter({ hasText: /^\s*Next\s*$/ });
    this.settlementAmountInput = this.settlementPanel.locator('amount-control[formcontrolname="charge_Rate"] input');
    this.settlementReferenceInput = this.settlementPanel.locator('input-control[formcontrolname="reference"] input');
    this.settlementRemarksInput = this.settlementPanel.locator('text-area-control[formcontrolname="remarks"] textarea');
    this.settleButton = this.settlementPanel.locator('button').filter({ hasText: /^\s*Settle\s*$/ });

    // View all transactions grid
    this.transactionRows = this.page.locator('app-data-grid .dg-row');

    // Add Charge panel
    this.addChargePanel = this.page.locator('ngb-modal-window').filter({ hasText: 'Add Charge' }).last();
    this.chargeSearchInput = this.addChargePanel.locator('input.search');
    this.chargeTiles = this.addChargePanel.locator('item-selection-control');
    this.nextButton = this.addChargePanel.locator('button[type="submit"]').filter({ hasText: /^\s*Next\s*$/ });
    this.chargeHeading = this.addChargePanel.locator('heading-control h5').first();
    this.amountInput = this.addChargePanel.locator('amount-control[formcontrolname="charge_Rate"] input');
    this.quantityInput = this.addChargePanel.locator('input[type="number"]').first();
    this.referenceInput = this.addChargePanel.locator('input-control[formcontrolname="reference"] input');
    this.remarksInput = this.addChargePanel.locator('text-area-control[formcontrolname="remarks"] textarea');
    this.postButton = this.addChargePanel.locator('button[type="submit"]').filter({ hasText: /^\s*Post\s*$/ });

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
    this.swalNoButton = this.page.locator('.swal2-popup button:visible').filter({ hasText: /^\s*No\s*$/ });
  }

  // ──────────────────────────────────────────────────────────────
  //  Helpers
  // ──────────────────────────────────────────────────────────────

  /** Read the visible SweetAlert message, click OK and wait for it to close. */
  private async confirmSwal(timeout = 30000): Promise<string> {
    await this.swalPopup.waitFor({ state: 'visible', timeout });
    const message = ((await this.swalMessage.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    await this.elementActions.click(this.swalConfirmButton, `SweetAlert OK ("${message}")`);
    await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    return message;
  }

  /** "1,000.00" → 1000 */
  private static toNumber(text: string): number {
    return Number(text.replace(/[^\d.-]/g, '')) || 0;
  }

  // ──────────────────────────────────────────────────────────────
  //  Cashiering
  // ──────────────────────────────────────────────────────────────

  /**
   * Open Cashiering of reservation `confirmationNo`: open the reservation (unless its Reservation Details view is shown)
   * → View Cashiering → Validate Password when asked → `…/GC/<id>`.
   * @param password the logged-in user's password
   */
  async openCashiering(confirmationNo: string, password: string): Promise<void> {
    if (!this.page.url().includes(`/SE/${confirmationNo}`) || !(await this.viewCashieringButton.isVisible().catch(() => false))) {
      await this.reservations.openReservation(confirmationNo);
    }
    await this.viewCashieringButton.waitFor({ state: 'visible', timeout: 60000 });
    const folioLoaded = this.page.waitForResponse(r => r.url().includes(FOLIO_SUMMARY_API), { timeout: 90000 }).catch(() => null);
    await this.elementActions.click(this.viewCashieringButton, 'View Cashiering');

    // "Validate Password" is asked once per session; afterwards Cashiering opens directly
    const landed = await Promise.race([
      this.passwordDialog.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'password' as const, () => 'timeout' as const),
      this.page.waitForURL(/\/GC\/\d+/, { timeout: 30000 }).then(() => 'cashiering' as const, () => 'timeout' as const),
    ]);
    if (landed === 'password') await this.postAdvance.validatePassword(password);
    await this.page.waitForURL(/\/GC\/\d+/, { timeout: 60000 });
    await folioLoaded;
    // Not Add Charge: a checked-out guest's Cashiering has no action buttons
    await this.folioTotal.waitFor({ state: 'visible', timeout: 60000 });
    logger.info(`✅ Cashiering of reservation ${confirmationNo} opened (${this.page.url()})`);
  }

  /** Folio Total shown on Cashiering, as a number. */
  async getFolioTotal(): Promise<number> {
    await this.folioTotal.waitFor({ state: 'visible', timeout: 30000 });
    return GstCashieringPage.toNumber((await this.folioTotal.textContent()) ?? '');
  }

  /** "Balance:" of the first folio in the Folio Summary, as a number. */
  async getFolioBalance(): Promise<number> {
    await this.folioBalance.waitFor({ state: 'visible', timeout: 30000 });
    return GstCashieringPage.toNumber(((await this.folioBalance.textContent()) ?? '').replace(/Balance:/i, ''));
  }

  // ──────────────────────────────────────────────────────────────
  //  Settlement
  // ──────────────────────────────────────────────────────────────

  /**
   * Settle the folio balance in cash: Settlement → Cash → Next → (Amount pre-filled with the balance) → Reference /
   * Remarks → Settle. Works on Cashiering and on the check-out page.
   */
  async settleByCash(options: SettlementOptions): Promise<SettlementResult> {
    await this.elementActions.click(this.settlementButton, 'Settlement');
    await this.settlementPanel.waitFor({ state: 'visible', timeout: 30000 });
    await this.elementActions.click(this.settlementPanel.locator('h6').filter({ hasText: /^\s*Cash\s*$/ }).first(), 'Settle mode Cash');
    const rateLoaded = this.page.waitForResponse(r => r.url().includes(FOLIO_RATE_API), { timeout: 30000 }).catch(() => null);
    await this.elementActions.click(this.settlementNextButton, 'Next (Settlement)');
    await this.settlementReferenceInput.waitFor({ state: 'visible', timeout: 30000 });
    await rateLoaded;

    // The amount arrives from GetFolioRate shortly after the form shows
    let amount = 0;
    for (let i = 0; i < 20 && !amount; i++) {
      if (i > 0) await this.page.waitForTimeout(500);
      amount = GstCashieringPage.toNumber(await this.settlementAmountInput.inputValue());
    }
    await this.settlementReferenceInput.fill(options.reference);
    if (options.remarks) await this.settlementRemarksInput.fill(options.remarks);

    const settle = this.page.waitForResponse(r => r.url().includes(POST_CHARGE_API), { timeout: 60000 });
    // The folio summary reloads after the swal; reading the balance before that still shows the old value
    const folioReload = this.page.waitForResponse(r => r.url().includes(FOLIO_SUMMARY_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.settleButton, 'Settle');
    const response = await settle;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`Settlement failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await this.settlementPanel.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await folioReload;
    logger.info(`✅ Settled ${amount} in cash: ${message}`);
    return { amount, message };
  }

  // ──────────────────────────────────────────────────────────────
  //  View all transactions / invoice number
  // ──────────────────────────────────────────────────────────────

  /** Click "View all transactions" and wait for the transaction grid. */
  async openAllTransactions(): Promise<void> {
    const loaded = this.page.waitForResponse(r => r.url().includes(FOLIO_DETAILS_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.viewAllTransactionsLink, 'View all transactions');
    await loaded;
    await this.transactionRows.first().waitFor({ state: 'visible', timeout: 30000 });
    logger.info(`✅ View all transactions: ${await this.transactionRows.count()} row(s)`);
  }

  /** Read every row of the open transaction grid. */
  async getTransactions(): Promise<FolioTransaction[]> {
    const rows: FolioTransaction[] = [];
    const count = await this.transactionRows.count();
    for (let i = 0; i < count; i++) {
      const row = this.transactionRows.nth(i);
      const cell = async (field: string): Promise<string> =>
        ((await row.locator(`[data-col-field="${field}"]`).first().textContent().catch(() => '')) ?? '').trim();
      rows.push({
        chargeDescription: await cell('charge_Description'),
        chargeCode: await cell('charge_Code'),
        amount: GstCashieringPage.toNumber(await cell('amount')),
        transType: await cell('trans_Type'),
        invoiceNo: await cell('invoice_No'),
        folioNo: await cell('folio_No'),
      });
    }
    return rows;
  }

  /**
   * Scroll the transaction grid to the Invoice No column and return the invoice number of the postings.
   * Rows without an invoice ('0' / empty, e.g. the cash payment) are ignored; when the postings carry different numbers,
   * the first one is returned and all are logged.
   */
  async getInvoiceNumber(): Promise<{ invoiceNo: string; transactions: FolioTransaction[] }> {
    const invoiceCell = this.transactionRows.first().locator('[data-col-field="invoice_No"]').first();
    await invoiceCell.scrollIntoViewIfNeeded();

    const transactions = await this.getTransactions();
    for (const t of transactions) {
      logger.info(`  ${t.chargeDescription} | ${t.chargeCode} | ${t.amount} | ${t.transType} | invoice ${t.invoiceNo} | folio ${t.folioNo}`);
    }
    const numbers = [...new Set(transactions.map(t => t.invoiceNo).filter(n => n && n !== '0'))];
    if (!numbers.length) throw new Error('No transaction carries an invoice number');
    if (numbers.length > 1) logger.warn(`Postings carry several invoice numbers: ${numbers.join(', ')}`);
    logger.info(`✅ Invoice number: ${numbers[0]}`);
    return { invoiceNo: numbers[0], transactions };
  }

  /** True when the Folio Summary lists a posting with `description`. */
  async isChargeInFolio(description: string): Promise<boolean> {
    const line = this.folioSummary.locator('p').filter({ hasText: description }).first();
    return line.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false);
  }

  // ──────────────────────────────────────────────────────────────
  //  Add Charge
  // ──────────────────────────────────────────────────────────────

  /** Add Charge → pick the charge tile (by code/description, or the first regular one) → Next. Returns its code. */
  private async selectCharge(charge?: string): Promise<string> {
    const listLoaded = this.page.waitForResponse(r => r.url().includes(CHARGE_LIST_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.addChargeButton, 'Add Charge');
    await this.addChargePanel.waitFor({ state: 'visible', timeout: 30000 });
    await listLoaded;
    await this.chargeTiles.first().waitFor({ state: 'visible', timeout: 30000 });

    let tile: Locator;
    if (charge) {
      await this.chargeSearchInput.fill(charge);
      tile = this.chargeTiles.filter({ hasText: charge }).first();
    } else {
      // Red tiles are allowances / discounts / corrections
      tile = this.chargeTiles.filter({ hasNot: this.page.locator('h6[style*="red"]') }).first();
    }
    await tile.waitFor({ state: 'visible', timeout: 15000 });
    const chargeCode = ((await tile.locator('span ngb-highlight').first().textContent()) ?? '').trim();

    await this.elementActions.click(tile.locator('.main-div'), `Charge tile ${chargeCode}`);
    await this.elementActions.click(this.nextButton, 'Next (Add Charge)');
    await this.amountInput.waitFor({ state: 'visible', timeout: 30000 });
    return chargeCode;
  }

  /**
   * Post a charge on the open Cashiering: Add Charge → charge tile → Next → Amount / Quantity / Reference / Remarks → Post.
   */
  async postCharge(options: PostChargeOptions): Promise<PostChargeResult> {
    const quantity = options.quantity ?? 1;
    const chargeCode = await this.selectCharge(options.charge);
    const description = ((await this.chargeHeading.textContent()) ?? '').replace(/\s+/g, ' ').trim();
    logger.info(`Posting ${quantity} × ${options.amount} of ${chargeCode} (${description})`);

    // Number-only text input: type the digits instead of fill()
    await this.amountInput.click();
    await this.amountInput.fill('');
    await this.amountInput.pressSequentially(String(options.amount), { delay: 30 });
    if (quantity !== 1) await this.quantityInput.fill(String(quantity));
    if (options.reference) await this.referenceInput.fill(options.reference);
    if (options.remarks) await this.remarksInput.fill(options.remarks);

    const post = this.page.waitForResponse(r => r.url().includes(POST_CHARGE_API) || r.url().includes(ROOM_CHARGE_API), {
      timeout: 60000,
    });
    const folioReload = this.page.waitForResponse(r => r.url().includes(FOLIO_SUMMARY_API), { timeout: 60000 }).catch(() => null);
    await this.elementActions.click(this.postButton, 'Post (Add Charge)');
    // A Room Charge first asks "Should Room Charge be Posted at Night Audit" (Yes/No): No posts it now
    const asked = await Promise.race([
      post.then(() => false, () => false),
      this.swalNoButton.waitFor({ state: 'visible', timeout: 60000 }).then(() => true, () => false),
    ]);
    if (asked) {
      const question = ((await this.swalMessage.textContent()) ?? '').replace(/\s+/g, ' ').trim();
      await this.elementActions.click(this.swalNoButton, `No ("${question}")`);
    }
    const response = await post;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`${response.url().split('/').pop()} failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await this.addChargePanel.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await folioReload;
    logger.info(`✅ Charge ${chargeCode} posted: ${message}`);
    return { chargeCode, description, amount: options.amount, quantity, message };
  }
}
