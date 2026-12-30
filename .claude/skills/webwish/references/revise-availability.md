# Revise Availability (Over/Under Booking)

> Part of the central [webwish](../SKILL.md) skill. Read that first for framework conventions.

Covers the flow: login → watch/eye Quick Access → Availability grid (capture) → close →
header search "Availability Management" → filter (room type) → Apply → drag-select business
date → 31 Dec → "select more days?" **No** → Set Restrictions → **Revise Availability** →
Type **Over Booking** / **Under Booking** → value → Save → OK → re-check availability grid.

All facts below were verified live against QC2 (`qc2webwish.prologicfirst.in`) on 2026-10-18.

## Files

| File | Role |
|---|---|
| [src/pages/Availability/ReviseAvailabilityPage.ts](../../../../src/pages/Availability/ReviseAvailabilityPage.ts) | Page object (navigation, filter, calendar drag, Set Restrictions dialog, reset) + date helpers `parseDdMmYyyy`, `toIsoDate`, `addDays`, `daysInclusive` |
| [tests/Availability/revise-availability.spec.ts](../../../../tests/Availability/revise-availability.spec.ts) | Serial spec REV_AVAIL_001/002/003 sharing one live session |
| [src/pages/Availability/RecreateAvailabilityPage.ts](../../../../src/pages/Availability/RecreateAvailabilityPage.ts) | **Reused** for the watch/eye grid: `openQuickAccessPanel()`, `clickAvailabilityQuickLink()`, `captureAvailabilityGrid()`, `closeAvailabilityModal()` |
| `src/pages/ManagerFunction/AvailabilityManagementPage.ts` | Older page object; its revise methods (`clickReviseAvailability`, `selectReviseTypeAndEnterValue`, …) are **unverified guesses** — do not reuse them for this flow |

## Run

```bash
# headed (default config: HEADED/KEEP_BROWSER_OPEN = true → pauses at the end)
npx playwright test tests/Availability/revise-availability.spec.ts --project=chromium
# headless / CI
HEADED=false KEEP_BROWSER_OPEN=false npx playwright test tests/Availability/revise-availability.spec.ts --project=chromium
# PowerShell: $env:HEADED='false'; $env:KEEP_BROWSER_OPEN='false'; npx playwright test ...
```

Test data: user `getUserByIndexFromExcel(1)`, property `getPropertyByIndexFromExcel(3)` (WEBWISHQCMI / WEBMI).
Runtime ≈ 1.2 min for all three. The suite is idempotent: REV_AVAIL_003 resets to 0 (cleanup).

## Test cases

- **REV_AVAIL_001** – capture grid → open Availability Management → pick a room type whose min availability > 2×10 → read existing revisions → drag business date→31 Dec → No → Over Booking 10 → Save → assert grid = base **+10** on every compared day.
- **REV_AVAIL_002** – same session → Under Booking 10 → assert base **−10**.
- **REV_AVAIL_003** – same session → reset (value 0) → assert back to **base**.

"Base" = availability with NO revision = `gridBefore[i] − existingRevision(date_i)`. Compared days = grid columns (grid starts at the business date, ~31 columns) that are ≤ 31 Dec.

## UI map & locators (verified)

**Navigation**
- Header search: `#search-options` → type `ava` → `#page-topbar` getByText `Availability Management`. URL `/pms/ManagerFunctions/FOMF_QMFN01`.
- If already on the page, re-selecting it does **not** reopen the filter → use toolbar `button.app-toolbar__btn[title="Filter"]:visible` (toolbar is rendered twice, take first visible). Other toolbar buttons: `Save`, `Advance Selection`, `Refresh`, `Log`.
- Filter chip after apply: `div.bg-light-blue` text `Room Type : Beachsuite` (and `Year : 2026`).

**Room Type Availability Filter** (side floating modal, `app-room-type-availability-filter`)
- Fields (`.col-md-6` + `label`): Year (pre-filled with business year), Room Type, Rate Code — all ng-select.
- Options read `"CODE  Name"` (e.g. `BEAC  Beachsuite`, `DLX  Deluxe Rooms`) → match name at the end: `ng-dropdown-panel .ng-option` filter `/\sBeachsuite\s*$/`.
- Buttons: `Apply`, `Close`.
- Calendar data arrives via `POST /Webwish_API/api/MgrFunctions/Availability/Get_RoomTypeAvailability` → `waitForResponse` before reading labels.

