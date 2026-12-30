import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';

const GENERATED_LIST_API = '/Cashiering/GstInvoice/Get_GeneratedInvoices';
const LINES_API = '/Cashiering/GstInvoice/GetInvoiceCreditVoucher';
const GENERATE_API = '/Cashiering/GstInvoice/GenerateCreditVoucher';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** View of the Invoice/Credit Voucher card: the account's invoices or its credit vouchers. */
export type CreditVoucherCardMode = 'Invoice' | 'Credit Voucher';

/** One row of the Invoice/Credit Voucher card table. */
export interface CreditVoucherLine {
  chargeDescription: string;
  amount: number;
  chargeCode: string;
  /** e.g. "GST checkout automation"; on a credit voucher "*RV*<invoice no>". */
  reference: string;
  /** Transaction type, e.g. "RG". */
  type: string;
  /** "Credit Amount" (editable input on charge lines, text on tax lines; empty on a voucher). */
  creditAmount: number;
  /** Charge lines have a checkbox; tax lines are credited with their charge. */
  selectable: boolean;
}

/** Result of {@link GstCreditVoucherPage.createCreditVoucher}. */
export interface CreditVoucherResult {
  /** Invoice the voucher credits, e.g. "355". */
  invoiceNo: string;
  /** New credit voucher number, e.g. "16" (own per-property series; "WEBCV16" in Gst Invoices). */
  voucherNo: string;
  /** Account id of the folio, as sent to `GenerateCreditVoucher`. */
  accountId: string;
  /** Charge line credited, e.g. "RMCH". */
  chargeCode: string;
  /** Amount credited for that charge (its full Credit Amount). */
  creditAmount: number;
  /** Swal after Generate Credit Voucher ("Details created/updated successfully."). */
  message: string;
  /** Lines of the new voucher (allowance codes with negative amounts, e.g. RMAL −1000, TXA1 −60, TXA2 −60). */
  voucherLines: CreditVoucherLine[];
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Cashiering → Invoice/Credit Voucher
// ──────────────────────────────────────────────────────────────

/**
 * Cashiering → ⋮ → **Invoice/Credit Voucher**: raise a credit voucher (GST credit note) against an invoice of the open
 * guest's folio. Open Cashiering first (`GstCashieringPage.openCashiering`).
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-19 and 2026-11-20):
 * - The menu item opens no modal: it adds a card "Invoice/Credit Voucher" at the bottom of Cashiering, found by its `h5`.
 *   Header radios Invoice (`label[for="IinvcChrgeVoucher"]`, value I, default) / Credit Voucher
 *   (`label[for="CinvcChrgeVoucher"]`, value C). Each loads POST `Cashiering/GstInvoice/Get_GeneratedInvoices`
 *   {"Field1":"<account id>","Field2":"I"|"C"} into the **Invoice No** ng-select (numbers only; "No Item Found" when empty).
 *   The first number is picked automatically.
 * - Picking a number → POST `Cashiering/GstInvoice/GetInvoiceCreditVoucher` {"ifc_Ind":"I","ifc_No":355,…} → table:
 *   (checkbox), Charge Description, Amount, (icon), Code, Business Date, Filter By System Date, Reference, Cashier Name,
 *   Shift, Type, Credit Amount. Charge lines (ACA2, RMCH) have a checkbox and an editable `amount-control input` (full amount);
 *   tax lines (TXR1/TXR2) have no checkbox and a read-only credit amount.
 * - Ticking a charge line opens a bottom offcanvas (`ngb-offcanvas-panel`) with `button.btn-separation`
 *   **Generate Credit Voucher** → no confirmation → POST `Cashiering/GstInvoice/GenerateCreditVoucher`
 *   {"chargeDetils":[{"charge_Code":"RMCH","amount":1000,…}],"folio_No":1,"account_Id":…,"invoice_No":355} → swal
 *   "Details created/updated successfully." → OK; the offcanvas closes.
 * - The voucher number is the next of a separate per-property series (15, 16, …): read it from the Credit Voucher view.
 *   Its lines are the allowance codes with negative amounts (RMCH 1000 → Room Allowance RMAL −1,000.00, TXA1 −60.00,
 *   TXA2 −60.00), Reference `*RV*<invoice no>`. The guest's folio total does not change.
 * - Pick the live (RG) invoice: after an e-invoice cancel the account lists both the cancelled (IX) and the re-issued one.
 * - The voucher then shows in Accounting → Gst Invoices as type CI ("Invoice-#WEBCV16"): see `GstInvoicesPage`.
 */
export class GstCreditVoucherPage extends BasePage {
  private readonly elementActions: ElementActions;

  /* ── Cashiering menu ── */
  private readonly cashieringMoreButton: Locator;
  private readonly creditVoucherMenuItem: Locator;

