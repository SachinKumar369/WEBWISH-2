# Housekeeping, Task Management and Group functions on WEBMI (verified 2026-12-15, CDP probes, user SACH)

> Part of the central [webwish](../SKILL.md) skill. Exploratory run of the checklist items 61–98 (House Keeping, Task
> management, GROUPS). Login URL `…/login/z6cQJcxmrEbhhFXqdoj64Q%3D%3D`, user SACH sees WBR00, WDUBI, WEBIN, WEBMI, WEBSU,
> WEBWE (no auto-select); property WEBMI, business date 02/12/2026. Group work used 10–12 Dec 2026, Classic Heritage (BEAC).
> Everything created was undone or cancelled at the end (groups 200100261210 / 200101261210 / 200102261217 CANCELLED).

## Housekeeping

- **HouseKeeping Operations** (`…/HK09_QHK09`, `GetHouseKeepingData`) is an `app-data-grid` in list view; `input.search` filters
  it. Row checkbox: `.dg-row` filtered `{ has: getByText(room, { exact: true }) }` → `input[type=checkbox]` (a regex `\bA103\b`
  on the row text fails: cells concatenate as `A103BEAC1F…`). **Ticks persist across searches**, so untick old rooms
  (`.dg-row input:checked`) before a bulk action. Ticking shows a bottom bar: View Room Details, Mark Clean, Mark Dirty, Mark
  Inspected, Maid-In, Re-Check, Set Permanent Out of Order, Set Temporary Out of Order, Assign Maid, Close.
- Status buttons → swal "Do you want to mark the selected rooms as <X>" Yes/No → `HouseKeepingUpdate?disc_update=N` →
  "Details created/updated successfully." HK codes DI / CL / IN / MI / RC / TO.
- **T-OOO** dialog "Set Temporary Out Of Order" (`GetHouseKeepingOOOData`): header Till Date / Till Time / Remarks + Apply; per
  row date / `input[type=time]` / Remarks. "Save Selected Rooms" appears only once the row checkbox in the dialog is ticked →
  `HouseKeepingTOOUpdate` (HK → TO). Reopening the dialog on a TO room and ticking it shows **Release Selected Rooms** →
  `HouseKeepingTOORelease`; the room comes back **DI** whatever it was before.
- **P-OOO**: same pattern, Date From / Date To per row → `HouseKeepingPOOUpdate` (Selling status PO). Reopened on a PO room
  the dialog lists the room twice (saved period + a blank new row); tick the saved one → Release Selected Rooms →
  `HouseKeepingPOORelease`.
- **Assign Maid** panel ("Assign Maids": Override toggle, Dates*, Assigned To* (maids DEEP/MENU/POO/RESM/SAI/SONM), Remarks)
  has **no Save button** (only Close), with or without the override toggle. DEFECT: maid assignment impossible.
- **Room Cleaning** (`…/HK09_QHKN05`): grid with checkbox cells `[data-col-field="all_Days"|"sunday"…"saturday"] input` +
  toolbar Save → `RoomCleaning/UpdateRoomCleaningData`. All Days ticks every day. Unticking one day of an All-Days room leaves
  All Days ticked on screen until saved (server clears it).
- **Mark Discrepancy** (`…/HK09_QHKN04`): double-click `[data-col-field="dscrpncy_Status"]` → `<select>` DN DND / PM More Than
  Pax / NS Not Slept / RM Room Occupied / VA Vacant Room (no blank option); `disc_pax` → number input; Save →
  `UpdateDiscrepancyData`. HK Operations D/S column shows it. More → Clear Pax / **Clear Discrepancy clears EVERY room on the
  screen**, not the selected one; clearing a single room = Clear Discrepancy + re-set the others before Save.
- **Loan items (issue / return / loan item)**: no screen found. Items Master (`…/ITMPARM_ITEM00`) has CHAR Charger, IR IRON,
  LP LAPTOP; Lost & Found is lost/found only; the in-house guest Sections / More and Cashiering menus have no loan entry.

## Task Management (`…/FDSK_FDTM01`)

