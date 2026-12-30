import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import logger from '../../src/core/Logger';
import { PageFactory } from '../../src/core/PageFactory';
import { LoginPage } from '../../src/pages/LoginPage';
import { GstReservationPage } from '../../src/pages/GSTInvoice/GstReservationPage';
import { GstCashieringPage, PostChargeResult } from '../../src/pages/GSTInvoice/GstCashieringPage';
import { CreditVoucherResult, GstCreditVoucherPage } from '../../src/pages/GSTInvoice/GstCreditVoucherPage';
import {
  FolioInvoiceResult,
  GroupCheckInResult,
  GstGroup,
  GstGroupInvoicePage,
} from '../../src/pages/GSTInvoice/GstGroupInvoicePage';
import {
  CancelEInvoiceResult,
  GenerateEInvoiceResult,
  GstInvoicesPage,
  ListedGstInvoice,
} from '../../src/pages/GSTInvoice/GstInvoicesPage';
import { getGstInvoiceConfig, getGstPropertyData, GstPropertyData } from '../../src/pages/GSTInvoice/GstInvoiceTestData';
import { RoomingListReservation } from '../../src/pages/Availability/GroupBlockRoomingListPage';
import { getUserByIndexFromExcel } from '../../src/utils/UserDataProvider';

/*
 * Property-specific values (group dropdowns, room type, charge, billing details / GST No) come from
 * test-data/gst-invoice.json (block "groupInvoice" + "billingDetails" of the property the app opens after login).
 * Only the app's own messages are fixed here.
 */
const SUCCESS_MESSAGE = 'Details created/updated successfully.';
const GROUP_CHECKIN_MESSAGE = 'Group Checked In.';
const INVOICE_MESSAGE = 'GST Invoice generated successfully.';
const IN_HOUSE = /HOUSE/i;

// ── Shared LIVE browser session + state (serial mode) ───────────────────────
let sharedContext: BrowserContext | null = null;
let sharedPage: Page | null = null;

/** Handoff between the serial tests. */
interface GstGroupInvoiceState {
  password: string;
  propertyCode: string;
  data: GstPropertyData | null;
  businessDate: string;
  group: GstGroup | null;
  billingSaved: boolean;
  roomingList: RoomingListReservation | null;
  checkIn: GroupCheckInResult | null;
  charge: PostChargeResult | null;
  /** Invoice generated from the group folio. */
  invoice: FolioInvoiceResult | null;
  /** The invoice as listed in Gst Invoices (NON). */
  listedInvoice: ListedGstInvoice | null;
  eInvoice: GenerateEInvoiceResult | null;
  eInvoiceCancel: CancelEInvoiceResult | null;
  /** Invoice the app re-issued for the group folio after the e-invoice cancel. */
  reissuedInvoice: ListedGstInvoice | null;
  reissuedEInvoice: GenerateEInvoiceResult | null;
  /** Credit voucher raised against the re-issued invoice. */
  creditVoucher: CreditVoucherResult | null;
  /** The credit voucher as listed in Gst Invoices (NON, type CI). */
  listedCreditVoucher: ListedGstInvoice | null;
  creditVoucherEInvoice: GenerateEInvoiceResult | null;
  creditVoucherCancel: CancelEInvoiceResult | null;
  /** Credit voucher the app re-issued after the e-invoice cancel (voucher number + 1). */
  reissuedCreditVoucher: ListedGstInvoice | null;
  reissuedCreditVoucherEInvoice: GenerateEInvoiceResult | null;
}
const state: GstGroupInvoiceState = {
  password: '',
  propertyCode: '',
  data: null,
  businessDate: '',
  group: null,
  billingSaved: false,
  roomingList: null,
  checkIn: null,
  charge: null,
  invoice: null,
  listedInvoice: null,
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

async function getSharedSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  if (!sharedContext || !sharedPage || sharedPage.isClosed()) {
    const headed = process.env.HEADED !== 'false';
    sharedContext = await browser.newContext({ viewport: headed ? null : { width: 1920, height: 1080 } });
    sharedPage = await sharedContext.newPage();
    logger.info('Created shared browser session for the GST group invoice tests');
  }
  return { context: sharedContext, page: sharedPage };
}

