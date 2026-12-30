import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { PageFactory } from '../../src/core/PageFactory';
import { LoginPage } from '../../src/pages/LoginPage';
import { CheckInResult, GstGuestReservation, GstReservationPage } from '../../src/pages/GSTInvoice/GstReservationPage';
import { GstBillingDetailsPage } from '../../src/pages/GSTInvoice/GstBillingDetailsPage';
import { GstCashieringPage, PostChargeResult, SettlementResult } from '../../src/pages/GSTInvoice/GstCashieringPage';
import { CheckoutResult, GstCheckoutPage } from '../../src/pages/GSTInvoice/GstCheckoutPage';
import { CreditVoucherResult, GstCreditVoucherPage } from '../../src/pages/GSTInvoice/GstCreditVoucherPage';
import {
  BusinessDateInvoices,
  CancelEInvoiceResult,
  GenerateEInvoiceResult,
  GstInvoicesPage,
  ListedGstInvoice,
} from '../../src/pages/GSTInvoice/GstInvoicesPage';
import { getGstInvoiceConfig, getGstPropertyData, GstPropertyData } from '../../src/pages/GSTInvoice/GstInvoiceTestData';
import { IN_HOUSE_STATUS } from '../../src/pages/Availability/InHouseCancelAfterRoomTypeChangePage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';

/*
 * All property-specific values (room type, AR account, billing details / GST No, charge) come from
 * test-data/gst-invoice.json, keyed by the property code the app opens after login. Login indexes come from the same
 * file (override: GST_USER_INDEX / GST_PROPERTY_INDEX). Only the app's own messages are fixed here.
 */
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const CHECKIN_MESSAGE = 'Guest(s) checked in successfully.';

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
// The app rejects deep links / storageState restore, so the tests share one logged-in page in-process.
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;

/** Handoff between the serial tests. */
interface GstInvoiceState {
  password: string;
  /** Property code the app opened (footer "Property Id"). */
  propertyCode: string;
  /** Test data of that property. */
  data: GstPropertyData | null;
  guest: GstGuestReservation | null;
  checkIn: CheckInResult | null;
  billingSaved: boolean;
  folioTotalBefore: number | null;
  charge: PostChargeResult | null;
  settlement: SettlementResult | null;
  checkout: CheckoutResult | null;
  /** Invoice number read from Cashiering → View all transactions after the check-out. */
  invoiceNo: string;
  /** Accounting → Gst Invoices dialog of the business date. */
  gstInvoices: BusinessDateInvoices | null;
  eInvoice: GenerateEInvoiceResult | null;
  eInvoiceCancel: CancelEInvoiceResult | null;
  /** Invoice the app raised for the same folio after the e-invoice cancel (NON list). */
  reissuedInvoice: ListedGstInvoice | null;
  /** E-invoice generated for the re-issued invoice. */
  reissuedEInvoice: GenerateEInvoiceResult | null;
  /** Credit voucher raised in Cashiering against the re-issued invoice. */
  creditVoucher: CreditVoucherResult | null;
  /** The credit voucher as listed in Gst Invoices (full number, e.g. "WEBCV16"). */
  listedCreditVoucher: ListedGstInvoice | null;
  creditVoucherEInvoice: GenerateEInvoiceResult | null;
  creditVoucherCancel: CancelEInvoiceResult | null;
  /** Credit voucher the app re-issued after the e-invoice cancel (next voucher number, NON list). */
  reissuedCreditVoucher: ListedGstInvoice | null;
  reissuedCreditVoucherEInvoice: GenerateEInvoiceResult | null;
}
const state: GstInvoiceState = {
  password: '',
  propertyCode: '',
  data: null,
  guest: null,
  checkIn: null,
  billingSaved: false,
  folioTotalBefore: null,
  charge: null,
  settlement: null,
  checkout: null,
  invoiceNo: '',
  gstInvoices: null,
  eInvoice: null,
  eInvoiceCancel: null,
  reissuedInvoice: null,
  reissuedEInvoice: null,
  creditVoucher: null,
  listedCreditVoucher: null,
  creditVoucherEInvoice: null,
  creditVoucherCancel: null,
  reissuedCreditVoucher: null,
  reissuedCreditVoucherEInvoice: null,
};

