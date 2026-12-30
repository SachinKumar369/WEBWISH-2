# WebWish QC2 – Rate Manager, Rate Management, Availability Management: bug list (BDAR, user CR03, tested 23/12/2026)

**Scope:** three screens on property **BDAR**:
- **Rate Manager** (`pms/ManagerFunctions/FOMF_QMFN28`): card view, list view (inline edit, paste), Rate Details panel (edit, Copy Rates, eye icon), Filter (incl. Set Default Filter), New rate, date navigation, legend, Help.
- **Rate Management** (`FOMF_QMFN02`): the 2026-12-07 / 2026-12-15 defect list retested, plus new checks on Copy Rates and Derived Rate Configuration.
- **Availability Management** (`FOMF_QMFN01`): Set Restrictions (Revise Availability, LOS, Booking Days, A/D/B/S restrictions, rate-code level), Advance Selection, Filter, Log.

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR03**, property **BDAR**, business date **24/11/2026**, shift 1.
- Open a screen: header search → type `rate` → **Rate Manager** or **Rate Management**; type `availability man` → **Availability Management**.
- Test rate created for this run: **ZR3A** "CR03 RM test rate" (now **inactive**). Test room type for Availability Management: **OBS One Bed Residence Park** (14 rooms), March 2027.
- Screenshots: `BDAR_RM_CR03_2026-12-23_evidence/` (`RMGR_*` = Rate Manager, `RMGT_*` = Rate Management, `AM_*` = Availability Management).