/**
 * GST group invoice: group → rooming list → check-in → group cashiering → invoice → e-invoice generate / cancel / regenerate.
 *
 * GST_GRP_001  log in (indexes from test-data/gst-invoice.json) and load the opened property's GST data
 * GST_GRP_002  Group Management → New Group (business date → +1 night) → open it → confirmation number
 * GST_GRP_003  Sections → Billing Details: Bill To, address, GST No (without a GST No the group invoice is not listed in
 *              Gst Invoices) → saved and read back
 * GST_GRP_004  Group Block (1 room) → Rooming List → reservation created under the group
 * GST_GRP_005  More → Checkin Group → Yes → "Group Checked In.", group IN-HOUSE
 * GST_GRP_006  More → View Cashiering → Add Charge → charge posted on the group folio
 * GST_GRP_007  folio card → Generate Invoice → Yes → invoice number; View all transactions shows it on the charge
 * GST_GRP_008  Accounting → Gst Invoices → business date → the group invoice is in NON (account id = group id)
 * GST_GRP_009  Generate E-Invoice (Online) → success; gone from NON
 * GST_GRP_010  Generated e-invoices → listed
 * GST_GRP_011  Cancel Invoice → success; gone from GEN
 * GST_GRP_012  Cancelled e-invoices → listed; NON holds the re-issued invoice (cancelled + 1, same account id)
 * GST_GRP_013  Generate E-Invoice of the re-issued invoice → success; gone from NON
 * GST_GRP_014  Generated e-invoices → the re-issued invoice is listed, the cancelled one is not
 * GST_GRP_015  close the dialog → Group Management → Inhouse legend → open the group → More → View Cashiering → ⋮ →
 *              Invoice/Credit Voucher → credit a charge line of the re-issued invoice in full → new voucher number
 * GST_GRP_016  Accounting → Gst Invoices → business date → the credit voucher (type CI, account = group id) is in NON →
 *              Generate E-Invoice Online → success; gone from NON
 * GST_GRP_017  Generated e-invoices → the credit voucher is listed → Cancel Invoice → success; gone from GEN
 * GST_GRP_018  the cancelled voucher is under Cancelled e-invoices (type CX); NON holds the re-issued voucher
 *              (voucher number + 1, type CI, same account id)
 * GST_GRP_019  generate the e-invoice of the re-issued voucher → gone from NON, listed under GEN (cancelled one is not)
 *
 * No cleanup: the group stays IN-HOUSE with its rooming-list reservation (CONFIRMED), its invoices and credit vouchers;
 * ids are logged.
 */
