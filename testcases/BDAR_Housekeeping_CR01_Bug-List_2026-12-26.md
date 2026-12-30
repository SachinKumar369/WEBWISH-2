# WebWish QC2: Housekeeping module, full test with user CR01: bug list and how to reproduce each bug

**Property:** DEMO HOTEL (code BDAR) · **User:** CR01 (Cristina Mishra) · **Tested:** 26/12/2026 · **Business date during the test:** 26/11/2026

Screens covered: HouseKeeping Operations (grid, legends, search, filter, card view, toolbar, all status buttons, T-OOO, P-OOO, Assign Maid, View Room Details), Mark Discrepancy, Room Cleaning, Lost & Found, Maid List and HK Status.
Earlier bug IDs from `BDAR_HK-Task-Groups_Bug-List_2026-12-26.md` (user CR02) are given as "earlier BUG-nn" where a bug was seen again.
Screenshots are in `BDAR_Housekeeping_CR01_2026-12-26_evidence/`.

---

## Part A: Before you start

### A1. Log in

1. Open `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`. This link opens the DEMO HOTEL login.
2. Log in as **CR01** with the password from the QA lead. DEMO HOTEL opens directly on the dashboard.
3. The footer shows `Business Date: dd/mm/yyyy`. The app treats this date as "today". Write it down.

### A2. How to open a screen

Use the **Search…** box at the top left of the dark header. Do not type links into the browser address bar, because the app refuses them with "Invalid Login Url!".

| Screen | Type | Click |
|---|---|---|
| HouseKeeping Operations | `housek` | **HouseKeeping Operations** |
| Mark Discrepancy | `discrep` | **Mark Discrepancy** |
| Room Cleaning | `clean` | **Room Cleaning** |
| Lost & Found | `lost` | **Lost & Found** |
| Maid List | `maid` | **Maid List** |
| HK Status | `hk` | **HK Status** |

Picking the screen you are already on does not reload it. Open another screen first.

### A3. Words used in this document

| Term | Meaning |
|---|---|
| Bottom bar | The blue button bar that appears at the bottom of HouseKeeping Operations once a room checkbox is ticked (View Room Details, Mark Clean, Mark Dirty, Mark Inspected, Maid-In, Re-Check, Set Permanent Out of Order, Set Temporary Out of Order, Assign Maid) |
| T-OOO / P-OOO | Temporary / Permanent Out Of Order |
| HK status codes | CL clean, DI dirty, IN inspected, MI maid-in, RC re-check, TO temporary out of order |
| Selling status codes | VA vacant, OC occupied, PO permanent out of order |
| Filter panel | Funnel button at the top right of HouseKeeping Operations → "House Keeping Filters" side panel with **Apply** |
| Red clear button | Small red funnel-with-x button at the end of the filter chips, below the screen title |

### A4. Pick your test rooms

On HouseKeeping Operations, type the room number in the grid search box and press Enter. Tick the checkbox of the row to select it.
- **Vacant room:** any row with Selling Status **VA** and HK status **IN**, e.g. 105.
- **Occupied room with a long stay:** a row with Selling Status **OC** whose Stay Dates end several days after the business date, e.g. 212 (26 Nov to 12 Dec 2026 during this test).

Put every room back the way you found it when you finish.

### A5. Why a bug may not reproduce

- Filters on HouseKeeping Operations stay applied when you leave the screen and come back. Check the chips under the title and remove them with the red clear button before each test.
- If an error message keeps appearing every time HouseKeeping Operations opens, see BUG-03 for how to get out of it.

---

## Part B: What was tested and what works