  /* ── Invoice/Credit Voucher card ── */
  private readonly card: Locator;
  private readonly numberSelect: Locator;
  private readonly numberValue: Locator;
  private readonly numberOptions: Locator;
  private readonly headerCells: Locator;
  private readonly lineRows: Locator;

  /* ── Generate offcanvas ── */
  private readonly generatePanel: Locator;
  private readonly generateButton: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);

    // Cashiering menu: the ⋮ of the page header. With View all transactions open, the transaction grid has a second ⋮
    // (Print / Settle / Transfer / Generate Invoice), verified on group Cashiering 2026-11-26.
    this.cashieringMoreButton = this.page.locator('.page-title-box button.dropdown-toggle:visible:has(i.mdi-dots-vertical)').first();
    this.creditVoucherMenuItem = this.page
      .locator('.dropdown-menu.show a.dropdown-item')
      .filter({ hasText: /^\s*Invoice\/Credit Voucher\s*$/ });

    // Invoice/Credit Voucher card
    this.card = this.page.locator('xpath=//*[normalize-space(text())="Invoice/Credit Voucher"]/ancestor::*[contains(@class,"card")][1]');
    this.numberSelect = this.card.locator('ng-select').first();
    this.numberValue = this.numberSelect.locator('.ng-value');
    this.numberOptions = this.page.locator('ng-dropdown-panel .ng-option');
    this.headerCells = this.card.locator('thead th');
    this.lineRows = this.card.locator('tbody tr');

    // Generate offcanvas
    this.generatePanel = this.page.locator('ngb-offcanvas-panel');
    this.generateButton = this.generatePanel.locator('button.btn-separation').filter({ hasText: /^\s*Generate Credit Voucher\s*$/ });

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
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

  /** "-1,000.00" → -1000 */
  private static toNumber(text: string): number {
    return Number(text.replace(/[^\d.-]/g, '')) || 0;
  }

  private static radioId(mode: CreditVoucherCardMode): string {
    return mode === 'Invoice' ? 'IinvcChrgeVoucher' : 'CinvcChrgeVoucher';
  }

  /** Wait for the lines of number `no` (GetInvoiceCreditVoucher with "ifc_No":<no>). */
  private waitForLines(no: string): Promise<unknown> {
    return this.page
      .waitForResponse(r => r.url().includes(LINES_API) && (r.request().postData() ?? '').includes(`"ifc_No":${no}`), { timeout: 30000 })
      .catch(() => null);
  }

  // ──────────────────────────────────────────────────────────────
  //  Card
  // ──────────────────────────────────────────────────────────────

  /** Cashiering ⋮ → Invoice/Credit Voucher → the card at the bottom of Cashiering (Invoice view). */
  async openCreditVoucherCard(): Promise<void> {
    const listed = this.page.waitForResponse(r => r.url().includes(GENERATED_LIST_API), { timeout: 30000 }).catch(() => null);
    await this.elementActions.click(this.cashieringMoreButton, 'Cashiering ⋮ menu');
    await this.elementActions.click(this.creditVoucherMenuItem, 'Invoice/Credit Voucher');
    await this.card.waitFor({ state: 'visible', timeout: 30000 });
    await listed;
    await this.card.scrollIntoViewIfNeeded();
    logger.info('✅ Invoice/Credit Voucher card opened');
  }

  /** Switch the card to the account's invoices or its credit vouchers. */
  async showMode(mode: CreditVoucherCardMode): Promise<void> {
    const radio = this.card.locator(`input#${GstCreditVoucherPage.radioId(mode)}`);
    if (await radio.isChecked()) return;
    const field2 = mode === 'Invoice' ? 'I' : 'C';
    const listed = this.page
      .waitForResponse(r => r.url().includes(GENERATED_LIST_API) && (r.request().postData() ?? '').includes(`"Field2":"${field2}"`), {
        timeout: 30000,
      })
      .catch(() => null);
    await this.elementActions.click(this.card.locator(`label[for="${GstCreditVoucherPage.radioId(mode)}"]`), `${mode} view`);
    await listed;
    await this.page.waitForTimeout(500);
  }

  /** Numbers offered by the Invoice No dropdown of the current view (invoices or credit vouchers). */
  async getListedNumbers(): Promise<string[]> {
    await this.elementActions.click(this.numberSelect, 'Invoice No dropdown');
    await this.numberOptions.first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    const numbers = (await this.numberOptions.allTextContents()).map(t => t.trim()).filter(t => /^\d+$/.test(t));
    await this.page.keyboard.press('Escape');
    return numbers;
  }

