# WebWish QC2: Housekeeping, Task Management and Groups (items 61–98, plus day use groups): bug list and how to reproduce each bug

**Property:** DEMO HOTEL (code BDAR) · **User:** CR02 · **Tested:** 26/12/2026 (business date 24/11/2026 in the morning, 26/11/2026 in the afternoon)

This document is written so that someone who has not used WebWish before can reproduce every bug. Read **Part A** once before you start. Each bug in **Part C** tells you which setup recipe from Part A you need first.

---

## Part A: Before you start

### A1. Log in

1. Open `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`. This exact link opens the DEMO HOTEL login. Other WebWish links open other properties, and the bugs below may not appear there.
2. User **CR02**, with the password from the QA lead. DEMO HOTEL is selected automatically, and the dashboard opens.
3. The footer at the bottom of every page shows `Property Id: BDAR, User Id: CRISTAL YADAV, Shift: 1, Business Date: dd/mm/yyyy`. **Write down the Business Date.** The app treats it as "today", whatever the calendar says.

### A2. How to open a screen

Use the **Search…** box at the top left of the dark header bar, **not** the browser address bar (the app refuses typed links with "Invalid Login Url!").
Type the first letters and click the screen name in the list:

| Screen | Type | Click |
|---|---|---|
| Group Management | `group man` | **Group Management** |
| HouseKeeping Operations | `housek` | **HouseKeeping Operations** |
| Mark Discrepancy | `discrep` | **Mark Discrepancy** |
| Room Cleaning | `clean` | **Room Cleaning** |
| Task Management | `task` | **Task Management** |

If you are already on that screen, picking it again does **not** reload it. Open another screen first, or press the round-arrow **Refresh** button at the top right of the page.

### A3. Words and buttons used in this document