test.describe.serial('GST Invoice - group invoice and e-invoice', () => {
  test.afterAll(async () => {
    if (state.group) {
      logger.info(
        `GST group invoice: ${state.propertyCode} group ${state.group.groupId} "${state.group.groupName}" (${state.group.confirmationNo}), ` +
          `rooming list ${state.roomingList?.reservationId ?? '-'}, ${state.checkIn ? 'IN-HOUSE' : 'not checked in'}, ` +
          `invoice ${state.invoice?.invoiceNo ?? '-'}${state.reissuedInvoice ? `, re-issued invoice ${state.reissuedInvoice.invoiceNo}` : ''}` +
          `${state.listedCreditVoucher ? `, credit voucher ${state.listedCreditVoucher.fullInvoiceNo}` : ''}` +
          `${state.reissuedCreditVoucher ? `, re-issued credit voucher ${state.reissuedCreditVoucher.fullInvoiceNo}` : ''}`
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

  test('GST_GRP_001: Login and load the property GST data', async ({ browser }) => {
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
      state.propertyCode = opened?.trim() || (await PageFactory.create(page, context, GstReservationPage).getOpenPropertyCode());
      logger.info(`Property opened: ${state.propertyCode}`);
    });
    await expect(page).toHaveURL(/\/pms\//, { timeout: 30000 });
    expect(state.propertyCode, 'Property code opened after login').not.toBe('');

    await test.step(`Step 2: Load the GST invoice data of ${state.propertyCode}`, async () => {
      state.data = getGstPropertyData(state.propertyCode);
      expect(state.data.groupInvoice, `"groupInvoice" block for ${state.propertyCode} in gst-invoice.json`).toBeDefined();
      state.businessDate = await PageFactory.create(page, context, GstInvoicesPage).getBusinessDate();
      expect(state.businessDate, 'Business date in the footer').toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    });
  });

  test('GST_GRP_002: Create a group and open it', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.data, 'No property data from GST_GRP_001');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const g = state.data!.groupInvoice;

    await test.step(`Step 1: Group Management → New Group from ${state.businessDate} (1 night) → No-Block → open it`, async () => {
      state.group = await groupPage.createGroup(`GstGrp${Date.now()}`, state.businessDate, {
        rateCode: g.rateCode,
        marketSegment: g.marketSegment,
        businessSource: g.businessSource,
        domicile: g.domicile,
      });
    });

    await test.step('Step 2: Verify the group', async () => {
      expect(state.group!.groupId, 'Group id').toMatch(/^\d+$/);
      expect(state.group!.confirmationNo, 'Group confirmation number').toMatch(/^\d+$/);
      expect((await groupPage.getGroupHeader()).status, 'Status of a new group').not.toMatch(IN_HOUSE);
      logger.info(`Group ${state.group!.groupId} "${state.group!.groupName}" (${state.group!.confirmationNo})`);
    });
  });

  test('GST_GRP_003: Add GST billing details to the group', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.group, 'No group from GST_GRP_002');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const billing = state.data!.billingDetails;

    let result: Awaited<ReturnType<GstGroupInvoicePage['addGroupBillingDetails']>> | null = null;
    await test.step(`Step 1: Sections → Billing Details (GST No ${billing.gstNo}) → Update, then reopen and read back`, async () => {
      result = await groupPage.addGroupBillingDetails(billing);
    });

    await test.step('Step 2: Verify the saved billing details', async () => {
      expect(result!.message).toBe(SUCCESS_MESSAGE);
      // The group form stores Country as a 2-character code: "India" is read back as "In" (QC2, 2026-11-26)
      expect({ ...result!.saved, country: billing.country }).toEqual(billing);
      expect(result!.saved.country, 'Country (kept as its first 2 characters)').toBe(billing.country.slice(0, 2));
      state.billingSaved = true;
    });
  });

  test('GST_GRP_004: Block a room and create the rooming list', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.group, 'No group from GST_GRP_002');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const g = state.data!.groupInvoice;

    await test.step(`Step 1: Group Block ${g.rooms} × "${g.roomType}" → Rooming List → Save`, async () => {
      state.roomingList = await groupPage.createRoomingList(g.roomType, g.rooms, state.group!.groupName, 'Auto');
    });

    await test.step('Step 2: Verify the rooming-list reservation', async () => {
      expect(state.roomingList!.reservationId, 'Rooming-list reservation id').toMatch(/^\d+$/);
      expect(state.roomingList!.arrivalDate).toBe(state.group!.arrivalDate);
      expect(state.roomingList!.departureDate).toBe(state.group!.departureDate);
      logger.info(`Rooming list: ${state.roomingList!.reservationId} (${state.roomingList!.roomTypeCode}, ${state.roomingList!.status})`);
    });
  });

  test('GST_GRP_005: Check in the group', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.roomingList, 'No rooming list from GST_GRP_004');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);

    await test.step('Step 1: More → Checkin Group → Yes', async () => {
      state.checkIn = await groupPage.checkInGroup();
    });

    await test.step('Step 2: Verify the group is in-house', async () => {
      expect(state.checkIn!.question).toMatch(/Checkin/i);
      expect(state.checkIn!.message).toBe(GROUP_CHECKIN_MESSAGE);
      expect(state.checkIn!.status, 'Group status after Checkin Group').toMatch(IN_HOUSE);
    });
  });

  test('GST_GRP_006: View the group cashiering and post a charge', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.checkIn, 'Group not checked in by GST_GRP_005');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);
    const charge = state.data!.groupInvoice.charge;

    let totalBefore = 0;
    await test.step('Step 1: More → View Cashiering', async () => {
      await groupPage.openGroupCashiering(state.group!.groupId, state.password);
      totalBefore = await cashieringPage.getFolioTotal();
      logger.info(`Group folio total before posting: ${totalBefore}`);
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

    await test.step('Step 3: Verify the posting on the group folio', async () => {
      expect(state.charge!.message).toBe(SUCCESS_MESSAGE);
      expect(await cashieringPage.isChargeInFolio(state.charge!.description), `Folio lists "${state.charge!.description}"`).toBe(true);
      const posted = state.charge!.amount * state.charge!.quantity;
      await expect
        .poll(() => cashieringPage.getFolioTotal(), { message: 'Group folio total after posting', timeout: 15000 })
        .toBeGreaterThanOrEqual(totalBefore + posted);
    });
  });

  test('GST_GRP_007: Generate the group invoice from the folio', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.charge, 'No charge posted by GST_GRP_006');
    const { context, page } = await getSharedSession(browser);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const cashieringPage = PageFactory.create(page, context, GstCashieringPage);

    await test.step('Step 1: Folio card → Generate Invoice → Yes', async () => {
      state.invoice = await groupPage.generateFolioInvoice();
      expect(state.invoice.message).toBe(INVOICE_MESSAGE);
      expect(state.invoice.invoiceNo, 'Invoice number').toMatch(/^\d+$/);
    });

    await test.step('Step 2: View all transactions → the posted charge carries the invoice number', async () => {
      await cashieringPage.openAllTransactions();
      const { transactions } = await cashieringPage.getInvoiceNumber();
      const posted = transactions.find(t => t.chargeCode === state.charge!.chargeCode);
      expect(posted, `Posted charge ${state.charge!.chargeCode} listed in the transactions`).toBeDefined();
      expect(posted!.invoiceNo, 'Invoice number of the posted charge').toBe(state.invoice!.invoiceNo);
      logger.info(`✅ Group ${state.group!.groupId}: invoice ${state.invoice!.invoiceNo}`);
    });
  });

  test('GST_GRP_008: Find the group invoice in Accounting → Gst Invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.invoice, 'No invoice from GST_GRP_007');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo } = state.invoice!;

    await test.step(`Step 1: Accounting → Gst Invoices → double-click the business date ${state.businessDate}`, async () => {
      await gstInvoicesPage.openGstInvoices();
      const dialog = await gstInvoicesPage.openBusinessDateInvoices();
      expect(dialog.dialogDate, 'Dialog "Date"').toBe(state.businessDate);
      expect(await gstInvoicesPage.getInvoiceFilterType(), 'Dialog opens on non-generated e-invoices').toBe('NON');
    });

    await test.step(`Step 2: Invoice ${invoiceNo} is listed for the group account ${state.group!.groupId}`, async () => {
      state.listedInvoice =
        gstInvoicesPage.findInvoicesOfAccount(state.group!.groupId, '', ['RG']).find(i => i.invoiceNo === invoiceNo) ?? null;
      expect(state.listedInvoice, `Invoice ${invoiceNo} (type RG) of account ${state.group!.groupId} in the NON list`).not.toBeNull();
      expect(await gstInvoicesPage.findInvoice(state.listedInvoice!.fullInvoiceNo), `${invoiceNo} shown in the grid`).toBe(true);
    });
  });

  test('GST_GRP_009: Generate the e-invoice of the group invoice', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.listedInvoice, 'Group invoice not listed (GST_GRP_008)');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo, fullInvoiceNo } = state.listedInvoice!;

    await test.step(`Step 1: Select ${fullInvoiceNo} → Generate E-Invoice → keep Online → Ok`, async () => {
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'NON') await gstInvoicesPage.filterShowInvoice('NON');
      await gstInvoicesPage.selectInvoice(fullInvoiceNo);
      state.eInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.eInvoice.preselectedMode, 'Online is pre-selected').toBe('Online');
      expect(state.eInvoice.invoiceNos, 'Invoices sent for generation').toEqual([invoiceNo]);
      expect(state.eInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step(`Step 2: ${fullInvoiceNo} is gone from the non-generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_GRP_010: Find the group invoice under Generated e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.eInvoice, 'No e-invoice generated by GST_GRP_009');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { fullInvoiceNo } = state.listedInvoice!;

    await test.step('Step 1: Filter → Show invoice = Generated e-invoices → Search', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN'), 'Filter type chip').toBe('GEN');
    });

    await test.step(`Step 2: ${fullInvoiceNo} is in the generated list`, async () => {
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the GEN list`).toBe(true);
    });
  });

  test('GST_GRP_011: Cancel the e-invoice of the group invoice', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.eInvoice, 'No e-invoice generated by GST_GRP_009');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo, fullInvoiceNo } = state.listedInvoice!;

    await test.step(`Step 1: Generated e-invoices → select ${fullInvoiceNo} → Cancel Invoice`, async () => {
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'GEN') await gstInvoicesPage.filterShowInvoice('GEN');
      state.eInvoiceCancel = await gstInvoicesPage.cancelEInvoice(fullInvoiceNo);
    });

    await test.step('Step 2: Verify the cancellation', async () => {
      expect(state.eInvoiceCancel!.invoiceNos, 'Invoices sent for cancellation').toEqual([invoiceNo]);
      expect(state.eInvoiceCancel!.accountId, 'Account id sent for cancellation = group id').toBe(state.group!.groupId);
      expect(state.eInvoiceCancel!.popupMessage).toBe(SUCCESS_MESSAGE);
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the GEN list after the cancel`).toBe(false);
    });
  });

  test('GST_GRP_012: The cancelled group invoice is re-issued under the next number', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.eInvoiceCancel, 'E-invoice not cancelled by GST_GRP_011');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo, fullInvoiceNo } = state.listedInvoice!;
    const accountId = state.group!.groupId;
    const expectedNo = String(Number(invoiceNo) + 1);

    await test.step(`Step 1: Cancelled e-invoices → ${fullInvoiceNo} is listed`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('CXI')).toBe('CXI');
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the CXI list`).toBe(true);
    });

    await test.step(`Step 2: Non-generated e-invoices → the group folio is re-invoiced as ${expectedNo} (cancelled + 1)`, async () => {
      expect(await gstInvoicesPage.filterShowInvoice('NON')).toBe('NON');
      const reissued = gstInvoicesPage.findInvoicesOfAccount(accountId, invoiceNo, ['RG']);
      expect(reissued.length, `Invoices of group account ${accountId} in the NON list`).toBe(1);
      state.reissuedInvoice = reissued[0];
      logger.info(`Group invoice ${fullInvoiceNo} cancelled → re-issued ${state.reissuedInvoice.fullInvoiceNo} (expected ${expectedNo})`);
      expect(state.reissuedInvoice.invoiceNo, 'Re-issued invoice number = cancelled invoice number + 1').toBe(expectedNo);
    });

    await test.step('Step 3: The re-issued invoice is shown in the NON list, the cancelled one is not', async () => {
      expect(await gstInvoicesPage.findInvoice(state.reissuedInvoice!.fullInvoiceNo), 'Re-issued invoice in the NON list').toBe(true);
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the NON list`).toBe(false);
    });
  });

  test('GST_GRP_013: Regenerate the e-invoice of the re-issued group invoice', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.reissuedInvoice, 'No re-issued invoice found by GST_GRP_012');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { invoiceNo, fullInvoiceNo } = state.reissuedInvoice!;

    await test.step(`Step 1: Select ${fullInvoiceNo} → Generate E-Invoice → keep Online → Ok`, async () => {
      if ((await gstInvoicesPage.getInvoiceFilterType()) !== 'NON') await gstInvoicesPage.filterShowInvoice('NON');
      await gstInvoicesPage.selectInvoice(fullInvoiceNo);
      state.reissuedEInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.reissuedEInvoice.invoiceNos, 'Invoices sent for generation').toEqual([invoiceNo]);
      expect(state.reissuedEInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step(`Step 2: ${fullInvoiceNo} is gone from the non-generated list`, async () => {
      expect(await gstInvoicesPage.findInvoice(fullInvoiceNo), `${fullInvoiceNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_GRP_014: Find the re-issued group invoice under Generated e-invoices', async ({ browser }) => {
    test.setTimeout(3 * 60 * 1000);
    test.skip(!state.reissuedEInvoice, 'No e-invoice generated by GST_GRP_013');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const reissuedFullNo = state.reissuedInvoice!.fullInvoiceNo;
    const cancelledFullNo = state.listedInvoice!.fullInvoiceNo;

    await test.step('Step 1: Filter → Show invoice = Generated e-invoices → Search', async () => {
      expect(await gstInvoicesPage.filterShowInvoice('GEN'), 'Filter type chip').toBe('GEN');
    });

    await test.step(`Step 2: ${reissuedFullNo} is listed, ${cancelledFullNo} is not`, async () => {
      expect(await gstInvoicesPage.findInvoice(reissuedFullNo), `${reissuedFullNo} in the GEN list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(cancelledFullNo), `${cancelledFullNo} in the GEN list`).toBe(false);
      logger.info(
        `✅ Group ${state.group!.groupId}: invoice ${cancelledFullNo} e-invoice cancelled, re-issued ${reissuedFullNo} has a generated e-invoice`
      );
    });
  });

  test('GST_GRP_015: Generate a credit voucher against the re-issued group invoice', async ({ browser }) => {
    test.setTimeout(6 * 60 * 1000);
    test.skip(!state.reissuedInvoice, 'No re-issued invoice found by GST_GRP_012');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const groupPage = PageFactory.create(page, context, GstGroupInvoicePage);
    const creditVoucherPage = PageFactory.create(page, context, GstCreditVoucherPage);
    const invoiceNo = state.reissuedInvoice!.invoiceNo;
    const chargeCode = state.data!.creditVoucher.chargeCode;
    const groupId = state.group!.groupId;

    await test.step(`Step 1: Close the Gst Invoices dialog → Group Management → Inhouse → open group ${groupId} → View Cashiering`, async () => {
      if (await gstInvoicesPage.isInvoicesDialogOpen()) await gstInvoicesPage.closeInvoicesDialog();
      await groupPage.openInHouseGroup(groupId);
      await groupPage.openGroupCashiering(groupId, state.password);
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
      expect(cv.accountId, 'Account id of the voucher = group id').toBe(groupId);
      expect(cv.voucherLines.length, 'Lines of the credit voucher').toBeGreaterThan(0);
      for (const line of cv.voucherLines) {
        expect(line.amount, `${line.chargeCode} is a credit`).toBeLessThan(0);
        expect(line.reference, `${line.chargeCode} refers to invoice ${invoiceNo}`).toMatch(new RegExp(`RV\\*${invoiceNo}$`));
      }
      expect(cv.voucherLines.map(l => l.amount), `A line credits the full ${cv.creditAmount}`).toContain(-cv.creditAmount);
      logger.info(`✅ Group ${groupId}: credit voucher ${cv.voucherNo} raised against invoice ${invoiceNo} (${cv.chargeCode} ${cv.creditAmount})`);
    });
  });

  test('GST_GRP_016: Generate the e-invoice of the group credit voucher', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.creditVoucher, 'No credit voucher from GST_GRP_015');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { voucherNo } = state.creditVoucher!;
    const accountId = state.group!.groupId;

    await test.step('Step 1: Accounting → Gst Invoices → double-click the business date (non-generated list)', async () => {
      await gstInvoicesPage.openGstInvoices();
      await gstInvoicesPage.openBusinessDateInvoices();
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
    });

    await test.step(`Step 2: Credit voucher ${voucherNo} is listed as a credit invoice (CI) of group account ${accountId}`, async () => {
      state.listedCreditVoucher =
        gstInvoicesPage.findInvoicesOfAccount(accountId, '', ['CI']).find(i => i.invoiceNo === voucherNo) ?? null;
      expect(state.listedCreditVoucher, `Credit voucher ${voucherNo} (type CI) in the NON list`).not.toBeNull();
    });

    await test.step('Step 3: Select the credit voucher → Generate E-Invoice → keep Online → Ok', async () => {
      await gstInvoicesPage.selectInvoice(state.listedCreditVoucher!.fullInvoiceNo);
      state.creditVoucherEInvoice = await gstInvoicesPage.generateEInvoice('Online');
      expect(state.creditVoucherEInvoice.preselectedMode, 'Online is pre-selected').toBe('Online');
      expect(state.creditVoucherEInvoice.invoiceNos, 'Numbers sent for generation').toEqual([voucherNo]);
      expect(state.creditVoucherEInvoice.popupMessage).toMatch(/E invoice generated successfully/i);
    });

    await test.step('Step 4: The credit voucher is no longer in the non-generated list', async () => {
      const fullNo = state.listedCreditVoucher!.fullInvoiceNo;
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('NON');
      expect(await gstInvoicesPage.findInvoice(fullNo), `${fullNo} in the NON list after generation`).toBe(false);
    });
  });

  test('GST_GRP_017: Cancel the e-invoice of the group credit voucher', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.creditVoucherEInvoice, 'No credit voucher e-invoice from GST_GRP_016');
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
      expect(state.creditVoucherCancel.accountId, 'Account id sent for cancellation = group id').toBe(state.group!.groupId);
      expect(state.creditVoucherCancel.popupMessage).toBe(SUCCESS_MESSAGE);
    });

    await test.step(`Step 3: ${fullNo} is no longer in the generated list`, async () => {
      expect(await gstInvoicesPage.getInvoiceFilterType()).toBe('GEN');
      expect(await gstInvoicesPage.findInvoice(fullNo), `${fullNo} in the GEN list after the cancel`).toBe(false);
    });
  });

  test('GST_GRP_018: The cancelled group credit voucher is re-issued under the next voucher number', async ({ browser }) => {
    test.setTimeout(4 * 60 * 1000);
    test.skip(!state.creditVoucherCancel, 'Credit voucher e-invoice not cancelled by GST_GRP_017');
    const { context, page } = await getSharedSession(browser);
    const gstInvoicesPage = PageFactory.create(page, context, GstInvoicesPage);
    const { voucherNo } = state.creditVoucher!;
    const accountId = state.group!.groupId;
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
      expect(reissued.length, `Credit vouchers of group account ${accountId} in the NON list`).toBe(1);
      state.reissuedCreditVoucher = reissued[0];
      logger.info(`Group credit voucher ${cancelledFullNo} cancelled → re-issued ${state.reissuedCreditVoucher.fullInvoiceNo} (expected ${expectedNo})`);
      expect(state.reissuedCreditVoucher.invoiceNo, 'Re-issued voucher number = cancelled voucher number + 1').toBe(expectedNo);
    });

    await test.step('Step 3: The re-issued voucher is shown in the NON list, the cancelled one is not', async () => {
      const reissuedFullNo = state.reissuedCreditVoucher!.fullInvoiceNo;
      expect(await gstInvoicesPage.findInvoice(reissuedFullNo), `${reissuedFullNo} in the NON list`).toBe(true);
      expect(await gstInvoicesPage.findInvoice(cancelledFullNo), `${cancelledFullNo} in the NON list`).toBe(false);
    });
  });

  test('GST_GRP_019: Regenerate the e-invoice of the re-issued group credit voucher', async ({ browser }) => {
    test.setTimeout(5 * 60 * 1000);
    test.skip(!state.reissuedCreditVoucher, 'No re-issued credit voucher found by GST_GRP_018');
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
        `✅ Group ${state.group!.groupId}: credit voucher ${cancelledFullNo} cancelled, re-issued ${fullInvoiceNo} has a generated e-invoice`
      );
    });
  });
});
