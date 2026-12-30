import { BrowserContext, Locator, Page } from '@playwright/test';
import { BasePage } from '../../core/BasePage';
import { ElementActions } from '../../utils/ElementActions';
import logger from '../../core/Logger';
import { PostAdvancePage } from '../Cashiering/PostAdvancePage';
import {
  GroupBlockRoomingListPage,
  GroupDropdownChoices,
  RoomingListReservation,
} from '../Availability/GroupBlockRoomingListPage';
import type { GstBillingDetails } from './GstBillingDetailsPage';

const UPDATE_GROUP_BILLING_API = '/GroupReservationSectional/Update_BillingDetails';
const GROUP_CHECKIN_API = '/GroupReservationActions/GroupCheckIn';
const FOLIO_SUMMARY_API = '/Cashiering/GetFolioSummaryList';
const GENERATE_INVOICE_API = '/Cashiering/GstInvoice/GenerateInvoice';

// ──────────────────────────────────────────────────────────────
//  Types
// ──────────────────────────────────────────────────────────────

/** A group created for the GST group invoice. Dates are DD/MM/YYYY. */
export interface GstGroup {
  groupId: string;
  groupName: string;
  /** Group confirmation number (header badge), shared by the rooming-list reservations. */
  confirmationNo: string;
  arrivalDate: string;
  departureDate: string;
}

/** Result of {@link GstGroupInvoicePage.addGroupBillingDetails}. */
export interface GroupBillingResult {
  /** Swal after Update ("Details created/updated successfully."). */
  message: string;
  /** Values read back after closing and reopening the dialog. */
  saved: GstBillingDetails;
}

/** Result of {@link GstGroupInvoicePage.checkInGroup}. */
export interface GroupCheckInResult {
  /** Confirmation question ("Are you Sure You Want To Checkin"). */
  question: string;
  /** Swal after `GroupCheckIn` ("Group Checked In."). */
  message: string;
  /** Status badge afterwards. */
  status: string;
}

/** Result of {@link GstGroupInvoicePage.generateFolioInvoice}. */
export interface FolioInvoiceResult {
  /** Invoice number returned by `GstInvoice/GenerateInvoice`, e.g. "385". */
  invoiceNo: string;
  folioNo: number;
  /** Swal after the generation ("GST Invoice generated successfully."). */
  message: string;
}

/** Form label of each {@link GstBillingDetails} field in the GROUP Billing Details dialog (differs from the guest one). */
const GROUP_BILLING_LABELS: Record<keyof GstBillingDetails, string> = {
  billingInstructions: 'Billing Instructions',
  billTo: 'Bill To',
  address1: 'Billing Address',
  country: 'Country',
  state: 'State',
  city: 'City',
  zip: 'zip',
  gstNo: 'GST No',
};

