import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';

const INVOICE_DATES_API = '/GstInvoice/GetGstInvoiceDates';
const EXPORT_DETAILS_API = '/GstInvoice/GetGSTExportDetails';
const GENERATE_ONLINE_API = '/GstInvoice/SaveInvoiceOnline';
const CANCEL_INVOICE_API = '/GstInvoice/CancelInvoice';

/** "Show invoice" filter values (option text starts with the code). */
export type ShowInvoiceFilter = 'ALL' | 'CXI' | 'GEN' | 'NON';
/** "Generate Options" radio of Generate E-Invoice: Online (value O) or Excel (value E). */
export type EInvoiceGenerateMode = 'Online' | 'Excel';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** Result of {@link GstInvoicesPage.openBusinessDateInvoices}. */
export interface BusinessDateInvoices {
  /** Business date of the double-clicked calendar cell, DD/MM/YYYY. */
  calendarDate: string;
  /** "Date" filter chip of the Gst Invoices dialog, DD/MM/YYYY. */
  dialogDate: string;
  /** "Date To" filter chip of the dialog, DD/MM/YYYY. */
  dialogDateTo: string;
  /** Invoice group headers rendered first (the grid is virtually scrolled), e.g. ["PMS -RG ; Invoice-#WEBIN340 ; …", …]. */
  invoiceGroups: string[];
  /** Number of invoices the dialog lists (all of them, from `GetGSTExportDetails`). */
  invoiceCount: number;
}

/** Result of {@link GstInvoicesPage.generateEInvoice}. */
export interface GenerateEInvoiceResult {
  /** Mode that was pre-selected in "Generate Options" when the dialog opened. */
  preselectedMode: EInvoiceGenerateMode;
  /** Invoice numbers sent to `GstInvoice/SaveInvoiceOnline`. */
  invoiceNos: string[];
  /** API message, e.g. "E invoice generated SuccessFully". */
  apiMessage: string;
  /** Swal message after the generation. */
  popupMessage: string;
}

/** Result of {@link GstInvoicesPage.cancelEInvoice}. */
export interface CancelEInvoiceResult {
  /** Invoice numbers sent to `GstInvoice/CancelInvoice`. */
  invoiceNos: string[];
  /** Account id (folio / "Document No") of the cancelled invoice, as sent to `GstInvoice/CancelInvoice`. */
  accountId: string;
  /** HTTP status of `GstInvoice/CancelInvoice`. */
  httpStatus: number;
  /** API message ('' when the API returns none). */
  apiMessage: string;
  /** Swal message after the cancellation ("Details created/updated successfully."). */
  popupMessage: string;
}

/** One invoice of the list the dialog shows (from `GstInvoice/GetGSTExportDetails`, which has one entry per line). */
export interface ListedGstInvoice {
  /** Numeric invoice number, e.g. "336" (as in Cashiering → View all transactions). */
  invoiceNo: string;
  /** Invoice number with the property prefix, e.g. "WEBIN336". */
  fullInvoiceNo: string;
  /** Account id of the folio (the "Document No" column). */
  accountId: string;
  /** Invoice type code: RG regular, IX cancelled e-invoice, CI credit, CX cancelled credit. */
  invoiceType: string;
}

