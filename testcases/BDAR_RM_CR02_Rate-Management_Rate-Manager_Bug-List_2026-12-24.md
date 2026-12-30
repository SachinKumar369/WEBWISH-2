# WebWish QC2 – Rate Management and Rate Manager: bug list (BDAR, user CR02, tested 24/12/2026)

**Scope:** two screens on property **BDAR**:
- **Rate Management** (`pms/ManagerFunctions/FOMF_QMFN02`): create / edit rate (Create New Rate, Advance Configuration), rate grid (Save Yes/No, Delete, value limits), calendar + Advance Date Selection, Filter (date, currency), Quad Rates, Room Rates, Copy Rates, Derived Rate Configuration + Delink, Set Up Rate Stop Sell, Log, Help.
- **Rate Manager** (`FOMF_QMFN28`): card view, Rate Details panel (edit, Copy Rates, eye icon), list view (inline edit, paste, expand / collapse), Filter (Rate Type, Room Type, Currency, Occupancy, Rate Category, Set Default Filter), date navigation, legend, New, Help, two users editing the same rate.

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR02**, property **BDAR** (auto-selected), business date **24/11/2026**, shift 1.
- Open a screen: header search → type `rate` → **Rate Management** or **Rate Manager**.
- Test rate created for this run: **ZC2A** "CR02 RM test rate", category PR (now **inactive**). Use any test rate of your own; don't run these steps on a live rate.
- Screenshots: `BDAR_RM_CR02_2026-12-24_evidence/` (`RMGT_*` = Rate Management, `RMGR_*` = Rate Manager).
- "Status" compares with the earlier runs (2026-12-07, 2026-12-15 and the CR03 run of 2026-12-23).