| # | Screen | Bug | Severity | Status |
|---|---|---|---|---|
| AM-01 | Availability Mgmt | Every save response returns the database server, database name, user and **plain-text password** | **Critical** | Open (re-confirmed) |
| RMGR-01 | Rate Manager | Rates can be changed on dates **before the business date** (list view and Rate Details panel) | High | New |
| RMGR-02 | Rate Manager | Clicking Next/Previous/Today quickly shows another period's data: every cell "—" and a wrong average | High | New |
| RMGR-03 | Rate Manager | Each 10-day page downloads ~10.8 MB and takes ~22–29 s | Medium | New |
| RMGR-04 | Rate Manager | Rate Details panel: a value of 1,000,000,000 or more gives a raw SQL error; the panel then **closes and all typed values are lost** | Medium | New |
| RMGR-05 | Rate Manager / Rate Mgmt | Rates are stored with only ~7 significant digits (99,999,999 → 100,000,000) | Medium | Open (re-confirmed) |
| RMGR-06 | Rate Manager | Rate inputs silently change what is typed (-100 → 100, abc1e5 → 15, 0.001 → 0, 1e3 → 1000) | Medium | New |
| RMGR-07 | Rate Manager | "Avg occupancy" is a plain average of room-type % (incl. types with no rooms): 9.08% vs. real 6.10% | Medium | New |
| RMGR-08 | New Rate form | Min LOS > Max LOS and Min Booking Days > Max Booking Days are saved | Medium | Open (re-confirmed) |
| RMGR-09 | New Rate form | Clearing LOS / Booking Days puts "0" back, so typing 5 gives "50" (or "07") | Medium | New |
| RMGT-01 | Rate Management | Negative rate (-50) and 4 decimals (12.3456) are saved from the grid | Medium | Open (re-confirmed) |
| RMGT-02 | Rate Management | Derived rate: Discount 150% is accepted and every rate becomes 0 | Medium | Open (re-confirmed) |
| RMGT-03 | Rate Management | Derived rate: the % typed is saved but **not applied** unless "Apply to All Occupancies" is clicked; no warning | Medium | New |
| RMGT-04 | Rate Management | Derived Rate Configuration with base **BRBB** fails with a raw SQL "MERGE statement…" error | Medium | Open (re-confirmed) |
| RMGT-05 | Rate Management | Copy Rates: a rate can be copied onto **itself**, and Subtract 150% is accepted | Medium | New (self-copy) / Open (>100%) |
| AM-02 | Availability Mgmt | Revise Availability ticked with no Type and no value: saved as a silent reset | Medium | Open (re-confirmed) |
| AM-03 | Availability Mgmt | Over Booking 12345 is accepted (OBS has 14 rooms) | Medium | Open (re-confirmed) |
| AM-04 | Availability Mgmt | Save with no restriction chosen at all says "success" and writes a blank restriction code | Medium | New |
| AM-05 | Availability Mgmt | Min length of stay "2.5" becomes **25** (the dot is silently dropped) | Medium | New |
| AM-06 | Availability Mgmt | Year cleared in the Filter: raw "One or more validation errors occurred." and a "Room Restrictions 0" calendar | Medium | Open (re-confirmed) |
| RMGT-06 | Rate Management | Delete with no date selected (and no rate on the date) reports "Data Deleted Successfully." | Low | Open (re-confirmed) |
| RMGT-07 | Rate Management | Derived rate: grid cells stay editable and Delete is still offered | Low | Open (re-confirmed) |
| RMGT-08 | Rate Management | Stop Sell: an empty Save creates a 01/01/1900 record with 0 rooms | Low | Open (re-confirmed) |
| RMGR-10 | Rate Manager | Help opens "404 Not Found" and tries to navigate to `/Webwish_APP/null` | Low | Open (re-confirmed) |
| RMGR-11 | Rate Manager | Rate Details panel shows "Pickup: 3%" while the grid shows "+3" (rooms) | Low | New |
| RMGR-12 | Rate Manager | Eye icon on a rate card opens the rate on the business date (not the clicked date) and shifts the whole page down | Low | New |
| RMGR-13 | Rate Manager | Occupancy legend (0-30% … 86-100%) has no colours and clicking it does nothing | Low | New |
| RMGR-14 | Rate Manager | Different limits and decimals in card vs. list view (999,999,999 vs. 10,000,000; 2 vs. 3 decimals) | Low | New |
| RMGR-15 | Rate Manager | Currency can be cleared in the Filter: rates show with no currency and the Currency chip disappears | Low | New |
| RMGR-16 | Rate Manager | "No room types available" is shown while the grid is still loading | Low | New |
| RMGR-17 | Rate Manager | List view: an invalid value or invalid paste is rejected silently (tooltip only / nothing) | Low | New |
| RMGR-18 | New Rate form | Description of only spaces → "Mandatory Field - {0}. (481)"; Rate Code "Z@ 1" passes the code check | Low | Open (partly fixed) |
| AM-07 | Availability Mgmt | Reset with a Type selected and value 0 → "Booking Level Cannot be 0", although the label says "To reset save as 0" | Low | Open (partly fixed) |
| AM-08 | Availability Mgmt | Booking Days Min > Max shows the LOS message "Min Los Cannot be greater than Max Los" | Low | New |
| AM-09 | Availability Mgmt | Advance Selection: range over 31 Dec silently drops next-year dates; a past range says "Date is Mandatory" | Low | Open (re-confirmed) |
| AM-10 | Availability Mgmt | A save failed with a raw SQL Server deadlock message | Low | New |
| AM-11 | Availability Mgmt | Log shows "Min Los updated From None To 0" etc. for fields that were not touched | Low | Open (re-confirmed) |

What works correctly is listed at the end.

---

## Critical

### AM-01 Every save response returns the database server, database name, user and plain-text password
1. Availability Management → Filter: Year **2027**, Room Type **One Bed Residence Park** → Apply.
2. Toolbar **Advance Selection** → `09/03/2027 to 11/03/2027` → Apply → toolbar **Save**.
3. Set Restrictions: tick **Revise Availability**, Type **Over Booking**, value **5** → **Save**.
4. Open browser DevTools → Network → `MgrFunctions/Availability/Update_RoomTypeAvailability` → Response.
- **Expected:** `{"is_success":true,"message":"Details created/updated successfully."}` and nothing else.
- **Actual:** `data.sharedSettings` holds the DB server address, DB name, SQL user and the **password in plain text**, plus `authcode`, `userId`, `appServer`, `adminDBServer`. Any user who can save a restriction can read them. Same for `Update_RateCodeAvailability` (step 1 with a Rate Code chosen) and `Update_MultipleRoomTypeRateCodeAvailability`.
- Values are not copied into this report on purpose. Please rotate the exposed password after the fix.

---

## High