/** The fields used from one `GetGSTExportDetails` line. */
interface ExportDetailLine {
  invoice_No?: string;
  numeric_Invoice_No?: string;
  account_Id?: number | string;
  invoice_Type?: string;
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Accounting → Gst Invoices
// ──────────────────────────────────────────────────────────────

/**
 * Accounting → Gst Invoices: the year calendar of dates with GST invoices and the per-date "Gst Invoices" dialog.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-17):
 * - Collapsed sidebar: `page.mouse.move(10, 400)` expands it → `.simplebar-content a` "Accounting" (module, `menu-module`)
 *   → sub-menu `a.menu-screen` "Gst Invoices" (also "Export Debtors/Sales") → `…/Accounting/FOAC_AC01`, loads POST
 *   `GstInvoice/GetGstInvoiceDates` {"year","viewEInvoice":"N"}. Filter chips "Year : 2026", "View E Invoice : N".
 * - Calendar: one row per month, `[role="gridcell"].yp-cell` with `aria-label` "Thursday, 5 November 2026[, business date]
 *   [, Dates having GST-invoice]". The **business date cell has class `is-business`** (blue box); dates with invoices have
 *   `has-fill`. No need to compute the date: locate `.is-business`.
 * - **Double-click** a date → NGB modal (`my-modal-popup`, `app-all-invoices`) "Gst Invoices" with chips "Date", "Date To",
 *   "Invoice Filter Type : NON", POST `GstInvoice/GetGSTExportDetails` {"date":"2026-11-05","date_To":"2026-11-05",…}
 *   (sent twice). Table: one `tr.group-row` per invoice ("Invoice #WEBIN326": property-specific prefix + the invoice number
 *   shown in Cashiering → View all transactions) with a checkbox and an edit icon, then `tr.custom-row` lines: Charge Code,
 *   Amount, Transaction Date, Document No (= account id), Gst Rate, Taxable Amount, Gst Type (CGST/SGST).
 * - **Grid since the 2026-11-20 build** (`app-collapsible-grid`): no pager / page size any more; rows sit in a
 *   `cdk-virtual-scroll-viewport`, so only the rows in view exist in the DOM. Above it: "Select All", "Collapse All" toggles
 *   and an `input.search` "Search..." box that is client-side and **matches the invoice headers** ("343" → WEBIN343 plus
 *   credit note WEBCV15 that refers to it). Header text: "PMS -RG ; Invoice-#WEBIN340 ; InvoiceType-Regular ; ClientName- … ;
 *   ClientGstIn-…[ ; EInvoiceNo-…]" in `span.group-title`. Footer without a selection: Update E Invoice Details From Excel,
 *   Close; **Print Selected Invoices, Email Invoices and Generate E-Invoice (NON) / Cancel Invoice (GEN) appear only once an
 *   invoice is ticked**. Filter panel, chips and APIs unchanged. (Verified 2026-11-20.)
 * - The dialog opens on "Invoice Filter Type : NON" (non-generated e-invoices). **Generate E-Invoice is only offered in
 *   the NON view**; the GEN view offers "Cancel Invoice" instead. The red filter-remove button next to the chips clears
 *   the filter type (= all invoices).
 * - An invoice is found by typing its number into the grid search and matching its group header (fallback: scroll the
 *   virtual viewport). (Before 2026-11-20 the list was paged and the search ignored the headers.)
 * - Selecting an invoice = the checkbox in its `tr.group-row`. **Generate E-Invoice** → modal "Generate Options" with radios
 *   Online (`value="O"`, pre-selected) / Excel (`value="E"`) → Ok → POST `GstInvoice/SaveInvoiceOnline`
 *   `[{"invoiceNo":"330","invoiceDate":"2026-11-05"}]` → swal "E invoice generated SuccessFully" → OK → the list reloads
 *   (still NON) without the generated invoice.
 * - Filter (`button:has(i.mdi-filter)`) → floating panel "Invoices": Invoice Type (AL/C/CX/I/IX), From/To Date*, Invoice no,
 *   Client GSTIN, Client name, Source (ALL/PMS/POS), E-Invoice no, **Show invoice** (`[formcontrolname="show_invoice"]`
 *   ng-select: ALL All / CXI Cancelled e-invoices (Not updated) / GEN Generated e-invoices / NON Non-generated e-invoices),
 *   Set Default Filter, Search, Close. Search → `GetGSTExportDetails` with `invoice_Filter_Type` → chip
 *   "Invoice Filter Type : GEN".
 * - **Cancel Invoice** (offered only in the GEN view): tick the invoice → Cancel Invoice → NO confirmation, POST
 *   `GstInvoice/CancelInvoice` `[{"account_Id":…,"invoice_No":"330","invoice_Date":"2026-11-05","invoice_Ind":"I",
 *   "cancel_Reg_Flag":"Y"}]` → swal "Details created/updated successfully." → OK → the GEN list reloads without it. The
 *   invoice then shows only under **CXI "Cancelled e-invoices (Not updated)"** (and ALL), not under GEN or NON. The CXI view
 *   offers neither Generate E-Invoice nor Cancel Invoice. (Verified 2026-11-18.)
 * - **Re-issue after the cancel:** the cancelled invoice (type IX) keeps its number, and the same folio is re-invoiced
 *   under the NEXT invoice number of the property (cancelled 335 → 336), type RG, listed under NON again with the same
 *   lines and the same account id ("Document No" = `account_Id`). Nothing else links the two invoices
 *   (`ref_Invoice_No` "0", `cancel_Invoice_No` ''), so the re-issued invoice is found by the account id. The new number is
 *   "cancelled + 1" only when no other invoice was raised on the property in between. It is offered for Generate
 *   E-Invoice like any NON invoice. (Verified 2026-11-18.)
 * - A failed generation leaves the "Generate Options" floating panel open over the dialog (it blocks every click until
 *   its Close is pressed). After the 2026-11-18 patch, generating re-issued invoice 336 failed with HTTP 400
 *   "Error Code :500 Err Message : Assigned room is not CLEAN." (from `ProcessOnlineInvoiceDetails`).
 * - **Credit vouchers** (Cashiering → Invoice/Credit Voucher, `GstCreditVoucherPage`) are listed here too, as type CI
 *   ("PMS -CI ; Invoice-#WEBCV16 ; InvoiceType-Credit ; …"), and go through the same NON → Generate → GEN → Cancel Invoice →
 *   CXI (type CX) cycle; the cancel re-issues the voucher under the next CREDIT VOUCHER number (CV16 → CV17, type CI, same
 *   account id) in NON. `SaveInvoiceOnline` / `CancelInvoice` send only the number ("16"; cancel `invoice_Ind` "C"), so
 *   select a voucher by its full number ("WEBCV16" from {@link getListedInvoices}): "16" alone could match an invoice too.
 *   (Verified 2026-11-20.)
 * - Since the 2026-11-18 patch the group header reads "PMS -RG;Invoice-#WEBIN336 ;InvoiceType-Regular;ClientName- …
 *   ;ClientGstIn-…[;EInvoiceNo-…]" (text in `span.group-title`), so the invoice number is no longer at the end of it.
 */
export class GstInvoicesPage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Lines of the last `GetGSTExportDetails` response (the list the dialog shows). */
  private listedLines: ExportDetailLine[] = [];