| Area | Result |
|---|---|
| Legends (Dirty, Clean, Inspected, T-OOO, Occupied, P-OOO, Vacant…) | Work. One HK status and one selling status can be combined |
| Grid search on all columns | Works. Column-scoped search does not (BUG-04) |
| Filter panel: Room Type, Selling Status, HK Status, Block, Section, Floor, Discrepancy, Room Number, Room From/To, Assigned To | Return the right rooms |
| Quick buttons Expected Departures, Stay Through, Day Use, Same Room Arr/Dep, Expected Arrivals | Work alone. Expected Arrivals is 0 because today's 3 arrivals have no room yet, which is correct |
| Card view, grouping by Room Type / Floor / Section, Select All | Work. Select All respects the search box |
| Person icon on an occupied row | Opens Guest Details |
| Export | Downloads `HouseKeeping_<date>.xlsx` |
| Log | Shows the change history |
| Mark Dirty / Maid-In / Re-Check / Mark Clean / Mark Inspected, Yes and No | Work |
| Mark Clean on a room with a discrepancy | Keeps the discrepancy |
| T-OOO: remarks required, past time refused, header Apply + Override Text, bulk save, release | Work |
| P-OOO on a vacant room: remarks required, To after From, past From refused, overlap refused, adjacent period, availability −1 per night, release restores | Work |
| P-OOO starting on the business date | Room becomes PO at once. Mark Clean keeps the P-OOO |
| Mark Discrepancy: set status + PAX, clear one room with ×, filter, ALL toggle | Work |
| Room Cleaning: day ticks, All Days, save, feeds "Get Rooms qualified for cleaning" | Work |
| Lost & Found: required fields, Found and Lost entries, edit, claim, filters, log | Work, with the bugs below |
| Maid List: add, duplicate code refused (also lower case), edit, inactive maid hidden from lists | Work |
| HK Status: edit description | Works |

---

## Part C: Bugs

### High

#### BUG-01 A Permanent Out of Order can be saved on a room where a guest is staying, and availability then counts the room twice · NEW (regression)

Earlier builds refused this with error 202 ("room assigned").

1. Open **HouseKeeping Operations**. Search an occupied room whose stay ends several days after the business date (A4), e.g. **212**. Tick it.
2. Bottom bar → **Set Permanent Out of Order**.
3. In the room row, set **Date From** to a date inside the guest's stay (here 01/12/2026) and **Date To** two days later (03/12/2026). Type a Remarks text. Tick the row checkbox.
4. Click **Save Selected Rooms**.

- **Expected:** the save is refused because the room is occupied on those dates.
- **Actual:** "Details created/updated successfully." Reopening the dialog lists the saved period. The eye/watch **Availability** for Classic Pool King drops by 1 on 01/12 and 02/12 (81 → 80, 79 → 78), because the room is counted as both occupied and out of order.
- **Clean up:** reopen the dialog, tick the saved row, click **Release Selected Rooms**.
- Evidence: `bug_poo_occupied.png`.

#### BUG-02 Assign Maid: the ticked rooms are not listed, and Save does nothing · regression of earlier BUG-20 area

The CR02 run on the morning of 26/12/2026 found this working. With CR01 in the afternoon it fails again.

1. **HouseKeeping Operations** → tick a vacant room, e.g. **105**.
2. Bottom bar → **Assign Maid**. The "Assign Maids" panel opens.
3. Look at the room table (Room, Type, F/O, HK, Credits…).
4. Pick **Dates** in the calendar (click the start day, then the end day). Pick a maid in **Assigned To**. Optionally switch on "Override Exisiting Assignments". Click **Save**.

- **Expected:** the table lists room 105, and Save assigns the maid. The grid's Assigned To column then shows the maid.
- **Actual:** the table stays empty in list view and in card view. Save sends no request and shows no message. The panel stays open, and the room has no maid.
- Evidence: `maid_panel.png`, `bug_maid_empty.png`.

#### BUG-03 Filter: the red clear button breaks the screen when "Get Rooms qualified for cleaning" is used, and the error then comes back every time the screen opens · NEW

1. **HouseKeeping Operations** → funnel button → tick **Get Rooms qualified for cleaning**.
2. Click a quick button, e.g. **Expected Departures**. Click **Apply**. The grid shows a few rooms, and two chips appear.
3. Click the **red clear button** at the end of the chips.

- **Expected:** all filters are removed and all rooms show.
- **Actual:** error "One or more validation errors occurred." The request sends `cleaningDays: "Yes"` instead of true. The chip "Get Rooms Schedule For Cleaning : Yes" stays and has no × of its own. From then on, every **Apply** and every reopening of HouseKeeping Operations shows the same error.
- **Way out:** open the filter panel, untick "Get Rooms qualified for cleaning", click Apply.
- Evidence: `bug_yes_400.png`.