/** Status badge of a checked-out stay. */
const CHECKED_OUT_STATUS = /^CHECKED[\s-]?OUT$/i;

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    const headed = process.env.HEADED !== 'false';
    sharedContext = await browser.newContext({ viewport: headed ? null : { width: 1920, height: 1080 } });
    sharedPage = await sharedContext.newPage();
    logger.info('Created shared browser session for the GST invoice tests');
  }
  return { context: sharedContext, page: sharedPage };
}

/**
 * GST Invoice — part 1: create a guest with an AR account, check him in, add GST billing details and post a charge.
 *
 * GST_INV_001  log in (indexes from test-data/gst-invoice.json) and load the opened property's GST data
 * GST_INV_002  create a guest reservation (1 room, 1 night from the business date) with an Ar Id → confirmation number,
 *              Ar Id saved on the reservation
 * GST_INV_003  check the guest in → IN-HOUSE with a room assigned
 * GST_INV_004  Sections → Billing Details: Bill To, address, state / zip, GST No → saved and read back
 * GST_INV_005  View Cashiering → Add Charge → post a charge → success, folio shows the charge
 * GST_INV_006  Settlement by cash → folio balance 0
 * GST_INV_007  check the guest out (Process Checkout) → CHECKED OUT (the printed-invoice PDF tab is closed, its number is
 *              wrong and not used)
 * GST_INV_008  reopen the guest → View Cashiering → View all transactions → fetch the invoice number
 * GST_INV_009  left menu → Accounting → Gst Invoices → double-click the business date → its Gst Invoices dialog
 * GST_INV_010  select our invoice (non-generated list) → Generate E-Invoice → keep Online → Ok → success; the invoice is no
 *              longer in the non-generated list
 * GST_INV_011  Filter → Show invoice = Generated e-invoices → our invoice is listed
 * GST_INV_012  (generated list) select our invoice → Cancel Invoice → success; the invoice is no longer generated
 * GST_INV_013  the invoice is listed under "Cancelled e-invoices (Not updated)" and not under the non-generated list
 * GST_INV_014  Filter → Non-generated e-invoices → the folio is re-invoiced under the next number (cancelled + 1), same
 *              account id
 * GST_INV_015  select the re-issued invoice → Generate E-Invoice → keep Online → Ok → success; gone from the NON list
 * GST_INV_016  Filter → Generated e-invoices → the re-issued invoice is listed
 * GST_INV_017  close the dialog → guest's Cashiering → ⋮ → Invoice/Credit Voucher → credit a charge line of the re-issued
 *              invoice in full → Generate Credit Voucher → new voucher number with negative allowance lines
 * GST_INV_018  Accounting → Gst Invoices → business date → the credit voucher (type CI) is in NON → Generate E-Invoice
 *              Online → success; gone from NON
 * GST_INV_019  Generated e-invoices → the credit voucher is listed → Cancel Invoice → success; gone from GEN
 * GST_INV_020  the cancelled voucher is under Cancelled e-invoices (type CX); NON holds the re-issued voucher
 *              (voucher number + 1, type CI, same account id)
 * GST_INV_021  generate the e-invoice of the re-issued voucher → gone from NON, listed under GEN (cancelled one is not)
 *
 * The guest ends CHECKED OUT with an invoice number in `state.invoiceNo` for the steps that follow.
 */