### RMGR-01 Rates can be changed on dates before the business date
**List view:**
1. Rate Manager → Filter → Rate Type **ZR3A** → Apply → list-view icon (top right).
2. Click **‹ (Previous dates)**: the grid shows **14 Nov – 23 Nov** (business date is 24/11/2026).
3. Expand **CR03 RM test rate** under Classic Pool King → double-click **Single** on **14 Nov** → type `111` → Enter.

**Card view (Rate Details panel):**
1. Same filter, card-view icon, on 14 Nov – 23 Nov click the **Classic Pool King / 15 Nov** cell.
2. In the ZR3A card type Single `222` → **Save**.
- **Expected:** past dates are read-only (Rate Management greys them out as "Before business date").
- **Actual:** both saves answer "Details created/updated successfully." (`RateRange_Update` / `MultiRateRange_Update` with dates 2026-11-14 and 2026-11-15). Past rates can be rewritten, which changes history and any re-calculation based on it (`RMGR_list_past_date_edit.png`, `RMGR_card_past_date_save.png`).

### RMGR-02 Clicking Next/Previous/Today quickly shows another period's data
1. Open Rate Manager with no filter (all rate types) and wait for the grid (24 Nov – 3 Dec).
2. Click **›** (Next dates), and while it is still loading (each load takes ~25 s, see RMGR-03) click **Today**.
- **Expected:** the 24 Nov – 3 Dec grid with its occupancy and rates.
- **Actual:** the header shows "24 Nov – 3 Dec" but **every cell shows "—"**, and "Avg occupancy" shows **15.63%** (the 4–13 Dec value). The slower response of the earlier click overwrites the newer one, because old requests are not cancelled (`RMGR_today_after_next_blank.png`). In another try, a later response replaced the correct grid with the previous period's numbers.

---

## Medium

### RMGR-03 Each 10-day page downloads ~10.8 MB and takes ~22–29 s
1. Rate Manager, no Rate Type filter. Click **›**, **›**, **‹**, **Today**, or **Refresh**.
- **Expected:** a few seconds per page.
- **Actual:** every click calls `RateManager/GetRateRange` and returns **~10.8 MB** (22,900 rate rows: every rate code × room type × date) in **22–29 s** (measured 27.5 s, 28.3 s, 28.0 s, 29.4 s; Refresh 22.6 s). Opening the Rate Details panel loads it again. During this time the QC server returned 503/500 for other calls twice.

### RMGR-04 Rate Details panel: 1,000,000,000 or more gives a raw SQL error, then the panel closes and all typed values are lost
1. Rate Manager → click any cell, e.g. **Classic Pool King / 25 Nov**.
2. In the ZR3A card type Single `100`, Double `12.55`, Triple `15`, **Extra `99999999999`** (the field keeps `999999999.00`), Youth `1000.50` → **Save**.
- **Expected:** "Maximum rate is …" before saving; the panel stays open.
- **Actual:** error "**Cannot convert a char value to money. The char value has incorrect syntax. (500)**". After OK the **panel closes** and nothing is saved, so all six values must be typed again. The list view refuses anything above 10,000,000 (tooltip), so the two views have different limits.

### RMGR-05 Rates are stored with only ~7 significant digits
1. Rate Manager → Classic Pool King / 25 Nov → ZR3A card: Extra `99999999`, Youth `16777217` → Save → reopen the cell.
- **Expected:** 99,999,999.00 and 16,777,217.00.
- **Actual:** **100,000,000.00** and **16,777,216.00**. The request carries the exact value; `GetRateRange` returns the rounded one (32-bit float). Same in Rate Management (found 2026-12-15, still open).

### RMGR-06 Rate inputs silently change what is typed
Rate Manager → Classic Pool King / 25 Nov → ZR3A card, type with the keyboard and press Tab:

| Typed | Field shows | Saved |
|---|---|---|
| `-100` | 100.00 | 100 (sign dropped, no message) |
| `abc1e5` | 15.00 | 15 |
| `12.555` | 12.55 | 12.55 (truncated) |
| `0.001` | 0.00 | 0 |
| `1,000.5` | 1000.50 | 1000.5 |

