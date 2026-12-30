# GST Invoice (guest billing details, cashiering, charge posting)

> Part of the central [webwish](../SKILL.md) skill.

Code: `src/pages/GSTInvoice/` (`GstReservationPage`, `GstBillingDetailsPage`, `GstCashieringPage`, `GstCheckoutPage`,
`GstInvoicesPage`, `GstCreditVoucherPage`, `GstGroupInvoicePage`), specs `tests/GSTInvoice/gst-group-invoice.spec.ts` (group,
section "Group invoice") and
`tests/GSTInvoice/gst-invoice.spec.ts` (`GST_INV_001…005`, serial, one shared session, property WEBMI = index 3).
Flow so far: book (with Ar Id) → check in → Billing Details → View Cashiering → Add Charge → Settlement (cash) →
check-out → reopen → View Cashiering → View all transactions → invoice number → Accounting → Gst Invoices → double-click
the business date → select the invoice → Generate E-Invoice (Online) → gone from NON → listed under GEN → Cancel Invoice
→ gone from GEN → listed under CXI → the folio is re-issued under the next number in NON → generate its e-invoice →
listed under GEN (`GST_INV_001…016`; `GstCheckoutPage`, `GstInvoicesPage`) → credit voucher against the re-issued
invoice → its e-invoice generated → cancelled → re-issued voucher (+1) generated (`GST_INV_017…021`; `GstCreditVoucherPage`).
The guest ends CHECKED OUT, the first invoice's and the first voucher's e-invoices CANCELLED, the re-issued invoice's and
the re-issued voucher's e-invoices GENERATED. Full suite 21/21 green 2026-11-20 (4.1 min headless).

## Group invoice (verified 2026-11-26, WEBMI) — `GstGroupInvoicePage`, `tests/GSTInvoice/gst-group-invoice.spec.ts` GST_GRP_001…019
Flow: New Group (business date → +1, release on BD; dropdowns from `groupInvoice` in gst-invoice.json) → open → **group
Billing Details with GST No** → block 1 room + rooming list → More → Checkin Group → More → View Cashiering → Add Charge
(RMCH) → folio card **Generate Invoice** → Gst Invoices NON → generate e-invoice → GEN → cancel → CXI + re-issued (+1) in
NON → regenerate → GEN. 14/14 green 2026-11-26 (2.4 min headless; group 200092261106, invoice 386 cancelled → 387).
- **A group invoice without a GST No in the group's Billing Details is NOT listed in Gst Invoices (not even ALL)**: invoice
  384 of group 200089261106 only appeared after Billing Details were saved. Do the billing step before generating.
- Group Details → Sections → Billing Details = `app-group-billing-detail`: Billing Instructions, Bill To, GST No,
  **Billing Address*** (not "Address 1"), Country/State/City/zip plain inputs → Update → POST
  `GroupReservationSectional/Update_BillingDetails` → "Details created/updated successfully." (dialog stays open). Read back
  via `Get_GroupBillingDetails`. **Country is stored as 2 characters: "India" comes back "In"** (field maxlength 255;
  guest Billing Details keep "India") — looks like a defect; the spec asserts the first 2 characters.
- More (CF group) = Cancel Group / Checkin Group / Copy Group / View Cashiering. Checkin Group → swal "Please Confirm — Are
  you Sure You Want To Checkin" Yes/No → POST `GroupReservationActions/GroupCheckIn` {"group_Id","reserve_Status":"IH"} →
  "Group Checked In." → badge **"IH-HOUSE"** (sic; `getGroupHeader()` regex now allows the hyphen). The rooming-list member
  stays CF. In-house More = Copy Group / Process Checkout / View Cashiering. Group Management hides in-house groups behind the
  default "Status: Reserved" filter (`li.legend__item[title="Inhouse"] button.legend__button`).