- Table (not app-data-grid). ⊕ → "Task Management": Date From*, Date To*, Status* (only Pending on create), Area Code*
  (smart dropdown, virtual list: type to filter), Description* → Save → `TaskManagement/UpdateTaskHeader`. The form **stays
  open after Save**. Empty Save shows "<field> required" under each field.
- Row icons `i.bx-edit-alt` (edit) / `i.bx-history` (log). Edit: dates disabled, Status now Pending/Completed/Cancelled, and a
  **Task Assignment** sub-grid: ⊕ → User* (multi-select with checkboxes) / Department* (greyed out once a user is picked),
  Task Description, Task Date, Expected Date, Alert Date, Status → Save adds the row **locally only**; the parent **Update**
  persists it (`UpdateTaskHeader` with `TaskAssignment[]`). Assignment row pencil → same form with Update / Delete.
- Header Status Completed / Cancelled → Update → saved, assignments follow (Completed / Cancelled).
- **DEFECT**: changing an assignment's Status (e.g. Completed) then Update → swal "Do you want Complete the Main Task?" → Yes →
  HTTP 400 "One or more validation errors occurred.": the UI sends `TaskAssignment[0].task_status: ["C"]` (array from the
  multi-select) instead of `"C"`. Same if the assignment is only edited and its status touched.

## Groups (Group Management `…/FDSK_QWGRP01`, details `…/RC/<group id>`)

- Page objects `GroupBlockRoomingListPage` (createGroup / addGroupBlock / createRoomingListReservation / getRoomingList /
  getBlockNights) and `GroupCancellationPage` (deleteAllGroupBlocks / cancelGroup) work on WEBMI with choices
  `Rack Rate / Celebration / Others / India`.
- Group master edit: header pencil → "Group Details" form (also Meeting Type, Group Type, Payment Method, Booked Thru, Ar Id,
  Co-Ordinator, Comments, Pre-arrival / Post-departure date + rate). Email input is `readonly` until clicked (autofill guard).
  Save → `UpdateGroupMaster`.
- Status NO BLOCK → CONFIRMED automatically on the first block. **There is no Tentative status / action** anywhere (edit form,
  More, legends All/Confirmed/Inhouse/Checked-out/Cancelled/No Show).
- More: Cancel Group / Checkin Group / Copy Group / View Cashiering (NB group: Link Guest instead of Checkin Group).
  Sections: Group Bill Routing, Billing Details, Download Details, Member Bill Routing Details, Movement, Notes, Preferences and
  Deposit Details, Task Details, View/Print Document.
- Rooming list row checkbox → bottom bar: Reservation Details, View Cashiering, Auto Assign Room, Print Registration, Print
  Folio, Print Proforma, Cancel Confirm, Checkin, DeLink Group. The row's person icon (`mdi-account-star`) does nothing on
  click; the Leader switch is disabled.
- **Cancel Confirm (rooming list) DEFECT**: the Cancellation Reason ng-select shows "No Item Found" (reasons never loaded), so
  the member can't be cancelled there. The member's own page (Reservation Details → Cancel) lists R001…R00x and works →
  `CancelationReservation`; Picked Up drops back.
- Add Pax on a member: stay pencil → Rooms & No. of Guest → Adults + → Update; then "+ Add Pax" → Pax Details (Last Name*,
  Arrival/Departure*, Date Of Birth*) → Save → `Update_AccompanyingPaxDetail` (dialog stays open). Block PAX column stays 1.
- Add Sharer on a member: `SharerBookingPage.addSharerOnOpenGuestView()` from the member's `…/DE/<id>`. Rooming list then shows
  the sharer, Picked Up unchanged.