| # | Screen | Bug | Severity | Status |
|---|---|---|---|---|
| RMGR-01 | Rate Manager | Rate Details → **Copy Rates copies the rate of another currency** (USD) into AED, and overwrites the source date too | **High** | New |
| RMGR-02 | Rate Manager | Rates can be changed on dates **before the business date** (panel and list view) | High | Open |
| RMGT-01 | Rate Mgmt | Rates can be changed on **past dates** (Showing Rates From in the past → Save); Copy Rates and Derived also rewrite past dates | High | Open |
| RMGT-02 | Rate Mgmt | The calendar date selection **survives a Filter / date change**, so the next Save silently overwrites those dates with another day's rates | High | New |
| RMGT-03 | Rate Mgmt | Save → answer **No**: rates are still copied to the selected dates, and the change on the date shown is **silently dropped** | High | Open |
| RMGR-03 | Rate Manager | A Rate Details panel left open **overwrites another user's change** (no concurrency check) and cuts an untouched 12.555 to 12.55 | Medium | New |
| RMGR-04 | Rate Manager | Opening with no Rate Type filter downloads **11.2 MB in ~90–100 s** (was 22–29 s) | Medium | Open (worse) |
| RMGR-05 | Rate Manager | **Rate Category** filter is ignored: "Rack" still shows Promotions rates (all ~140 rate codes, incl. inactive ones) | Medium | New |
| RMGR-06 | Rate Manager | Panel: 1,000,000,000 or more → raw SQL error, panel **closes and every typed value is lost** | Medium | Open |
| RMGR-07 | Rate Manager | Panel inputs silently change what is typed (-100 → 100, abc1e5 → 15, 0.001 → 0) | Medium | Open |
| RMGR-08 | Rate Manager | "Avg occupancy" is a plain average of the 160 cell % (not weighted by rooms) | Medium | Open |
| RMGT-04 | Rate Mgmt | A **blank grid cell** (or letters) → raw SQL error "Cannot insert the value NULL into column 'rate_youth', table 'pmsdb.WISH.prm_rate_code_range'" | Medium | **Regression** (was saved as 0) |
| RMGT-05 | Rate Mgmt | Negative rate (-50), 4 decimals (12.3456), 0.001 and "1e3" are saved from the grid | Medium | Open |
| RMGT-06 | Rate Mgmt | 1,000,000,000 or more (grid and Quad Rates) → raw "Cannot convert a char value to money" error | Medium | Open |
| RMGT-07 | Rate Mgmt / Rate Manager | Rates are stored with only ~7 significant digits (99,999,999 → 100,000,000) | Medium | Open |
| RMGT-08 | Rate Mgmt | Delete → Yes removes the matching-pattern dates but **not the date shown** (past date), and always says "Data Deleted Successfully." | Medium | Open (new detail) |
| RMGT-09 | Rate Mgmt / New Rate | Min LOS > Max LOS and Min Booking Days > Max Booking Days are saved | Medium | Open |
| RMGT-10 | Rate Mgmt / New Rate | Description or Rate Code of only spaces → "Mandatory Field - {0}. (481)" and the **form closes, all data lost** | Medium | **Regression** (stayed open on 23/12) |
| RMGT-11 | Rate Mgmt / New Rate | Clearing Min/Max LOS or Booking Days puts "0" back, so typing 3 gives **30**; Maximum Hours "abc-1.5" becomes 1.50 | Medium | Open |
| RMGT-12 | Rate Mgmt | Copy Rates onto **itself** with Subtract 150% is accepted, without confirmation: every rate becomes 0 (incl. past dates) | Medium | Open |
| RMGT-13 | Rate Mgmt | Derived rate: the % is ignored unless "Apply to All Occupancies" is clicked; Discount 150% is accepted (all rates 0) | Medium | Open |
| RMGT-14 | Rate Mgmt | Derived Rate Configuration with base **BRBB** → raw SQL "MERGE statement…" error | Medium | Open |
| RMGT-15 | Rate Mgmt | Derived rate: cells stay editable and **Delete works**, leaving the derived rate at 0, out of step with its base | Medium | Open (Delete confirmed destructive) |
| RMGT-16 | Rate Mgmt | **Room Rates** dialog always shows "No room rates found", with no way to add one (no data request at all) | Medium | New |
| RMGT-17 | Rate Mgmt | Stop Sell: empty Save creates a 01/01/1900 record; past dates accepted; -3 saved as 3; "abc" saved as 0 rooms | Low | Open (new details) |
| RMGT-18 | Rate Mgmt | Log: Old values blank, Delete logs an unsaved grid value, decimals rounded, Copy / Derived / Delink not logged | Low | Open |
| RMGR-09 | Rate Manager | Occupancy filter offers RATE7/RATE8 (no input exists for them) and RATE8 shows the Single rate | Low | New |
| RMGR-10 | Rate Manager | Currency can be cleared in the Filter: rates show with no currency | Low | Open |
| RMGR-11 | Rate Manager | List view: invalid value rejected with a hover tooltip only; a paste with one invalid value is **ignored without a message** | Low | Open |
| RMGR-12 | Rate Manager | Different limits / decimals in card panel (999,999,999; 2 decimals) vs. list view (10,000,000; 3 decimals) | Low | Open |
| RMGR-13 | Rate Manager | "No room types available" is shown while the grid is still loading | Low | Open |
| RMGR-14 | Rate Manager | Rate Details shows "Pickup: 3%" although the pick-up is 3 rooms | Low | Open |
| RMGR-15 | Rate Manager | Eye icon opens the rate on the business date (not the clicked date) and shifts the page 129 px | Low | Open |
| RMGR-16 | Rate Manager | Occupancy legend has no colours and clicking it does nothing | Low | Open |
| RMGR-17 | Both | Help: Rate Management shows an empty window; Rate Manager shows "404"; both load `/Webwish_APP/null` | Low | Open |
| RMGT-19 | Rate Mgmt / New Rate | Rate Code check accepts "Z@ 2", "C'2" and two spaces | Low | Open |
| RMGT-20 | Rate Mgmt | Advance Date Selection with a past range says "Date is Mandatory" | Low | Open |
| RMGT-21 | Both | Minor UI: Close with unsaved data gives no warning; sticky tooltip covers the Derived "Rate Code" dropdown; "Thr" label; currency sent as `"AED "` (trailing space) | Low | Open |

What works correctly is listed at the end.

---

## High

