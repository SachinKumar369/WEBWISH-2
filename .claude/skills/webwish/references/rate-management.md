# Rate Management (FOMF_QMFN02)

> Part of the central [webwish](../SKILL.md) skill. Verified 2026-12-07 on BDAR (user CR01, business date 16/11/2026)
> with CDP probes. **Rate Management is a different screen from Rate Manager** (`RateManagerPage.ts`); don't mix them.

## Navigation

Header search `rate` → `#page-topbar` getByText `Rate Management` (exact) → `…/pms/ManagerFunctions/FOMF_QMFN02`.
User rights come from `SysConfig/UserAccess/GetUserRights {"form_id":"QMFN02"}` (ADDNEW, ADVNCCONFIG, COPYRATES,
DELETERATE, DERVRATCONFIG, Edit, …).

## Landing panel

Four fields (label-control + ng-select / flatpickr): **Rate Type**, **Currency** (default `AED Local Currency`),
**Showing Rates From** (default = business date), **Season** (empty until a rate with seasons is chosen).
Buttons `Open` and `Create New Rate`. Open without a rate → swal `Rate Code is Mandatory` (label says "Rate Type").
Dropdown data: `ManagerFunctions/RateManagement/GetDropDownData ""`. ng-select search matches both code and name.
**Inactive rates are not listed** in Rate Type (landing + Filter), so an inactive rate can't be reopened here.

## Create / edit rate (modal "Rate Management")

- Create: `Create New Rate` (landing) or Actions → `New Rate`. Edit: Actions → `Advance Configuration`
  (loads `Get_RateDetails "<code>"`, Rate Code disabled). Both save with `RateManagement/RateCodeNew`.
- Fields: Active, Is fixed occupancy based rate, Rate Code* (maxlength 4), Published Rack Rate, Rate Category*
  (CN/PK/PR/RK on BDAR), Description* (255), Long Description, Market Segment, Cancellation Policy, General Term policy,
  Tax Exempt, Min/Max length of stay, Min/Max Booking Days (digits only, capped at 4 digits), Plan Terms, Maximum Hours,
  Alternate Rate 1–3, toggles (Rates Inclusive of Taxes, Suppress, Applicable for IRS, Allow Override for interfaces,
  Allow override for Users, Reservation Fixed Rate).
- Empty save → inline `.text-danger`: `Rate Code required`, `Rate Category required`, `Description required` (no request).
- Rate Code blur → `CommonMaster/ValidateMastersCode {"code","master_Type":"Rate_Code"}`; existing code (case-insensitive)
  → swal `Code Already Exists` and the field is cleared.
- After a successful create the grid opens on the new rate. Escape does not close the modal; use `Close`.

## Rate grid

`app-data-grid` cells: `.dg-cell[data-row-index=N][data-col-field=rate_single|rate_double|rate_triple|rate_xtra_adult|rate_youth|rate_child]`;
click the cell to get an `input[type=number]` editor. Row checkbox = `data-col-field="__dg_select__"`. Per-row buttons
`button[title="Quad Rates"]` (4/5/6 adults, max FOQUAD=6) and `button[title="Room Rates"]`.
Toolbar: `Save`, `Delete Rate From Selected Dates`, `Actions` (New Rate, Advance Configuration, Copy Rates,
Derived Rate Configuration, Set Up Rate Stop Sell), `button[title=Filter|Refresh|Log|Help]`. Chips show
`Showing rates for : dd/mm/yyyy`, `Rate Type`, `Currency`.

- Load: `RateList_Get {"Rate_code","Fx_code","Date":"yyyy-mm-dd","Season_code"}`.
- Calendar: `.yp-cell[aria-label="Friday, 20 November 2026"]` (`is-disabled` before business date, `is-business`,
  `is-today`, `aria-selected`). `Clear Date Selection`, `Advance Date Selection` (range + weekday checkboxes
  `input[id^="Monday"]`…; no weekday ticked = all days), year arrows `a:has(i.ri-arrow-right-line|left-line)`.
- **Save** → swal "Do you want to copy current rate to all other selected dates?" Yes/No/Cancel →
  `RateRange_Update [rows per room type × date]`. **Yes = shown date + selected dates; No = selected dates only
  (shown date untouched)**, even with no selection. Success `Details created/updated successfully.`
- **Delete** → "Do you want to Delete current rate to all Matching Pattern dates also?" → `RateRange_Delete`.
  Yes = shown date + selected + all dates with the same pattern; No = selected dates only; with no selection it deletes
  the shown date. Success `Data Deleted Successfully.`
- Copy Rates → `RateCodeCopy {"New_rate_code","Rate_code","Add_subtract_none":A|S|N,"Add_sub_value","Per_fix_flag":P|F,"Apply_on_zero_rate"}`
  saves immediately (no confirmation) for the whole rate.