- More → View Cashiering → `…/SystemSetup/FOCN_QFCN37/RC/<group id>` (no Validate Password seen). Account id = group id.
  ⋮ = Add Charge, Adhoc Discount, Collect Payment, Invoice/Credit Voucher, Open Group, Paid Out, Post Refund, Process Checkout,
  Settlement (this is the **page-header ⋮**, `.page-title-box`). With View all transactions open, the transaction grid has a
  **second ⋮** (`.card-header-button`): Print / Settle / Transfer / **Generate Invoice** (tick a row first) → same swal and
  the same `GenerateInvoice` request as the folio icon (verified 2026-11-26 afternoon). `GstCreditVoucherPage` used to take
  the LAST ⋮ and so opened the grid menu → now scoped to `.page-title-box`.
- Reopen an in-house group: `GstGroupInvoicePage.openInHouseGroup(id)` = `GroupBlockRoomingListPage.openGroup(id, 'Inhouse')`
  (Group Management → Inhouse legend → `GetGroupSearchData` with `table_Ind:"I"` → search → Open). Verified 2026-11-26.
- From group Cashiering the left sidebar can be in the Front Office sub-menu (only "Front Desk"); its bottom ← arrow goes back
  to the module list where Accounting is (seen in the 1440×850 probe browser; the spec's `openGstInvoices()` was fine).
- **Generate Invoice = folio card icon** (Folio Summary, under "Folio No 1"; tooltips via hover: Print `mdi-printer`,
  Settlement `mdi-currency-usd`, Transfer `bx-transfer-alt`, Generate Invoice `la-money-check-alt`, Print Invoice
  `la-file-invoice-dollar`) → swal "Are you Sure want to Generate Invoice" Yes/No → POST `Cashiering/GstInvoice/GenerateInvoice`
  {"ifc_Ind":"I","ifc_No":0,"folio_No":1,"account_Id":"<group id>"} → `{"data":"385",…}` = invoice number → swal
  "GST Invoice generated successfully.". Only not-yet-invoiced postings go on it (a 2nd charge → a 2nd invoice); balance stays.
  View all transactions then shows the number on the charge rows.
- **⚠ 2026-11-26 16:52, group 200096261106: `GenerateInvoice` answered `{"is_success":true,"data":"392"}` but invoiced
  nothing.** The charge rows kept Invoice No 0 (also after reopening), and Gst Invoices NON/ALL had nothing for the account.
  A second try (grid ⋮ → Generate Invoice) returned **392 again**, same result. The identical flow gave 386 at ~14:00. GST_GRP_007
  fails "No transaction carries an invoice number" → 008–019 skipped. Re-check QC before trusting a red GST_GRP_007.
- **Add Charge of a Room Charge (RMCH)** asks swal "Should Room Charge be Posted at Night Audit" (Yes/No) and posts via
  `Cashiering/Posting/UpdateRoomCharge` (not `UpdateOtherCharges`); `GstCashieringPage.postCharge` answers No (post now).
  RMCH 1000 → + room CGST 60 + Room SGST 60.
- E-invoice generate / cancel / re-issue behave exactly as for guest invoices (`CancelInvoice` account_Id = group id; re-issued
  = next invoice number, type RG, same account).
- Data left on QC: groups 200089261106 (exploration; invoices 384, 385 un-generated in NON), 200090261106 (run stopped at
  the billing read-back, CONFIRMED, no block), 200091261106 (IN-HOUSE, no invoice), 200092261106 (IN-HOUSE, 386 cancelled, 387 generated).
  200096261106 (IN-HOUSE, RMCH 1000 posted, "invoice 392" returned twice but not created).
  All in-house groups + their rooming-list members (CF) remain; no cleanup.
- **Group credit voucher (GST_GRP_015…019, written 2026-11-26, not yet run green)**: after GST_GRP_014 close the Gst Invoices
  dialog → `openInHouseGroup` → View Cashiering → `GstCreditVoucherPage.createCreditVoucher(reissued invoice, RMCH)` →
  then the same CI → GEN → cancel → CX + re-issued CI (+1) → regenerate cycle as GST_INV_017…021, account id = group id.

## Credit voucher e-invoice: generate → cancel → regenerate (verified 2026-11-20, WEBMI) — GST_INV_017…021
- Raise the voucher in Cashiering (section "Credit voucher" below): `GstCreditVoucherPage.createCreditVoucher(invoiceNo,
  chargeCode)` (charge from `creditVoucher.chargeCode` in `test-data/gst-invoice.json`, WEBMI `RMCH`). The new number is
  the one the Credit Voucher view lists that it did not list before.
- Gst Invoices (business date dialog, NON) lists it as type **CI** "PMS -CI ; Invoice-#WEBCV16 ; InvoiceType-Credit ; …".
  Generate E-Invoice works as for invoices: `SaveInvoiceOnline` `[{"invoiceNo":"16","invoiceDate":"2026-11-05"}]` →
  "E invoice generated SuccessFully"; header then gets "EInvoiceNo-…" in GEN.
- Cancel Invoice (GEN): `CancelInvoice` `[{"account_Id":…,"invoice_No":"16",…,"invoice_Ind":"C","cancel_Reg_Flag":"Y"}]` →
  "Details created/updated successfully." → voucher in CXI as type **CX**; NON then holds the **re-issued voucher = next
  voucher number** (CV16 → CV17, CV19 → CV20; type CI, same account id). Regenerating it works like any NON line.
- The APIs send only the bare number, and invoices and vouchers have separate series (e.g. invoice 16 vs voucher 16), so
  select vouchers by their FULL number from `getListedInvoices()` ("WEBCV16"; grid search + header regex accept it) and
  filter `findInvoicesOfAccount(accountId, exclude, ['CI'])`. `getListedInvoices()` is keyed by the full number for this.
- Left menu: once Accounting has been opened, it stays expanded and a second click on it FOLDS it (Gst Invoices hidden →
  click timeouts). `openGstInvoices()` expands it only when the "Gst Invoices" link is not visible.
- Data used: 100000618 (invoice 355 → CV16 cancelled, CV17 generated, exploration), 100000621 (run 1, failed at 018: CV18
  left un-generated in NON), 100000622 (invoice 362/363, CV19 cancelled, CV20 generated).

## Gst Invoices dialog rebuilt (verified 2026-11-20 with the Playwright MCP, WEBMI) — full suite 16/16 green
- The invoice list is now `app-collapsible-grid`: **no pager / page size**; rows live in a `cdk-virtual-scroll-viewport`
  (only rows in view are in the DOM). Toolbar: "Select All", "Collapse All", `input.search` "Search..." — client-side, and
  it **now matches the invoice headers** ("343" → WEBIN343 + credit note WEBCV15 that refers to it). `findInvoice()` =
  search the number → match the header `#\D*<no>(?!\d)`; fallback: clear the search and scroll the viewport.
- Header text: "PMS -RG ; Invoice-#WEBIN340 ; InvoiceType-Regular ; ClientName- … ; ClientGstIn-…[ ; EInvoiceNo-…]".
- Footer with nothing ticked: only "Update E Invoice Details From Excel" + Close. **Print Selected Invoices, Email
  Invoices and Generate E-Invoice (NON) / Cancel Invoice (GEN) appear only after an invoice is ticked.**
- Unchanged: calendar, double-click, chips, Filter panel (same fields and Show invoice options), Generate Options, APIs.
- The 2026-11-18 problems below are gone: check-out gives invoice numbers again (run 2026-11-20: 354) and the re-issued
  invoice generates fine (354 cancelled → 355 generated).
- **One session per user:** logging in elsewhere (e.g. a spec run) logs an open MCP / probe browser out to the login page.
- Playwright MCP: `browser_run_code_unsafe` with `filename` ECHOES the file's code in its output, so never put credentials
  in such a file; files must be under the workspace (`.playwright-mcp/` or the repo), not the scratchpad.

## ⚠ QC2 patch of 2026-11-18 (evening) broke the flow (fixed by 2026-11-20) — re-check before trusting a red run
- QC2 answered "HTTP Error 503. Service Unavailable" while the patch was being applied (login page swal).
- **Check-out no longer gives the postings an invoice number**: reservation 100000609 (GST_INV_007 run 2026-11-18 21:35)
  checked out fine ("Guest Checked out.", PDF tab opened) but every View-all-transactions row has Invoice No 0, also when
  reopened later, and Gst Invoices (ALL) has no invoice for its account. GST_INV_008 fails "No transaction carries an
  invoice number" and 009–016 are skipped. Before the patch the same flow produced 326…335.
- **Generate E-Invoice of re-issued invoice 336 fails**: `SaveInvoiceOnline` HTTP 400
  `{"from":"ProcessOnlineInvoiceDetails","message":"Error Code :500 Err Message : Assigned room is not CLEAN."}`, same swal.
  The "Generate Options" floating panel stays open afterwards and blocks the dialog until its Close is clicked
  (`generateEInvoice()` now closes it on failure).
- Group header text changed: "PMS -RG;Invoice-#WEBIN336 ;InvoiceType-Regular;ClientName- … ;ClientGstIn-…[;EInvoiceNo-…]"
  (`span.group-title`): the invoice number is no longer at the end, match `#\D*<no>(?!\d)`.

## Accounting → Gst Invoices (verified 2026-11-17, WEBMI) — `GstInvoicesPage`, GST_INV_009
- Left menu: `mouse.move(10, 400)` → `.simplebar-content a.menu-module` "Accounting" → `a.menu-screen` "Gst Invoices"
  (sibling: "Export Debtors/Sales") → `…/Accounting/FOAC_AC01`, POST `GstInvoice/GetGstInvoiceDates` {year, viewEInvoice:"N"}.
- Year calendar: `[role="gridcell"].yp-cell`, aria-label "Thursday, 5 November 2026[, business date][, Dates having
  GST-invoice]". Business date cell = `.is-business` (no date math needed); dates with invoices = `.has-fill`.
