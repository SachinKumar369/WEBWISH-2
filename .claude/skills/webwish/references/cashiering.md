# Cashiering: advances, void / split / transfer, settle, checkout, sharer checkout (verified 2026-12-15, WEBMI, CR01)

Business date 02/12/2026 while the system date is 15/12/2026. Postings carry the business date; split rows showed time 05:30.

## Screen
- Guest view → View Cashiering → "Validate Password" (`ngb-modal-window` with `input[type=password]`, button Ok). It was asked
  again later in the same session (after other guests' cashiering), so always race for it.
- `…/FOCN_QFCN37/GC/<account id>`; from the checkout window View Cashiering opens `…/G/<id>` (no way back except browser Back).
- Page ⋮ (`.page-title-box button.dropdown-toggle`): in-house = Add Charge, Adhoc Discount, Collect Payment, Currency Exchange,
  Future Postings, Invoice/Credit Voucher, Open Reservation, Paid Out, Post Refund, Process Checkout, Settlement, Special
  Settlement. Cancelled = Invoice/Credit Voucher, Open Reservation, Post Refund, **Post Retention**. Checked-out = Invoice/Credit
  Voucher, Open Reservation, Special Settlement (empty after a release to AR).
- "View all transactions" (`getByText`, nth = folio index) → Folio Details grid. Tick a row's checkbox → bottom bar:
  Transfer / Void / Split (+ Payment Refund / Voucher Print on payment rows). The card ⋮ is Print / Settle / Transfer / Generate
  Invoice. Right-click only gives the layout menu.
- Add Charge tiles: `item-selection-control`; pick by code with `has: locator('ngb-highlight, span', { hasText: /^\s*CODE\s*$/ })`
  (a `\bCODE\b` regex on the tile fails). Searching "Laundry" lists LAAL (allowance) first.
- Settlement panel tiles are `label[for="<CODE>"]` (CASH, AMEX…), not item-selection-control. Settle pre-fills the balance.

## Flows and results
- **Advance** = Collect Payment → Cash Collection (CACO) on a CONFIRMED reservation (ADVGST = G: advances stay in the guest
  ledger). Advance Credit (ADCR) asks for Card Number + Credit Expiry. Voucher number returned.
- Void: Void Reason textarea → `Cashiering/TransferVoidCharge` (trans_Type VO). Taxes are voided with the charge. The reason is
  written into `reference`.
- Payment Refund (on the payment row) → cash refund CARf, amount pre-filled with the full payment.
- Cancel with a deposit: swal "Deposit Exists. Do you want to Cancel..?" only; `retention_Amount: 0`, no retain/refund choice.
  Then Post Retention (RTDR) / Post Refund from the cancelled cashiering.
- After check-in the advance stays on folio 1 and reduces the due amount (advance applied).
- Split: Bill Split (Amount/Percent, optional target folio) → `Cashiering/BillSplitCharge`. **Defect:** splitting 100 off a 300
  Laundry gave 161.43 / 138.57 ("Split of 300 into 161.43/138.57").
- Transfer: Folio (2–8) → "Rearrangement of Folios succeeded."; Account → Account Id (number) → `Cashiering/MultiTransfer/AccountTransfer`.
  The "Guest ▾ / Group / Non Room Account" search can't return a selection (checkbox, double-click, Close all leave Account Id
  empty); typing the id works. The special-account search lists system accounts (400001 ADVANCE DPST, 400002 …).
- A full advance can be transferred after a partial refund → the source folio goes to +500 debit and its Bill Summary is stale.
- Process Checkout (`…/DO/<id>`): late-checkout box (amount = the guest rate, Post Charge at Night Audit Yes/No, Reference*) →
  Next → `ReservationCheckout/LateCheckout_Postings`. Unbalanced → "Check out Failed. Account not balanced… (8020)". The page's
  Bill Summary does not refresh after the late posting.
- **Late-checkout posting for one sharer also posted RMCH 1,500 on the other in-house sharer** (Rakesh) with the same reference.
- Sharer checkout: Checkout opens Sharer Details; tick guests → Checkout → `GuestCheckout` (shr_Co_Ind_1 = Y for the ticked
  sharer). Checking out all sharers this way posts no room charge, and afterwards the sharer shows Guest Rate 0.00.
  The remaining sharer keeps its split rate (1,500 of a 3,000 room) with no prompt.
- Special Settlement: Ar Id (ng-select), Update Hold Bill checkbox → Hold Bill / Release Bill / Transfer Bill radios
  (`rdHoldBill`, `rdReleaseBill`, `rdBill`) + reason textarea (needed for Hold). POST `Cashiering/SpecialSettlement/UpdateSpecialSettlement`.
  A held bill lets the guest check out with a balance. Release after checkout needs an Ar Id (8010). **Transfer Bill + Update
  sends nothing** (no request, no message). Release re-sends the old hold reason.
- Tax: Laundry LACH 300 → SC 5 % 15 + CGST/SGST 9 % 28.35 each; its allowance LAAL only reverses 2 % + 2 % (−6/−6).
- Every grid layout save hits 400 `Settings/Update_GridSettings` "Invalid object name 'prm_grid_settings'" (harmless).