test.describe.serial('GST Invoice - guest, check-in, billing details and charge posting', () => {
  test.afterAll(async () => {
    if (state.guest) {
      logger.info(
        `GST invoice guest: ${state.propertyCode} reservation ${state.guest.confirmationNo} (${state.guest.lastName}), ` +
          `${state.checkout ? 'checked out' : 'NOT checked out'}, invoice ${state.invoiceNo || '-'}` +
          `${state.reissuedInvoice ? `, re-issued invoice ${state.reissuedInvoice.invoiceNo}` : ''}` +
          `${state.creditVoucher ? `, credit voucher ${state.creditVoucher.voucherNo}` : ''}` +
          `${state.reissuedCreditVoucher ? `, re-issued credit voucher ${state.reissuedCreditVoucher.invoiceNo}` : ''}`
      );
    }
    if (process.env.KEEP_BROWSER_OPEN === 'true' && sharedPage && !sharedPage.isClosed()) {
      logger.info('KEEP_BROWSER_OPEN is enabled. Pausing browser after the suite...');
      await sharedPage.pause();
    }
    await sharedContext?.close();
    sharedContext = null;
    sharedPage = null;
  });

  test('GST_INV_001: Login and load the property GST data', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    const { context, page } = await getSharedSession(browser);
    const config = getGstInvoiceConfig();

    const user = getUserByIndexFromExcel(config.loginUserIndex);
    expect(user, `User ${config.loginUserIndex} must exist in users.xlsx`).toBeDefined();
    state.password = user!.password;

    await test.step(`Step 1: Login (user ${config.loginUserIndex}, property #${config.loginPropertyIndex})`, async () => {
      const opened = await PageFactory.create(page, context, LoginPage).loginWithPropertySelection(
        user!.username,
        user!.password,
        config.loginPropertyIndex
      );
      // Login returns the code only when it could read the property list; the footer always has it
      state.propertyCode = opened?.trim() || (await PageFactory.create(page, context, GstReservationPage).getOpenPropertyCode());
      logger.info(`Property opened: ${state.propertyCode}`);
    });
    await expect(page).toHaveURL(/\/pms\//, { timeout: 30000 });
    expect(state.propertyCode, 'Property code opened after login').not.toBe('');

    await test.step(`Step 2: Load the GST invoice data of ${state.propertyCode}`, async () => {
      state.data = getGstPropertyData(state.propertyCode);
    });
  });

  test('GST_INV_002: Create a guest reservation with an Ar Id', async ({ browser }) => {
    test.setTimeout(6 * 60 * 1000);
    test.skip(!state.data, 'No property data from GST_INV_001');
    const { context, page } = await getSharedSession(browser);
    const reservationPage = PageFactory.create(page, context, GstReservationPage);
    const { roomType, arAccount } = state.data!;

    await test.step(`Step 1: Book 1 room (preferred "${roomType}") for 1 night with Ar Id "${arAccount || 'first'}"`, async () => {
      state.guest = await reservationPage.createGuest(roomType, `GstInv${Date.now()}`, arAccount || undefined);
    });
    expect(state.guest!.confirmationNo, 'Confirmation number').toMatch(/^\d+$/);
    if (arAccount) expect(state.guest!.arId, 'Ar Id picked on Guest Details').toBe(arAccount);
    else expect(state.guest!.arId, 'Ar Id picked on Guest Details').not.toBe('');

    await test.step('Step 2: Open the reservation and verify the saved Ar Id', async () => {
      await reservationPage.openReservation(state.guest!.confirmationNo);
      expect(await reservationPage.getArId(), 'Ar Id on Reservation Details').toBe(state.guest!.arId);
    });
    logger.info(`Guest ${state.guest!.lastName}: reservation ${state.guest!.confirmationNo} (${state.guest!.roomType}, AR ${state.guest!.arId})`);
  });

  test('GST_INV_003: Check in the guest', async ({ browser }) => {
    test.setTimeout(6 * 60 * 1000);
    test.skip(!state.guest, 'No reservation from GST_INV_002');
    const { context, page } = await getSharedSession(browser);
    const reservationPage = PageFactory.create(page, context, GstReservationPage);

    await test.step(`Step 1: Check in reservation ${state.guest!.confirmationNo}`, async () => {
      state.checkIn = await reservationPage.checkInGuest(state.guest!.confirmationNo);
    });

    await test.step('Step 2: Verify the guest is in-house with a room', async () => {
      expect(state.checkIn!.assignMessage).toBe(SUCCESS_MESSAGE);
      expect(state.checkIn!.checkinMessage).toBe(CHECKIN_MESSAGE);
      expect(state.checkIn!.status).toMatch(IN_HOUSE_STATUS);
      expect(state.checkIn!.roomNo, 'Assigned room number').not.toBe('');
      logger.info(`✅ ${state.guest!.confirmationNo} in-house in room ${state.checkIn!.roomNo}`);
    });
  });

  test('GST_INV_004: Add GST billing details to the reservation', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.checkIn, 'Guest not checked in by GST_INV_003');
    const { context, page } = await getSharedSession(browser);
    const billingPage = PageFactory.create(page, context, GstBillingDetailsPage);
    const billing = state.data!.billingDetails;

    let result: Awaited<ReturnType<GstBillingDetailsPage['addBillingDetails']>> | null = null;
    await test.step(`Step 1: Sections → Billing Details (GST No ${billing.gstNo}) → Update, then reopen and read back`, async () => {
      result = await billingPage.addBillingDetails(state.guest!.confirmationNo, billing);
    });

    await test.step('Step 2: Verify the saved billing details', async () => {
      expect(result!.message).toBe(SUCCESS_MESSAGE);
      expect(result!.saved).toEqual(billing);
      state.billingSaved = true;
    });
  });

  test('GST_INV_005: View Cashiering and post a charge', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.checkIn, 'Guest not checked in by GST_INV_003');
    const { context, page } = await getSharedSession(browser);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);
    const charge = state.data!.charge;

    await test.step('Step 1: Open View Cashiering', async () => {
      await cashieringPage.openCashiering(state.guest!.confirmationNo, state.password);
      state.folioTotalBefore = await cashieringPage.getFolioTotal();
      logger.info(`Folio total before posting: ${state.folioTotalBefore}`);
    });

    await test.step(`Step 2: Add Charge "${charge.code || 'first regular charge'}" → post ${charge.quantity} × ${charge.amount}`, async () => {
      state.charge = await cashieringPage.postCharge({
        charge: charge.code || undefined,
        amount: charge.amount,
        quantity: charge.quantity,
        reference: charge.reference,
        remarks: charge.remarks,
      });
    });

    await test.step('Step 3: Verify the posting on the folio', async () => {
      expect(state.charge!.message).toBe(SUCCESS_MESSAGE);
      expect(await cashieringPage.isChargeInFolio(state.charge!.description), `Folio lists "${state.charge!.description}"`).toBe(true);
      const after = await cashieringPage.getFolioTotal();
      const posted = state.charge!.amount * state.charge!.quantity;
      logger.info(`Folio total: before ${state.folioTotalBefore}, posted ${posted} (${state.charge!.chargeCode}), after ${after}`);
      // Tax on a taxable charge adds to the folio as well, so the total grows by at least the posted amount
      expect(after).toBeGreaterThanOrEqual(state.folioTotalBefore! + posted);
    });
  });

  test('GST_INV_006: Settle the folio by cash', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.charge, 'No charge posted by GST_INV_005');
    const { context, page } = await getSharedSession(browser);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);

    let balanceBefore = 0;
    await test.step('Step 1: Read the folio balance (Cashiering is still open)', async () => {
      if (!/\/GC\/\d+/.test(page.url())) await cashieringPage.openCashiering(state.guest!.confirmationNo, state.password);
      balanceBefore = await cashieringPage.getFolioBalance();
      logger.info(`Folio balance before settlement: ${balanceBefore}`);
      expect(balanceBefore, 'There must be something to settle').toBeGreaterThan(0);
    });

    await test.step('Step 2: Settlement → Cash → Reference → Settle', async () => {
      state.settlement = await cashieringPage.settleByCash(state.data!.settlement);
    });

    await test.step('Step 3: Verify the folio is settled', async () => {
      expect(state.settlement!.message).toBe(SUCCESS_MESSAGE);
      expect(state.settlement!.amount, 'Settled amount = folio balance').toBeCloseTo(balanceBefore, 2);
      // The folio summary re-renders shortly after the settlement
      await expect.poll(() => cashieringPage.getFolioBalance(), { message: 'Folio balance after settlement', timeout: 15000 }).toBe(0);
    });
  });

  test('GST_INV_007: Check out the guest', async ({ browser }) => {
    test.setTimeout(6 * 60 * 1000);
    test.skip(!state.settlement, 'Folio not settled by GST_INV_006');
    const { context, page } = await getSharedSession(browser);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);
    const checkoutPage = PageFactory.create(page, context, GstCheckoutPage);
    const reservationPage = PageFactory.create(page, context, GstReservationPage);

    await test.step('Step 1: Cashiering ⋮ → Process Checkout → Reference → Next → Checkout', async () => {
      if (!/\/GC\/\d+/.test(page.url())) await cashieringPage.openCashiering(state.guest!.confirmationNo, state.password);
      state.checkout = await checkoutPage.checkOut({ reference: state.data!.checkout.reference, settlement: state.data!.settlement });
    });

    await test.step('Step 2: Reopen the reservation and verify it is CHECKED OUT', async () => {
      // GuestCheckout can answer an error although the guest is checked out (QC defect): trust the status
      await reservationPage.openReservation(state.guest!.confirmationNo);
      const status = await reservationPage.getStayStatus();
      logger.info(`Status after check-out: ${status} (API HTTP ${state.checkout!.httpStatus} "${state.checkout!.apiMessage}")`);
      expect(status).toMatch(CHECKED_OUT_STATUS);
    });
  });

  test('GST_INV_008: Fetch the invoice number from View all transactions', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.checkout, 'Guest not checked out by GST_INV_007');
    const { context, page } = await getSharedSession(browser);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);

    await test.step('Step 1: Open the checked-out guest → View Cashiering', async () => {
      await cashieringPage.openCashiering(state.guest!.confirmationNo, state.password);
    });

    await test.step('Step 2: View all transactions → scroll to Invoice No → fetch it', async () => {
      await cashieringPage.openAllTransactions();
      const { invoiceNo, transactions } = await cashieringPage.getInvoiceNumber();
      state.invoiceNo = invoiceNo;

      expect(invoiceNo, 'Invoice number').toMatch(/^\d+$/);
      // The posted charge must be on that invoice
      const posted = transactions.find(t => t.chargeCode === state.charge!.chargeCode);
      expect(posted, `Posted charge ${state.charge!.chargeCode} listed in the transactions`).toBeDefined();
      expect(posted!.invoiceNo, 'Invoice number of the posted charge').toBe(invoiceNo);
      logger.info(`✅ Reservation ${state.guest!.confirmationNo}: invoice number ${invoiceNo}`);
    });
  });

  test('GST_INV_009: Open Accounting → Gst Invoices for the business date', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.invoiceNo, 'No invoice number from GST_INV_008');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);

    let businessDate = '';
    await test.step('Step 1: Hover the left menu → Accounting → Gst Invoices', async () => {
      businessDate = await gstInvoicesPage.getBusinessDate();
      await gstInvoicesPage.openGstInvoices();
      expect(await gstInvoicesPage.getCalendarBusinessDate(), 'Calendar business date = footer business date').toBe(businessDate);
    });

    await test.step(`Step 2: Double-click the business date ${businessDate}`, async () => {
      state.gstInvoices = await gstInvoicesPage.openBusinessDateInvoices();
    });

    await test.step('Step 3: Verify the Gst Invoices dialog is for the business date', async () => {
      expect(state.gstInvoices!.dialogDate, 'Dialog "Date"').toBe(businessDate);
      expect(state.gstInvoices!.dialogDateTo, 'Dialog "Date To"').toBe(businessDate);
      expect(state.gstInvoices!.invoiceGroups.length, 'Invoices listed for the business date').toBeGreaterThan(0);
    });
  });

  test('GST_INV_010: Generate the e-invoice online', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.gstInvoices, 'Gst Invoices dialog not opened by GST_INV_009');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const invoiceNo = state.invoiceNo;

    await test.step(`Step 1: Select invoice ${invoiceNo} in the non-generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType(), 'Dialog opens on non-generated e-invoices').toBe('NON');
      await gstInvoicesPage.selectInvoice(invoiceNo);
    });

    await test.step('Step 2: Generate E-Invoice → keep Online → Ok', async () => {
      state.eInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.eInvoice.preselectedMode, 'Online is pre-selected').toBe('Online');
      expect(state.eInvoice.invoiceNos, 'Invoices sent for generation').toEqual([invoiceNo]);
      expect(state.eInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step(`Step 3: Verify invoice ${invoiceNo} is no longer in the non-generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_INV_011: Find the invoice under Generated e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.eInvoice, 'No e-invoice generated by GST_INV_010');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);

    await test.step('Step 1: Filter → Show invoice = Generated e-invoices → Search', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN'), 'Filter type chip').toBe('GEN');
    });

    await test.step(`Step 2: Verify invoice ${state.invoiceNo} is in the generated list`, async () => {
      expect(await gstInvoicesPage.findInvoice(state.invoiceNo), `Invoice ${state.invoiceNo} in the GEN list`).toBe(true);
      logger.info(`✅ Invoice ${state.invoiceNo} (reservation ${state.guest!.confirmationNo}) has a generated e-invoice`);
    });
  });

  test('GST_INV_012: Cancel the generated e-invoice', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.eInvoice, 'No e-invoice generated by GST_INV_010');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const invoiceNo = state.invoiceNo;

    await test.step(`Step 1: Generated e-invoices → select invoice ${invoiceNo} → Cancel Invoice`, async () => {
      // GST_INV_011 leaves the dialog on the generated list; re-apply it when a previous step changed the filter
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'GEN') await gstInvoicesPage.filterShowInvoice('GEN');
      state.eInvoiceCancel = await gstInvoicesPage.cancelEInvoice(invoiceNo);
    });

    await test.step('Step 2: Verify the cancellation', async () => {
      expect(state.eInvoiceCancel!.invoiceNos, 'Invoices sent for cancellation').toEqual([invoiceNo]);
      expect(state.eInvoiceCancel!.popupMessage).toBe(SUCCESS_MESSAGE);
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the GEN list after the cancel`).toBe(false);
    });
  });

  test('GST_INV_013: Find the invoice under Cancelled e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.eInvoiceCancel, 'E-invoice not cancelled by GST_INV_012');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const invoiceNo = state.invoiceNo;

    await test.step('Step 1: The cancelled invoice is not back in the non-generated list', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('NON')).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the NON list`).toBe(false);
    });

    await test.step('Step 2: Filter → Show invoice = Cancelled e-invoices (Not updated) → the invoice is listed', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('CXI')).toBe('CXI');
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the CXI list`).toBe(true);
      logger.info(`✅ Invoice ${invoiceNo} (reservation ${state.guest!.confirmationNo}): e-invoice cancelled`);
    });
  });

  test('GST_INV_014: The cancelled invoice is re-issued under the next number in Non-generated e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.eInvoiceCancel, 'E-invoice not cancelled by GST_INV_012');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const cancelledNo = state.invoiceNo;
    const accountId = state.eInvoiceCancel!.accountId;
    const expectedNo = String(Number(cancelledNo) + 1);

    await test.step('Step 1: Filter → Show invoice = Non-generated e-invoices → Search', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('NON'), 'Filter type chip').toBe('NON');
    });

    await test.step(`Step 2: Find the invoice re-issued for account ${accountId} (cancelled ${cancelledNo})`, async () => {
      expect(accountId, 'Account id of the cancelled invoice').toMatch(/^\d+$/);
      const reissued = gstInvoicesPage.findInvoicesOfAccount(accountId, cancelledNo);
      expect(reissued.length, `Invoices of account ${accountId} in the NON list`).toBe(1);
      state.reissuedInvoice = reissued[0];
      logger.info(
        `Cancelled ${cancelledNo} → re-issued ${state.reissuedInvoice.fullInvoiceNo} [${state.reissuedInvoice.invoiceType}] ` +
          `(expected ${expectedNo})`
      );
    });

    await test.step(`Step 3: Verify the re-issued invoice is ${expectedNo} (cancelled invoice + 1) and shown in the list`, async () => {
      expect(state.reissuedInvoice!.invoiceNo, 'Re-issued invoice number = cancelled invoice number + 1').toBe(expectedNo);
      expect(state.reissuedInvoice!.invoiceType, 'Re-issued invoice type (regular)').toBe('RG');
      expect(await gstInvoicesPage.findInvoice(expectedNo), `Invoice ${expectedNo} shown in the NON list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(cancelledNo), `Cancelled invoice ${cancelledNo} in the NON list`).toBe(false);
    });
  });

  test('GST_INV_015: Generate the e-invoice of the re-issued invoice online', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.reissuedInvoice, 'No re-issued invoice found by GST_INV_014');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const invoiceNo = state.reissuedInvoice!.invoiceNo;

    await test.step(`Step 1: Select invoice ${invoiceNo} in the non-generated list`, async () => {
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'NON') await gstInvoicesPage.filterShowInvoice('NON');
      await gstInvoicesPage.selectInvoice(invoiceNo);
    });

    await test.step('Step 2: Generate E-Invoice → keep Online → Ok', async () => {
      state.reissuedEInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.reissuedEInvoice.preselectedMode, 'Online is pre-selected').toBe('Online');
      expect(state.reissuedEInvoice.invoiceNos, 'Invoices sent for generation').toEqual([invoiceNo]);
      expect(state.reissuedEInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step(`Step 3: Verify invoice ${invoiceNo} is no longer in the non-generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_INV_016: Find the re-issued invoice under Generated e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.reissuedEInvoice, 'No e-invoice generated by GST_INV_015');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const invoiceNo = state.reissuedInvoice!.invoiceNo;

    await test.step('Step 1: Filter → Show invoice = Generated e-invoices → Search', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN'), 'Filter type chip').toBe('GEN');
    });

    await test.step(`Step 2: Verify invoice ${invoiceNo} is in the generated list`, async () => {
      expect(await gstInvoicesPage.findInvoice(invoiceNo), `Invoice ${invoiceNo} in the GEN list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(state.invoiceNo), `Cancelled invoice ${state.invoiceNo} in the GEN list`).toBe(false);
      logger.info(
        `✅ Reservation ${state.guest!.confirmationNo}: invoice ${state.invoiceNo} cancelled, re-issued ${invoiceNo} has a generated e-invoice`
      );
    });
  });

  test('GST_INV_017: Generate a credit voucher against the re-issued invoice', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.reissuedInvoice, 'No re-issued invoice found by GST_INV_014');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);
    const creditVoucherPage = PageFactory.create(page, context, GstCreditVoucherPage);
    const invoiceNo = state.reissuedInvoice!.invoiceNo;
    const chargeCode = state.data!.creditVoucher.chargeCode;

    await test.step('Step 1: Close the Gst Invoices dialog → open the guest → View Cashiering', async () => {
      if (await gstInvoicesPage.isInvoicesDialogOpen()) await gstInvoicesPage.closeInvoicesDialog();
      await cashieringPage.openCashiering(state.guest!.confirmationNo, state.password);
    });

    await test.step(`Step 2: ⋮ → Invoice/Credit Voucher → invoice ${invoiceNo} → tick ${chargeCode || 'first line'} → Generate Credit Voucher`, async () => {
      await creditVoucherPage.openCreditVoucherCard();
      state.creditVoucher = await creditVoucherPage.createCreditVoucher(invoiceNo, chargeCode);
    });

    await test.step('Step 3: Verify the new credit voucher', async () => {
      const cv = state.creditVoucher!;
      expect(cv.message).toBe(SUCCESS_MESSAGE);
      expect(cv.voucherNo, 'Credit voucher number').toMatch(/^\d+$/);
      if (chargeCode) expect(cv.chargeCode, 'Credited charge').toBe(chargeCode);
      expect(cv.accountId, 'Account id of the voucher').toBe(state.reissuedInvoice!.accountId);
      expect(cv.voucherLines.length, 'Lines of the credit voucher').toBeGreaterThan(0);
      for (const line of cv.voucherLines) {
        expect(line.amount, `${line.chargeCode} is a credit`).toBeLessThan(0);
        expect(line.reference, `${line.chargeCode} refers to invoice ${invoiceNo}`).toMatch(new RegExp(`RV\\*${invoiceNo}$`));
      }
      expect(cv.voucherLines.map(l => l.amount), `A line credits the full ${cv.creditAmount}`).toContain(-cv.creditAmount);
      logger.info(`✅ Credit voucher ${cv.voucherNo} raised against invoice ${invoiceNo} (${cv.chargeCode} ${cv.creditAmount})`);
    });
  });

  test('GST_INV_018: Generate the e-invoice of the credit voucher', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.creditVoucher, 'No credit voucher from GST_INV_017');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { voucherNo, accountId } = state.creditVoucher!;

    await test.step('Step 1: Accounting → Gst Invoices → double-click the business date (non-generated list)', async () => {
      await gstInvoicesPage.openGstInvoices();
      await gstInvoicesPage.openBusinessDateInvoices();
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
    });

    await test.step(`Step 2: Credit voucher ${voucherNo} is listed as a credit invoice (CI) of account ${accountId}`, async () => {
      state.listedCreditVoucher =
        gstInvoicesPage.findInvoicesOfAccount(accountId, '', ['CI']).find(i => i.invoiceNo === voucherNo) ?? null;
      expect(state.listedCreditVoucher, `Credit voucher ${voucherNo} (type CI) in the NON list`).not.toBeNull();
    });

    await test.step('Step 3: Select the credit voucher → Generate E-Invoice → keep Online → Ok', async () => {
      const fullNo = state.listedCreditVoucher!.fullInvoiceNo;
      await gstInvoicesPage.selectInvoice(fullNo);
      state.creditVoucherEInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.creditVoucherEInvoice.preselectedMode, 'Online is pre-selected').toBe('Online');
      expect(state.creditVoucherEInvoice.invoiceNos, 'Numbers sent for generation').toEqual([voucherNo]);
      expect(state.creditVoucherEInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step('Step 4: Verify the credit voucher is no longer in the non-generated list', async () => {
      const fullNo = state.listedCreditVoucher!.fullInvoiceNo;
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(fullNo), `${fullNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_INV_019: Cancel the e-invoice of the credit voucher', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.creditVoucherEInvoice, 'No credit voucher e-invoice from GST_INV_018');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const fullNo = state.listedCreditVoucher!.fullInvoiceNo;

    await test.step(`Step 1: Generated e-invoices → ${fullNo} is listed`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN'), 'Filter type chip').toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(fullNo), `${fullNo} in the GEN list`).toBe(true);
    });

    await test.step(`Step 2: Select ${fullNo} → Cancel Invoice`, async () => {
      state.creditVoucherCancel = await gstInvoicesPage.cancelEInvoice(fullNo);
      expect(state.creditVoucherCancel.invoiceNos, 'Numbers sent for cancellation').toEqual([state.creditVoucher!.voucherNo]);
      expect(state.creditVoucherCancel.accountId, 'Account id sent for cancellation').toBe(state.creditVoucher!.accountId);
      expect(state.creditVoucherCancel.popupMessage).toBe(SUCCESS_MESSAGE);
    });

    await test.step(`Step 3: Verify ${fullNo} is no longer in the generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(fullNo), `${fullNo} in the GEN list after the cancel`).toBe(false);
    });
  });

  test('GST_INV_020: The cancelled credit voucher is re-issued under the next voucher number', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.creditVoucherCancel, 'Credit voucher e-invoice not cancelled by GST_INV_019');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { voucherNo, accountId } = state.creditVoucher!;
    const cancelledFullNo = state.listedCreditVoucher!.fullInvoiceNo;
    const expectedNo = String(Number(voucherNo) + 1);

    await test.step(`Step 1: Cancelled e-invoices → ${cancelledFullNo} is listed as a cancelled credit (CX)`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('CXI')).toBe('CXI');
      expect(await gstInvoicesPage.findInvoice(cancelledFullNo), `${cancelledFullNo} in the CXI list`).toBe(true);
      const cancelled = gstInvoicesPage.findInvoicesOfAccount(accountId).find(i => i.fullInvoiceNo === cancelledFullNo);
      expect(cancelled?.invoiceType, `Type of ${cancelledFullNo} in the CXI list`).toBe('CX');
    });

    await test.step(`Step 2: Non-generated e-invoices → the voucher is re-issued as ${expectedNo} (cancelled + 1)`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('NON')).toBe('NON');
      const reissued = gstInvoicesPage.findInvoicesOfAccount(accountId, voucherNo, ['CI']);
      expect(reissued.length, `Credit vouchers of account ${accountId} in the NON list`).toBe(1);
      state.reissuedCreditVoucher = reissued[0];
      logger.info(`Credit voucher ${cancelledFullNo} cancelled → re-issued ${state.reissuedCreditVoucher.fullInvoiceNo} (expected ${expectedNo})`);
      expect(state.reissuedCreditVoucher.invoiceNo, 'Re-issued voucher number = cancelled voucher number + 1').toBe(expectedNo);
    });

    await test.step('Step 3: The re-issued voucher is shown in the NON list, the cancelled one is not', async () => {
      const reissuedFullNo = state.reissuedCreditVoucher!.fullInvoiceNo;
      expect(await gstInvoicesPage.findInvoice(reissuedFullNo), `${reissuedFullNo} in the NON list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(cancelledFullNo), `${cancelledFullNo} in the NON list`).toBe(false);
    });
  });

  test('GST_INV_021: Regenerate the e-invoice of the re-issued credit voucher', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.reissuedCreditVoucher, 'No re-issued credit voucher found by GST_INV_020');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo, fullInvoiceNo } = state.reissuedCreditVoucher!;
    const cancelledFullNo = state.listedCreditVoucher!.fullInvoiceNo;

    await test.step(`Step 1: Select ${fullInvoiceNo} → Generate E-Invoice → keep Online → Ok`, async () => {
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'NON') await gstInvoicesPage.filterShowInvoice('NON');
      await gstInvoicesPage.selectInvoice(fullInvoiceNo);
      state.reissuedCreditVoucherEInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.reissuedCreditVoucherEInvoice.invoiceNos, 'Numbers sent for generation').toEqual([invoiceNo]);
      expect(state.reissuedCreditVoucherEInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step(`Step 2: ${fullInvoiceNo} is gone from the non-generated list`, async () => {
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the NON list after generation`).toBe(false);
    });

    await test.step(`Step 3: Generated e-invoices → ${fullInvoiceNo} is listed, ${cancelledFullNo} is not`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN')).toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the GEN list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(cancelledFullNo), `${cancelledFullNo} in the GEN list`).toBe(false);
      logger.info(
        `✅ Reservation ${state.guest!.confirmationNo}: credit voucher ${cancelledFullNo} cancelled, ` +
          `re-issued ${fullInvoiceNo} has a generated e-invoice`
      );
    });
  });
});