**Year calendar**
- Grid: `.yp-ygrid[role="grid"]` aria-label `Room Restrictions 2026`; rows `[role=row]`, month header `.yp-ymonth` (`Jan`, …, `Sept`, `Oct`, aria-label `October 2026`).
- Day cell: `[role="gridcell"].yp-cell` with aria-label like
  `Friday, 2 October 2026, business date, Over/Underbooking: 10`.
  - before business date: `is-disabled`, `aria-disabled="true"`, label ends `, unavailable`
  - business date: class `is-business`; weekends `is-weekend`; selected `is-sel`; filler cells `yp-filler` (no label)
- Locate a day with CSS `[role="gridcell"][aria-label*=", 2 October 2026"]` (leading `, ` keeps 2 ≠ 12).
- Hover tooltip shows Availability, Restrictions, Saleable, Booked, Over/Underbooking.
- Existing revision per day = regex `/Over\/Underbooking:\s*(-?\d+)/` on the label.

**Drag selection**
- `mouse.move(startCenter)` → `mouse.down()` → `mouse.move(endCenter, { steps: 25 })` → `mouse.up()`.
- Business date 02/10 → 31/12 selects **91** cells (`.is-sel`). Always assert the count; retry once.
- On mouse-up a SweetAlert: **"Please Confirm — Do you want to select more days to update?"** buttons Yes / No / Cancel (`.swal2-popup`). **No** opens Set Restrictions.

**Set Restrictions dialog** (`app-availability-restriction-popup`, NGB modal)
- "Set Restrictions" ng-select (default `N Remove Restriction`).
- Checkboxes (ids on `checkbox-control`): `#chkReviseAvailability` "Revise Availability (To reset save as 0)", `#chkLengthofstay`, `#chkbookingDays` "Set Booking Days", "Apply above restrictions on all room types" (leave unchecked).
- After ticking Revise Availability: `div.col-6` **Type** ng-select (`O Over Booking`, `U Under Booking`) and **Revise Availability By** `input[type=number]` (maxlength 2).
- Save → SweetAlert `Details created/updated successfully.` → `.swal2-confirm` OK. Buttons: `Save`, `Close`.

**Availability grid (watch/eye)** — `.side-button.shadow-lg` (JS click) → offcanvas `button.action-btn` with `.btn-label` "Availability" → `ngb-modal-window.show app-data-grid .dg-row` rows `[roomType, day1, day2, …]` + pinned Total Saleable / Total Booked / Occupancy % / Total Available. Column 0 = business date. Close via `getByRole('button', { name: 'Close' })`.

## Behaviour & quirks (must know)

1. **Value is ABSOLUTE, not cumulative.** +10 then Under Booking 10 → −10 vs base (not 0). Under Booking is stored as a negative number.
2. **Reset**: saving 0 with a Type selected → `Booking Level Cannot be 0`. Reset = clear Type (`.ng-clear-wrapper` + Escape) and enter 0 → success; labels lose the Over/Underbooking part.
3. **Dialog pre-fills from the FIRST selected day**: checkbox may already be checked, Type/value pre-filled (e.g. Under Booking 10). Only `check()` when unchecked. With a mixed range it can open unchecked.
4. **Labels load late**: cells render ~1 s before their Over/Underbooking labels. Reading too early gives "no revision" → wrong base → test fails with an off-by-10. Wait for `Get_RoomTypeAvailability`.
5. **`app-root` stays `aria-hidden="true"` after a SweetAlert closes** → `getByRole`/`getByLabel` stop finding page content (calendar, header search textbox). Use CSS locators (`#search-options`, `[role=gridcell][aria-label*=…]`). Elements inside modals/swal are unaffected.
6. **Drag right after a modal closes selects only the first day** (fade-out still running) → wait for `ngb-modal-window` to be detached, then verify selected count.
7. **Year grid needs a wide window.** At 800×600 (headless default; `--start-maximized` is ignored headless) the page renders per-month cards ("January 2026", Su Mo Tu…) and the `.yp-ygrid` never appears. Spec uses `viewport: null` headed, `{ width: 1920, height: 1080 }` headless.
8. **Login**: deep links / storageState don't work ("Invalid Login Url!") → one shared `BrowserContext/Page` across serial tests, created in `getSharedSession()`; `afterAll` pauses (if `KEEP_BROWSER_OPEN`) and closes it.
9. `BasePage.waitForNetworkIdle()` (`waitForLoadState('networkidle')`) does nothing useful in this SPA after initial load — wait on specific responses instead.
10. Repo tsconfig has no DOM lib → avoid `document` inside `page.evaluate` in page objects (tsc/eslint error); prefer locators (`textContent`, `evaluateAll`).
11. **Don't touch someone else's revision** (verified 2026-10-29): replacing an existing revision with a smaller one fails with `Error — Total Rooms cannot be less than Max Booked Rooms. (2761)` when bookings rely on it (e.g. "Bed Type Standard Room" had +100). A reset to 0 would also destroy it. Pick a room type whose `getRevisionByDate()` is empty (see SU_AVAIL_006 in `basic-availability.spec.ts`), and only clean up after a successful save.
12. Right after Save → OK, `getRevisionByDate()` can still return the old labels. Use `expect.poll` for the new value.
13. After `openAvailabilityManagement()` the filter panel is already open. Calling `ensureRoomTypeCalendar()` then clicks the toolbar Filter button behind it and creates a second `app-room-type-availability-filter` (strict-mode violation). Use `selectRoomTypeAndApply()` first, and `ensureRoomTypeCalendar()` only to switch room types later.
14. The `debug: Error processing property … "@class"` log spam comes from the existing property-selection code, not this flow — harmless.