- Print Proforma (member) → PDF tab (blob URL, revoked at once: screenshot the tab, can't fetch it). No total line; To / Contact
  / Email blank.
- Billing Details → `Update_BillingDetails` (persists). Group Bill Routing = **bill mask** (`GetBillMask` / ⊕ "Bill Mask":
  Department*, Account*, dates, Transfer To Folio 1–8 → `UpdateBillMask`). Member Bill Routing Details: same + "Transfer To
  Account" (Account Id = group id) → Save → `UpdateMemberBillMask`; persists on the group but **does not appear in any member's
  own Bill Routing** (existing or new member).
- Movement: ⊕ Add Movement (Activity Date*, Time*, Description*) → `Update_GroupMovement`; date after departure → "Date cannot be
  greater than departure date".
- Download Details: tick members + fields (Member Domicile, Billing Instruction, … 25 fields) → Save →
  `Update_Download_Guests` → "Download Successful." Members don't inherit the group Domicile without it.
- + Add Services (group): pick charges → Next → Date Range*, Amount*, Daily / Per Pax, **Item Code** (inventory items
  CHAR/IR/LP) + Item Quantity → `Update_AdditionalServices`. Qty above the item's configured qty → 400 "Item Qty cannot be more
  than configured Qty. (23463)" and the panel closes. The service doesn't appear in the group Bill Summary.
- Inclusions / terms: not found (Preferences and Deposit Details, Notes, Billing Details, edit form have none).
- View/Print Document: Amendment Letter / Confirmation Letter / Other Documents / Proforma Invoice / Cancellation Letter;
  modes `label[for="P|V|E|Udcmntdtlsactnbtns"]`. Email To is empty (group email not pre-filled) and readonly until clicked;
  send → 400 "Email could not be sent due to missing configuration." (no SMTP on WEBMI).
- **Confirmation Letter / Group Proforma Invoice DEFECT**: for a 2-room block with 1 picked-up room + a sharer they show 3 rooms
  (sharer counted as a room), tax 240 = one night only, Grand Total 12,480 (app Bill Summary 4,480 + member 4,480), list the
  cancelled member, "Dear :" blank, and the confirmation says "stands amended".
- **Copy Group DEFECT (still)**: Copy dialog lists the source row; Save (`CopyGroupDetails`) sends it with the new row and the
  server creates a duplicate of the source (same name/dates, CONFIRMED, block re-taken: +2 rooms) besides the copy (NO BLOCK).
- Cancel Group with a block → 400 "Cannot Cancel Group Because Group Block Exists, (7628)"; delete block (pencil → Delete →
  Yes → "Data Deleted Successfully.") then Cancel Group works. Cancelled More: Copy Group / Link Guest / Re-Checkin Group /
  View Cashiering.

## Retest on BDAR / DEMO HOTEL (verified 2026-12-21/22, CDP probes, user CR02, business date 24/11/2026)

Bug list with steps: `testcases/BDAR_HK-Task-Groups_Bug-List_2026-12-22.md`. CR02 = CRISTAL YADAV, same password as CR01, lands on BDAR.

**Changed vs WEBMI:**
- Assign Maid panel now HAS a Save button, but Save sends nothing (no request, no message) and the ticked rooms are not listed. Maids
  include junk names `*** 101`. Still impossible to assign a maid.
- Rooming list **Cancel Confirm now loads the reasons** (CHPL, DPRS, FCMJ, FLCL, MDHL, OTHR, OVBK); Remarks mandatory → `CancelationReservation`.
- Task Management form closes after Save. A task **with no assignment can't be updated at all** (Update does nothing). Completed
  tasks become read-only (only Close).
- BDAR has SMTP: emailing a document reaches the mail server (example.com refused "5.1.5 Recipient address reserved by RFC 2606").
  Don't send to real addresses without asking.

**Still open (re-confirmed on BDAR):** assignment status → 400 (`task_status` array); Clear Discrepancy clears every room; member bill
mask not applied to members; Copy Group duplicates the source with its block; proforma/letters count the picked-up room twice and
tax one night only, and the Proforma prints an RDLC subreport error with the server path; group service not in Bill Summary;
23463 closes the service panel; members don't inherit Domicile until Download Details; no Tentative, no loan items, no inclusions.

**New on BDAR:**
- Mark Clean on a TO room silently ends the T-OOO (record gone). Occupied rooms are left out of the T-OOO dialog (empty, no message).
  T-OOO time is checked against the business date ("Please fill the valid Till Time greater than current time…").
- P-OOO: Date To must be > Date From ("End date should be greater than Start date"); occupied room → 202.
- Discrepancy editor is a smart dropdown (`[data-col-field=dscrpncy_Status]` dblclick → `.sdd-control`), BDAR options DO NOT
  DISTURBB / Kl / OCCUPIED / ON CALL / REFUSED SERVICE / SCANTY BAGGAGE / SLEEP OUT / VACANT. Toolbar Save is a text button
  (`button:has-text("Save")`), not `[title=Save]`. PAX −3 or 300 → raw SQL "overflowed an INT1 column (500)". Save sends only changed rows.
- HK bottom bar: use `button:visible` filtered by exact text `.last()`; `getByRole` name "Maid-In" hits the status legend
  (it filters the grid; clear it via Filter → HouseKeeping Status `app-smart-dropdown[formcontrolname=hkStatus] button.sdd-clear` → Apply).
- Group edit: Release Block On after arrival is cleared by the picker and Save → raw 400; Contact Number accepts letters.
- Bill Mask Account list is not filtered by Department (BQ + AX saved). Member mask: radio `label[for=transferAcc]` → Account Id
  pre-filled with the group id; the panel's own Save persists (`UpdateMemberBillMask`).
- Add Sharer allows a 3rd person in a 2-pax DSK although Add Pax refuses it (23589). Block PAX column stays 1.
- Group Additional Services Item Code is a `drop-down-searchable` ng-select (MT01/MM/MT/MC/PA on BDAR); MC fails 23463 even at qty 1.
- Copy dialog: ⊕ opens "Add Group" (Name, Arrival Date, Departure Date as two flatpickrs) → Ok → Save.
- Driving it: a second Claude session on the same machine also used CDP port 9334 and drove this session's browser; pick an unused
  port (9447 here) and check `Get-CimInstance Win32_Process` for other `session.ts` before starting.

## Regression run on BDAR / DEMO HOTEL (verified 2026-12-26, CDP probes port 9561, user CR02, business date 24/11/2026)

Bug list with steps: `testcases/BDAR_HK-Task-Groups_Bug-List_2026-12-26.md` (26 bugs, earlier IDs cross-referenced). Group QACR02H1
201219270120 (20–22/01/2027, WLKRO, 2 × DMK; DSK was sold out on 20/01/2027 → 866), all cancelled afterwards.

**Fixed since 22/12:** Assign Maid lists the ticked rooms and Save posts `SysConfig/MaidAssignment/UpdateNewMaidAssignment`
(but the Dates range flatpickr ignores typed text → "Date is required": click the day twice in the calendar); task assignment
status change no longer 400 (status is a single-select Pending/Completed/Cancelled); Task Management has Delete
(`TaskManagement/DeleteTasks`, swal "Reuqested data has been deleted successfully.").

**Still open:** Copy Group duplicates the source with its block; proforma/confirmation count the picked-up room twice + RDLC
server path; member bill mask not applied; sharer bypasses 23589; task without assignment can't be updated; Mark Clean ends T-OOO;
Clear Discrepancy clears all; PAX -3/300 → raw INT1 SQL error; Release Block On after arrival → raw 400; bill mask accounts not
filtered; block PAX stays 1; service error 23463 closes panel and service not in Bill Summary; email To/Subject empty; no loan,
Tentative/Confirm or inclusions; Contact Number letters; backwards task date message; empty T-OOO dialog on occupied rooms; no
Domicile inheritance; Room Cleaning All Days mismatch; Download Details Value empty.

**New / changed UI:**
- Rooming-list Cancel Confirm: picking a reason (ng-select `.ng-option`) auto-fills Remarks with the reason text, so Ok works at once.
- Group Bill Routing panel now has Specific Charge, Save Template and "Apply Template" (BTA – BILL TO AGENT); no panel Save (rows
  save directly via `UpdateBillMask`). Member Bill Routing keeps its panel Save. Group header has "+ Change Captain".
- Pax Details: Arrival/Departure is NOT pre-filled from the stay; set both flatpickrs (`_flatpickr.setDate([from,to])` on the
  Arrival/Departure hidden input, DOB the same way). The "+ Add Pax" link is `a.cur-pointer`; the accordion button also contains the text.
- Stay edit label is "Rooms & No. of Guest" (with &). Adults + on WLKRO asks "System Rate has been changed to 0…" then "The new agreed
  rate is zero…": answer Yes to both.
- Past T-OOO Till Date is cleared by the picker and the swal says "Please fill the From Date for marked rooms".
- Room Cleaning screen has no grid search box (`input.search` absent); all rows are rendered.
- Once (first HK status update of the session) a raw "The multi-part identifier "T.room_no" could not be bound. (500)" swal appeared;
  not reproduced in five retries.
- Group Additional Services panel: Item Code is `ng-select` (MT01/MM/MT/MC/PA); Date Range via `_flatpickr.setDate([..])`.
- Copy Group: Add Group dialog has two flatpickrs (arrival, departure); set them through `_flatpickr`.

### Day use groups (verified 2026-12-26 afternoon, BDAR, CR02, CDP probes; business date 26/11/2026)

Bug list (rewritten for newcomers, with setup recipes R1–R6): `testcases/BDAR_HK-Task-Groups_Bug-List_2026-12-26.md`, BUG-27…31.
- **Correct:** create (arrival = departure), block (one generated row; DMK 28/01/2027 42 → 40 for 2 rooms), rooming list (no grid
  change), group bill routing with a one-day range, member day use ↔ overnight (28→29) and group day use → overnight move nothing
  (a day use occupies that night), move with pick-ups → 7669, business-date day use: Checkin Group → member check-in → settle →
  check-out → group Process Checkout ("Are you sure you want to check out the Group ?" → "Group Checked Out.") restores the grid.
- **DEFECTS:** documents print every room row with Departure = next day and Grand Total 5 for a 2-room block (member + sharer);
  Movement refuses the group's only date ("Date cannot be greater than departure date", client-side, no request); Sharer Details
  shows departure +1 day (display only); stay card "Nights 1" and `Update_GuestStayDetails` answers `day_Use:false`; group
  overnight → day use while a member still departs the next day → raw 500 "Transaction count after EXECUTE indicates a mismatching
  number of BEGIN and COMMIT statements" (works once the member is moved back); member check-in refused "Please Enter a Domicile
  Code => <id>" because members don't inherit the group Domicile (set it in Guest Details ✎; "India" also matches "British Indian
  Ocean Territory"). Copy Group duplicate, sharer/pax limit, PAX column, service missing from Bill Summary all reproduce on day use.
- **Driving notes:**
  - `SharerBookingPage.submitSharerForm` throws for a day use sharer (arrival must be < departure): drive the form directly, the
    pre-filled dates are already the day use dates.
  - "+ Add Pax" appears only when the stay has 2+ adults.
  - Rooming-list Cancel Confirm: picking the reason fills Remarks, so the FIRST Ok already cancels. A probe that then waits to fill
    Remarks times out while the member is cancelled; don't loop it over several members without checking the status.
  - Settlement panel (2026-12-26 build) is a tile grid (`CASH` tile → Next → Reference = 3rd text input → Settle →
    `Cashiering/Posting/UpdateOtherCharges`); `settleDueAmount()` in SharerBookingPage times out on "Settlement mode Cash".
  - Group member check-in/out via SharerBookingPage works if `openGuestView` is stubbed after `openGroupReservation(id)`.
  - Availability by API: replay `Sidebar/Get_AvailabilitySummary` `{numberOfDays, from_Date:'YYYY-MM-DD', …}` with headers taken
    from any live request; data is in `availabilitySummaryRoomTypeWise[].dateWiseData[].avl_With_Booking` (= eye/watch grid).
    The eye/watch Filter → Date From typed + Enter did not apply in this build (grid stayed on the business date).
  - CDP port 9561 was taken by another session's browser: pick a free port (9573 used) and never attach to someone else's.

## Full Housekeeping module run, user CR01 (verified 2026-12-26 evening, BDAR, CDP probes port 9611, business date 26/11/2026)

Bug list with steps: `testcases/BDAR_Housekeeping_CR01_Bug-List_2026-12-26.md` (25 bugs; evidence folder next to it).
Housekeeping menu = HouseKeeping Operations (`HK09_QHK09`), Lost & Found (`HK09_QHK02`), Mark Discrepancy, Room Cleaning; setup
screens Maid List (`SSNC01_MDMS01`, `CommonMaster/GetMAID|CreateMAID|UpdateMAID|ValidateMAID`) and HK Status
(`SSNC01_RMHKSTATUS`, `CommonMaster/UpdateRoomHouseKeepingStatusTypes`). CR01 rights: HK Status LOG + UPDATE only; Maid List
has no delete (row checkboxes and Delete disabled).

**New defects:** P-OOO on an OCCUPIED room for dates inside the stay now SAVES (202 gone) and availability counts the room twice;
Assign Maid empty room table + Save sends nothing again (regressed after the morning fix); filter "Get Rooms qualified for
cleaning" + another filter + red clear button sends `cleaningDays:"Yes"` → 400, and the sticky filter then errors on every open
until the box is unticked; column-scoped grid search (All ▾ → Room No etc.) finds nothing except PAX/Floor; future Date shows
stay-over rooms as VA; Mark Dirty also ends T-OOO; House Position "Stay Thru" = occupied count, Hourly Summary 0 departures;
Help → 404 page; "Scheduled For Cleaning" returns all rooms; Set Default Filter saved (`Commons/Save_UserWiseFilters`) but never
applied; Lost & Found claim without name/date, claim before found date, future found date, Estimated Value letters → raw 400,
Lost Item has no reporter fields; Maid List / HK Status accept spaces-only code/description.

**Driving notes:**
- Legends: one HK status + one selling status combine (AND); legend and filter state is sticky across navigation. Clear-all =
  `filter-control button.btn-soft-danger` (absent when the only chip is the cleaning chip, which has no ×).
- HK Ops grid renders 25 rows (virtual); read `HouseKeepingOperations/GetHouseKeepingData` instead (array; `room_No` has leading
  spaces; PAX column = `pax` = Mark Discrepancy PAX(HK), not the guest count; `ocCnt` / `expectedDeparture` feed the counters).
- Filter panel dropdowns are `app-smart-dropdown[formcontrolname=roomType|sellingStatus|hkStatus|block|section|floor|discrepancy|
  roomFrom|roomTo|roomNo|assignedTo]`; option lists are virtual (20 rendered; scroll for more). Date = flatpickr
  (`_flatpickr.setDate`). Quick buttons are plain buttons: `getByText(name, {exact:true})`.
- T-OOO / P-OOO row dates: `tbody tr input[type=hidden]` → `_flatpickr.setDate(...)`; P-OOO Date_To is exclusive (adjacent
  periods 28–30 and 30–02 cost one room on 28, 29, 30, 01). Release has no confirmation.
- Assign Maid Dates: `input[type=hidden]` `_flatpickr.setDate([from,to])`.
- Mark Discrepancy toolbar: ALL toggle `button[title=ALL]` (on = only discrepancy rows), Save button has `title="Filter"` (the
  real filter is the 2nd `[title=Filter]`), clear one room = `.sdd-clear` in the status cell + PAX 0 + Save.
- Room Cleaning rows: `[data-col-field="all_Days|sunday…saturday"] input`; toolbar `button[title=Save]`.
- Lost & Found: New `button[title=New]`, row `[title=Open]` / `[title=Log]`, grid search `input[placeholder=Search]`; Item =
  `app-smart-dropdown[formcontrolname=item_Code]` (MT01/MM/MT/MC/PA); save `LostAndFoundMaintenance/SaveLostAndFoundMaintenance`
  (spInd I/U); filter radios `label[for=guest|unclaimed|claimed|lostrtyu4|found|…]` → Search.
- Maid List add = `button:has(i.mdi-plus-circle)`; duplicate check is case-insensitive ("Code Already Exists", swal arrives >2 s).
- Availability by API from a probe: capture headers from any live `Webwish_API` request, then POST
  `Sidebar/Get_AvailabilitySummary` `{numberOfDays, from_Date, room_Type:''}`; per type `dateWiseData[].day` + `avl_With_Booking`.
- Re-login over CDP with LoginPage while `session.ts` also handles dialogs logs "No dialog is showing" but the login completes.