/** DD/MM/YYYY + `days` → DD/MM/YYYY */
export function addDaysDdMmYyyy(date: string, days: number): string {
  const [d, m, y] = date.split('/').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${String(next.getUTCDate()).padStart(2, '0')}/${String(next.getUTCMonth() + 1).padStart(2, '0')}/${next.getUTCFullYear()}`;
}

// ──────────────────────────────────────────────────────────────
//  Page Object – Group → billing details → rooming list → check-in → group cashiering → invoice
// ──────────────────────────────────────────────────────────────

/**
 * GST invoice of a GROUP: create the group, give it GST billing details, block a room and pick it up with a rooming list,
 * check the group in, open the group's Cashiering and generate the folio's GST invoice. The invoice then goes through the
 * same Accounting → Gst Invoices cycle as a guest invoice (`GstInvoicesPage`). Group Management, the block and the rooming
 * list are reused from {@link GroupBlockRoomingListPage}; charges are posted with `GstCashieringPage.postCharge`.
 *
 * UI flow and quirks (verified live on QC2 / WEBMI, 2026-11-26):
 * - Group arrival = business date (so it can be checked in), departure = business date + 1, release block on = business date.
 * - **Billing Details are needed for the e-invoice:** a group invoice raised without a GST No is NOT listed in Accounting →
 *   Gst Invoices at all (not even under ALL). Once the group has billing details with a GST No, its invoices are listed
 *   (type RG, account id = group id).
 * - Group Details → Sections (`button[aria-label="Sections"]`) → Billing Details → NGB modal with `app-group-billing-detail`:
 *   Billing Instructions (textarea), Bill To, GST No, **Billing Address*** (+ two unlabeled lines), Country / State / City /
 *   zip (plain text inputs), Non Presentable Folio 1–8, Ar Id (smart dropdown), card fields. Update (`button[type=submit]`) →
 *   POST `GroupReservationSectional/Update_BillingDetails` → swal "Details created/updated successfully."; the dialog stays
 *   open (footer Close).
 * - Group toolbar **More** (`button[aria-label="More"]`): Cancel Group / Checkin Group / Copy Group / View Cashiering.
 *   **Checkin Group** → swal question "Please Confirm — Are you Sure You Want To Checkin" (Yes/No) → Yes → POST
 *   `GroupReservationActions/GroupCheckIn` {"group_Id","reserve_Status":"IH"} → swal "Group Checked In." → badge IN-HOUSE.
 *   The rooming-list member stays CONFIRMED (it is checked in separately). Afterwards More = Copy Group / Process Checkout /
 *   View Cashiering. An in-house group is hidden by Group Management's default "Status: Reserved" filter (Inhouse legend).
 * - More → **View Cashiering** → group Cashiering `…/FOCN_QFCN37/RC/<group id>` (no "Validate Password" seen; handled anyway).
 *   Buttons Add Charge / Collect Payment / Settlement; ⋮ = Add Charge, Adhoc Discount, Collect Payment, Invoice/Credit
 *   Voucher, Open Group, Paid Out, Post Refund, Process Checkout, Settlement. Account id = group id.
 * - **Generate Invoice is an icon of the folio card** in Folio Summary (tooltips: Print `mdi-printer`, Settlement, Transfer,
 *   **Generate Invoice `la-money-check-alt`**, Print Invoice `la-file-invoice-dollar`) — none of the ⋮ menus has it. → swal
 *   "Are you Sure want to Generate Invoice" (Yes/No) → Yes → POST `Cashiering/GstInvoice/GenerateInvoice`
 *   {"ifc_Ind":"I","ifc_No":0,"folio_No":1,"account_Id":"<group id>"} → `{"data":"385",…}` (the new invoice number) → swal
 *   "GST Invoice generated successfully.". Only the postings not invoiced yet go on the new invoice; the folio balance stays.
 */
export class GstGroupInvoicePage extends BasePage {
  private readonly elementActions: ElementActions;
  /** Group Management, group, block and rooming list. */
  private readonly groups: GroupBlockRoomingListPage;
  /** Validate Password dialog. */
  private readonly postAdvance: PostAdvancePage;

  /* ── Group Details toolbar ── */
  private readonly moreButton: Locator;
  private readonly sectionsButton: Locator;
  private readonly openMenuItems: Locator;

  /* ── Group Billing Details modal ── */
  private readonly billingDialog: Locator;
  private readonly billingUpdateButton: Locator;
  private readonly billingCloseButton: Locator;

  /* ── Group Cashiering ── */
  private readonly passwordDialog: Locator;
  private readonly folioTotal: Locator;
  private readonly generateInvoiceIcon: Locator;

  /* ── SweetAlert ── */
  private readonly swalPopup: Locator;
  private readonly swalMessage: Locator;
  private readonly swalConfirmButton: Locator;

  constructor(page: Page, context: BrowserContext) {
    super(page, context);
    this.elementActions = new ElementActions(page);
    this.groups = new GroupBlockRoomingListPage(page, context);
    this.postAdvance = new PostAdvancePage(page, context);

    // Group Details toolbar
    this.moreButton = this.page.locator('button[aria-label="More"]:visible').first();
    this.sectionsButton = this.page.locator('button[aria-label="Sections"]:visible').first();
    this.openMenuItems = this.page.locator('.dropdown-menu.show').locator('a, button');

    // Group Billing Details modal
    this.billingDialog = this.page.locator('ngb-modal-window').filter({ has: this.page.locator('app-group-billing-detail') }).last();
    this.billingUpdateButton = this.billingDialog.locator('button[type="submit"]').filter({ hasText: /^\s*Update\s*$/ });
    this.billingCloseButton = this.billingDialog.locator('button').filter({ hasText: /^\s*Close\s*$/ }).last();

    // Group Cashiering
    this.passwordDialog = this.page.locator('ngb-modal-window').filter({ hasText: 'Validate Password' }).last();
    this.folioTotal = this.page.locator('h5').filter({ hasText: /Folio Total:/ }).locator('b').first();
    this.generateInvoiceIcon = this.page.locator('app-folio-summary-list i.la-money-check-alt').first();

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

  /** Group toolbar More → `item`. */
  private async clickMoreItem(item: string): Promise<void> {
    await this.elementActions.click(this.moreButton, 'More (Group Details)');
    await this.openMenuItems.first().waitFor({ state: 'visible', timeout: 15000 });
    await this.elementActions.click(this.openMenuItems.filter({ hasText: new RegExp(`^\\s*${item}\\s*$`) }).first(), `More → ${item}`);
  }

  /** Input (or textarea) of the Group Billing Details field `key` (labels may carry a "*"). */
  private billingField(key: keyof GstBillingDetails): Locator {
    return this.billingDialog
      .locator('div[class*="col-"]')
      .filter({ has: this.page.locator('label', { hasText: new RegExp(`^\\s*${GROUP_BILLING_LABELS[key]}[\\s*]*$`) }) })
      .last()
      .locator(key === 'billingInstructions' ? 'textarea' : 'input')
      .first();
  }

  // ──────────────────────────────────────────────────────────────
  //  Group
  // ──────────────────────────────────────────────────────────────

  /**
   * Group Management → New Group (arrival = `businessDate`, one night, release block on the business date) → No-Block,
   * then open it and read its confirmation number.
   */
  async createGroup(groupName: string, businessDate: string, choices: GroupDropdownChoices): Promise<GstGroup> {
    const departureDate = addDaysDdMmYyyy(businessDate, 1);
    await this.groups.navigateToGroupManagement();
    const { groupId } = await this.groups.createGroup(groupName, businessDate, departureDate, businessDate, choices);
    await this.groups.openGroup(groupId);
    const { confirmationNo } = await this.groups.getGroupHeader();
    logger.info(`✅ Group ${groupId} "${groupName}" (${confirmationNo}) ${businessDate} → ${departureDate} opened`);
    return { groupId, groupName, confirmationNo, arrivalDate: businessDate, departureDate };
  }

  /** Open group `groupId` while it is not in-house (Group Management lists reserved groups by default). */
  async openGroup(groupId: string): Promise<void> {
    await this.groups.openGroup(groupId);
  }

  /** Open in-house group `groupId`: Group Management → Inhouse legend → search → Open. */
  async openInHouseGroup(groupId: string): Promise<void> {
    await this.groups.openGroup(groupId, 'Inhouse');
  }

  /** Confirmation number and status badges of the open group. */
  async getGroupHeader(): Promise<{ confirmationNo: string; status: string }> {
    return this.groups.getGroupHeader();
  }

  /**
   * Sections → Billing Details of the open group → fill `data` → Update → close, reopen and read the saved values back.
   */
  async addGroupBillingDetails(data: GstBillingDetails): Promise<GroupBillingResult> {
    await this.openGroupBillingDetails();
    for (const key of Object.keys(GROUP_BILLING_LABELS) as (keyof GstBillingDetails)[]) {
      await this.elementActions.sendKeys(this.billingField(key), data[key], GROUP_BILLING_LABELS[key]);
    }
    const update = this.page.waitForResponse(r => r.url().includes(UPDATE_GROUP_BILLING_API), { timeout: 60000 });
    await this.elementActions.click(this.billingUpdateButton, 'Update (Group Billing Details)');
    const response = await update;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`Group Update_BillingDetails failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    await this.closeGroupBillingDetails();

    await this.openGroupBillingDetails();
    const saved = {} as GstBillingDetails;
    for (const key of Object.keys(GROUP_BILLING_LABELS) as (keyof GstBillingDetails)[]) {
      saved[key] = (await this.billingField(key).inputValue()).trim();
    }
    await this.closeGroupBillingDetails();
    logger.info(`✅ Group billing details saved: Bill To "${saved.billTo}", GST No ${saved.gstNo} (${message})`);
    return { message, saved };
  }

  private async openGroupBillingDetails(): Promise<void> {
    await this.elementActions.click(this.sectionsButton, 'Sections (Group Details)');
    await this.elementActions.click(
      this.page.locator('.dropdown-menu.show button.dropdown-item').filter({ hasText: /^\s*Billing Details\s*$/ }),
      'Sections → Billing Details'
    );
    await this.billingDialog.waitFor({ state: 'visible', timeout: 30000 });
    await this.billingField('gstNo').waitFor({ state: 'visible', timeout: 30000 });
    // The saved values arrive shortly after the form renders
    await this.page.waitForTimeout(1500);
  }

  private async closeGroupBillingDetails(): Promise<void> {
    await this.elementActions.click(this.billingCloseButton, 'Close (Group Billing Details)');
    await this.billingDialog.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  }

  /** Block `rooms` × `roomTypeName` on the open group and pick one up with a rooming-list reservation. */
  async createRoomingList(roomTypeName: string, rooms: number, lastName: string, firstName: string): Promise<RoomingListReservation> {
    await this.groups.addGroupBlock(roomTypeName, rooms);
    const { reservation } = await this.groups.createRoomingListReservation(roomTypeName, lastName, firstName);
    return reservation;
  }

  /** More → Checkin Group → Yes → "Group Checked In." */
  async checkInGroup(): Promise<GroupCheckInResult> {
    await this.clickMoreItem('Checkin Group');
    await this.swalPopup.waitFor({ state: 'visible', timeout: 30000 });
    const question = ((await this.swalPopup.locator('.swal2-title, .swal2-html-container').allTextContents()).join(' ') || '')
      .replace(/\s+/g, ' ')
      .trim();
    const checkIn = this.page.waitForResponse(r => r.url().includes(GROUP_CHECKIN_API), { timeout: 60000 });
    await this.elementActions.click(this.swalConfirmButton, `Yes ("${question}")`);
    const response = await checkIn;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; message?: string };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`GroupCheckIn failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    // The header re-reads the group after the check-in
    let status = '';
    for (let i = 0; i < 20 && !/HOUSE/i.test(status); i++) {
      if (i > 0) await this.page.waitForTimeout(500);
      status = (await this.groups.getGroupHeader()).status;
    }
    logger.info(`✅ Group checked in: ${message} (status ${status})`);
    return { question, message, status };
  }

  // ──────────────────────────────────────────────────────────────
  //  Group Cashiering
  // ──────────────────────────────────────────────────────────────

  /** More → View Cashiering (Validate Password when asked) → group Cashiering `…/FOCN_QFCN37/RC/<group id>`. */
  async openGroupCashiering(groupId: string, password: string): Promise<void> {
    const folioLoaded = this.page.waitForResponse(r => r.url().includes(FOLIO_SUMMARY_API), { timeout: 90000 }).catch(() => null);
    await this.clickMoreItem('View Cashiering');
    const cashieringUrl = new RegExp(`/FOCN_QFCN37/RC/${groupId}`);
    const landed = await Promise.race([
      this.passwordDialog.waitFor({ state: 'visible', timeout: 30000 }).then(() => 'password' as const, () => 'timeout' as const),
      this.page.waitForURL(cashieringUrl, { timeout: 30000 }).then(() => 'cashiering' as const, () => 'timeout' as const),
    ]);
    if (landed === 'password') await this.postAdvance.validatePassword(password);
    await this.page.waitForURL(cashieringUrl, { timeout: 60000 });
    await folioLoaded;
    await this.folioTotal.waitFor({ state: 'visible', timeout: 60000 });
    logger.info(`✅ Cashiering of group ${groupId} opened (${this.page.url()})`);
  }

  /**
   * Folio card → Generate Invoice icon → Yes → `GstInvoice/GenerateInvoice` → swal OK. Returns the new invoice number.
   * Works for folio 1 (the first folio card).
   */
  async generateFolioInvoice(): Promise<FolioInvoiceResult> {
    await this.elementActions.click(this.generateInvoiceIcon, 'Generate Invoice (folio 1)');
    await this.swalPopup.waitFor({ state: 'visible', timeout: 30000 });
    const generated = this.page.waitForResponse(r => r.url().includes(GENERATE_INVOICE_API), { timeout: 60000 });
    const question = await this.confirmSwal();
    const response = await generated;
    const body = (await response.json().catch(() => ({}))) as { is_success?: boolean; data?: unknown; message?: string };
    const sent = JSON.parse(response.request().postData() || '{}') as { folio_No?: number };
    if (!response.ok() || body.is_success === false) {
      throw new Error(`GenerateInvoice failed: HTTP ${response.status()} ${body.message ?? ''}`);
    }
    const message = await this.confirmSwal();
    const invoiceNo = String(body.data ?? '').trim();
    logger.info(`✅ "${question}" → invoice ${invoiceNo}: ${message}`);
    return { invoiceNo, folioNo: Number(sent.folio_No ?? 1), message };
  }
}