- Derived Rate Configuration (modal title "Base Rate Configuration") → `RateDerived_Update`. Radios have no ids and their
  labels aren't linked: click `input[type=radio][name=cal][value=S|A]` / `[name=Amttype][value=P|A]`, not the label text.
  A derived rate hides Save and shows "Note: You cannot modify derived rate…"; unticking "Is this a derived rate" asks
  "Do You Want To Delink Derived Rate" → `RateDerived_Delink`.
- Stop Sell modal: buttons are icon-only (1st = Add, 2nd = Delete, 3rd = Refresh); `RateStopSell_Get/_Update`,
  `DeleteRateStopSell`. Validations: "Date To is always greater than Date From", "Overlapping Dates not allowed",
  "Please select at least one record from list to delete." A sticky ngb-tooltip ("Add") stays over the grid after the
  add form closes, so JS-click the checkboxes.
- Log → `LogRateRange "<code>"`; entries carry `function_Type` U/D.
- Values ≥ 1,000,000,000 fail with HTTP 400 "Cannot convert a char value to money…(500)"; 99,999,999 saves.

## Defects found 2026-12-07 (BDAR)

1. Min LOS > Max LOS and Min Booking Days > Max Booking Days are saved.
2. Rate Code accepts special characters and spaces (`Q@ #` was created).
3. Description of only spaces → server error with an unfilled placeholder "Mandatory Field - {0}. (481)", and the create modal closes (data lost).
4. The grid accepts negative rates and 3+ decimals (stored as -100, 12.555); a blank cell is saved as 0.
5. Rates ≥ 1e9 → raw SQL error; the Quad Rates input allows 9 digits.
6. The row checkbox is ignored: unticked room types are still saved.
7. The Save/Delete "No" answer does the opposite of the prompt text (copies to / deletes the selected dates).
8. Delete with no date selected deletes the shown date and reports success even when nothing exists.
9. Showing Rates From accepts a past date, and Save then changes rates before the business date (calendar lock bypassed).
10. Copy Rates Subtract > 100% and Derived Discount > 100% are accepted, and every rate becomes 0.
11. A derived rate's grid cells stay editable, and Delete still works on it (despite "cannot modify derived rate").
12. Stop Sell: an empty save creates a 01/01/1900 record with 0 rooms; past dates and 0 rooms are accepted.
13. Log: deletes are shown as Old blank / New values (and can log unsaved grid values); multi-date updates have no Old values; Copy Rates, Derived and Delink are never logged.
14. Help opens a "404 - File or directory not found" page.
15. Inactive rates disappear from Rate Type, so they can't be reactivated from this screen.
16. Minor: the "Thr" label (Thursday) in Advance Date Selection; the stop-sell delete success says "created/updated"; "Rate Code is Mandatory" vs the "Rate Type" label; sticky tooltips cover controls in Derived/Stop Sell.

Test data left on BDAR: rate codes **QZ07** and **Q@ #** (both set inactive; QZ07 has rates in AED and USD for Nov 2026).

## Retest after the patch (2026-12-15, BDAR business date 23/11/2026, CR01)

- **Fixed:** #6. A room type whose row checkbox is unticked is now left out of `RateRange_Update`.
- **Still open:** #1–5, #7–16 (re-verified with the same steps).
- **New:** rates are stored with only ~7 significant digits (32-bit float behaviour): 99,999,999 → 100,000,000;
  12,345,678.99 → 12,345,679; 1,234,567.89 → 1,234,567.9; 999,999.99 → 1,000,000; 16,777,217 → 16,777,216.
  The request carries the exact value; `RateList_Get` and the log return the rounded one.
- **New:** Derived Rate Configuration with base rate **BRBB** fails with HTTP 400 "The MERGE statement attempted to UPDATE or
  DELETE the same row more than once… (500)", for valid values too (Add on 10%). Base BRRO on the same rate works.
- Test data added: rate codes **QR15** and **R@ 1** (both set inactive). QR15 has AED rates for 23–28/11/2026 and 01/10/2026.
- Probe gotcha: another Claude session may already hold CDP port 9333. Check for `chrome.exe --remote-debugging-port=9333`
  before connecting, and use another port (e.g. 9444) or you'll drive someone else's browser.
- `getByRole('button', { name: 'Create New Rate' })` returns 0 after any swal (app-root aria-hidden); use
  `button:has-text("Create New Rate")`.

## Rate Manager screen (FOMF_QMFN28) — verified 2026-12-23 (BDAR, CR03, Playwright MCP)

Separate screen from Rate Management. Header search `rate` → `Rate Manager` → `…/FOMF_QMFN28`.
- Toolbar `button[title=New|Filter|Refresh|Help]`; view toggle `label[for="CRD"]` (card grid) / `label[for="LST"]` (list).
  Careful: the header also has hidden `input[type=radio]#rdshift1..3`; clicking "the second radio" changes the user's SHIFT (`Commons/ChangeShift`).