### RMGR-01 Rate Details → Copy Rates copies the rate of another currency
Preconditions: the test rate has **different** rates in AED and USD on the same date. Here ZC2A, Classic Pool King, 24/11/2026: **AED 1000 / 1200 / 1400**, **USD 100 / 150 / 0** (set in Rate Management with Filter → Currency USD).
1. Rate Manager → Filter → Rate Type **ZC2A**, Currency **AED** → Apply (card view).
2. Click **Classic Pool King / 24 Nov**. The panel shows the AED values 1000 / 1200 / 1400.
3. **Copy Rates** → Date From `05/12/2026`, Date To `06/12/2026`, all days ticked → **Save** (it takes 10–40 s) → "Details created/updated successfully."
4. Click Classic Pool King / 5 Dec (or read the rate in Rate Management, AED, 05/12/2026).
- **Expected:** AED 1000 / 1200 / 1400 on 5 and 6 Dec.
- **Actual:** AED **100 / 150 / 0**, which are the **USD** values. The request (`RateManager/MultiRateRange_Update`) carries `fx_code "AED "` and 1000 / 1200 / 1400, so the server copies from the wrong currency row. Reproduced 3 times (5–6 Dec, 7 Dec, 8 Dec).
- When the Copy range includes the source date itself (Date From = Date To = 24/11/2026), the source AED rate is overwritten with the USD values (this is how 24/11 first showed AED 100.00 in the grid). Any property that keeps rates in more than one currency gets wrong prices without noticing.

### RMGR-02 Rates can be changed on dates before the business date
**Card view:**
1. Rate Manager → Filter → Rate Type ZC2A → Apply → **‹ (Previous dates)**: the grid shows 14 Nov – 23 Nov.
2. Click **Classic Pool King / 15 Nov** → in the ZC2A card type Single `222` → **Save**.

**List view:**
1. Same filter → list-view icon → ‹ → expand "CR02 RM test rate" under Classic Pool King → double-click **Single / 14 Nov** → `111` → Enter.
- **Expected:** past dates are read-only.
- **Actual:** both answer "Details created/updated successfully." and the cells show AED 222.00 / 111.00 (`RMGR_past_panel_save.png`, `RMGR_list_past_edit.png`).

### RMGT-01 Rates can be changed on past dates in Rate Management
1. Rate Management → Rate Type ZC2A → Open (24/11/2026).
2. Toolbar **Filter** → Showing Rates From `20/11/2026` → Apply. The chip shows "Showing rates for : 20/11/2026"; the cells are editable.
3. Click Classic Pool King **Single** → `777` → Enter → **Save** → "Do you want to copy current rate…?" → **Yes**.
- **Expected:** refused ("Before business date"; the calendar itself greys these dates out).
- **Actual:** "Details created/updated successfully." `RateRange_Update` contains `"Date":"2026-11-20"` and the rate is stored (`RMGT_past_date_saved.png`).
- The same past date is also rewritten by **Copy Rates** (RMGT-12: 777 → 0) and by **Derived Rate Configuration** (20/11 became 878.50 from base BRRO).

### RMGT-02 The calendar selection survives a Filter / date change, so Save overwrites dates the user can't see
1. Rate Management → ZC2A → Open (24/11/2026). In the calendar click **25 Nov** and **26 Nov** (selected). Change a rate, Save → No (rates for 25–26 Nov are saved, e.g. Single 600).
2. Toolbar **Filter** → Showing Rates From `20/11/2026` → Apply. The grid now shows 20/11. Nothing on the screen says that 25 and 26 Nov are still selected (they're far down in the calendar).
3. Change Single to `777` → **Save** → **Yes**.
- **Expected:** a new date opens with no selection (or the selection is shown in the chips and confirmed).
- **Actual:** the request contains 2026-11-20 **and 2026-11-25, 2026-11-26**. 25–26 Nov are overwritten with the 20/11 rates (Classic Pool King 600 → 777; Classic Pool Twin Single 100,000,000 → 0). Silent data loss (`RMGT_selection_kept_after_filter.png`).

### RMGT-03 Save → "No": rates are still copied to the selected dates, and the change on the date shown is lost
1. Rate Management → ZC2A → Open (24/11/2026). Classic Pool King Single = 500.
2. Select **25 Nov** and **26 Nov** in the calendar.
3. Change Classic Pool King Single to `600` → **Save** → "Do you want to copy current rate to all other selected dates?" → **No**.
- **Expected:** "No" = save only the date shown (24/11 = 600) and don't touch 25–26 Nov.
- **Actual:** "Details created/updated successfully." The request contains only **2026-11-25 and 2026-11-26** (600 is copied there), and **24/11 stays 500** although the grid showed 600 before Save. The user's answer is reversed, and the edit on the visible date is dropped without a message.

---

## Medium

### RMGR-03 A stale Rate Details panel overwrites another user's change
1. User A: Rate Manager → ZC2A → click **Classic Pool King / 26 Nov**. The panel shows Single 1000, Double 12.55 (stored 12.555), Triple 1400. Leave it open.
2. User B (another session, or Rate Management / list view): change **Double** of the same rate, room type and date to `1250` → saved.
3. User A: change only **Single** to `1050` → **Save** → "Details created/updated successfully."
- **Expected:** "The rate was changed by another user, reload", or only Single is written.
- **Actual:** the panel sends the whole card (`rate_double:"12.55"`), so User B's **1250 is overwritten with 12.55**. The untouched 12.555 is also cut to 12.55. (User B's save was simulated with a direct `MultiRateRange_Update` call in the same CR02 session.)