  /** Pick number `no` in the Invoice No dropdown and wait for its lines. */
  async selectNumber(no: string): Promise<void> {
    const current = ((await this.numberValue.textContent().catch(() => '')) ?? '').replace(/[×\s]/g, '');
    if (current !== no) {
      const loaded = this.waitForLines(no);
      await this.elementActions.click(this.numberSelect, 'Invoice No dropdown');
      await this.elementActions.click(this.numberOptions.filter({ hasText: new RegExp(`^\\s*${no}\\s*$`) }).first(), `Invoice No ${no}`);
      await loaded;
    }
    await this.lineRows.first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Rows of the card table (columns resolved by their header). */
  async getLines(): Promise<CreditVoucherLine[]> {
    const headers = (await this.headerCells.allTextContents()).map(h => h.replace(/\s+/g, ' ').trim());
    const col = (name: string): number => headers.indexOf(name);
    const lines: CreditVoucherLine[] = [];
    for (const row of await this.lineRows.all()) {
      const cells = row.locator('td');
      const text = async (name: string): Promise<string> =>
        col(name) < 0 ? '' : ((await cells.nth(col(name)).textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
      const creditInput = row.locator('amount-control input');
      const creditAmount = (await creditInput.count()) ? await creditInput.first().inputValue() : await text('Credit Amount');
      lines.push({
        chargeDescription: await text('Charge Description'),
        amount: GstCreditVoucherPage.toNumber(await text('Amount')),
        chargeCode: await text('Code'),
        reference: await text('Reference'),
        type: await text('Type'),
        creditAmount: GstCreditVoucherPage.toNumber(creditAmount),
        selectable: (await row.locator('input[type="checkbox"]').count()) > 0,
      });
    }
    return lines;
  }

  // ──────────────────────────────────────────────────────────────
  //  Generate Credit Voucher
  // ──────────────────────────────────────────────────────────────

  /**
   * Raise a credit voucher for the full Credit Amount of one charge line of invoice `invoiceNo`: card → Invoice view →
   * Invoice No → tick the line → Generate Credit Voucher → swal. The new voucher number is read from the Credit Voucher
   * view (the number that was not there before), and its lines are returned.
   * @param chargeCode charge line to credit, e.g. "RMCH"; '' → the first selectable line
   */
  async createCreditVoucher(invoiceNo: string, chargeCode = ''): Promise<CreditVoucherResult> {
    if (!(await this.card.isVisible().catch(() => false))) await this.openCreditVoucherCard();

    await this.showMode('Credit Voucher');
    const vouchersBefore = await this.getListedNumbers();
    logger.info(`Credit vouchers of the account before: ${vouchersBefore.join(', ') || 'none'}`);

    await this.showMode('Invoice');
    await this.selectNumber(invoiceNo);
    const lines = await this.getLines();
    const line = lines.find(l => l.selectable && (!chargeCode || l.chargeCode === chargeCode));
    if (!line) {
      throw new Error(
        `Invoice ${invoiceNo} has no creditable line ${chargeCode || ''} (lines: ${lines.map(l => l.chargeCode).join(', ')})`
      );
    }
    logger.info(`Crediting ${line.chargeCode} (${line.chargeDescription}) ${line.creditAmount} of invoice ${invoiceNo}`);

    const row = this.lineRows.filter({ has: this.page.locator('td', { hasText: new RegExp(`^\\s*${line.chargeCode}\\s*$`) }) }).first();
    await row.locator('input[type="checkbox"]').check();
    await this.generateButton.waitFor({ state: 'visible', timeout: 15000 });

    const generated = this.page.waitForResponse(r => r.url().includes(GENERATE_API), { timeout: 60000 });
    await this.elementActions.click(this.generateButton, 'Generate Credit Voucher');
    const response = await generated;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    const sent = JSON.parse(response.request().postData() || '{}') as { account_Id?: number | string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`Generate Credit Voucher failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await this.generatePanel.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});

    await this.showMode('Credit Voucher');
    const added = (await this.getListedNumbers()).filter(n => !vouchersBefore.includes(n));
    if (added.length !== 1) throw new Error(`Expected one new credit voucher, found: ${added.join(', ') || 'none'}`);
    const voucherNo = added[0];
    await this.selectNumber(voucherNo);
    const voucherLines = await this.getLines();
    for (const l of voucherLines) logger.info(`  CV ${voucherNo}: ${l.chargeDescription} | ${l.chargeCode} | ${l.amount} | ${l.reference}`);

    logger.info(`✅ Credit voucher ${voucherNo} raised for ${line.chargeCode} ${line.creditAmount} of invoice ${invoiceNo}: ${message}`);
    return {
      invoiceNo,
      voucherNo,
      accountId: String(sent.account_Id ?? ''),
      chargeCode: line.chargeCode,
      creditAmount: line.creditAmount,
      message,
      voucherLines,
    };
  }
}
