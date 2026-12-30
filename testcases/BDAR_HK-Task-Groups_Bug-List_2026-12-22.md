# WebWish QC2 – Housekeeping, Task Management and Groups: bug list with steps to reproduce (DEMO HOTEL / BDAR, tested 21–22/12/2026)

**Common preconditions (all bugs):** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR02** (CRISTAL YADAV), property BDAR (DEMO HOTEL, auto-selected), business date 24/11/2026.
- *HK Operations:* header search "HouseKeeping Operations" → type the room in the grid search → tick the row → bottom bar.
- *Group:* Group Management → open the group (`…/RC/<group id>`). Test group QACR02G1 (201181261215, conf 10149749), 15–17/12/2026, rate WLKRO, block 2 × Deluxe Sea King (DSK).
- Everything created was undone afterwards: rooms 105/107/109 back to DI/VA, discrepancies restored, groups 201181261215 / 201182261215 / 201183261220 and their members CANCELLED. Tasks "QA CR02 TASK 2112A" (Completed) and "…2112B" (Cancelled) remain because tasks cannot be deleted from there.
- Evidence: `testcases/BDAR_HK-Task-Groups_2026-12-22_evidence/`.

## Result per checklist item

| # | Function | Result |
|---|---|---|
| 61 | Update House Keeping status | Pass (DI → CL → IN → MI → RC → DI). See BUG-09 for T-OOO rooms |
| 62 | T-OOO | Pass with bugs (BUG-09, BUG-21) |
| 64 | P-OOO | Pass (to-before-from and occupied room refused, set and release work) |
| 67, 68, 71 | Issue / return / loan item | **Not available** (BUG-06) |
| 69, 72 | Update Discrepancy Status | Pass with bugs (BUG-10, BUG-11) |
| 70, 73 | Room Cleaning Schedule | Pass (minor BUG-24) |
| 74 | Maid assignment | **Fail** (BUG-01) |
| 75 | Enter Task | Pass (minor BUG-20) |
| 76 | Assign Task | Pass |
| 77 | Modify Task & Assignment | **Fail** (BUG-02, BUG-03) |
| 78 | Complete / cancel Task | Pass from the task header, fail from the assignment (BUG-02, BUG-03) |
| 79 | Create Group Master | Pass |
| 80 | Modify Group Master | Pass with bugs (BUG-12, BUG-19) |
| 81 | Cancel Group Master | Pass (7628 while a block exists, then cancelled) |
| 82 | Copy Group | **Fail** (BUG-04) |
| 83 | Add autopost with inventory item | Pass with bugs (BUG-17) |
| 84 | Add inclusion (terms) | **Not available** (BUG-08) |
| 85 | Email documents | Partly (BUG-18). Mail server is configured; it only rejected the reserved test address, so no real mailbox was used |
| 86 | View documents | Pass with bugs (BUG-05) |
| 87 | Add group block | Pass |
| 88 | Mark as Tentative | **Not available** (BUG-07) |
| 89 | Confirm a Group Master | No action; NO BLOCK → CONFIRMED automatically when a block is added (BUG-07) |
| 90 | Create Rooming List | Pass (members don't inherit the group Domicile until Download Details, BUG-22) |
| 91 | Add PAX | Pass (block PAX not updated, BUG-16) |
| 92 | Add Sharer | Pass with bug (BUG-15) |
| 93 | Proforma Invoice | **Fail** (BUG-05) |
| 94 | Cancel Group Member | Pass (reasons now load; remarks mandatory) |
| 95 | Group Billing Mask | Pass with bug (BUG-14) |
| 96 | Member Billing Mask | **Fail** (BUG-13) |
| 97 | Group Movement | Pass (dates outside the group refused) |
| 98 | Download Details | Pass (minor BUG-25) |

---

## High

### BUG-01 Assign Maid: Save does nothing and the selected rooms are not listed
1. HK Operations → tick room 105 → **Assign Maid**.
2. The "Assign Maids" panel opens; the room table (Room / Type / F/O / HK / Credits / Block / Floor / Section) is **empty** although 105 is ticked.
3. Dates = 24/11/2026 (also tried 24/11–25/11), Assigned To = Mahi, with and without "Override Exisiting Assignments" → **Save**.
- **Expected:** the maid is assigned to room 105 and shown in "Assigned To".
- **Actual:** nothing happens: no request, no message, panel stays open. Save with empty fields does show "Date is required." / "Maid is required.", so the button is live. Maid assignment is impossible. (Evidence: `assign-maid-no-save.png`.)

### BUG-02 Task assignment: changing the assignment status fails with a raw 400
- **Data:** task "QA CR02 TASK 2112A", 24–26/11/2026, Area CAR PARKING, one assignment to department HOUSE KEEPING (Pending)
1. Task Management → task row ✎ → assignment row ✎.
2. Status shows "Pending" with "Limit reached · 1 / 1": remove the Pending chip, choose **Completed** → Update.
3. Task Management form → **Update** → "Do you want Complete the Main Task?" → Yes.
- **Expected:** assignment and task saved as Completed.
- **Actual:** "Error One or more validation errors occurred." `UpdateTaskHeader` 400: the UI sends `TaskAssignment[0].task_status: ["C"]` (an array from the multi-select) instead of `"C"`. Nothing is saved. Same as on WEBMI (15/12).

### BUG-03 A task without assignments can't be updated, completed or cancelled
1. Task Management → ⊕ → Date From 24/11/2026, Date To 25/11/2026, Status Pending, Area LOBBY, Description "QA CR02 TASK 2112B" → Save.
2. Open the task (✎) → change Status to **Cancelled** (or edit the description) → **Update**.
- **Expected:** the task is updated / cancelled.
- **Actual:** nothing happens: no request, no message, no console error. It works only after an assignment is added first.

### BUG-04 Copy Group creates an extra duplicate of the source group with its block
1. Open QACR02G1 (CONFIRMED, block 2 DSK on 15–16/12, 1 room picked up) → More → **Copy Group**.
2. The dialog already lists the source row (QACR02G1 15–17/12 CF). ⊕ → Name QACR02G1C, Arrival 20/12/2026, Departure 22/12/2026 → Ok → **Save** → "Details created/updated successfully."
3. Group Management → search "QACR02".
- **Expected:** one new group QACR02G1C (20–22/12).
- **Actual:** two new groups: **201182261215 "QACR02G1" 15–17/12 CONFIRMED with Total Blocked 4** (2 rooms × 2 nights taken from inventory again) and 201183261220 "QACR02G1C" NO BLOCK. `CopyGroupDetails` sends the source row together with the new row. Still open since November.

### BUG-05 Group Proforma Invoice / Confirmation / Amendment letters: wrong totals and a report error
- **Data:** QACR02G1, block 2 × DSK for 2 nights, 1 room picked up (member QARLONE + sharer QASHARER)
1. Group → Sections → View/Print Document → **Proforma Invoice** → View.
2. Repeat with **Confirmation Letter** and **Amendment Letter**.
- **Expected:** 2 rooms × 2 nights = 4 room-nights, tax for every night, no technical text.
- **Actual:**
  - Proforma prints "Data retrieval failed for the subreport, 'Subreport1', located at: D:\WEBWISH\WEBWISH_Published\Webwish_Report\RDLCFiles\Global\RoomingListLetter.rdlc. Please check the log files…" (server path exposed; rooming list missing).
  - Rows "DSK 1 room" + "DSK α 2 rooms" → **Grand Total 3 rooms** (picked-up room counted twice), Room Nights 4.
  - Tax 125.90 per row = one night only: 619.65 × 2 + 125.90 = 1,365.20 (should carry 2 nights of tax). Grand Total 3,969.71.
  - "Dear :" blank, Address blank; the Proforma header has empty Telephone/FAX while the letters show them; the Confirmation Letter says "your reservation stands amended".
  - Evidence: `group-proforma.png`, `group-confirmation.png`, `group-amendment.png`.

### BUG-06 Loan items: no function to loan, issue or return an item (items 67, 68, 71)
- Header search "loan" finds nothing. Items Master and Lost & Found have no loan option; the in-house guest Sections / More and Cashiering menus have none either. Not testable.

### BUG-07 Group status: no Tentative and no Confirm action (items 88, 89)
1. Create a group (No-Block) → status NO BLOCK. Add a block → status becomes CONFIRMED automatically.
2. Check the group edit form (✎), More (Cancel Group / Checkin Group / Copy Group / View Cashiering) and the Group Management legends.
- **Expected:** a group can be marked Tentative and later Confirmed.
- **Actual:** no status field or action anywhere.

### BUG-08 Group inclusions / terms can't be added (item 84)
- Sections (Group Bill Routing, Billing Details, Download Details, Member Bill Routing Details, Movement, Notes, Preferences and Deposit Details, Task Details, View/Print Document), the edit form and Additional Services have no inclusion or terms field.

---

## Medium

### BUG-09 Mark Clean on a T-OOO room silently ends the Temporary Out of Order
1. HK Operations → room 107 (DI, VA) → Set Temporary Out of Order → row Till Date 25/11/2026, Time 12:00, Remarks "QA TOOO" → tick the row → Save Selected Rooms → 107 shows **TO**.
2. Tick 107 → **Mark Clean** → Yes.
3. Tick 107 → Set Temporary Out of Order.
- **Expected:** Mark Clean refused (or a warning) while the room is T-OOO; the T-OOO ends only through "Release Selected Rooms".
- **Actual:** 107 becomes CL and the T-OOO record is gone (dialog shows a blank new row, Till Date reset, no Release button). No confirmation, no release log.

### BUG-10 Clear Discrepancy clears every room, and a single discrepancy can't be removed
- **Data:** room 102 already has discrepancy VA (set by someone else)
1. Mark Discrepancy → double-click Selling Status(HK) of room 101 → OCCUPIED/VACANT… choose **VACANT** → Save → saved.
2. Click room 101 → More → **Clear Discrepancy**.
- **Expected:** only 101 is cleared (and a confirmation is asked).
- **Actual:** the column is cleared for **every** room on screen (102 loses its VA too), with no confirmation; a Save then removes all of them. The dropdown has no blank option, so this is the only way to remove one room's discrepancy (I had to re-enter 102 before saving).

### BUG-11 Discrepancy PAX accepts negative or large values and returns a raw SQL error
1. Mark Discrepancy → room 105 → Selling Status(HK) OCCUPIED → double-click PAX(HK) → **-3** → Save.
2. Repeat with **300**.
- **Expected:** field validation (0–max pax).
- **Actual:** "Error The conversion of the nvarchar value '-3' overflowed an INT1 column. Use a larger integer column. (500)" (same for 300). The grid keeps the invalid value until Refresh.

### BUG-12 Group edit: Release Block On is emptied and Save gives a raw 400
1. Open QACR02G1 → header ✎ → Release Block On → type **16/12/2026** (after the arrival 15/12) → Save.
- **Expected:** "Release Block On must be before arrival" (field is mandatory).
- **Actual:** the picker silently clears the field, the form doesn't flag the empty mandatory field, and Save sends `release_Block_On: ""` → "Error One or more validation errors occurred." (400).

### BUG-13 Member Bill Routing is saved on the group but never applied to members (item 96)
1. Group → Sections → Member Bill Routing Details → ⊕ → Department BANQUETS, Account BANQUET RENTAL, 15–16/12/2026, **Transfer To Account** (Account Id 201181261215 pre-filled) → Save → panel **Save** → "Details created/updated successfully." (`UpdateMemberBillMask`).
2. Open member QARLONE (107601261215) → Sections → Bill Routing.
- **Expected:** the route BQ/RN → account 201181261215 is on the member.
- **Actual:** the member's Bill Routing is empty.

### BUG-14 Group Bill Routing: Account list isn't filtered by Department (item 95)
1. Group → Sections → Group Bill Routing → ⊕ → Department **BANQUETS** → open Account.
- **Expected:** only Banquet accounts.
- **Actual:** every account is offered (A/P GUEST BALANCE REFUND, AMEX CARD, AMWAJ…). BANQUETS + **AMEX CARD** → folio 2 → Save is accepted and stored (BQ / AX).

### BUG-15 Add Sharer bypasses the room-type pax limit (item 92)
1. Member QARLONE → stay ✎ → Adults 2 → Update. "+ Add Pax" PAXQA → saved (Accompanying Pax 1).
2. "+ Add Pax" again → "Pax Count cannot greater than as defined in Room Type. (23589)" (DSK holds 2).
3. Sections → Sharers → add sharer QASHARER (15–17/12).
- **Expected:** the sharer is refused like the extra pax (room already has 2 adults).
- **Actual:** the sharer is added: the DSK room now has 3 persons.

### BUG-16 Group block PAX column is not updated (item 91)
- After step 1 and 3 of BUG-15 (member 2 adults + sharer), the Group Block still shows PAX **1** on 15 and 16 Dec.

### BUG-17 Group Additional Services: error closes the panel; service not in the Bill Summary (item 83)
1. Group → + Add Services → tick EXTRA BED → Next → 15–16/12/2026, Amount 100, Item Code **MOBILE CHARGER**, Item Quantity 999 → Save.
2. The panel closes with "Item Qty cannot be more than configured Qty. (23463)"; all input is lost. (Quantity 1 is refused too for MOBILE CHARGER; POWER ADAPTOR qty 1 saves.)
3. Add EXTRA BED with POWER ADAPTOR qty 1 → saved → Additional Services (1).
- **Expected:** the panel stays open on error; the service appears in the group Bill Summary / future postings.
- **Actual:** the Bill Summary shows only ROOM CHARGES (1 Room) 1,239.30, Total 1,491.11.

### BUG-18 Email document: "To" not pre-filled with the group's email (item 85)
1. Group edit → Email Id qa.cr02@example.com → Save.
2. Sections → View/Print Document → Confirmation Letter → Email mode.
- **Expected:** To = the group email.
- **Actual:** To and CC are empty (read-only until clicked); the user must type it.

---

## Low

### BUG-19 Group Contact Number accepts letters
- Group edit → Contact Number **abcd** → Save → saved and shown in the header.

### BUG-20 Task date validation message is backwards
- Task Management ⊕ → Date From 26/11/2026, Date To 25/11/2026 → Save → "Date From should be Greater" (should say Date To must be on or after Date From).

### BUG-21 T-OOO dialog on an occupied room opens empty with no message
- HK Operations → tick occupied room 104 (stay 23–26 Nov) → Set Temporary Out of Order → the dialog has no rows and no explanation.

### BUG-22 Rooming-list members don't inherit the group Domicile
- Create a rooming-list member on a group with Domicile India → member's Domicile Code is "—" until Sections → Download Details → Member Domicile is run.

### BUG-23 Task assignment status is a multi-select limited to 1 value
- Assignment ✎ → Status shows "Limit reached · 1 / 1": Completed / Cancelled can't be picked until the Pending chip is removed. In the same edit form, User is flagged red (required) although the assignment was saved with a Department.

### BUG-24 Room Cleaning: All Days not ticked when every day is ticked
- Room 105 → tick Sun–Sat one by one: All Days stays unticked until Save + Refresh. The column header reads "Thr" instead of "Thu".

### BUG-25 Download Details: Value column is empty
- Sections → Download Details lists the fields (Business Source, Market Segment, Member Domicile…) with an empty "Value" column, so the user can't see what will be copied to the members.

### BUG-26 Texts and typos
- T-OOO / P-OOO dialogs: "Overrride Text". Assign Maid: "Override Exisiting Assignments". Rooming list save: "Guest(s) reservation successfull." Discrepancy option "DO NOT DISTURBB" and a junk option "Kl". Maid list contains "*** 101 / *** 102 / *** 103 / *** PFS". Cancellation letter: "We are hereby confirm…", "Dear :" blank.
- The Group edit form, the Movement "Add Movement" form and the Bill Mask form stay open with the old values after a successful Save.