## BDAR in-house population (verified 2026-12-21, CR01)
- Guest Management → remove the Quick Search chip → legend **Inhouse** shows **Total: 300** in-house guests on BDAR (Demo Hotel).
  They look like copied production data: long stays (arrivals from 2021, departures to 2028), corporate / government accounts,
  balances from −23,566 to +14,250. Checking them all out means early departures plus cash settlements on shared QC data:
  confirm with the repo owner before any mass check-out.
- **Bulk check-out path (verified 2026-12-21, BDAR, CR01):** each Guest Management row has action icons `[title="Open"]`,
  `"Check In"`, `"Check Out"`, `"View Guest"`. JS-click `[title="Check Out"]` → straight to `…/DO/<guest id>` (no Cashiering,
  no Validate Password). Then Reference → Next → Checkout → swal "Guest Checked out." → back on the grid.
- On BDAR the Settlement tiles are upper-case codes (`label[for="CASH"]` "CASH", ACAR, AMEX, CCDN, CRRC, DINR, JCBC…), so an
  `h6` "Cash" match fails. The settlement Amount pre-fills only the **selected folio's** balance: a guest with Due 50 had
  folio 1 = 0.00 and the 50 on folio 6. Folio radios are `label[for="folioaddchrgButton<n>"]` (1–8); step through them and
  settle each non-zero folio, then Checkout again (it keeps answering "Account not balanced" until every folio is 0).
- Guests of one multi-room booking (same conf no) checked out with no settlement after the first room's folio was settled.
- **Credit balance at check-out (verified 2026-12-21, BDAR):** when Due Amount is negative (e.g. a deposit / VISA payment larger
  than the charges), the check-out page shows **Add Charge** instead of Settlement and Checkout answers "not balanced". Add Charge
  lists only revenue codes. The refund path is View Cashiering (`…/FOCN_QFCN37/G/<id>`, no password asked here) → ⋮ → **Post
  Refund** → tiles CAFU CASH REFUND, CAPO CASH PAIDOUT, CCxx card corrections, OLDR → Next → Folio radios
  (`folioaddchrgButton<n>`), Amount (`charge_Rate`, **not pre-filled**, 0.00), Quantity, Reference*, Remarks → Post. Folio
  balances are on the Cashiering page as "Folio No <n> … Balance: <amount>". Refunds pay money out: get explicit approval first.
- **Bulk run result (2026-12-21, BDAR, CR01):** 280 of ~300 in-house guests checked out via the row Check Out path (~25 s each,
  ~1.8 M AED settled in cash). Left in house: 11 credit-balance guests (refund not approved), 10 sharer rooms refused with
  "Sum of guest rates is not equal to manual room rate", and 1 sharer guest (107116261116) whose Checkout opens a Sharer Details
  dialog saying "No sharers found" with only Link / Save / Close (no Checkout button), so it can't be checked out from there.

## BDAR retest (verified 2026-12-22, CR01)
- Collect Payment tiles on BDAR: CACO cash, ACAR, CCAX… (pick with `item-selection-control` + exact code), voucher prompt
  "Do you want to Print Voucher" (answer No). Payment Refund tiles CAFU / CAPO, amount pre-filled with the payment.
- Cancelled cashiering ⋮ = Open Reservation / Post Refund / Post Retention (Post Refund amount not pre-filled).
- Process Checkout late box radios `label[for="Yes<guestId>"|"No<guestId>"]`; View Cashiering / Special Settlement /
  Settlement / Checkout buttons appear only after Next. Cashiering opened from there is `…/G/<id>`; use browser Back.
- Special Settlement: tick `label[for^="Update Hold Bill"]` to reveal Hold / Release (in-house) or Hold / Release / Transfer
  Bill (checked out). Release after checkout needs an Ar Id (8010). **Transfer Bill works on BDAR**: Update opens a
  "Transfer Bill" panel (Account Id + Guest ▾) → Save → `SpecialSettlement/UpdateTransferBill`. After a release to AR the ⋮
  menu has only Open Reservation.
- Split by Amount 100 of a 300 LDLG → 139.05 / 160.95 (taken from the pre-tax 239.05). Late check-out for one sharer
  posted the room charge on the other sharer too. Full advance transferable after a partial refund.

## BDAR 2nd retest (verified 2026-12-26, CR01, business date 25/11/2026)
- A charge posted by the night audit (previous date) offers **Revenue Correction** instead of Void in the bottom bar.
- A split part can't be split again: "Cannot Split already Split transaction. (8213)". Split by Amount still uses the pre-tax amount.
- Night-audit room posting for sharers with divided rates is correct (each sharer's folio gets its own guest rate).
- Late-checkout duplicate on the other sharer (B7) **not reproduced** (room 104, 125/125). The late box amount is read-only
  (`readonly-field` "Room Charge amount to be posted") and showed 0.00 for a sharer whose rate was set by a transfer (N4).
- Hold Bill works on the checkout page (Special Settlement); a held credit balance (−75) also lets the guest check out.
  Transfer Bill panel: one Account Id input + Save → `SpecialSettlement/UpdateTransferBill` {guestFrom, guestTo}.