## Page-object API (ReviseAvailabilityPage)

```ts
openAvailabilityManagement()                 // header search → waits for filter panel
selectRoomTypeAndApply(name)                 // filter → Apply → waits for API + calendar
ensureRoomTypeCalendar(name)                 // reuse if chip matches, else Filter button / search
getBusinessDate(): Date                      // footer "Business Date: DD/MM/YYYY"
getRevisionByDate(): Map<iso, number>        // existing Over/Underbooking per day
selectDateRangeByDrag(from, to): number      // drag + verify count (+1 retry)
getMoreDaysPromptText() / answerMoreDaysPrompt(selectMore)
enableReviseAvailability() / selectReviseType(type) / enterReviseBy(n)
saveRestrictions(): message / confirmResultPopup()
reviseAvailability(type, n) / resetReviseAvailability() / closeRestrictionDialog()
reviseAvailabilityForRange(from, to, type, value)   // value 0 = reset
```

## Extending

- Another room type: change selection in REV_AVAIL_001 Step 2 (grid name must match filter option name).
- Other restrictions (Length of Stay, Booking Days, Closed for Arrival…): same drag → No → dialog; add checkbox handling in the page object; explore DOM first.
- Different range: pass any `from`/`to` within the business year to `selectDateRangeByDrag`; expected count = `daysInclusive(from, to)`.
- Always end a mutating suite with a reset so QC data stays clean.

## Exploring the live UI

See [exploring-live-ui.md](exploring-live-ui.md).

## Full exploratory retest on BDAR (verified 2026-12-07, Playwright MCP, user CR01)