### RMGR-04 Opening Rate Manager without a Rate Type filter takes ~90–100 s
1. Log in → Rate Manager (no default Rate Type), or Filter → clear Rate Type → Apply.
- **Actual:** `RateManager/GetRateRange` returns **11.2 MB** and the grid appears after **~90–100 s** (measured 100 s from opening the screen, 24/12 14:13). On 23/12 the same call took 22–29 s. During this time the page shows "No room types available" (RMGR-13). With Rate Type ZC2A the call takes 0.5 s (79 KB).
- **Expected:** a few seconds per 10-day page (paging by rate code, or load the detail rates only for the panel).

### RMGR-05 The Rate Category filter is ignored
1. Rate Manager → Filter → Rate Type **ZC2A** (category **PR Promotions**), Rate Category **RK Rack** → Apply.
- **Expected:** no ZC2A data (it isn't a Rack rate).
- **Actual:** the grid still shows ZC2A's rates (AED 1,000.00); the request sends `"Rate_category":"RK"` but the response ignores it.
2. Clear Rate Type, keep Rate Category **RK**, Room Type DMK → Apply → click Classic Pool King / 25 Nov.
- **Actual:** the Rate Details panel lists **all ~140 rate codes** (BARBB, OTARO, CR02 RM test rate (PR), Iftar Package …), including **inactive** rates such as "CR03 RM test rate" (ZR3A) and "QA retest QR15", which Rate Management no longer lists.

### RMGR-06 Rate Details panel: 1,000,000,000 or more → raw SQL error, panel closes, edits lost
1. Rate Manager → ZC2A → click **Classic Pool King / 25 Nov**.
2. Type Single `-100`, Double `abc1e5`, Triple `12.555`, Extra `0.001`, Youth `1,000.5`, Child `99999999999` (the field keeps 999999999.00) → **Save**.
- **Actual:** "Cannot convert a char value to money. The char value has incorrect syntax. (500)". After OK the **panel closes** and all six values must be typed again (`RMGR_panel_sql_error.png`).
- **Expected:** a limit message before saving, and the panel stays open.

### RMGR-07 Panel inputs silently change what is typed
Same panel as RMGR-06, type and press Tab:

| Typed | Field shows / sent |
|---|---|
| `-100` | 100.00 (sign dropped) |
| `abc1e5` | 15.00 |
| `12.555` | 12.55 (truncated) |
| `0.001` | 0.00 |
| `1,000.5` | 1000.50 |
| `99999999999` | 999999999.00 |

Quad Rates in Rate Management behaves the same (`-200` → 200.00, `abc1.5` → 1.50, `9999999999` → 999999999.00).
- **Expected:** reject invalid input with a message instead of turning it into another number.

### RMGR-08 "Avg occupancy" is a plain average of the cell percentages
1. Rate Manager, 24 Nov – 3 Dec, no filter.
- **Actual:** "Avg occupancy **11.37%**" = the simple average of all 160 cell percentages (calculated from the cells: 11.37). Each room type counts equally, including Business King / Business Twin that have no rooms (always 0%). The header keeps showing 11.37% whatever Rate Type / Room Type filter is applied.
- **Expected:** occupancy weighted by rooms (booked ÷ saleable), as in the Availability widget.

### RMGT-04 A blank grid cell gives a raw SQL NULL error (regression)
1. Rate Management → ZC2A → Open. Click Classic Pool King **Youth** → delete the value (empty) → Enter. (Typing `abc` in **Child** gives the same empty cell.)
2. **Save** → **Yes**.
- **Expected:** an empty cell is saved as 0 (as on 2026-12-07) or "Rate is mandatory".
- **Actual:** "**Cannot insert the value NULL into column 'rate_youth', table 'pmsdb.WISH.prm_rate_code_range'; column does not allow nulls. INSERT fails. (500)**". The request has `Rate_youth:null`. The message also reveals the database and table name (`RMGT_blank_cell_null_sql_error.png`).

### RMGT-05 Negative rate, 4 decimals, 0.001 and "1e3" are saved from the grid
1. Rate Management → ZC2A → Open (24/11/2026).
2. Classic Pool King: Single `500`, Double `-50`, Triple `12.3456`, Extra `1e3`; Classic Pool Twin Triple `0.001` → Save → Yes.
- **Actual:** stored as **-50**, **12.3456**, **1000** and **0.001** (`RateList_Get`). The editor input has `min="0"`, which isn't enforced; the grid shows 12.346 (3 decimals) for a 4-decimal value.
- **Expected:** "Rate cannot be negative"; 2 decimals.

### RMGT-06 1,000,000,000 or more gives a raw SQL error (grid and Quad Rates)
1. Rate Management → ZC2A → Classic Pool Twin Double `1000000000` → Save → Yes.
2. Or Classic Pool King → **Quad Rates** icon → 5 Adults `9999999999` (kept as 999,999,999.00) → Apply → Save → Yes.
- **Actual:** "Cannot convert a char value to money. The char value has incorrect syntax. (500)" (`RMGT_quad_sql_error.png`).
- **Expected:** a clear maximum ("Rate cannot exceed …") before saving.

### RMGT-07 Rates are stored with only ~7 significant digits
1. Rate Management → ZC2A → Classic Pool Twin Single `99999999`, Double `16777217` → Save → Yes → Refresh.
- **Actual:** **100,000,000** and **16,777,216**. The request has the exact values; `RateList_Get` returns the rounded ones (32-bit float behaviour). Same in Rate Manager.

### RMGT-08 Delete → Yes removes the matching-pattern dates but not the date shown, and always reports success
Preconditions: 20/11 (past), 25/11 and 26/11 have the same rates (from RMGT-02).
1. Rate Management → Filter → Showing Rates From `20/11/2026` → Apply → **Clear Date Selection**.
2. **Delete Rate From Selected Dates** → "Do you want to Delete current rate to all Matching Pattern dates also?" → **Yes** → "Data Deleted Successfully."
3. Click Delete again → Yes → "Data Deleted Successfully." again.
- **Actual:** 25 and 26 Nov are deleted (now 0), but **20/11, the date shown, still has its rate (777)**, both times. The Log records only the 25–26 Nov delete. The button says "Selected Dates" while no date is selected, and the success message comes even when nothing was deleted.
- **Expected:** either delete the date shown (as it was saved there, see RMGT-01) or refuse past dates with a message, and never "success" for nothing.

### RMGT-09 Min LOS > Max LOS and Min Booking Days > Max Booking Days are saved
1. Rate Management → **Create New Rate** → Rate Code `ZC2A`, Rate Category **Promotions**, Description `CR02 RM test rate`.
2. Min length of stay `5`, Max length of stay `2`, Min Booking Days `9`, Max Booking Days `3` → **Save**.
- **Actual:** "Details created/updated successfully." Actions → Advance Configuration shows 5 / 2 / 9 / 3.
- **Expected:** "Min cannot be greater than Max". (Rate Manager → **New** opens the same form.)

### RMGT-10 Description or Rate Code of only spaces gives "{0}", and the form closes (data lost)
1. Rate Management → Create New Rate → Rate Code `ZQ1` (or two spaces), Rate Category any, Description = three spaces (or any valid text when the code is spaces) → Save.
- **Actual:** "Error **Mandatory Field - {0}. (481)**" (placeholder not filled). After OK the **whole form closes**, so everything typed is lost (`RMGT_desc_spaces_placeholder.png`). On 23/12 the form stayed open, so this is a regression.
- **Expected:** trim the input and show the inline "Description required" / "Rate Code required" messages, keeping the form open.

### RMGT-11 Clearing LOS / Booking Days puts "0" back, so typing 3 gives "30"
1. Rate Management → ZC2A → Actions → **Advance Configuration** → click **Min length of stay** → select all → Backspace → Tab: the field shows **0** again.
2. Click into the field before the 0 and type `3`.
- **Actual:** **30** (same for Max LOS and Min/Max Booking Days).
- Also: Maximum Hours typed as `abc-1.5` becomes **1.50** without a message.
- **Expected:** an empty field stays empty or the 0 is replaced; invalid characters are refused with a message.

### RMGT-12 Copy Rates onto itself with Subtract 150% is accepted
1. Rate Management → ZC2A → Actions → **Copy Rates** → Rate Type* `ZC2A` (the same rate) → **Subtract**, **Percentage**, value `150` → **Apply**.
- **Actual:** "Details created/updated successfully." immediately (no confirmation): `RateCodeCopy {"New_rate_code":"ZC2A","Rate_code":"ZC2A","Add_subtract_none":"S","Add_sub_value":"150.00"}`. Every ZC2A rate on every date, **past dates included** (20/11: 777 → 0), becomes **0** (`RMGT_copy_self_150.png`).
- **Expected:** target ≠ source, Subtract ≤ 100%, and a confirmation for a whole-rate overwrite.

### RMGT-13 Derived rate: % ignored without "Apply to All Occupancies"; 150% Discount accepted
1. Rate Management → ZC2A → Actions → **Derived Rate Configuration** → **Discount**, **Percent**, value `10`, Rate Code **BRRO**. Leave the occupancy boxes at 0.00 (don't click "Apply to All Occupancies") → **Save**.
- **Actual:** "Details created/updated successfully." and ZC2A = BRRO exactly: Classic Pool King **753 / 753** (expected 677.70). The request has `Add_sub_value:"10.00"` but `Rate_single…Rate_6:"0.00"` (and `Rate_7..9:"10.00"` left over from an earlier click), so nothing is discounted and nothing warns.
2. Same dialog → value `150` → click **Apply to All Occupancies** → Save.
- **Actual:** accepted; every ZC2A rate becomes **0** on all dates.
- **Expected:** the % is applied (or Save refused until occupancies are set); Discount ≤ 100%.

### RMGT-14 Derived Rate Configuration with base BRBB fails with a raw SQL error
1. Rate Management → ZC2A → Actions → Derived Rate Configuration → **Add on**, **Percent**, `10`, Rate Code **BRBB** → Apply to All Occupancies → Save.
- **Actual:** "The MERGE statement attempted to UPDATE or DELETE the same row more than once… (500)" (`RMGT_derived_BRBB_merge.png`). Base BRRO works. Open since 2026-12-15.

### RMGT-15 Derived rate: cells stay editable and Delete works
1. Make ZC2A derived from BRRO (RMGT-13). The page shows the DR badge and "Note: You cannot modify derived rate it will be changed as per base rate." Save is hidden.
2. Double-click Classic Pool King Single → `555` → Enter: the cell shows 555 (`RMGT_derived_editable.png`).
3. **Delete Rate From Selected Dates** (still visible) → No → "Data Deleted Successfully."
- **Actual:** ZC2A's 24/11 rates are **deleted (all room types 0)** although the base BRRO still has 753, so the derived rate is out of step with its base. The Log then shows the unsaved 555 as the deleted value (RMGT-18).
- **Expected:** read-only cells and no Delete for a derived rate (Rate Manager locks derived rates correctly).

### RMGT-16 Room Rates dialog is empty and offers no way to add a rate
1. Rate Management → ZC2A → Open → Classic Pool King row → **Room Rates** icon (second icon at the right).
- **Actual:** "Room Rates – Rate Code : ZC2A Room Type : Classic Pool King" with columns Room Number … 6 Adults and "**No room rates found**"; only Apply and Close. No room list is loaded (no data request is sent at all, only `Get_GridSettings`), so room-level rates can't be entered (`RMGT_room_rates_empty.png`).
- **Expected:** the rooms of the type are listed so a room rate can be set, or the icon is hidden.

---

## Low

### RMGT-17 Stop Sell accepts empty, past, negative and non-numeric values
Rate Management → ZC2A → Actions → **Set Up Rate Stop Sell** → first icon (Add):

| Start / End | Rooms Sold typed | Result |
|---|---|---|
| empty / empty | empty | saved as **01/01/1900 – 01/01/1900, 0** (`RMGT_stopsell_1900.png`) |
| 10/11/2026 – 12/11/2026 (past) | 5 | saved |
| 01/12/2026 – 03/12/2026 | `-3` | field shows 3, saved as 3 |
| 04/12/2026 – 06/12/2026 | `abc` | field shows 0, saved as **0** rooms |

- **Expected:** dates and a positive number are mandatory; past dates refused. (To < From and overlapping dates are correctly refused.) All test records were deleted afterwards; the delete success message says "Details created/updated successfully."

### RMGT-18 Log is incomplete and misleading
1. Do the steps of RMGT-03, RMGT-02, RMGT-08, RMGT-12, RMGT-13 and a Delink, then toolbar **Log**.
- **Actual:**
  - Every update shows **Old = blank**, even when the date had a rate (25/11 600 → 777 is logged as "" → 777).
  - The Delete in RMGT-15 is logged with New = **555**, a value that was never saved.
  - 12.3456 is shown as **12.35**.
  - **Copy Rates, Derived Rate Configuration and Delink are not logged at all**, although they changed every date of the rate.
  - The RMGT-08 delete of 20/11 that did nothing is not logged, but the screen said "deleted".

### RMGR-09 Occupancy filter offers RATE7 / RATE8, and RATE8 shows the Single rate
1. Rate Manager → Filter → Occupancy list: SINGLE … RATE6, **RATE7, RATE8**. The panel has inputs only up to 6 Adults (property maximum 6).
2. Rate Type ZC2A, Room Type DMK, Occupancy **RATE8** → Apply.
- **Actual:** the cells show AED **1,000.00** (the Single rate), while ZC2A's rate 8 is 0. Occupancy TRIPLE correctly shows 1,400.00.

### RMGR-10 Currency can be cleared in the Filter
1. Rate Manager → Filter → Currency × → Apply.
- **Actual:** accepted (`"Fx_code":""`), the Currency chip disappears, and cells read "Rate  1,000.00" with no currency. **Expected:** Currency is mandatory.

### RMGR-11 List view: invalid values are rejected silently
1. Rate Manager → list view → expand CR02 RM test rate → double-click Single / 25 Nov → `-250` → Enter: the editor turns red and stays open; the only message is a hover tooltip "Enter a valid number (0 – 10,000,000)." (`RMGR_list_negative_tooltip.png`). Same for `10000001`.
2. Copy `70<TAB>-5<TAB>80` (or `-100<TAB>abc<TAB>20000000`), click Child / 28 Nov, Ctrl+V.
- **Actual:** nothing happens and nothing is said: the two valid values are not pasted either. (A valid paste `50<TAB>60` asks "Do you want to apply the copied rates to 2 cells?" and works.)

### RMGR-12 Different limits and decimals in the card panel and the list view
- Card panel: up to 999,999,999 can be typed (then SQL error, RMGR-06); decimals cut to 2 (12.555 → 12.55).
- List view: maximum 10,000,000; `12.555` is **stored with 3 decimals** (Double / 26 Nov).
- **Expected:** one rule in both views (and in Rate Management, which allows 4 decimals and negatives).

### RMGR-13 "No room types available" while the grid is loading
1. Rate Manager with no Rate Type filter. For the first ~5 s the page reads "**No room types available**", then "Please wait" until the 90–100 s load ends (RMGR-04). **Expected:** a loading state only.

### RMGR-14 Rate Details shows "Pickup: 3%"
1. Rate Manager → click Classic Pool King / 24 Nov (grid shows "↑ +3").
- **Actual:** panel header "Occ: 7.78% **Pickup: 3%**". The pick-up is 3 rooms, not 3%.

### RMGR-15 Eye icon opens the rate on the business date and shifts the page
1. Rate Manager → ZC2A → click Classic Pool King / **28 Nov** → eye icon on the ZC2A card.
- **Actual:** Rate Management opens on **24/11/2026** (business date), not 28/11. The page is scrolled 129 px (`window.scrollY = 129`): a band appears above the header (`RMGR_eye_business_date.png`). Browser Back then lands on a broken mix of the two screens; reopen Rate Manager from the header search.

### RMGR-16 Occupancy legend has no colours and does nothing
1. Rate Manager → legend "0-30% / 31-60% / 61-85% / 86-100%".
- **Actual:** the legend badges show "-" with a transparent background, every cell is white (e.g. Classic Pool Twin 88.2% carries `h3-legend` but is `rgb(255,255,255)`), and clicking a legend item (styled "legend-clickable") changes nothing.

### RMGR-17 Help is broken on both screens
1. Rate Management → toolbar **?** (Help): an **empty** white window opens; the page loads `https://qc2.prologicfirst.in/Webwish_APP/null` (`RMGT_help_blank.png`).
2. Rate Manager → **Help**: the window shows "404" (`/assets/help_templates/Help_Default.html`) and also loads `/Webwish_APP/null` (`RMGR_help_404.png`). Escape doesn't close it; only the red × does.

### RMGT-19 Rate Code check accepts special characters and spaces
1. Create New Rate → Rate Code `Z@ 2`, `C'2` or two spaces → Tab.
- **Actual:** `ValidateMastersCode` answers success; no message. (Two spaces then fail on Save with RMGT-10.) An apostrophe in a code is also a risk for reports and interfaces.

### RMGT-20 Advance Date Selection with a past range says "Date is Mandatory"
1. Rate Management → ZC2A → **Advance Date Selection** → `10/11/2026 to 15/11/2026` → Apply.
- **Actual:** the field is cleared and the message is "**Date is Mandatory**". **Expected:** "Dates before the business date can't be selected".

### RMGT-21 Minor UI issues
- **Close** on the New / Advance Configuration form with typed data closes it without "Discard changes?".
- Derived Rate Configuration: after "Apply to All Occupancies" its tooltip stays on screen and **blocks clicks on the Rate Code dropdown**; it has to be moved away first.
- Advance Date Selection label "**Thr**" (Thursday).
- Every save request sends `"Fx_code":"AED "` (padded with a space).

---

## Observations (not counted as bugs)
- **Set Default Filter** stores a fixed date (`"date":"2026-11-24"`) with the filter. After the next night audit the screen would open on a past date by default. Recheck once the business date moves.
- The Next / Previous / Today response race seen on 23/12 (RMGR-02 of that list) was **not reproduced** with a Rate Type filter (responses came back in order). It was not retried unfiltered because each unfiltered load now takes ~90 s on the shared server.
- The Booked Thru filter (channel / corporate / travel agent / operator) was not tested in this run.
- Advance Date Selection over the year end (28/12/2026 – 05/01/2027) **works**: only 28–31 Dec show on the 2026 calendar, but 1–5 Jan 2027 are selected on the 2027 page.

## Worked correctly
- New rate: empty Save shows "Rate Code required / Rate Category required / Description required"; duplicate code `brro` → "Code Already Exists" (case-insensitive); Rate Code is read-only in Advance Configuration; Description cleared on edit → "Description required".
- Rates per currency are kept apart in Rate Management (USD 100/150 didn't change AED).
- Advance Date Selection: To < From is swapped into a valid range; Mondays-only selects only Mondays.
- Copy Rates (Rate Management): empty Apply → "Please Fill All *Mandatory Fields..!". Derived: empty Save → "Base Rate is Mandatory"; Delink asks "Do You Want To Delink Derived Rate" and works.
- Stop Sell: To < From refused ("Date To is always greater than Date From"), overlapping dates refused, delete without selection refused, multi-delete works.
- Rate Manager: Rate Type filter is fast (0.5 s); Room Type and Occupancy TRIPLE filters work; panel Copy Rates: empty dates → "Dates are mandatory"; list view Enter saves one cell; valid paste asks for confirmation; Expand all / Collapse all work.

## Test data left on BDAR
- Rate **ZC2A** "CR02 RM test rate" (Promotions): **inactive**, not derived, Min LOS 5 / Max LOS 2, Min/Max Booking Days 9 / 3, Max Hours 1.50.
  AED rates on Classic Pool King / Classic Pool Twin / Ambassador Suite for 14–15/11 and 24/11–08/12/2026 (incl. test values 12.555, 10,000,000, 100 / 150 copied by RMGR-01); USD rate on Classic Pool King 24/11/2026 (100 / 150).
- ZC2A stop-sell records: none (all deleted).
- Rate Manager default filter of CR02: Rate Type empty, Currency AED (date 24/11/2026).