- Double-click a date → modal `ngb-modal-window` with `app-all-invoices` "Gst Invoices": chips Date / Date To /
  Invoice Filter Type : NON; POST `GstInvoice/GetGSTExportDetails` {"date":"YYYY-MM-DD","date_To":…} (sent twice).
  Rows: `tr.group-row` "Invoice #WEBIN328" (prefix + the View-all-transactions invoice number; credit vouchers "WEBCV13")
  with checkbox + edit icon, then `tr.custom-row` lines (Charge Code, Amount, Transaction Date, Document No = account id,
  Gst Rate, Taxable Amount, Gst Type). Until 2026-11-18 the list was paged (10 per page, page-size ng-select + pager);
  since 2026-11-20 it is a virtual-scroll grid with a header-matching search (see the section above).
- After Settle, Cashiering reloads `GetFolioSummaryList` AFTER the swal: wait for it (or poll) before reading the balance.

## Generate E-Invoice (verified 2026-11-17, WEBMI) — GST_INV_010/011
- The dialog opens on "Invoice Filter Type : NON" (non-generated). **Generate E-Invoice exists only in the NON view**; the
  GEN view has "Cancel Invoice" instead. The red filter-remove button beside the chips clears the type (all invoices) —
  not the Filter button (that one is `button:has(i.mdi-filter)`).