| Term | Meaning |
|---|---|
| ✎ (pencil) | Edit button. On a group, the pencil next to the status badge (e.g. CONFIRMED) edits the group header |
| ⊕ | Round plus button: add a new row |
| ⋮ | Three-dot menu on a card or row |
| **Sections** / **More** | Drop-down buttons at the top right of a group or reservation page |
| Block | Rooms a group reserves per night, per room type ("Group Block" card on the group page) |
| Pick-up / member | A guest reservation created from the group's **Rooming List**. Picked Up = rooms already used by members |
| Sharer | A second guest in the same room (Sections → Sharers) |
| Pax / Accompanying Pax | An extra person (e.g. a child) recorded on a reservation with **+ Add Pax** |
| Day use | A stay where arrival date = departure date (no overnight) |
| T-OOO / P-OOO | Temporary / Permanent Out Of Order (room can't be sold) |
| Status codes | CF confirmed, CX cancelled, NB no block, IH / IN-HOUSE checked in, CO checked out |
| Room types | DMK = Classic Pool King, DSK = Superior Park King, DMT = Classic Pool Twin. Names were renamed on 23/12/2026; codes are stable |

### A4. Setup recipes (create your own test data)

The groups and reservations used during testing are **cancelled**, so create your own. Use your initials and the date in names (example below: `QAXY2701`) so they are easy to find and clean up.

**Recipe R1: Check that a date has free rooms (eye/watch widget).**
1. On the right edge of any page there is a small round tab with a clock/eye icon. Click it → a side panel opens → click **Availability**.
2. Click the filter (funnel) icon → **Date From**: type the date (DD/MM/YYYY) and press Enter → **Apply**. Wait about 10 seconds.
3. Each row is a room type, each column a date. The number is the rooms still free. Pick a date where **Classic Pool King** has at least 5 free rooms. Write the number down if the bug says to compare availability.
4. Close the window with **Close** (bottom right). Close it **every time**, or it stays on top of the page and blocks clicks.

**Recipe R2: Create a group.**
1. Open **Group Management** (A2). If the grid shows cards instead of a table, click the list-view icon next to "Total: n".
2. Click **New Group**.
3. Fill in:
   - Group Name `QAXY2701`.
   - Arrival/Departure: the range of future dates (e.g. `20/01/2027 to 22/01/2027`). For a **day use** group, pick the same date twice (e.g. `28/01/2027`).
   - Release Block On: a date **before** the arrival.
   - Rate Code **WLKRO** (other rates have no 2027 prices and fail with error 615).
   - Market Segment **CORPORATE GROUPS**.
   - Business Source **CORPORATE - GROUP**.
   - Domicile **India**.
4. Click **No-Block**. The message is "Details created/updated successfully." → OK.
5. Type the group name in the grid's search box and press Enter → click the **Open** icon on the row. The group page opens with the title "Group Details - <group id>" and status **NO BLOCK**.

If you can't find a group in the list: the status legends above the grid (Confirmed / Cancelled / Inhouse …) act as a filter, and the last one you clicked **stays active**. Leave Group Management, open it again, and search again.

**Recipe R3: Add a block to the group.**
1. On the group page, click ⊕ on the **Group Block** card.
2. Room Type **Classic Pool King**, No of Rooms **2**, Adult **1** → **Generate dates** → one row per night appears → **Save** → OK.
3. The group status changes to **CONFIRMED**, and the block shows one row per night with "No of Rooms 2, Picked Up 0".

**Recipe R4: Add a member (rooming list).**
1. On the group page, click the **Classic Pool King** row inside the Group Block card to expand it. The **Rooming List** appears below.
2. Click **+ Rooming List** → Last Name `QAXYONE`, First Name `Qa` → **Ok** → "Guest(s) reservation successfull." → OK.
3. The member appears in the Rooming List with status CF. "Picked Up" in the block becomes 1.

**Recipe R5: Open a member reservation.**
- Open **Guest Management** (type `guest man`) → remove the "Quick Search : Expected Arrival (Today)" chip (×) → click the status legend **All** → type the member's last name in the grid search → Enter → click **Open** on the row. The member page title is "Reservation Details", and the stay card shows "Stay #1 - Qa QAXYONE <reservation id>".

**Recipe R6: Clean up after yourself.**
1. Cancel members first: in the group's Rooming List, tick the member → **Cancel Confirm** → pick a reason (Remarks fills itself) → **Ok**.
2. Delete each block: block ✎ → **Delete** → Yes.
3. Group page → **More** → **Cancel Group** → reason + remarks → **Ok**. While a block exists, the app refuses with "Cannot Cancel Group Because Group Block Exists (7628)": this is correct.

### A5. Why a bug may not reproduce: check these first

- **Wrong property.** The footer must say `Property Id: BDAR`.
- **Dates in the past.** All dates must be after the Business Date in the footer. That date moves forward when Night Audit runs, so the dates in this document may need to move too.
- **Sold-out dates.** If a block or member fails with "Availability Failed for date … (866)", pick another date with Recipe R1 (e.g. Superior Park King was sold out on 20/01/2027).
- **Typed dates.** Some date pickers show a typed date but ignore it (see BUG-20). If a form says "Date is required", **click the date in the calendar**.
- **A leftover window blocks clicks.** Close the availability window or any other dialog, then try again.
- **Cancelled rows are hidden.** In the Rooming List, tick **Show CX/NS also** and press the small refresh icon next to it.
- **+ Add Pax is missing.** The link appears only when the stay has **2 or more adults** (stay ✎ → Rooms & No. of Guest → Adults +).
- **Shared data.** Other testers use DEMO HOTEL at the same time. For housekeeping bugs, use a room nobody else is working on (113 was used here) and check that it is **vacant** first.
- **Not every bug is constant.** BUG-24 happened once only. It is marked "intermittent".

---

## Part B: Result per checklist item

### B1. Housekeeping, tasks and groups (items 61–98, morning run)

| # | Function | Result |
|---|---|---|
| 61 | Update House Keeping status | **Pass.** One raw SQL error seen once (BUG-24, intermittent) |
| 62 | T-OOO | Pass with bugs: BUG-06, BUG-17, BUG-21 |
| 64 | P-OOO | **Pass** |
| 67, 68, 71 | Issue / return / loan item | **Not available**: BUG-12 |
| 69, 72 | Update Discrepancy Status | Pass with bugs: BUG-07, BUG-08 |
| 70, 73 | Room Cleaning Schedule | Pass, minor BUG-19 |
| 74 | Maid assignment | **Pass, fixed since 22/12**, minor BUG-20 |
| 75 | Enter Task | Pass, minor BUG-16 |
| 76 | Assign Task | **Pass** |
| 77 | Modify Task & Assignment | **Fail**: BUG-05 |
| 78 | Complete / cancel Task | **Pass, fixed since 22/12** (Delete is new) |
| 79 | Create Group Master | **Pass** |
| 80 | Modify Group Master | Pass with bugs: BUG-09, BUG-15 |
| 81 | Cancel Group Master | **Pass** |
| 82 | Copy Group | **Fail**: BUG-01 |
| 83 | Add autopost with inventory item | Pass with bug: BUG-11 |
| 84 | Add inclusion (terms) | **Not available**: BUG-14 |
| 85 | Email documents | Partly: BUG-13 |
| 86 | View documents | Pass with bugs: BUG-02 |
| 87 | Add group block | **Pass** |
| 88 | Mark as Tentative | **Not available**: BUG-14 |
| 89 | Confirm a Group Master | No such action: BUG-14 |
| 90 | Create Rooming List | Pass with bug: BUG-18 |
| 91 | Add PAX | Pass with bugs: BUG-10, BUG-23 |
| 92 | Add Sharer | **Fail**: BUG-04 |
| 93 | Proforma Invoice | **Fail**: BUG-02 |
| 94 | Cancel Group Member | **Pass** |
| 95 | Group Billing Mask | Pass with bug: BUG-26 |
| 96 | Member Billing Mask | **Fail**: BUG-03 |
| 97 | Group Movement | **Pass** for overnight groups (see BUG-28 for day use) |
| 98 | Download Details | Pass, minor BUG-22 |

### B2. Day use groups (arrival = departure, afternoon run)

Groups used (all cleaned up): QACR02DU 201232270128 (28/01/2027), QACR02DV 201238270210 (10/02/2027) and QACR02DUT 201237261126 (on the business date 26/11/2026).

| Check | Result |
|---|---|
| Create a day use group | **Pass** |
| Add block | **Pass.** Generate dates gives one row (the day); Classic Pool King on 28/01 went 42 → 40 for 2 rooms |
| Rooming list member | **Pass.** Member is 28/01 → 28/01, availability unchanged. Member page shows "Nights 1" (BUG-31) |
| Add Sharer | Saved; Sharer Details shows the wrong departure (BUG-29) |
| Add Pax | Pax accepted although the room already holds a sharer (BUG-04) |
| Proforma Invoice / Confirmation Letter | **Fail**: BUG-27 (and BUG-02) |
| Group Movement | **Fail**: BUG-28. No movement can be added to a day use group |
| Additional Services | Saved; missing from Bill Summary (BUG-11) |
| Group Bill Routing (one-day range) | **Pass** |
| Copy Group | **Fail**: BUG-01 (duplicate of the day use group took 2 more rooms) |
| Member day use → overnight (28→29) and back | **Pass.** Availability unchanged (a day use already occupies that night) |
| Group day use → overnight (28→29) | **Pass** |
| Group overnight → day use while a member still departs on the next day | **Fail**: BUG-30 (raw SQL error) |
| Move a day use group with picked-up members to another day | Refused with 7669 (correct). The message text is unclear (BUG-25) |
| Business-date day use group: Checkin Group | **Pass** ("Group Checked In.", status IN-HOUSE) |
| Member check-in | **Fail** until the member's Domicile is set by hand (BUG-18) |
| Settle 250.00 cash, member check-out, group Process Checkout | **Pass.** Availability back to 89 |
| Cancel members, delete block, cancel group | **Pass.** Availability back to the starting value |
| Member Bill Routing on a day use group | Not tested separately (same screen as BUG-03) |

---

## Part C: Bugs

Each bug lists: **Severity**, **Checklist item**, what you need first (**Setup**), numbered **Steps**, **Expected**, **Actual**, how to tell that it **reproduced**, and the **Evidence** file in `testcases/BDAR_HK-Task-Groups_2026-12-26_evidence/`.

### High

#### BUG-01 Copy Group also creates a second copy of the source group, with its block
- **Severity:** High · **Item:** 82 · **Also on day use groups.**
- **Setup:** R1, R2 (2-night group, e.g. 20–22/01/2027), R3 (2 × Classic Pool King). Note Classic Pool King availability on the group's dates (R1).
- **Steps:**
  1. Open the group → **More** → **Copy Group**.
  2. The Copy Group window already lists one row: the **source** group (its name, dates, status CF).
  3. Click ⊕ in that window → Name `QAXY2701C`, Arrival Date 25/01/2027, Departure Date 27/01/2027 → **Ok**. A second row appears (status NB).
  4. Click **Save** → "Details created/updated successfully." → OK.
  5. Open Group Management → search `QAXY2701`.
- **Expected:** One new group, QAXY2701C (25–27/01, NO BLOCK). Availability on 20–21/01 unchanged.
- **Actual:** **Two** new groups:
  - A duplicate named like the source (`QAXY2701`, 20–22/01/2027, CONFIRMED, Total Blocked 4). Its block takes 2 more rooms per night from inventory.
  - The real copy QAXY2701C, NO BLOCK.
- **Reproduced when:** the search shows two rows with the source name and different group ids, and R1 shows 2 fewer rooms on the source dates.
- **Day use:** the same happens with a day use group (QACR02DU 28/01/2027 → duplicate 201233270128, Classic Pool King 40 → 38).
- **For developers:** `CopyGroupDetails` is sent with the source row as well as the new row.
- **Clean-up:** cancel the duplicate too (R6).
- **Evidence:** `copy-group-dialog-source-row.png`, `dayuse-copy-group-dialog.png`.

#### BUG-02 Group Proforma Invoice / Confirmation Letter: wrong room total, server path shown, cancelled member listed
- **Severity:** High · **Items:** 86, 93
- **Setup:**
  - R2 and R3 (2 × Classic Pool King for 2 nights).
  - R4 twice: members `QAXYONE` and `QAXYTWO`.
  - Add a sharer to QAXYONE as in BUG-04 steps 1–4.
  - Cancel QAXYTWO (R6 step 1).
- **Steps:**
  1. Group page → **Sections** → **View/Print Document**.
  2. Select Document **Proforma Invoice** → Select Mode **View** → **View Document**. The PDF opens in a new tab.
  3. Back on the group, repeat with **Confirmation Letter**.
- **Expected:** 2 rooms in total, the rooming list printed, "Dear <contact>", only active members, normal confirmation wording.
- **Actual:**
  - Proforma: the room rows add up to **Grand Total 3** (the picked-up room is counted twice).
  - Proforma prints "Data retrieval failed for the subreport, 'Subreport1', located at: **D:\WEBWISH\WEBWISH_Published\Webwish_Report\RDLCFiles\Global\RoomingListLetter.rdlc** …". This shows the server's folder to the customer, and the rooming list is missing.
  - Proforma: "Dear :" is blank, Address is blank, and Telephone and FAX are empty.
  - Confirmation Letter: Grand Total also **3**, and the text says "your reservation **stands amended**" on a new group.
  - Confirmation Letter: the **cancelled** member QAXYTWO (CX) is listed.
- **Reproduced when:** Grand Total is higher than the block, or the D:\ path appears.
- **Evidence:** `group-proforma-3-rooms-subreport-error.png`, `group-confirmation-letter.png`.

#### BUG-27 Day use group documents print the departure as the next day and count 5 rooms for a 2-room block · NEW
- **Severity:** High · **Items:** 86, 93 (day use)
- **Setup:**
  - R2 as a **day use** group (Arrival/Departure `28/01/2027` only).
  - R3 with 2 × Classic Pool King.
  - R4: member `QAXYONE`.
  - Add one sharer to that member: member page → Sections → **Sharers** → ⊕ → Last Name `QAXYSHARE`. Leave the dates as they are pre-filled. Set Arrival Time and Departure Time to 12:00, pick any Domicile Code and Pay By → Save.
- **Steps:**
  1. Group page → **Sections** → **View/Print Document** → **Proforma Invoice** → View → **View Document**.
  2. Repeat with **Confirmation Letter**.
- **Expected:** Departure 28/01/2027 everywhere; Grand Total 2 rooms; 0 room nights (or "Day Use").
- **Actual:**
  - Proforma: the header says Arrival 28/01/2027 and Departure 28/01/2027, but **every room row says Departure 29/01/2027**.
  - Proforma: the rows are DMK 1, DMK α 2 and DMK α 2, so the **Grand Total is 5** rooms for a 2-room block.
  - Proforma: the same D:\ subreport error as BUG-02.
  - Confirmation Letter: the same three rows with Departure 29/01/2027, **Grand Total 5 rooms / 3 room nights**.
  - Confirmation Letter: its rooming list correctly shows 28/01 → 28/01, but PAX 2/0/0 for the member, so the accompanying pax is missing.
- **Reproduced when:** a day use group's document shows a departure one day after the group's departure.
- **Evidence:** `dayuse-group-proforma-5-rooms-departure-29.png`, `dayuse-group-confirmation-5-rooms.png`.

#### BUG-03 Member Bill Routing is saved on the group but never reaches the members
- **Severity:** High · **Item:** 96
- **Setup:** R2, R3, R4 (member `QAXYONE`).
- **Steps:**
  1. Group page → **Sections** → **Member Bill Routing Details** → ⊕.
  2. Department **BANQUETS**, Account **BANQUET RENTAL**, Date From / To = the group's dates. Choose **Transfer To Account**: the Account Id is pre-filled with the group id. Click **Save**.
  3. In the panel, click **Save** again → "Details created/updated successfully."
  4. Open the member (R5) → **Sections** → **Bill Routing**.
- **Expected:** The member has the route BQ / RN → account <group id>.
- **Actual:** The member's Bill Routing grid is empty.
- **Reproduced when:** step 4 shows "No records" while step 3 said success.

#### BUG-04 The pax limit of the room type ignores sharers, so a room can hold more people than allowed
- **Severity:** High · **Item:** 92 · **Also on day use groups.**
- **Setup:** R2, R3 (Classic Pool King, max 3 persons), R4 (member `QAXYONE`).
- **Steps (order 1, pax first):**
  1. Open the member (R5) → on the stay card click ✎ → **Rooms & No. of Guest** → Adults **2** → **Update**. Two "agreed rate" questions follow; answer **Yes** to both.
  2. Click **+ Add Pax** (under the stay) → Last Name `PAXA`, Date Of Birth 10/05/1990 (click it in the calendar), Arrival/Departure = the stay dates → **Save** → "Accompaning Pax (1)".
  3. **+ Add Pax** again → `PAXB` → Save → "Pax Count cannot greater than as defined in Room Type. (23589)". The room is now full (3 persons).
  4. **Sections** → **Sharers** → ⊕ → Last Name `QAXYSHARE` → Save.
- **Expected:** Step 4 is refused like step 3 (the room is full).
- **Actual:** "Details created/updated successfully." The room now holds 4 persons.
- **Steps (order 2, sharer first; seen on the day use group):**
  1. Add the sharer first.
  2. Set Adults 2.
  3. **+ Add Pax** → accepted.
  4. Only a second pax is refused with 23589.

  Again 2 adults + 1 pax + 1 sharer = 4 persons in a 3-person room.
- **Reproduced when:** Sharer Details lists 2 guests and the stay shows "Accompaning Pax (1)" with 2 adults.

#### BUG-05 A task without assignments can't be updated, completed or cancelled
- **Severity:** High · **Item:** 77
- **Setup:** none.
- **Steps:**
  1. **Task Management** → ⊕ → Date From = business date, Date To = business date + 1, Status **Pending**, Area **LOBBY**, Description `QAXY TASK 1` → **Save** → saved.
  2. Type `QAXY TASK 1` in the grid search → Enter → click ✎ on the row.
  3. Change the Description (or the Status to Completed) → **Update**.
- **Expected:** "Details created/updated successfully."
- **Actual:** Nothing happens: no message, no request, the form stays open. Update works only after an assignment has been added to the task.
- **Reproduced when:** the form stays open with your change after Update.

---

### Medium

#### BUG-06 Mark Clean on a room that is Temporarily Out of Order silently ends the T-OOO
- **Severity:** Medium · **Item:** 62
- **Setup:** a vacant room, e.g. 113. In HouseKeeping Operations, type 113 in the grid search and check that its status is vacant.
- **Steps:**
  1. HouseKeeping Operations → tick room 113 → bottom bar **Set Temporary Out of Order**.
  2. In the window, tick the row → Till Date = business date + 1 (click it in the calendar), Time 12:00, Remarks `QAXY TOOO` → **Save Selected Rooms**. The room shows **TO**.
  3. Tick 113 → **Mark Clean** → Yes.
  4. Tick 113 → **Set Temporary Out of Order** again.
- **Expected:** Step 3 is refused (or warns) while the room is out of order. T-OOO should end only with **Release Selected Rooms**.
- **Actual:**
  - The room becomes CL (clean) with no warning.
  - In step 4 the window shows an empty new row and **Save Selected Rooms** instead of the saved record with **Release Selected Rooms**: the T-OOO is gone and no release is recorded.
- **Clean-up:** none needed (the T-OOO is already gone).

#### BUG-07 Clear Discrepancy clears every room, without asking
- **Severity:** Medium · **Items:** 69, 72
- **Setup:** at least one other room already has a discrepancy (look for a value in the "Selling Status(HK)" column; room 102 had OC / PAX 9).
- **Steps:**
  1. **Mark Discrepancy** → double-click the Selling Status(HK) cell of room 113 → **OCCUPIED** → PAX(HK) 1 → **Save** → saved.
  2. Click room 113 → **More** → **Clear Discrepancy**.
- **Expected:** After a confirmation, only room 113 is cleared.
- **Actual:**
  - The Selling Status(HK) column is emptied for **every** room on the screen, including room 102, and nothing asks for confirmation.
  - Saving now would remove all of them.
  - The drop-down has no empty option, so one room can't be cleared on its own.
- **Tip:** don't click Save after step 2 (press Refresh to bring the values back).

#### BUG-08 Discrepancy PAX accepts negative or large numbers and returns a raw SQL error
- **Severity:** Medium · **Items:** 69, 72
- **Steps:**
  1. **Mark Discrepancy** → room 113 → Selling Status(HK) **OCCUPIED** → double-click PAX(HK) → type `-3` → **Save**.
  2. Repeat with `300`.
- **Expected:** a validation message (0 up to the room's maximum).
- **Actual:**
  - "Error The conversion of the nvarchar value '-3' overflowed an INT1 column. Use a larger integer column. (500)", and the same error for 300.
  - The grid keeps the invalid value until Refresh.

#### BUG-26 Group Bill Routing: the Account list is not filtered by the chosen Department
- **Severity:** Medium · **Item:** 95
- **Setup:** R2.
- **Steps:** group page → **Sections** → **Group Bill Routing** → ⊕ → Department **BANQUETS** → open the **Account** list.
- **Expected:** only Banquet accounts.
- **Actual:** every account is listed (A/P GUEST BALANCE REFUND, A/R CHEQUE POSTING, AMEX CARD, AMWAJ - SERVICE CHARGE …). A correct route (BQ / RN → folio 2) still saves.

#### BUG-09 Group edit: a Release Block On after arrival is silently cleared, and Save gives a raw error
- **Severity:** Medium · **Item:** 80
- **Setup:** R2 (arrival 20/01/2027).
- **Steps:** group ✎ → Release Block On → type `21/01/2027` (after arrival) → press Enter → **Save**.
- **Expected:** a clear message such as "Release Block On must be before the arrival date".
- **Actual:**
  - The field is emptied with no message, and the form doesn't mark the empty mandatory field.
  - Save returns "Error One or more validation errors occurred." (HTTP 400), and the form stays open.

#### BUG-10 Group block PAX column is never updated
- **Severity:** Medium · **Item:** 91 · **Also on day use groups.**
- **Steps:** do BUG-04 (2 adults + 1 pax + 1 sharer), then look at the **Group Block** card on the group page.
- **Expected:** PAX reflects the persons (4).
- **Actual:** PAX stays **1** on every night.

#### BUG-11 Group Additional Services: an error closes the panel, and a saved service is missing from the Bill Summary
- **Severity:** Medium · **Item:** 83 · **Also on day use groups.**
- **Setup:** R2.
- **Steps:**
  1. Group page → **+ Add Services** → tick **EXTRA BED** → **Next**.
  2. Date Range = the group's dates, Amount `100`, tick **Daily**, Item Code **MC MOBILE CHARGER**, Item Quantity `999` → **Save**.
  3. "Error Item Qty cannot be more than configured Qty. (23463)" appears. Press OK.
  4. Do steps 1–2 again with Item Code **PA POWER ADAPTOR**, quantity `1` → saved, "Additional Services (1)".
  5. Look at **Bill Summary** on the right of the group page.
- **Expected:** after step 3 the panel stays open with your input. After step 4 the service appears under Future Postings.
- **Actual:** after step 3 the panel **closes** and all input is lost. After step 4 the Bill Summary shows only "ROOM CHARGES (n Room) 0.00".

#### BUG-28 Day use group: no movement can be added · NEW
- **Severity:** Medium · **Item:** 97 (day use)
- **Setup:** R2 as a **day use** group (Arrival/Departure `28/01/2027`).
- **Steps:**
  1. Group page → **Sections** → **Movement** → ⊕.
  2. Activity Date **28/01/2027** (click it in the calendar), Activity Time 10:30, Description `QAXY tour` → **Save**.
- **Expected:** the movement is saved. 28/01/2027 is the group's only day.
- **Actual:** "Date cannot be greater than departure date". Nothing is sent to the server. Every other date is refused too, so a day use group can never have a movement.
- **Reproduced when:** the message appears for the group's own date.
- **Evidence:** `dayuse-group-movement-refused.png`.

#### BUG-30 Shortening a group to before a member's departure gives a raw SQL error · NEW
- **Severity:** Medium · **Item:** 80 (found on a day use group)
- **Setup:**
  - R2 as a day use group on `28/01/2027`.
  - R3 with 2 × Classic Pool King.
  - R4: member `QAXYTWO`.
- **Steps:**
  1. Group ✎ → Arrival/Departure `28/01/2027 to 29/01/2027` → **Save** → success.
  2. Open member QAXYTWO (R5) → stay ✎ → Departure **29/01/2027** → **Update** → Yes → success.
  3. Back on the group → ✎ → Arrival/Departure `28/01/2027` (day use again) → **Save**.
- **Expected:** a clear refusal such as "Member QAXYTWO departs after the group departure", like the existing message 7669.
- **Actual:** "Error Transaction count after EXECUTE indicates a mismatching number of BEGIN and COMMIT statements. Previous count = 0, current count = 1. (500)". This is a raw database error, and the form stays open.
- **Check:** move QAXYTWO back to 28/01 → 28/01, and step 3 then works. So the cause is the member's later departure.
- **Evidence:** `dayuse-group-back-to-dayuse-sql-error.png`.

#### BUG-18 Rooming-list members don't get the group Domicile, so their check-in is refused
- **Severity:** Medium (was Low; the day use test showed it blocks check-in) · **Item:** 90
- **Setup:** R2 (Domicile **India**), R3, R4.
- **Steps:**
  1. Open the member (R5). The guest details show **Domicile Code —**.
  2. For a group arriving on the business date: group page → More → **Checkin Group** → Yes. Then open the member → **Checkin** → **Next** → **Assign Room** → pick a room → **Checkin** → Yes to "Encoder No. is not set…".
- **Expected:** the member inherits Domicile India and checks in.
- **Actual:**
  - Step 1: Domicile is empty.
  - Step 2: "Error Please Enter a Domicile Code => <reservation id>", and the guest is not checked in.
- **Workarounds:**
  - Member page → Guest Details ✎ → Domicile **India** → Save, then check in again.
  - Or: group → Sections → **Download Details** → Member Domicile → Save.
- **Careful:** typing "India" also matches "British Indian Ocean Territory".
- **Evidence:** `dayuse-member-checkin-domicile-error.png`.

#### BUG-12 Loan items: no function to issue, loan or return an item
- **Severity:** Medium · **Items:** 67, 68, 71
- **Steps:** search `loan` in the header search → nothing is found.
- **Actual:** Items Master, Lost & Found, the in-house guest Sections / More menus and Cashiering have no loan option either. These items can't be tested.

#### BUG-13 Email document: "To" is not filled with the group's email
- **Severity:** Medium · **Item:** 85
- **Steps:**
  1. Group ✎ → Email Id `qa.xy@example.com` → Save. The email is shown in the header.
  2. **Sections** → **View/Print Document** → Confirmation Letter → Select Mode **Email**.
- **Expected:** To = the group email, and a default Subject.
- **Actual:**
  - To, CC and Subject are empty.
  - Sending to the `example.com` address returns the raw mail-server text "Error 5.1.5 Recipient address reserved by RFC 2606 (SyntaxError)".
  - Use only `example.com` addresses; never send to a real mailbox.
- **Evidence:** `email-document-to-empty.png`.

#### BUG-14 Group status and terms: no Tentative, no Confirm action, no inclusions
- **Severity:** Medium · **Items:** 84, 88, 89
- **Observation (no steps):**
  - New Group offers only **No-Block**, and the status changes from NO BLOCK to CONFIRMED by itself when the first block is added.
  - There is no status field or Tentative / Confirm action in the edit form, under **More** (Cancel Group / Checkin Group / Copy Group / View Cashiering) or in the legends.
  - No screen (Sections, edit form, Additional Services) has an inclusion or terms field.

---

### Low

#### BUG-15 Group Contact Number accepts letters
- **Item:** 80
- **Steps:** group ✎ → Contact Number `abcd` → Save.
- **Actual:** saved and shown in the header.

#### BUG-16 Task date message is backwards
- **Item:** 75
- **Steps:** Task Management ⊕ → Date From 26/11/2026, Date To 25/11/2026 → Save.
- **Actual:** "Date From should be Greater". It should say that Date To must be on or after Date From.

#### BUG-17 T-OOO window opens empty on an occupied room, with no message
- **Item:** 62
- **Steps:** HouseKeeping Operations → tick an **occupied** room (112 was occupied) → **Set Temporary Out of Order**.
- **Actual:** the window has no rows and no explanation.
- **Expected:** "Room 112 is occupied and can't be set out of order."

#### BUG-19 Room Cleaning: All Days doesn't match the day ticks
- **Items:** 70, 73
- **Steps:**
  1. **Room Cleaning** → room 113 → tick Sun … Sat one by one → **All Days stays unticked**.
  2. Untick Wed → All Days can show ticked while Wed is unticked. After Save + Refresh it is unticked again.
- **Also:** the column header says "Thr" instead of "Thu".

#### BUG-20 Assign Maid: a typed date is shown but rejected
- **Item:** 74
- **Steps:** HouseKeeping Operations → tick 113 → **Assign Maid** → type `24/11/2026` (use the business date) in Dates → Assigned To any maid → **Save**.
- **Actual:** the field shows the date, but the form says "Date is required." and nothing is saved. It only works when the date is clicked in the calendar.
- **Evidence:** `assign-maid-typed-date-required.png`.

#### BUG-21 T-OOO: a past Till Date gives a message about a field that doesn't exist
- **Item:** 62
- **Steps:** T-OOO window → tick the row → type a Till Date before the business date → **Save Selected Rooms**.
- **Actual:** the date is cleared and the message says "Please fill the **From Date** for marked rooms". The window has no From Date field.

#### BUG-22 Download Details: the Value column is empty
- **Item:** 98
- **Steps:** group → **Sections** → **Download Details**.
- **Actual:** 25 fields (Business Source, Market Segment, Member Domicile …) are listed with an empty **Value** column, so the user can't see what will be copied to the members.

#### BUG-23 Add Pax: Arrival/Departure is not pre-filled from the stay
- **Item:** 91
- **Steps:** member with 2 adults → **+ Add Pax** → fill Last Name and Date Of Birth only → **Save**.
- **Actual:** "Please Fill All *Mandatory Fields..!" because Arrival/Departure is empty. It should default to the stay dates.

#### BUG-29 Day use: Sharer Details shows the next day as departure · NEW
- **Item:** 92 (day use)
- **Setup:** BUG-27 setup (day use group 28/01/2027 with member and sharer).
- **Steps:** member page → **Sections** → **Sharers**.
- **Expected:** both guests 28/01/2027 → 28/01/2027.
- **Actual:**
  - Both rows show Departure **29/01/2027**, while the stay card and the rooming list show 28/01/2027.
  - Only the display is wrong: availability on 29/01 is not affected.

#### BUG-31 Day use stay shows "Nights 1" and is not flagged as day use · NEW, to confirm with developers
- **Item:** 90 (day use)
- **Steps:** day use member (28/01 → 28/01) → look at the stay card.
- **Actual:**
  - The card shows **Nights 1**.
  - When the stay is saved, the server answers with `"day_Use": false`.
  - Expected Arrival Time and Expected Departure Time are both 12:00.
- **Question:** Developers should confirm whether day use stays should be flagged (reports, night audit and the documents in BUG-27 may depend on it).

#### BUG-24 HouseKeeping Operations: raw SQL error once · intermittent
- **Item:** 61
- **What happened:** the first status change of the session (tick 113 → **Mark Dirty**) showed "Error The multi-part identifier "T.room_no" could not be bound. (500)", and the status did not change. Five later tries worked.
- **How to try:** log in fresh, open HouseKeeping Operations and change a room status straight away. If it doesn't appear, note "not reproduced": it's reported so developers can check the query.

#### BUG-25 Texts and small UI issues
- **Typos:**
  - "Reuqested data has been deleted successfully." (task delete)
  - "Guest(s) reservation successfull." (rooming list)
  - "Overrride Text" (T-OOO / P-OOO)
  - "Override Exisiting Assignments" (Assign Maid)
  - "Accompaning Pax"
  - "DO NOT DISTURBB" and a junk option "Kl" (Mark Discrepancy)
  - Junk maid names "*** 101 / *** 102 / *** 103 / *** PFS"
- **Unclear message:** moving a group that has picked-up members to another date is refused with "Date cannot be greater than arrival date (7669)". The text doesn't say why (members are booked on the old date).
- **Date format:** the T-OOO / P-OOO header shows "For Date : 2026-11-24" (elsewhere DD/MM/YYYY).
- **Forms stay open:** the Group edit form and the Add Movement form stay open with old values after a successful Save.
- **No confirmation:** P-OOO **Release Selected Rooms** asks no confirmation.

---

## Part D: Test data left on QC2 by this run

- **Cancelled:**
  - Groups 201219270120 (QACR02H1) and 201220270120 (its BUG-01 duplicate).
  - Group 201221270125 (QACR02H1C).
  - Groups 201232270128 (QACR02DU) and 201233270128 (its BUG-01 duplicate).
  - Groups 201234270203 (QACR02DUC) and 201238270210 (QACR02DV).
  - All their members. Blocks deleted, availability back to the starting values.
- **Checked out:** day use group 201237261126 (QACR02DUT) and member 107888261126 (room 104, settled 250.00 cash).
  - Room 104 will show as dirty after the check-out.
- **Room 113:** back to IN / VA. Two settings are still there:
  - Maid Mahi assigned for 24/11/2026.
  - PAX(HK) 1 on Mark Discrepancy (it can't be cleared alone, see BUG-07).
- **Tasks:** "QA CR02 TASK 2612A" (Completed) and "…2612B" (Cancelled) remain.