### Medium

#### BUG-04 Grid search limited to one column finds nothing for most columns · NEW

1. **HouseKeeping Operations**. Click the blue **All** button next to the search box and pick **Room No**.
2. Type `109` in the search box and press Enter.
3. Repeat with Room Type `DMT`, HK Status `CL`, Selling Status `PO`, Assigned To `Ayeshan`, Guest Tags `REG`, Stay Dates `24 - 26 Nov 2026`, D/S `OC`.

- **Expected:** the rows whose column contains the text.
- **Actual:** "No rooms match" for all of them, even for values visible on screen. Only **PAX** and **Floor** work. With **All** selected, the same texts are found.

#### BUG-05 On a future date, rooms with a guest staying over show as Vacant · NEW

1. **HouseKeeping Operations** → funnel → **Date**: pick the day after the business date (here 27/11/2026) → **Apply**.
2. Search **212** (a guest staying until 12/12/2026).

- **Expected:** Selling Status **OC**.
- **Actual:** **VA**, next to the stay dates "26 Nov - 12 Dec 2026". On that date no row is OC at all, while the Occupied counter says 7. The same happens on 01/01/2027 (counter 3, no OC row).
- **Clean up:** set the Date back to the business date and Apply.
- Evidence: `bug_future_vacant.png`.

#### BUG-06 Every status button ends a Temporary Out of Order without warning · seen again, wider than earlier BUG-06

Earlier BUG-06 reported this for Mark Clean only. Mark Dirty does the same.

1. Put vacant room **105** on T-OOO (bottom bar → Set Temporary Out of Order → tick the row → Till Time later than now → Remarks → Save Selected Rooms). HK Status becomes **TO**.
2. Tick 105 again → **Mark Dirty** → **Yes**.

- **Expected:** a warning that the room is out of order, or the T-OOO is kept.
- **Actual:** HK Status becomes DI, and the T-OOO record is gone. Reopening the T-OOO dialog shows an empty new row.

#### BUG-07 House Position panel shows wrong numbers · NEW

1. **HouseKeeping Operations** → first toolbar button (chart icon, tooltip "House Position/ Hourly Summary").