- Find an invoice by its `tr.group-row` (`#\D*<no>(?!\d)`) via the grid search (2026-11-20 grid; before that the search
  ignored headers and the list was paged).
- Tick the group-row checkbox → Generate E-Invoice → modal "Generate Options": radios Online (`value="O"`, pre-selected) /
  Excel (`value="E"`) → Ok → POST `GstInvoice/SaveInvoiceOnline` `[{"invoiceNo":"331","invoiceDate":"2026-11-05"}]` →
  swal "E invoice generated SuccessFully" (sic) → OK → list reloads (NON) without the invoice.
- Filter → floating panel "Invoices" → Show invoice (`[formcontrolname="show_invoice"]` ng-select: ALL / CXI Cancelled
  e-invoices (Not updated) / GEN Generated e-invoices / NON Non-generated e-invoices) → Search → `GetGSTExportDetails`
  with `invoice_Filter_Type:"GEN"`, chip "Invoice Filter Type : GEN". Other filter fields: Invoice Type (AL/C/CX/I/IX),
  From/To Date*, Invoice no, Client GSTIN, Client name, Source (ALL/PMS/POS), E-Invoice no; Set Default Filter.
- Generating an e-invoice on QC2 is irreversible from this screen (only "Cancel Invoice" in GEN). Every suite run uses up
  its own new invoice, so runs don't collide; don't generate other people's invoices while exploring.