In the list view, `1e3` is accepted and saved as **1000**.
- **Expected:** reject invalid characters with a message instead of turning them into a different number.

### RMGR-07 "Avg occupancy" is a plain average of room-type % and includes room types with no rooms
1. Open Rate Manager on 24 Nov – 3 Dec, no filter.
- **Expected:** hotel occupancy for the window, weighted by rooms: for 24 Nov the Availability widget (eye button → Availability) shows **23 booked / 377 saleable = 6.10%**.
- **Actual:** "Avg occupancy **9.08%**" = the simple average of the 160 cell percentages. A 2-room type at 50% counts the same as a 90-room type, and Business King / Business Twin (no rooms, always 0%) are included. The per-type percentages themselves are correct (checked against the Availability widget for DMK, DMT, DPS, DSK, OBP, PRK, RYS).

### RMGR-08 Min LOS > Max LOS and Min Booking Days > Max Booking Days are saved
1. Rate Manager → **New** → Rate Code `ZR3A`, Rate Category any, Description `CR03 RM test rate`.
2. Min length of stay **5**, Max length of stay **2**, Min Booking Days **9**, Max Booking Days **3** → Save.
- **Expected:** "Min cannot be greater than Max".
- **Actual:** "Details created/updated successfully." The rate is stored with Min LOS 5 / Max LOS 2 (re-opened in Advance Configuration). Same form as Rate Management (defect #1 of 2026-12-07, still open).

### RMGR-09 Clearing LOS / Booking Days puts "0" back, so typing 5 gives "50"
1. Rate Manager → **New** → click **Min length of stay**, select all, Backspace, Tab. The field shows **0** again.
2. Click into the field (caret before the 0) and type `5`.
- **Actual:** the field reads **50** (or **07** when the caret is after the 0). Same for Max length of stay, Min/Max Booking Days. A user who types 5 saves 50 without noticing.
- **Expected:** an empty field stays empty, or the 0 is replaced when typing.

### RMGT-01 Negative rate and 4 decimals are saved from the Rate Management grid
1. Rate Management → Rate Type **ZR3A** → Open (24/11/2026).
2. Double-click Classic Pool King **Single** → type `-50` → Enter; **Double** → `12.3456` → Enter.
3. Toolbar **Save** → "Do you want to copy current rate to all other selected dates?" → **Yes**.
- **Expected:** "Rate cannot be negative"; 2 decimals.
- **Actual:** "Details created/updated successfully." `RateRange_Update` sends `Rate_single:-50, Rate_double:12.3456` and they are stored. The editor input even carries `min="0"`, which is not enforced (`RMGT_negative_rate_saved.png`). Existing data already has negatives (rate WKRO, Classic Pool King 25 Nov: Double **-500**).

### RMGT-02 Derived rate: Discount 150% is accepted and every rate becomes 0
1. Rate Management → ZR3A → Open → Actions → **Derived Rate Configuration**.
2. **Discount**, **Percent**, value **150**, Rate Code **BRRO** → click **Apply to All Occupancies** → **Save**.
- **Expected:** "Discount cannot exceed 100%".
- **Actual:** saved; after Refresh every ZR3A rate is **0** for all room types (`RMGT_derived_discount_150.png`).

### RMGT-03 Derived rate: the % typed is saved but not applied unless "Apply to All Occupancies" is clicked
1. Rate Management → ZR3A → Actions → Derived Rate Configuration → Discount, Percent, value **10**, Rate Code **BRRO**.
2. Do **not** click "Apply to All Occupancies" (the per-occupancy boxes stay 0.00) → **Save**.
- **Expected:** the 10% discount is applied (Classic Pool King 24/11: 753 → 677.70), or Save is refused until the occupancy values are set.
- **Actual:** "Details created/updated successfully." and the derived rates equal the base: Classic Pool King **753 / 753**, Ambassador Suite 1,757. The 10% is stored (`Add_sub_value 10`) but ignored, with no warning. The same happened with 150% (rates stayed 753 until "Apply to All Occupancies" was clicked).

### RMGT-04 Derived Rate Configuration with base BRBB fails with a raw SQL error
1. Rate Management → ZR3A → Actions → Derived Rate Configuration → Add on, Percent, 10, Rate Code **BRBB** → Save.
- **Actual:** HTTP 400 "**The MERGE statement attempted to UPDATE or DELETE the same row more than once… (500)**" (`RMGT_derived_BRBB.png`). Base BRRO works. Still open since 2026-12-15.

### RMGT-05 Copy Rates: a rate can be copied onto itself, and Subtract 150% is accepted
1. Rate Management → ZR3A → Actions → **Copy Rates** → Rate Type* **ZR3A** (the same rate) → **Subtract**, **Percentage**, value **150** → Apply.
- **Expected:** the target must differ from the source; Subtract cannot exceed 100%.
- **Actual:** `RateCodeCopy {"New_rate_code":"ZR3A","Rate_code":"ZR3A","Add_subtract_none":"S","Add_sub_value":"150.00"}` → "Details created/updated successfully." It saves at once, with no confirmation, for every date of the rate.

### AM-02 Revise Availability ticked with no Type and no value is saved as a silent reset
1. Availability Management → Year 2027, One Bed Residence Park → Advance Selection `09/03/2027 to 11/03/2027` → Save.
2. Tick **Revise Availability**, leave Type and "Revise Availability By" empty → Save.
- **Expected:** "Type and value are mandatory".
- **Actual:** "Details created/updated successfully." with `reviseBookingLevel:true, booking_Level:0`: any existing Over/Under Booking on those dates is wiped without warning.

### AM-03 Over Booking 12345 is accepted
1. Same selection → Revise Availability → Type **Over Booking** → value **12345** → Save.
- **Expected:** a sensible maximum (e.g. 2 digits, or a limit tied to the room count).
- **Actual:** saved; the calendar shows "Wednesday, 10 March 2027, Over/Underbooking: **12345**" for a 14-room type. (Restored to 0 afterwards.)

### AM-04 Save with no restriction chosen at all says "success" and writes a blank restriction code
1. Same selection (09–11/03/2027, OBS) → Save opens Set Restrictions → leave "Set Restrictions" on **--select--** and all checkboxes unticked → **Save**.
- **Expected:** "Nothing to save" / no request.
- **Actual:** "Details created/updated successfully." `Update_RoomTypeAvailability` sends `close_Indicator:""`; the days are then stored with `close_Indicator " "` instead of `N` (seen in `Get_RoomTypeAvailability`). Saving "N Remove Restriction" fixes it.

### AM-05 Min length of stay "2.5" becomes 25
1. Same selection → tick **Set Length of Stay** → type `2.5` (or `ab-2.5`) into **Min length of stay**.
- **Actual:** the field shows **25**: letters, minus and the decimal point are dropped silently. With Max 30 this would save a 25-night minimum stay. (Here Max was 1, so the "Min Los Cannot be greater than Max Los" check stopped it: `AM_los_25_minmax.png`.)
- **Expected:** reject the decimal with a message, or round to 2/3, but never 25.

### AM-06 Year cleared in the Filter gives a raw error and a "Room Restrictions 0" calendar
1. Availability Management → toolbar **Filter** → clear **Year** (×) → Apply.
- **Expected:** "Year is mandatory" in the filter.
- **Actual:** `Get_RoomTypeAvailability {"year":""}` → 400, swal "**One or more validation errors occurred.**", and the calendar is labelled "**Room Restrictions 0**" (`AM_year_cleared.png`).

---

## Low

### RMGT-06 Delete with no date selected (and no rate on the date) reports success
1. Rate Management → ZR3A → Open (24/11/2026). Select no date.
2. **Delete Rate From Selected Dates** → "Do you want to Delete current rate to all Matching Pattern dates also?" → **Yes**: the shown date is deleted (the button says "Selected Dates").
3. Click it again on the now-empty date → Yes.
- **Actual:** "Data Deleted Successfully." again, although there is nothing to delete.

### RMGT-07 Derived rate: grid cells stay editable and Delete is still offered
1. Make ZR3A derived (see RMGT-02). The page shows "Note: You cannot modify derived rate it will be changed as per base rate."
2. Double-click Classic Pool King Single → type `555` → Enter: the cell shows 555. **Delete Rate From Selected Dates** is still visible; only Save is hidden.
- **Expected:** read-only cells and no Delete (Rate Manager does this correctly: its card inputs are disabled, list cells are `mg-readonly`, and a paste is ignored).

### RMGT-08 Stop Sell: an empty Save creates a 01/01/1900 record
1. Rate Management → ZR3A → Actions → **Set Up Rate Stop Sell** → first icon (Add) → leave Start Date, End Date, Rooms Sold empty → **Save**.
- **Actual:** "Details created/updated successfully." and the list shows **01/01/1900 – 01/01/1900, 0** (`RMGT_stopsell_empty_save.png`). (Deleted afterwards.)

### RMGR-10 Help opens "404 Not Found" and tries to navigate to /Webwish_APP/null
1. Rate Manager → toolbar **Help**.
- **Actual:** the help dialog shows "Oops! 404 Not Found" (`/assets/help_templates/Help_Default.html`), and the browser tries to open `https://qc2.prologicfirst.in/Webwish_APP/null`, raising the "Are you sure ?" leave-page prompt (`RMGR_help.png`).

### RMGR-11 Rate Details panel shows "Pickup: 3%" while the grid shows "+3"
1. Rate Manager → click **Classic Pool King / 24 Nov** (grid shows "↑ +3").
- **Actual:** the panel header shows "Occ: 7.78%" and "**Pickup: 3%**". The pick-up is 3 rooms, not 3%.

### RMGR-12 Eye icon on a rate card opens the rate on the business date and shifts the page
1. Rate Manager → click **Classic Pool King / 25 Nov** → in the ZR3A card click the **eye** icon.
- **Actual:** the Rate Management rate page opens on **24/11/2026** (business date), not 25/11, so the rate just viewed is not shown (all 0 on 24 Nov). The whole page is scrolled 129 px: a white band appears above the header and the header covers the top of the page (`RMGR_eye_opens_business_date_layout_shift.png`).

### RMGR-13 Occupancy legend has no colours and does nothing
1. Rate Manager → look at the legend "0-30%, 31-60%, 61-85%, 86-100%" and the cells (e.g. Classic Pool Twin 88.2%).
- **Actual:** the legend badges show "-" with no colour, all cells are white (the `h0`–`h3-legend` classes have no style), and clicking a legend item (it has a "clickable" style) changes nothing (`RMGR_legend_no_colours_no_filter.png`).

### RMGR-14 Different limits and decimals in card vs. list view
- Card panel: up to 999,999,999 typed (then SQL error, RMGR-04); decimals truncated to 2 (12.555 → 12.55).
- List view: max 10,000,000 ("Enter a valid number (0 – 10,000,000)."); 12.555 is **stored with 3 decimals** (Child rate, Classic Pool King 25 Nov).
- **Expected:** one rule for both views.

### RMGR-15 Currency can be cleared in the Filter
1. Rate Manager → Filter → clear **Currency** (×) → Apply.
- **Actual:** accepted (`Fx_code:""`). The Currency chip disappears and rates show without a currency ("1,000.00" instead of "AED 1,000.00"). Saving in the panel still writes AED (`RMGR_save_without_currency.png`).
- **Expected:** Currency is mandatory.

### RMGR-16 "No room types available" is shown while the grid is still loading
1. Log in, open Rate Manager.
- **Actual:** for the ~25 s the first `GetRateRange` takes, the page shows "**No room types available**" (behind "Please wait!"). Users think the property has no data. Expected a loading state.

### RMGR-17 List view: invalid values and invalid pastes are rejected silently
1. Rate Manager list view → expand a rate → double-click a cell → type `-250` → Enter: the editor turns red and stays open; the only message is a hover tooltip "Enter a valid number (0 – 10,000,000)." (`RMGR_list_inline_negative_tooltip_only.png`).
2. Copy `-100<TAB>abc<TAB>20000000` to the clipboard, select a cell, Ctrl+V: nothing happens and nothing is said (a valid paste asks "Do you want to apply the copied rates to 2 cells?").

### RMGR-18 New Rate form: Description of spaces gives "{0}"; "Z@ 1" passes the code check
1. Rate Manager → New → Rate Code `Z@ 1` → Tab: no error (`ValidateMastersCode` returns success).
2. Description = three spaces → Save.
- **Actual:** "Mandatory Field - **{0}**. (481)" (placeholder not filled). The dialog now **stays open** (it used to close and lose the data: partly fixed). Rate Code with `@` and space is still allowed. Maximum Hours accepts `abc-1.5` via paste and the save then fails with a raw "One or more validation errors occurred."

### AM-07 Reset with a Type selected is refused, although the label says "To reset save as 0"
1. Select dates with an existing Over Booking → Revise Availability (Type pre-filled **Over Booking**) → value **0** → Save.
- **Actual:** "Booking Level Cannot be 0". Clearing Type (×) and saving 0 works (this was fully blocked on 2026-12-23 morning, now partly fixed). The user is not told to clear the Type.

### AM-08 Booking Days Min > Max shows the LOS message
1. Tick **Set Booking Days** → Min Booking Days 9, Max Booking Days 3 → Save.
- **Actual:** blocked (good, fixed since 2026-12-16) but the message under Booking Days reads "**Min Los** Cannot be greater than **Max Los**".

### AM-09 Advance Selection: range over 31 Dec drops next-year dates; a past range says "Date is Mandatory"
1. Year 2027 → Advance Selection → `28/12/2027 to 03/01/2028` → Apply: only 28–31 Dec are selected, no message.
2. Advance Selection → `01/03/2026 to 05/03/2026` (past) → Apply: "**Date is Mandatory**" instead of "Dates before the business date cannot be selected".

### AM-10 A save failed with a raw SQL Server deadlock message
1. Over Booking 12345 on OBS 09–11/03/2027 → Save (first try).
- **Actual:** "Transaction (Process ID 77) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction. (500)". The same save worked on retry. Expected: a friendly "Please try again" and/or an automatic retry.

### AM-11 Log records untouched fields as changed
1. Rate Code ZR3A filter → 10/03/2027 → Close for Arrival → Save → toolbar **Log**.
- **Actual:** the entry lists "Min Los updated From None To 0", "Max Los …", "Min Book Days …", "Max Book Days …" although only the restriction was changed (`AM_log.png`). Duplicate DOM id `chkbookingDays` is also still present.

---

## Observations (not counted as bugs)
- **Set Default Filter** stores a fixed date (`"date":"2026-11-24"`) with the filter. After the next night audit the screen may open on a past date by default: to be checked after the business date moves.
- In the same session, Rate Manager reopens with the **last applied** filter, not the default just saved.
- The QC server returned 503 and 500 twice during the run (`GetDropDownData`, `Save_UserWiseFilters`); those calls worked on retry and are not reported as bugs.

## Worked correctly
- Rate Manager per-room-type occupancy matches the Availability widget; occupancy filter (Double) shows the double rate; Rate Type filter is fast (78 KB).
- Rate Details panel sends only the changed card; Copy Rates (panel): dates mandatory, From > To refused, past dates disabled and typed past dates cleared, weekday exclusion honoured (Wed 2 Dec skipped).
- List view: Enter saves one cell (`RateRange_Update`) and keeps the other values of the row; valid paste asks for confirmation.
- Derived rates are locked in Rate Manager (card disabled, list read-only, paste ignored). Delink works.
- New rate: empty Save shows the three inline errors; duplicate code (`brro`, case-insensitive) → "Code Already Exists".
- Availability Management: LOS and Booking Days are stored and shown on the calendar; LOS Min > Max blocked; Booking Days Min > Max now blocked; reset with Type cleared + 0 works; A/N at rate-code level stored separately and the rate-code dialog opens in ~6 s (was 53–65 s); Advance Selection weekday filter (Mondays only) correct.

## Test data left on BDAR
- Rate **ZR3A** "CR03 RM test rate": **inactive**, delinked, Min LOS 5 / Max LOS 2. AED rates exist for Classic Pool King 14–15 Nov, 25–29 Nov and 1, 3–7 Dec 2026 (other room types are 0 from the derived run).
- OBS 2027: fully clean (every day `N`, no LOS / booking days / over booking), checked with `Get_RoomTypeAvailability`.
- Rate Manager default filter of CR03 saved with Rate Type empty, Currency AED.