- **Actual:**
  - "Stay Thru 39/377" is the occupied count. Only 3 occupied rooms arrived before today and stay past today (7 if today's check-ins are included). The grid's **Stay Through Rooms** quick button also returns 3.
  - "Expected Departures 30" here, while the grid counter says "32|Departures".
  - Hourly Summary says "Total Expected Departures 0" and shows an empty chart while 30 rooms are due out.
  - "Clean Rooms 1/377" ignores the 330 Inspected rooms, and there is no Inspected line.
- Evidence: `tb_HousePositionHourlySummary.png`.

#### BUG-08 Help button shows a server error page · NEW

1. **HouseKeeping Operations** → **?** (Help) toolbar button.

- **Actual:** a window "Server Error – 404 - File or directory not found."
- Evidence: `tb_Help.png`.

#### BUG-09 "Scheduled For Cleaning" returns every room · NEW

1. **HouseKeeping Operations** → funnel → click **Scheduled For Cleaning** → **Apply**.
2. Compare with: funnel → tick **Get Rooms qualified for cleaning** (nothing else) → **Apply**.

- **Expected:** both show the rooms whose day is ticked in Room Cleaning (4 rooms on Thursday 26/11/2026: 101, 102, 105 while it was ticked, 107).
- **Actual:** Scheduled For Cleaning returns all 377 rooms. The checkbox returns the right 3–4 rooms.

#### BUG-10 Set Default Filter is saved but never used · NEW

1. **HouseKeeping Operations** → funnel → **Floor**: 9th Floor → **Set Default Filter**. Message "Details created/updated successfully."
2. Open another screen, then HouseKeeping Operations again. Also try logging out and in again.

- **Expected:** the screen opens filtered on the 9th floor.
- **Actual:** it opens with all 377 rooms. The saved filter also stores the date of the day it was saved.
- **Clean up:** funnel → clear all fields → Set Default Filter.

#### BUG-11 Lost & Found: an item can be marked claimed with no claimant and no date, or with a claim date before the found date · NEW

1. **Lost & Found** → **+** → Found Item. Fill Item, Item Description, Found By, Found Date/Time, Location → **Save**.
2. Open the new row (pencil) → choose **Claimed by Guest** → leave Guest Name and Claimed on Date/Time empty → **Update**.
3. Open it again → set **Claimed on Date/Time** to a day before the Found Date → **Update**.

- **Expected:** claimant name and claim date required, and the claim date not before the found date.
- **Actual:** both saves succeed. The row still shows "Found" in the Action column after it is claimed.

#### BUG-12 Lost & Found: a found date after the business date is accepted · NEW

1. **Lost & Found** → **+** → set **Found Date/Time** to a date after the business date (here 20/12/2026, business date 26/11/2026) → fill the other required fields and Location → **Save**.

- **Expected:** refused, an item can't be found in the future.
- **Actual:** saved. The grid shows 20/12/2026.

#### BUG-13 Lost & Found: Estimated Value accepts letters and then fails with a raw error · NEW

1. **Lost & Found** → **+** → **Estimated Value**: type `abc-5.5e` → fill the required fields → **Save**.

- **Expected:** only numbers can be typed, or a clear message.
- **Actual:** the text is accepted on screen. Save answers "One or more validation errors occurred." with no hint of the field. A valid amount is then shown with four decimals ("500.0000").

#### BUG-14 Lost & Found: a Lost Item has no field for who lost it · NEW, to confirm with the product owner

1. **Lost & Found** → **+** → choose **Lost Item**.

- **Actual:** only Item, value, perishable, Item Description, Remarks, Estimated Value, Other Reference No and Lost Date/Time are offered. There is no guest name, contact, room or location. Saved lost reports can't be traced to a guest, and Room-or-Location is not required as it is for found items.
- Evidence: `lf_lost.png`.

#### BUG-15 Maid List: a maid with a blank code and blank name can be saved · NEW

1. **Maid List** → **+** → **Code**: three spaces, **Description**: three spaces → **Save**.

- **Expected:** "Code is required" / "Description is required".
- **Actual:** saved. The list gets an empty row, and the **Assigned To** drop-downs on HouseKeeping Operations get an empty option.
- **Clean up:** CR01 can't delete maids (row checkboxes and the Delete button are disabled). This run left the blank maid and a test maid **QAC1** "QA Maid CR01 inactive", both set to inactive. A user with delete rights must delete them.

#### BUG-16 Mark Discrepancy: Clear Pax and Clear Discrepancy wipe every room without asking · seen again (earlier BUG-07)

1. **Mark Discrepancy** → **More** → **Clear Pax** (or **Clear Discrepancy**).

- **Actual:** every room's PAX(HK) or discrepancy is cleared on screen at once, with no confirmation. Save would store it for all rooms. Leaving the screen gives no "unsaved changes" warning, so the changes are just dropped. Don't press Save when testing.

#### BUG-17 Mark Discrepancy: PAX(HK) accepts impossible values · seen again (earlier BUG-08), plus new details

1. **Mark Discrepancy** → double-click the PAX(HK) cell of a vacant room → type a value → **Save**.

- **Actual:**
  - `-1` or `256`: raw error "The conversion of the nvarchar value '256' overflowed an INT1 column…(500)". The grid keeps showing the rejected value.
  - `255`: saved for a 2-person room.
  - `1.5`: silently saved as 1.
- **Clean up:** clear the status with the × in the cell, set PAX(HK) to 0, Save.

### Low

#### BUG-18 Grid counters disagree with each other · NEW

- The **Total** button stays at 377 when the search box narrows the grid to one row.
- "39|Occupied" while only 37 rooms are OC in the grid. The dashboard says 40 in-house.
- "32|Departures" while the Expected Departures filter and House Position show 30 rooms.
- The Arrivals / Occupied / Departures buttons fall to 0 when a legend such as Clean or Vacant is clicked.

#### BUG-19 Filter panel accepts bad input silently · NEW

- Room From 110, Room To 101 (reversed): no message, 0 rooms.
- A Date before the business date is dropped without a message, and the Date chip disappears.
- The red clear button leaves "Get Rooms qualified for cleaning" ticked in the panel, so it comes back on the next Apply.
- Quick buttons show no selected state. Their chips show codes ("Quick Search : EA", "ED", "EAED", "DU", "PA", "SC"). The Assigned To chip shows the maid code ("7F") instead of the name.

#### BUG-20 View Room Details ignores the selected room · NEW

1. Tick one room → bottom bar → **View Room Details**.

- **Actual:** the "Room Details" window lists all 377 rooms grouped by maid, not the selected room.
- Evidence: `room_details.png`.

#### BUG-21 T-OOO dialog: small gaps · NEW

- Remarks of only spaces pass the "Please fill the Remarks" check and are saved as an empty remark.
- An active T-OOO can't be extended or edited. Till Date and Time look editable, but only **Release Selected Rooms** is offered.
- **Release Selected Rooms** works at once without asking. The room always comes back **DI**.
- Opening T-OOO on a P-OOO room shows only "Could not change status of all Rooms selected. Please Re-Check", without saying why.
- Opening T-OOO on an occupied room shows an empty dialog with no message (earlier BUG-17).
- Evidence: `too_dialog.png`.

#### BUG-22 Mark Discrepancy and Room Cleaning: misleading buttons · NEW

- Mark Discrepancy: the **Save** button's tooltip says "Filter".
- Save with no changes posts an empty list and still says "Details created/updated successfully." on both screens.
- Mark Discrepancy: the **ALL** toggle, when switched on, shows only the rooms with a discrepancy.
- Mark Discrepancy: Selling Status(FO) is blank for P-OOO rooms (e.g. 115).
- Room Cleaning: unticking one day of an All Days room leaves All Days ticked (earlier BUG-19).
- Evidence: `ds_screen.png`.

#### BUG-23 Lost & Found: small validation and display issues · NEW

- **Contact** accepts letters (`abcdXYZ` saved).
- Message "Either Room No or Location!" doesn't say what to do.
- No delete function, so test entries stay. This run left "QA CR01 test charger" (found, claimed) and "QA CR01 lost adaptor" (lost).
- The **Item** list offers only 5 items (metal keys, mobile charger, power adaptor). Older records use other articles such as clothes or medicine.

#### BUG-24 HK Status: a description of spaces is accepted · NEW

1. **HK Status** → pencil on **MI** → **Description**: three spaces → **Update**.

- **Actual:** saved, so the status shows with no name anywhere. This run restored "MAID-IN" right away.

#### BUG-25 Texts · seen again (earlier BUG-25) and new

- "Overrride Text" in the T-OOO and P-OOO dialogs.
- "Override Exisiting Assignments" in Assign Maids.
- Discrepancy codes "DO NOT DISTURBB" and "Kl".
- Maids named "***" (codes 101, 102, 103, PFS).
- T-OOO / P-OOO chip "For Date : 2026-11-26" and the overlap message "2026-11-28 - 2026-11-30 overlaps with…" use yyyy-mm-dd, while the rest of the app uses dd/mm/yyyy.

---

## Part D: Test data left on QC2 by this run

| Item | State | Action needed |
|---|---|---|
| Rooms 105, 111 (status changes, T-OOO, P-OOO, discrepancy, Room Cleaning) | Restored to IN / VA, no discrepancy, Room Cleaning Sunday only | None |
| Room 212 P-OOO 01–03/12/2026 | Released. Availability back to normal | None |
| HK Status MI description | Restored to MAID-IN | None |
| CR01 default filter on HouseKeeping Operations | Reset to empty | None |
| Maid with blank code, maid QAC1 "QA Maid CR01 inactive" | Inactive | Delete with a user that has delete rights |
| Lost & Found "QA CR01 test charger", "QA CR01 lost adaptor" | Saved | No delete function exists |