- 2026-11-17: the repo owner generated 327/328/329 by hand; 327 still showed under NON afterwards (generation didn't stick).

## Cancel the e-invoice (verified 2026-11-18, WEBMI) — GST_INV_012/013, `GstInvoicesPage.cancelEInvoice()`
- Only in the GEN view: tick the invoice → **Cancel Invoice** → **no confirmation**: POST `GstInvoice/CancelInvoice`
  `[{"account_Id":101912261105,"invoice_No":"330","invoice_Date":"2026-11-05","invoice_Ind":"I","cancel_Reg_Flag":"Y"}]`
  → swal "Details created/updated successfully." → OK → GEN list reloads without it.
- Afterwards the invoice is listed only under **CXI "Cancelled e-invoices (Not updated)"** (and ALL); not under GEN, not
  back under NON. The CXI view offers neither Generate E-Invoice nor Cancel Invoice.
- A click on Cancel Invoice is irreversible: never click it with someone else's invoice ticked while exploring.

## Re-issued invoice after the cancel (verified 2026-11-18, WEBMI) — GST_INV_014/015/016
- Cancelling the e-invoice re-invoices the same folio under the **next invoice number of the property**, type RG, back in
  NON with the same lines and account id: 335 → 336, 330 → 334 (331–333 had been raised in between), 337/338 → 339,
  342 → 343. The cancelled number stays as type IX in CXI. So "cancelled + 1" holds only when nobody raised an invoice in
  between (the spec asserts it, per the repo owner's rule).
- Nothing in `GetGSTExportDetails` links the two (`ref_Invoice_No` "0", `cancel_Invoice_No` ''): find the re-issued one by
  `account_Id` (= "Document No"; also sent in the `CancelInvoice` body). `GstInvoicesPage` keeps the lines of the last
  `GetGSTExportDetails` response: `getListedInvoices()` / `findInvoicesOfAccount(accountId, excludeNo)`; the API returns
  every invoice of the list at once (the pager is client-side).
- `GetGSTExportDetails` line fields of use: invoice_No "WEBIN336" (padded), numeric_Invoice_No "336", account_Id,
  invoice_Type (RG / IX / CI / CX), charge_Code, amount, source_Ref_Doc_No (= account id).
- The re-issued invoice is then generated like any NON invoice (GST_INV_015) and checked under GEN (GST_INV_016); see the
  patch note above for the 2026-11-18 failure.

## Credit voucher (credit note against an invoice) — Cashiering → Invoice/Credit Voucher (verified 2026-11-19, WEBMI)
- Verified on reservation 100000608 (account 101923261105, checked out, invoices 342 IX + 343 RG): Room Charge of invoice
  343 credited in full → **credit voucher 15 / WEBCV15** (generated 2026-11-19 with the repo owner's go-ahead).
- Cashiering ⋮ → **Invoice/Credit Voucher** opens no modal: it adds a card "Invoice/Credit Voucher" at the bottom of the
  Cashiering page (scroll down). Locate it by its `h5` text (`xpath=//*[normalize-space(text())="Invoice/Credit Voucher"]
  /ancestor::*[contains(@class,"card")][1]`). Header radios: Invoice (`label[for="IinvcChrgeVoucher"]`, value I) /
  Credit Voucher (`label[for="CinvcChrgeVoucher"]`, value C), plus a print button. `getByRole('button')` does not find
  them (labels, not buttons).
- Each radio loads POST `Cashiering/GstInvoice/Get_GeneratedInvoices` {"Field1":"<account id>","Field2":"I"|"C"} → the
  **Invoice No*** ng-select (`drop-down-searchable`) lists `fiscal_Credit_Inv_No` values ("342", "343"). The C view lists
  the account's existing credit vouchers (none yet → "No Item Found"). An account with no invoice (Invoice No 0, e.g.
  100000609 after the 2026-11-18 patch) shows "No Item Found" in both.
- Picking an invoice → POST `Cashiering/GstInvoice/GetInvoiceCreditVoucher` {"ifc_Ind":"I","ifc_No":343,"folio_No":1,
  "account_Id":"…"} → table rows: Charge Description, Amount, Code, Business Date, Filter By System Date, Reference,
  Cashier Name, Shift, Type (RG), **Credit Amount**. Charge lines (ACA2, RMCH) have a checkbox and an editable
  `amount-control input` (pre-filled with the full amount → edit for a partial credit); tax lines (TXR1/TXR2) have no
  checkbox and a read-only credit amount (60.00), presumably recomputed from the charge's credit.
- Ticking a charge line opens a bottom offcanvas (`ngb-offcanvas-panel.offcanvas-bottom`) with
  `button.btn-separation` **"Generate Credit Voucher"**. Its backdrop blocks the grid (more ticks/unticks fail with
  "offcanvas-backdrop intercepts pointer events"): Escape closes it and keeps the ticks. Unticking everything hides it.
- Generate Credit Voucher → **no confirmation** → POST `Cashiering/GstInvoice/GenerateCreditVoucher`
  `{"term_Code":"","tax_Included":"N","chargeDetils":[{"charge_Code":"RMCH","fx_Code":"","amount":1000,"sequence_No":3816}],
  "shift":1,"folio_No":1,"account_Id":101923261105,"invoice_No":343}` → `{"is_success":true,…}` → swal
  "Details created/updated successfully." → OK; the offcanvas closes, the Invoice view still lists the same lines.
- The voucher number is a separate per-property series (15 after WEBCV14). Read it from the Credit Voucher radio:
  `Get_GeneratedInvoices` Field2 "C" → `fiscal_Credit_Inv_No` 15 → picking it shows the voucher lines: **Room Allowance
  RMAL −1,000.00, Room allowance tax CGST TXA1 −60.00, Room Allowance tax2 TXA2 −60.00**, Reference `*RV*343`, Type RG,
  System Date = today (the business date stays 05/11/2026). Taxes are reversed automatically through the allowance codes.
- The Cashiering Folio Summary of the checked-out guest did NOT change (Folio Total 1,120.00 before and after).
- Accounting → Gst Invoices (business date, ALL or NON view): group row "PMS -CI;Invoice-#WEBCV15 ;InvoiceType-Credit;
  ClientName- … ;ClientGstIn-…" with lines RMAL −1000 (Gst Rate 0), TXA1 −60 / TXA2 −60 (6 %, taxable −1000), Document No
  = account id. `GstInvoicesPage.findInvoice('15')` finds it. Not checked: whether the same line can be credited twice.
- Pick the RG (live) invoice, not the IX one that a cancelled e-invoice left behind (342 here); both are listed.

## Settlement, check-out, invoice number (verified 2026-11-17, WEBMI)
- Settlement on Cashiering: same floating panel as on the check-out page (`ngb-modal-window.wish-floating-panel`
  "Settlement") → Cash → Next → Amount pre-filled with the folio balance (`Cashiering/Posting/GetFolioRate`) →
  Reference* → Settle → `Cashiering/Posting/UpdateOtherCharges` → "Details created/updated successfully.", folio Balance
  0.00, line "Cash Collection" (code CACO). Folio balance: `app-folio-summary-list .folio-summary-footer b`.
- Check-out: Cashiering ⋮ → Process Checkout → `…/DO/<id>`; late-checkout postings box (Room Charge, Post Charge at Night
  Audit Yes/No, Reference* textarea) → Next → `ReservationCheckout/LateCheckout_Postings` (room charge RMCH + CGST TXR1 +
  SGST TXR2 posted) → Checkout → `ValidateLeaseTransactionsInDB` → `GuestCheckout` "Guest Checked out." (HTTP 200 here) →
  swal → back on Guest Management. **With an Ar Id the late room charge stays open and check-out still succeeds** (balance
  goes to AR); no second settlement.
- **Check-out opens a "Guest Invoice — Final Folio" PDF in a new `blob:` tab.** Its "Invoice No" is WRONG (repo owner,
  2026-11-17: ignore it; it showed 136 while the postings carry 326). Close the tab. CDP probes that take `pages()[0]` land
  on that blob tab afterwards: pick the non-blob page.
- Checked-out guest: Reservation Details status "CHECKED OUT", only "View Cashiering" in `.card.hstack`; Cashiering has no
  Add Charge / Collect Payment / Settlement buttons (wait for the folio total, not Add Charge). No password prompt again.
- View all transactions: `h6` link → `app-data-grid` in place (`Cashiering/GetFolioDetailsData`); `invoice_No` column far
  right. All charge rows share one invoice number (sequential: 326, 327, …); the cash payment row has 0.

## Test data: nothing property-specific is hardcoded (repo owner's rule, 2026-11-17)
- All values live in `test-data/gst-invoice.json`, loaded by `src/pages/GSTInvoice/GstInvoiceTestData.ts`:
  `loginUserIndex`, `loginPropertyIndex` (env overrides `GST_USER_INDEX` / `GST_PROPERTY_INDEX`) and a block per
  property code under `properties` with `roomType`, `arAccount`, `billingDetails` (incl. `gstNo`) and `charge`
  (`code` '' = first regular tile). Room types, AR accounts and charge codes differ per property.
- GST_INV_001 reads the opened property code from the footer (`GstReservationPage.getOpenPropertyCode()`, "Property Id:
  WEBMI, …") and loads that block; a missing block fails with the list of configured codes.
- `LoginPage.loginWithPropertySelection` returns `undefined` when selecting by index: `SelectProperty` logs "No properties
  found on the page" (its property-list reader finds nothing on the 2026-11 build), so don't rely on its return value, and
  selecting by code would fail for the same reason. `loginPropertyIndex` is the position on the Select Property page, not
  the properties.xlsx `index` column (xlsx index 3 = WEBBE, yet position 3 opens WEBMI).
- WEBMI values (given by the repo owner): GST No `06AABCU9603R1ZR` (06 = Haryana), pincode `125055` (Sirsa).

## Ar Id while booking (verified 2026-11-17, WEBMI)
- Guest Details (Quick Reservation panel) → Payment Details: Payment Method (Cash), **Ar Id**, Deposit Due, Due On.
- Ar Id = `#ARID app-smart-dropdown` (custom "sdd" dropdown, NOT ng-select): click `.sdd-control` → `.sdd-panel` with
  `input.sdd-search__input` and a cdk virtual-scroll list of `[role="option"]` (~1077 AR accounts, label = description).
  Picking closes the panel and shows `.sdd-value .sdd-single__label`. Opening it sends no request.
- The value is saved as `aR_Id` = AR code ("2HUB PRIVATE LIMITED" → `2HUBMP`, seen in `GuestReservation/GetReservationData`).
  `CreateReservation`'s first `ar_Id` key (guest profile) stays "" — that's not the payment AR.
- Reservation Details shows the same `#ARID` read-only (`sdd--readonly`), next to a "GST Number" field.
- `GstReservationPage.createGuest(roomType, lastName, arName)` = `startBookingUpToGuestDetails` → `selectArId` →
  `clickConfirmAndContinue` → `handleConfirmationLetterNo`. Do it without delay: the room hold is ~3 min.

## Booking + check-in (verified 2026-11-17, WEBMI)
- Reuses `RecreateAvailabilityPage.runBookingFlow` (via `ReservationCancelAvailabilityPage`) and
  `InHouseCancelAfterRoomTypeChangePage.checkInGuest`. A missing/full room type switches to the first one with
  availability ("Classic Heritage" on WEBMI); the room assigned at check-in may show another type code (BEAC).
- Check-in Next right after the `…/DC/<id>` page opens answers swal "Please Select atleast 1 guest to checkin." and
  sends no request. `InHouseCancelAfterRoomTypeChangePage.openCheckinPage` now retries Next (up to 3×).
- After check-in the app stays on a confirmation page ("Congratulations, your reservation for … has been checked-in
  successfully") with Open Booking / New Reservation / View Cashiering / Print Registration.

## Reservation → Sections → Billing Details
- Toolbar button `button[aria-label="Sections"]` (its `title` is "Search"!) → `.dropdown-menu.show button.dropdown-item`.
  Items: Activities, Amenities & Membership Details, Bill Routing, **Billing Details**, Interfaces, Limits, Logs, Messages,
  Notes, Notifications, Options, Personal Details, Police & Sponsor Details, Sharers, Task Details, View Other Guest,
  View/Print Documents.
- Dialog: `ngb-modal-window` with `app-reservation-billing-details`; loads POST `GuestReservationSectional/Get_BillingDetails`.
- Fields: `div.col-*` + `label-control > label` + `input-control > input`. Labels: Billing Instructions (textarea),
  Bill To, Address 1 (+ two unlabeled Address2/3), **Country / State / City are plain text inputs** (unlike Group Billing
  Details, where they are ng-selects), `zip` (lowercase), Credit Limit, Tax Exemption Code (`app-smart-dropdown`), Vat No,
  **GST No** (maxlength 20), Cash Only / Scanty Baggage / Express C/O, Non Presentable Folio 1–8, card fields.
- Update (`button[type=submit]`) → POST `GuestReservationSectional/Update_BillingDetails` → swal
  "Details created/updated successfully." The dialog **stays open** after Update; Close it.
- Billing Instructions then show on Cashiering as "Billing Inst".

## View Cashiering → Add Charge
- `.card.hstack` "View Cashiering" → "Validate Password" (once per session) → `…/GC/<reservation id>`.
  Cashiering buttons: Add Charge / Collect Payment / Settlement.
- Add Charge → side panel `ngb-modal-window` "Add Charge" (POST `Cashiering/Posting/GetChargeList`): `input.search` + grid of
  `item-selection-control` tiles (`h6` description, `span ngb-highlight` code, `₹0.00`). Tiles with inline
  `style="color: red"` are allowances/discounts/corrections. Click tile `.main-div` → Next.
- Form: Folio 1–8 (1 preselected), `amount-control[formcontrolname="charge_Rate"] input` (number-only text → type digits),
  Quantity (number, 1), INR, Tax Inclusive toggle, `input-control[formcontrolname="reference"] input`,
  `text-area-control[formcontrolname="remarks"] textarea`, Back / Post / Close.
- Post → POST `Cashiering/Posting/GetPanDetails` then `Cashiering/Posting/UpdateOtherCharges` → swal
  "Details created/updated successfully." → OK closes the panel and reloads `Cashiering/GetFolioSummaryList`.
- Folio Summary: `h5` "Folio Total: <b>…</b>", one `p` per posted description in `app-folio-summary-list`.
- **The first regular tile on WEBMI is ACA2 "Automation Description …" and has NO tax** (it shows as "Other Revenue" in
  Bill Summary). Room charges show Central GST 6 % + State GST 6 %. Pass `charge: '<code>'` to post a taxable code.