  /* ── Sidebar ── */
  private readonly accountingMenu: Locator;
  private readonly gstInvoicesMenu: Locator;

  /* ── Gst Invoices calendar ── */
  private readonly pageHeading: Locator;
  private readonly businessDateCell: Locator;
  private readonly footer: Locator;

  /* ── Gst Invoices dialog (one date) ── */
  private readonly invoicesDialog: Locator;
  private readonly dialogChips: Locator;
  private readonly invoiceGroupRows: Locator;
  private readonly gridSearch: Locator;
  private readonly gridViewport: Locator;
  private readonly generateEInvoiceButton: Locator;
  private readonly cancelInvoiceButton: Locator;
  private readonly filterButton: Locator;
  private readonly dialogCloseButton: Locator;

  /* ── Generate Options dialog ── */
  private readonly generateOptionsDialog: Locator;
  private readonly generateOptionsOkButton: Locator;

  /* ── Filter panel ── */
  private readonly filterPanel: Locator;
  private readonly showInvoiceSelect: Locator;
  private readonly filterSearchButton: Locator;
  private readonly dropdownOptions: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);

    // Sidebar
    this.accountingMenu = this.page.locator('.simplebar-content a.menu-module').filter({ hasText: /^\s*Accounting\s*$/ }).first();
    this.gstInvoicesMenu = this.page.locator('.simplebar-content a.menu-screen').filter({ hasText: /^\s*Gst Invoices\s*$/ }).first();

    // Calendar
    this.pageHeading = this.page.locator('h4, h3').filter({ hasText: /^\s*Gst Invoices\s*$/ }).first();
    this.businessDateCell = this.page.locator('[role="gridcell"].is-business').first();
    this.footer = this.page.getByText(/Business Date:\s*\d{2}\/\d{2}\/\d{4}/).first();

    // Dialog
    this.invoicesDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-all-invoices') }).last();
    this.dialogChips = this.invoicesDialog.locator('filter-control .filters-list > div');
    this.invoiceGroupRows = this.invoicesDialog.locator('tr.group-row');
    this.gridSearch = this.invoicesDialog.locator('app-collapsible-grid input.search').first();
    this.gridViewport = this.invoicesDialog.locator('app-collapsible-grid cdk-virtual-scroll-viewport').first();
    this.generateEInvoiceButton = this.invoicesDialog.locator('button').filter({ hasText: /^\s*Generate E-Invoice\s*$/ });
    this.cancelInvoiceButton = this.invoicesDialog.locator('button').filter({ hasText: /^\s*Cancel Invoice\s*$/ });
    this.filterButton = this.invoicesDialog.locator('button:has(i.mdi-filter)').first();
    this.dialogCloseButton = this.invoicesDialog.locator('button').filter({ hasText: /^\s*Close\s*$/ }).last();

    // Generate Options dialog
    this.generateOptionsDialog = this.page.locator('ngb-modal-window').filter({ hasText: 'Generate Options' }).last();
    this.generateOptionsOkButton = this.generateOptionsDialog.locator('button[type="submit"]').filter({ hasText: /^\s*Ok\s*$/ });

    // Filter panel
    this.filterPanel = this.page.locator('ngb-modal-window.wish-floating-panel').last();
    this.showInvoiceSelect = this.filterPanel.locator('[formcontrolname="show_invoice"] ng-select').first();
    this.filterSearchButton = this.filterPanel.locator('button[type="submit"]').filter({ hasText: /^\s*Search\s*$/ });
    this.dropdownOptions = this.page.locator('ng-dropdown-panel .ng-option');

    // SweetAlert
    this.swalPopup = this.page.locator('.swal2-popup');
    this.swalMessage = this.page.locator('.swal2-popup .swal2-html-container');
    this.swalConfirmButton = this.page.locator('.swal2-popup .swal2-confirm');
  }

  /**
   * `tr.group-row` of invoice `invoiceNo` ("…Invoice-#WEBIN330 ;InvoiceType-…" for 330). The property-specific prefix is
   * skipped: only non-digits may stand between "#" and the number and no digit may follow it, so 330 never matches
   * #WEBIN1330 or #WEBIN3301.
   */
  private invoiceGroup(invoiceNo: string): Locator {
    return this.invoiceGroupRows.filter({ hasText: new RegExp(`#\\D*${invoiceNo}(?!\\d)`) }).first();
  }

  /**
   * Wait for the `GetGSTExportDetails` response whose request body matches `predicate` and keep its lines for
   * {@link getListedInvoices}. Does not throw when no such response comes within `timeout`.
   */
  private async waitForExportDetails(predicate: (postData: string) => boolean = () => true, timeout = 60000): Promise<void> {
    const response = await this.page
      .waitForResponse(r => r.url().includes(EXPORT_DETAILS_API) && r.ok() && predicate(r.request().postData() ?? ''), { timeout })
      .catch(() => null);
    if (!response) return;
    const body: unknown = await response.json().catch(() => null);
    if (Array.isArray(body)) this.listedLines = body as ExportDetailLine[];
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
  //  Helpers
  // ──────────────────────────────────────────────────────────────

  /** "Thursday, 5 November 2026, business date, …" → "05/11/2026" */
  private static ariaLabelToDate(label: string): string {
    const m = label.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
    if (!m) throw new Error(`No date in calendar cell label "${label}"`);
    const month = MONTHS.indexOf(m[2]) + 1;
    if (!month) throw new Error(`Unknown month "${m[2]}" in "${label}"`);
    return `${m[1].padStart(2, '0')}/${String(month).padStart(2, '0')}/${m[3]}`;
  }

  /** Value of the dialog filter chip `name` ("Date", "Date To", …). */
  private async chipValue(name: string): Promise<string> {
    const chip = this.dialogChips.filter({ has: this.page.locator('span', { hasText: new RegExp(`^\\s*${name}\\s*$`) }) }).first();
    if (!(await chip.count())) return '';
    return ((await chip.locator('span').last().textContent()) ?? '').trim();
  }

  /** Business date from the app footer ("Business Date: 05/11/2026"), DD/MM/YYYY. */
  async getBusinessDate(): Promise<string> {
    await this.footer.waitFor({ state: 'visible', timeout: 30000 });
    return ((await this.footer.textContent()) ?? '').match(/Business Date:\s*(\d{2}\/\d{2}\/\d{4})/)?.[1] ?? '';
  }

  // ──────────────────────────────────────────────────────────────
  //  Navigation
  // ──────────────────────────────────────────────────────────────

  /** Hover the collapsed left menu → Accounting → Gst Invoices, and wait for the calendar. */
  async openGstInvoices(): Promise<void> {
    logger.info('Opening Accounting → Gst Invoices from the left menu');
    await this.page.mouse.move(10, 400);
    await this.accountingMenu.waitFor({ state: 'visible', timeout: 15000 });
    // The module stays expanded once opened, and a second click folds it: expand only when "Gst Invoices" is hidden
    for (let attempt = 0; attempt < 2 && !(await this.gstInvoicesMenu.isVisible().catch(() => false)); attempt++) {
      await this.elementActions.click(this.accountingMenu, 'Accounting (left menu)');
      await this.gstInvoicesMenu.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    }

    const datesLoaded = this.page.waitForResponse(r => r.url().includes(INVOICE_DATES_API) && r.ok(), { timeout: 60000 });
    await this.elementActions.click(this.gstInvoicesMenu, 'Gst Invoices (left menu)');
    await this.page.waitForURL(/\/Accounting\//, { timeout: 60000 });
    await datesLoaded;
    // Move away so the sidebar collapses and doesn't cover the calendar
    await this.page.mouse.move(800, 400);
    await this.pageHeading.waitFor({ state: 'visible', timeout: 30000 });
    await this.businessDateCell.waitFor({ state: 'visible', timeout: 30000 });
    logger.info(`✅ Gst Invoices opened (${this.page.url()})`);
  }

  // ──────────────────────────────────────────────────────────────
  //  Calendar → one date
  // ──────────────────────────────────────────────────────────────

  /** Date (DD/MM/YYYY) of the calendar cell marked as the business date. */
  async getCalendarBusinessDate(): Promise<string> {
    return GstInvoicesPage.ariaLabelToDate((await this.businessDateCell.getAttribute('aria-label')) ?? '');
  }

  /** Double-click the business date in the calendar and wait for its "Gst Invoices" dialog. */
  async openBusinessDateInvoices(): Promise<BusinessDateInvoices> {
    const calendarDate = await this.getCalendarBusinessDate();
    logger.info(`Double-clicking the business date ${calendarDate} in the Gst Invoices calendar`);

    const loaded = this.waitForExportDetails();
    await this.businessDateCell.dblclick();
    await this.invoicesDialog.waitFor({ state: 'visible', timeout: 30000 });
    await loaded;
    await this.waitForGrid();

    const result: BusinessDateInvoices = {
      calendarDate,
      dialogDate: await this.chipValue('Date'),
      dialogDateTo: await this.chipValue('Date To'),
      invoiceGroups: (await this.invoiceGroupRows.allTextContents()).map(t => t.replace(/\s+/g, ' ').trim()),
      invoiceCount: this.getListedInvoices().length,
    };
    logger.info(
      `✅ Gst Invoices of ${result.dialogDate} → ${result.dialogDateTo}: ${result.invoiceCount} invoices; first rows: ` +
        result.invoiceGroups.map(g => g.match(/#(\S+)/)?.[1] ?? g).join(', ')
    );
    return result;
  }

  // ──────────────────────────────────────────────────────────────
  //  Dialog: find / select an invoice
  // ──────────────────────────────────────────────────────────────

  /** Current "Invoice Filter Type" chip of the dialog (e.g. "NON", "GEN"; '' when cleared). */
  async getInvoiceFilterType(): Promise<string> {
    return this.chipValue('Invoice Filter Type');
  }

  /** Wait until the dialog grid (search box + virtual viewport) is rendered. */
  private async waitForGrid(): Promise<void> {
    await this.gridSearch.waitFor({ state: 'visible', timeout: 30000 });
    await this.gridViewport.waitFor({ state: 'attached', timeout: 30000 }).catch(() => {});
  }

  /** Header of invoice `invoiceNo` is rendered within `timeout`. */
  private async isGroupShown(invoiceNo: string, timeout: number): Promise<boolean> {
    return this.invoiceGroup(invoiceNo)
      .waitFor({ state: 'visible', timeout })
      .then(() => true)
      .catch(() => false);
  }

  /** Scroll the virtual viewport from the top until invoice `invoiceNo` is rendered. */
  private async scrollToGroup(invoiceNo: string): Promise<boolean> {
    if (!(await this.gridViewport.count())) return false;
    await this.gridViewport.evaluate(v => {
      (v as unknown as { scrollTop: number }).scrollTop = 0;
    });
    for (let step = 0; step < 200; step++) {
      if (await this.invoiceGroup(invoiceNo).isVisible().catch(() => false)) return true;
      const atEnd = await this.gridViewport.evaluate(v => {
        const vp = v as unknown as { scrollTop: number; clientHeight: number; scrollHeight: number };
        vp.scrollTop += Math.max(vp.clientHeight * 0.8, 40);
        return vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 2;
      });
      await this.page.waitForTimeout(250);
      if (atEnd) return this.invoiceGroup(invoiceNo).isVisible().catch(() => false);
    }
    return false;
  }

  /** Type `text` into the grid search ('' clears it). The filter is client-side (no request). */
  async searchGrid(text: string): Promise<void> {
    await this.waitForGrid();
    await this.gridSearch.fill(text);
    await this.page.waitForTimeout(600);
  }

  /**
   * Bring invoice `invoiceNo` into view: grid search for the number, then its group header; when the search doesn't show
   * it, clear the search and scroll the virtual viewport.
   * @returns true when the invoice is listed under the current filter
   */
  async findInvoice(invoiceNo: string): Promise<boolean> {
    const filterType = (await this.getInvoiceFilterType()) || 'no filter type';
    await this.searchGrid(invoiceNo);
    if (await this.isGroupShown(invoiceNo, 3000)) {
      logger.info(`Invoice ${invoiceNo} found via the grid search (${filterType})`);
      return true;
    }
    await this.searchGrid('');
    if (await this.scrollToGroup(invoiceNo)) {
      logger.info(`Invoice ${invoiceNo} found by scrolling the grid (${filterType})`);
      return true;
    }
    logger.info(`Invoice ${invoiceNo} is not listed (${filterType}; ${this.getListedInvoices().length} invoices)`);
    return false;
  }

  /** Tick the checkbox of invoice `invoiceNo` (found via the grid search). Generate / Cancel buttons appear only after this. */
  async selectInvoice(invoiceNo: string): Promise<void> {
    if (!(await this.findInvoice(invoiceNo))) {
      throw new Error(`Invoice ${invoiceNo} is not listed in the Gst Invoices dialog (${await this.getInvoiceFilterType()})`);
    }
    const checkbox = this.invoiceGroup(invoiceNo).locator('input[type="checkbox"]');
    await checkbox.check();
    if (!(await checkbox.isChecked())) throw new Error(`Invoice ${invoiceNo} could not be selected`);
    logger.info(`Invoice ${invoiceNo} selected`);
  }

  // ──────────────────────────────────────────────────────────────
  //  Generate E-Invoice
  // ──────────────────────────────────────────────────────────────

  /**
   * Generate E-Invoice for the selected invoice(s): Generate E-Invoice → "Generate Options" (keep / pick `mode`) → Ok →
   * `GstInvoice/SaveInvoiceOnline` → swal → OK → the list reloads.
   */
  async generateEInvoice(mode: EInvoiceGenerateMode = 'Online'): Promise<GenerateEInvoiceResult> {
    await this.elementActions.click(this.generateEInvoiceButton, 'Generate E-Invoice');
    await this.generateOptionsDialog.waitFor({ state: 'visible', timeout: 15000 });

    const onlineRadio = this.generateOptionsDialog.locator('input[type="radio"][value="O"]');
    const excelRadio = this.generateOptionsDialog.locator('input[type="radio"][value="E"]');
    const preselectedMode: EInvoiceGenerateMode = (await onlineRadio.isChecked()) ? 'Online' : 'Excel';
    const wanted = mode === 'Online' ? onlineRadio : excelRadio;
    if (!(await wanted.isChecked())) await wanted.check();
    logger.info(`Generate Options: ${preselectedMode} pre-selected, generating ${mode}`);

    const generated = this.page.waitForResponse(r => r.url().includes(GENERATE_ONLINE_API), { timeout: 120000 });
    await this.elementActions.click(this.generateOptionsOkButton, 'Ok (Generate Options)');
    const response = await generated;
    const sent = JSON.parse(response.request().postData() || '[]') as { invoiceNo?: string }[];
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      // Close the swal and the Generate Options panel (it stays open after a failure) so the dialog stays usable
      const popup = await this.confirmSwal(10000).catch(() => '');
      if (await this.generateOptionsDialog.isVisible().catch(() => false)) {
        await this.generateOptionsDialog.locator('button').filter({ hasText: /^\s*Close\s*$/ }).first().click().catch(() => {});
        await this.generateOptionsDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      }
      throw new Error(`E-invoice generation failed: HTTP ${response.status()} ${(body.message ?? '').trim()} (popup: "${popup}")`);
    }

    const reloaded = this.waitForExportDetails();
    const popupMessage = await this.confirmSwal(60000);
    await reloaded;
    await this.generateOptionsDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});

    const result: GenerateEInvoiceResult = {
      preselectedMode,
      invoiceNos: sent.map(s => String(s.invoiceNo ?? '')),
      apiMessage: (body.message ?? '').trim(),
      popupMessage,
    };
    logger.info(`✅ E-invoice generated for ${result.invoiceNos.join(', ')}: ${popupMessage}`);
    return result;
  }

  // ──────────────────────────────────────────────────────────────
  //  Cancel the e-invoice
  // ──────────────────────────────────────────────────────────────

  /**
   * Cancel the generated e-invoice of `invoiceNo`: (GEN view) tick it → Cancel Invoice → `GstInvoice/CancelInvoice` →
   * swal → OK → the list reloads. The app asks for no confirmation.
   */
  async cancelEInvoice(invoiceNo: string): Promise<CancelEInvoiceResult> {
    const filterType = await this.getInvoiceFilterType();
    if (filterType !== 'GEN') throw new Error(`Cancel Invoice is offered only for generated e-invoices (filter is "${filterType}")`);
    await this.selectInvoice(invoiceNo);

    const cancelled = this.page.waitForResponse(r => r.url().includes(CANCEL_INVOICE_API), { timeout: 120000 });
    const reloaded = this.waitForExportDetails(() => true, 120000);
    await this.elementActions.click(this.cancelInvoiceButton, 'Cancel Invoice');
    const response = await cancelled;
    const sent = JSON.parse(response.request().postData() || '[]') as { invoice_No?: string; account_Id?: number | string }[];
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      const popup = await this.confirmSwal(10000).catch(() => '');
      throw new Error(`E-invoice cancellation failed: HTTP ${response.status()} ${body.message ?? ''} ${popup}`);
    }
    const popupMessage = await this.confirmSwal(60000);
    await reloaded;
    await this.waitForGrid();

    const result: CancelEInvoiceResult = {
      invoiceNos: sent.map(s => String(s.invoice_No ?? '')),
      accountId: String(sent[0]?.account_Id ?? ''),
      httpStatus: response.status(),
      apiMessage: (body.message ?? '').trim(),
      popupMessage,
    };
    logger.info(`✅ E-invoice cancelled for ${result.invoiceNos.join(', ')}: ${popupMessage}`);
    return result;
  }

  // ──────────────────────────────────────────────────────────────
  //  Filter
  // ──────────────────────────────────────────────────────────────

  /** Filter → Show invoice = `filter` (e.g. GEN "Generated e-invoices") → Search. Returns the new filter-type chip. */
  async filterShowInvoice(filter: ShowInvoiceFilter): Promise<string> {
    await this.elementActions.click(this.filterButton, 'Filter (Gst Invoices dialog)');
    await this.filterPanel.waitFor({ state: 'visible', timeout: 15000 });
    await this.elementActions.click(this.showInvoiceSelect, 'Show invoice');
    const option = this.dropdownOptions.filter({ hasText: new RegExp(`^\\s*${filter}\\b`) }).first();
    logger.info(`Show invoice: ${((await option.textContent()) ?? '').replace(/\s+/g, ' ').trim()}`);
    await this.elementActions.click(option, `Show invoice ${filter}`);

    const reloaded = this.waitForExportDetails(postData => postData.includes(`"invoice_Filter_Type":"${filter}"`));
    await this.elementActions.click(this.filterSearchButton, 'Search (filter)');
    await reloaded;
    await this.filterPanel.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.waitForGrid();
    const chip = await this.getInvoiceFilterType();
    logger.info(`✅ Gst Invoices filtered on ${chip}: ${this.getListedInvoices().length} invoices`);
    return chip;
  }

  // ──────────────────────────────────────────────────────────────
  //  Listed invoices (from the last list response)
  // ──────────────────────────────────────────────────────────────

  /**
   * Invoices of the list the dialog currently shows, from its last `GetGSTExportDetails` response. Keyed by the full number:
   * invoices ("WEBIN355") and credit vouchers ("WEBCV16") have separate number series.
   */
  getListedInvoices(): ListedGstInvoice[] {
    const byNo = new Map<string, ListedGstInvoice>();
    for (const line of this.listedLines) {
      const fullInvoiceNo = String(line.invoice_No ?? '').trim();
      const invoiceNo = String(line.numeric_Invoice_No ?? '').trim() || fullInvoiceNo.replace(/^\D*/, '');
      const key = fullInvoiceNo || invoiceNo;
      if (!invoiceNo || byNo.has(key)) continue;
      byNo.set(key, {
        invoiceNo,
        fullInvoiceNo,
        accountId: String(line.account_Id ?? '').trim(),
        invoiceType: String(line.invoice_Type ?? '').trim(),
      });
    }
    return [...byNo.values()];
  }

  /**
   * Invoices of account `accountId` in the current list, except `excludeInvoiceNo`, lowest number first. After an e-invoice
   * cancel, the NON list holds the re-issued invoice (or credit voucher) of the same folio.
   * @param invoiceTypes only these types (e.g. ['CI'] for credit vouchers); empty = all types
   */
  findInvoicesOfAccount(accountId: string, excludeInvoiceNo = '', invoiceTypes: string[] = []): ListedGstInvoice[] {
    const found = this.getListedInvoices()
      .filter(i => i.accountId === accountId.trim() && i.invoiceNo !== excludeInvoiceNo)
      .filter(i => !invoiceTypes.length || invoiceTypes.includes(i.invoiceType))
      .sort((a, b) => Number(a.invoiceNo) - Number(b.invoiceNo));
    const listed = found.map(i => `${i.fullInvoiceNo} [${i.invoiceType}]`).join(', ') || 'none';
    logger.info(`Invoices of account ${accountId} in the list (${this.listedLines.length} lines): ${listed}`);
    return found;
  }

  /** True while the per-date Gst Invoices dialog is open. */
  async isInvoicesDialogOpen(): Promise<boolean> {
    return this.invoicesDialog.isVisible().catch(() => false);
  }

  /** Close the per-date Gst Invoices dialog. */
  async closeInvoicesDialog(): Promise<void> {
    await this.elementActions.click(this.dialogCloseButton, 'Close (Gst Invoices dialog)');
    await this.invoicesDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  }
}