- Date nav `button[aria-label="Previous dates"|"Next dates"]`, `button:text-is("Today")` (getByRole fails after a swal: aria-hidden).
- Data: `ManagerFunctions/RateManager/GetRateRange {Rate_code,Room_type,Fx_code,Occupancy,Date,Rate_category,…,bestRateInd:"Y"}` →
  `{roomTypeData, rates[]}`; unfiltered = ~10.8 MB, 22–29 s per 10-day page. Filter by Rate Type first (78 KB). Old requests are not
  cancelled: wait for the response before the next click or the grid shows another period.
- Card cell: `button.cgc__cell[aria-label^="Classic Pool King, 25 Nov"]` (aria-label has occ %, best SINGLE rate, pickup). Click → side
  panel "Rate Details": one `.card` per rate code (label = description), inputs `amount-control input` (maxlength 10), `.rate-eye`
  opens Rate Management for that rate (on the business date). Panel buttons Copy Rates (Date From/To flatpickr + weekday boxes, all
  ticked by default) / Save (`RateManager/MultiRateRange_Update`, only changed cards) / Close. Derived rates: inputs disabled.
- List view: rows virtualised (`tr.mg-child-row` labelled by rate DESCRIPTION, expand `button.tg`), cells
  `td.mg-cell[data-r="DMK|ZR3A|rate_single"][data-c="<col>"]`; dblclick → `input.mg-inline`, Enter saves at once
  (`RateManagement/RateRange_Update`). Valid range 0–10,000,000 (tooltip only). Paste (clipboard permission) asks
  "Do you want to apply the copied rates to N cells?". Derived cells `mg-readonly`.
- Filter (`app-rate-manager-filter`): Date, Rate Type, Room Type, Currency (clearable!), Occupancy, Rate Category, Booked Thru (dropdown
  with isChannel + Corporate/TA/… smart dropdowns). `Set Default Filter` → `Commons/Save_UserWiseFilters` (stores the date too);
  loaded by `Commons/Get_UserFilters` only on the first open after login.
- New = same "Rate Management" modal as QMFN02 (`RateManagement/RateCodeNew`).
- Defects 2026-12-23: past dates editable (list + panel); response race; Avg occupancy unweighted; panel closes on SQL error (≥1e9) and
  loses edits; inputs mangle input (-100→100, abc1e5→15); "Pickup: 3%" label; Help 404 + nav to `/null`; legend no colours.
  Bug list: `testcases/BDAR_RM_CR03_Rate-Manager_Rate-Management_Availability-Management_Bug-List_2026-12-23.md`.

## Full run of both screens 2026-12-24 (BDAR, CR02, CDP probes, port 9555)
Bug list: `testcases/BDAR_RM_CR02_Rate-Management_Rate-Manager_Bug-List_2026-12-24.md` (evidence `BDAR_RM_CR02_2026-12-24_evidence/`).
- **New High:** Rate Manager panel Copy Rates stores the **other currency's** rate (USD 100/150 copied into AED although the request
  carries AED 1000/1200/1400); a range that includes the source date overwrites the source too. Rate Management: the calendar
  selection survives Filter → Apply (new date), so Save also overwrites the old selected dates.
- **New Medium:** stale panel overwrites another user's change (whole card sent); Rate Category filter ignored (all ~140 rate codes, incl.
  inactive ones, come back); Room Rates dialog always "No room rates found" (no data call); blank grid cell → raw SQL NULL error naming
  `pmsdb.WISH.prm_rate_code_range` (regression, was saved as 0); "{0}" error now closes the create form again (regression).
- Unfiltered `GetRateRange` = 11.2 MB in ~90–100 s (was 22–29 s). Filter by Rate Type first in every probe.
- Delete → Yes on a past shown date deletes the matching-pattern future dates but not the shown date, and says success.
- Probe notes: CDP state does not survive between `connectOverCDP` runs (helpers must be re-required each run). Grid Save/Delete
  confirm buttons are `.swal2-confirm` (Yes) / `.swal2-deny` (No) / `.swal2-cancel`. Actions menu items are `button[role=menuitem]:visible`
  (the toolbar renders twice). Derived "Is this a derived rate" checkbox id is `Is this a derived rate.true` (click its label).
  Panel Copy Rates save takes 10–40 s. ng-select options in Copy/Derived are best picked by typing into `ng-select input` + Enter.
  Rate Management Help close is a `span.btn-danger` (Escape does nothing). Direct `RateList_Get` reads work with headers captured from
  any app request (`authorization`, `authcode`, `propkey`, …).
- Test data: rate **ZC2A** (inactive). CR02 Rate Manager default filter = Rate Type empty, AED.

## Rate Management retest 2026-12-23 (BDAR, CR03)
- Still open: #1, #2 (code check passes "Z@ 1"), #3 ("{0}", but the modal now stays open), #4 (grid input has `min="0"` yet -50 saved),
  #5, #8, #10, #11, #12, float rounding, BRBB MERGE error.
- New: Derived % is ignored unless "Apply to All Occupancies" (a `span` chip) is clicked: per-occupancy boxes stay 0 and the rate = base.
  Copy Rates allows target = source (ZR3A → ZR3A).
- Test data: rate ZR3A (inactive, delinked).