Business date 16/11/2026. Test data: DMK 22–25 Nov 2026 and all types 10–12 Mar 2027 (both clean beforehand, all
restored afterwards; DMK 16–17 Nov carries someone else's +2, left alone). EXK / EXT are in the filter but have no rooms
(not in the eye grid, `Get_RoomTypeAvailability` returns `[]`).

APIs: `Get_RoomTypeAvailability` (calendar), `Validate_RoomTypeAvailability` (on opening Set Restrictions),
`Update_RoomTypeAvailability` (one type), `Update_MultipleRoomTypeRateCodeAvailability` (`Apply_On_All:"RT"`),
`Update_RateCodeAvailability` (rate code selected), `Master/DateWiseLog/LogAvailabilityManagement` (toolbar Log).
Restriction codes: N Remove, A Close for Arrival, D Close for Departure, B Only Stay Thru, S Stay Close (cell labels:
"Closed to Arrival", "Closed to Departure", "Stay thru", "Stop Sell"). Booking errors: 7133 / 7134 / "Only stay thru." / 779 "Stay Close".

Prompt "select more days?" shows only Yes / No (Cancel is hidden); Escape acts like No. Advance Selection: no weekday
ticked = all days; reversed range is sorted; Thu checkbox is labelled "Thr".

| Area | Result |
|---|---|
| Over / Under Booking 5, Under 88 (= free rooms), reset (clear Type + 0) | exact on the eye grid; Total Saleable unchanged |
| Under 89 (> free) | 400 "Total Rooms cannot be less than Max Booked Rooms. (2761)" |
| Type + 0 | client swal "Booking Level Cannot be 0" |
| A / D / S enforcement on New Reservation | A blocked at "+", D only at Next (`CreateReservationTemp` 400 7134), S blocked at "+"; stays ending before / starting after allowed |
| Rate-code restriction | stored per rate code, room-type level untouched |
| Apply to all room types | applied to all 14 types, but ~110 s for 3 days, types update one by one |

**Defects (2026-12-07):**
1. **Every save response returns `data.sharedSettings` with the DB connection (server, DB, user, plaintext password)**
   (`Update_RoomTypeAvailability`, `Update_MultipleRoomTypeRateCodeAvailability`). Never log raw response bodies of these calls.
2. Length of Stay and Booking Days values are never sent (`min_Los/max_Los/min_Booking_Days/max_Booking_Days` always 0),
   yet the save says "Details created/updated successfully."
3. Booking Days has no min > max check (LOS has an inline one); Booking Days inputs keep a pre-filled "0" so typing appends ("02", "01").
4. "Only Stay Thru" refuses true stay-through bookings (arrive 21, depart 26 around a 22–25 B range → "Only stay thru."): behaves like Stay Close.
5. Over Booking with an empty value → raw SQL error "Cannot insert the value NULL into column 'booking_level', table 'pmsdb.WISH.room_type_availability'… (500)" and the dialog closes.
6. "Revise Availability By" (`type=number`, maxlength 2 ignored) accepts 12345 → saved, eye grid shows 12,433 rooms for DMK; 11 digits → generic "One or more validation errors occurred."
7. Filter with Year cleared → request sent with `year:""` → 400 "One or more validation errors occurred.", the filter closes and the calendar renders year 1900 ("Room Restrictions 0").
8. Revise Availability ticked with no Type and no value saves as "reset" without warning.
9. Advance Selection range crossing 31 Dec silently drops the next-year dates; a past start date gives "Date is Mandatory".
10. Opening Set Restrictions with a Rate Code filter keeps the loader ~53–65 s; Apply-all save ~110 s for 3 days.
11. Log: "updated From None To 0" for untouched fields, empty entries for no-op saves, "From Arrival Closed To" (blank).
12. Duplicate DOM id `chkbookingDays` (Set Booking Days and Apply-all checkboxes).
- Not reproduced: in one long session the calendar drag started selecting only the first day (the prompt fired on the first
  mouse move) after many dialogs; a fresh login with the same sequence worked. Use Advance Selection in specs.

## Retest on BDAR (verified 2026-12-16, CDP probes, CR01)

OBC, June 2027 (all restored, every type checked clean for May–June via `Get_RoomTypeAvailability`). Bug list:
`testcases/BDAR_Allotment-Restrictions-OOO_2026-12-16.md`.

- **Advance Selection flow:** toolbar Advance Selection → "Adv. Date Selection" modal (one text range input `DD/MM/YYYY to DD/MM/YYYY`,
  All Days / Mon…Sun checkboxes with ids `All Daysfalse`, `Mondayfalse`…) → Apply → cells get `.is-sel`, **no dialog and no "more days?"
  prompt** → toolbar **Save** (enabled only with a selection) opens Set Restrictions.
- Dialog checkbox ids now carry the label + state, e.g. `Revise Availability (To reset save as 0)true`: select with
  `input[type=checkbox][id^="Revise"]` / `[id^="Set Length"]` / `[id^="Set Booking"]` / `[id^="Apply above"]` and JS-click.
  Field labels: Type, Revise Availability By (number), Min/Max length of stay, Min/Max Booking Days (text).
- Success swal can close by itself before `.swal2-confirm` is clicked: make that click tolerant, or a "failed" step has in fact saved.
- `Get_RoomTypeAvailability` body `{room_Type, year, rate_Code:''}` → `{availability:[…365 days], weekends}` with `close_Indicator`
  (N = none), `booking_Level`, `min_Los`, `max_Los`, `min_Booking_Days`, `max_Booking_Days`: use it to verify clean-up per type.
  Saving Revise/LOS without picking a code stores `close_Indicator:" "` instead of "N" (saving N fixes it).
- **Fixed since 2026-12-07:** LOS values are sent and enforced at "+" ("Min Length of stay must be 2.", "Max Length of stay must
  be 3."); LOS Min > Max is blocked in the dialog; Over Booking with an empty value → client "Booking Level Cannot be 0".
- **Still open:** `sharedSettings` (15 keys incl. a password) in `Update_RoomTypeAvailability`; Over Booking 12345 accepted (OBC 12,383);
  Revise ticked with no type/value = silent reset; Booking Days Min 5 > Max 2 saved (booking then refused at Next 870 "Bookings can be
  made up to 2 days prior to the Arrival Date."); Only Stay Thru refuses a real stay-through new booking (but an extension through it is
  allowed); D is refused only at Next (7134); apply-all ~95 s for one day.
- Enforcement that passed: A at "+" (incl. waitlist), move arrival onto A → 7133, extend through A/D OK, shorten/extend onto D → 7134,
  extend into S → 779 "Stay Close", leaving on the first S day allowed, Under Booking 38 = free OK / 39 → 2761, Under leaving 0 →
  "Room not available." at "+". Group/group block on an A date: allowed, pick-up 7133 (defect).

## Regression seen 2026-12-23 (BDAR, CR01)
- Revise Availability reset is blocked in the dialog: value 0 (with Type Over Booking, or with no Type) → client swal "Booking Level Cannot be 0",
  nothing sent, although the checkbox label still says "(To reset save as 0)". Reset via the API instead (payload in
  [availability.md](availability.md#group-block-path-run-verified-2026-12-23-cdp-probes-cr01--cr02)). A group block counts as booked: lowering
  an overbooking it relies on is refused "Total Rooms cannot be less than Max Booked Rooms." (2761).

## Retest on BDAR with CR03 (verified 2026-12-23, Playwright MCP)
OBS 09–11/03/2027 (restored; OBS 2027 verified clean). Bug list:
`testcases/BDAR_RM_CR03_Rate-Manager_Rate-Management_Availability-Management_Bug-List_2026-12-23.md`.
- Set Restrictions now opens with the restriction ng-select on `--select--` (not N). Saving with nothing chosen → success and
  `close_Indicator:""` (stored " ").
- Reset: Type cleared + 0 works again; Type + 0 → "Booking Level Cannot be 0".
- Booking Days Min > Max now blocked (message wrongly says "Min Los …"). LOS inputs strip "." → "2.5" becomes 25.
- Rate-code dialog opens in ~6 s (was 53–65 s). `Update_RateCodeAvailability` also leaks `sharedSettings` (redact in probes).
- Still open: credential leak, Over Booking 12345, silent reset, Year cleared → 400 + "Room Restrictions 0", year-end range drop,
  past range "Date is Mandatory", Log "From None To 0", duplicate id `chkbookingDays`. One save hit a raw SQL deadlock (500), retry OK.
- Advance Selection modal does not close with Escape: use its Close button.

## Full retest on BDAR with CR03 (verified 2026-12-24, CDP probes)
OBP (2 rooms) Apr–May 2027 + all types 06–07/05/2027, all restored (2027 scan clean except the pre-existing OBS Mar/Apr +5 and
DSK Jan 999/12345). Bug list: `testcases/BDAR_AM_CR03_Availability-Management_Bug-List_2026-12-24.md`.
- **FIXED:** save responses no longer carry `sharedSettings` (`data:""`) for all three Update_* calls.
- **NEW High:** Apply-all fails 2761 on the first small type (alphabetical by code, stops at HDC) but the types before it
  (DMK, DMT, DPS, DSK, DST) are already saved: no rollback. Verify every type after an apply-all error.
- **Regression:** Booking Days Min > Max saves again (blocked on 23/12). LOS Min > Max still blocked inline.
- New: no Type + value → sent as Under Booking (negative); Revise By "2.5" → 25, "-5" → 5; Advance Selection "31/02/2027" →
  03/03/2027 selected; partly past range → cut to the last date + "Date is Mandatory"; Filter without Room Type applies (error only
  at Save "Select Either Room Type or Rate Code"); S is "Stop Sell" in the cell aria-label. Single-type save 7–10 s, rate code 0.45 s,
  apply-all 94–103 s.
- With a Rate Code in the filter, Set Restrictions shows only the restriction code, LOS and Booking Days (no Revise, no Apply-all).
- Enforcement on New Reservation (full page, same URL `FDSK_QWGST01` as Guest Management, open with
  `button[title="New Reservation"]`; Next/Close via CSS `button:visible` hasText, `getByRole` fails under aria-hidden): A/S/LOS/
  Under→0 refused at "+", D and Booking Days at Next (7134 / 870); B still refuses a real stay-through ("Only stay thru.").
- Probe tips: replayed API headers expire (401 "Unauthorized Access..."): re-capture them by clicking toolbar Refresh. The summary
  field to compare is `avl_With_Booking` (`available` ignores revisions). Mixed-value selections open the dialog blank.
