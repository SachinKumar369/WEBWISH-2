# WebWish QC2 – BDAR availability bugs with steps to reproduce (CR01 + CR02 runs, 22–24/12/2026)

This list combines every bug from the four availability runs on property BDAR with users CR01 and CR02. Each bug can be reproduced from scratch with the steps given.

| Run | Date | Original list (more detail, and the scenarios that passed) |
|---|---|---|
| Group availability | 22/12/2026 | `BDAR_GRP_CR01-CR02_Group-Availability_Bug-List_2026-12-22.md` (BUG-xx) |
| Group Block path | 23/12/2026 | `BDAR_GRP_CR01-CR02_Group-Block-Path_Bug-List_2026-12-23.md` (BK-xx) |
| Rooming List path | 23/12/2026 | `BDAR_GRP_CR01-CR02_Rooming-List-Path_Bug-List_2026-12-23.md` (RL-xx) |
| Guest Management path | 23–24/12/2026 | `BDAR_GRP_CR01-CR02_Guest-Management-Path_Bug-List_2026-12-24.md` (GM-xx) |

The four lists had 44 findings. Some were the same defect seen in two runs, so this list has **39 bugs**: 2 Critical, 7 High, 14 Medium, 16 Low. Merged:
- GM-04 = BUG-04 and GM-05 = BUG-05 (same defect, re-checked after the patch).
- BK-03 = BUG-01 (stale block dialog).
- BUG-12 is part of BUG-01: the wrong "Availability" column was the same stale dialog.
- BK-12 = BUG-11 (error texts).

**QC patch of 23/12/2026:** applied during the Rooming List run. Each bug says when it was last checked. The BUG-xx and BK-xx bugs were last seen **before** the patch and were not re-tested after it, so please confirm them on the current build.

---

## Setup for every bug

- **Login:** `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, property **BDAR**, business date **24/11/2026**.
- **Users:**
  - **CR01** (Cristina Mishra) and **CR02** (CRISTAL YADAV).
  - Two-user bugs need both users logged in at the same time, in two separate browsers (or a normal and a private window).
- **Dates:** any future date with free rooms works; the steps give the dates used in the run. A step says so when the number of free rooms matters.
- **Test data:** all test data from these runs has been cancelled. Booking and group numbers are given only to match the screenshots.
- **Screenshots:** folder `BDAR_GRP_CR01-CR02_2026-12-22_evidence/`. Screenshots taken before 23/12 ≈16:00 show the old room-type names.

### Room types

All room types were renamed on 23/12/2026 at about 16:00; their codes didn't change. The steps use the current names.

| Code | Current name | Old name | Note |
|---|---|---|---|
| DSK | Superior Park King | Deluxe Sea King | |
| DST | Superior Park Twin | Deluxe Sea Twin | max 3 adults |
| DMK | Classic Pool King | Deluxe Marina King | max 3 adults |
| DMT | Classic Pool Twin | Deluxe Marina Twin | |
| DPS | Ambassador Suite | Diplomatic Suite | |
| HDC | Accessible Room | Handicap | 2 rooms |
| OBC | One Bed Residence Skyline | One Bedroom City | |
| OBS | One Bed Residence Park | One Bedroom Sea | 14 rooms |
| PRK | Signature King | Premium King | 4 rooms, max 3 adults |
| RYS | Presidential Suite | Al Bahar Suite | **1 room** |
| TBC | Two Bed Residence Skyline | Two Bedroom City | |
| TBP | Two Bed Residence Signature | Premium Two Bedroom | **1 room** |
| TBS | Two Bed Residence Park | Two Bedroom Sea | |

### Steps used in many bugs

| Step | How |
|---|---|
| **Check availability** | Eye/watch button on the right edge → Quick Links → **Availability** → filter icon → Date From → Apply. Read the room type's row for the night, before and after each step. Same numbers as `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`. |
| **New booking** | Guest Management → **New Reservation** → stay `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Last Name → **Confirm & Continue** (or Hold & Continue / Waitlist & Continue) → **No** on the confirmation-letter question. |
| **Open a booking** | Guest Management → status legend **All** → search box (confirmation number or name) → Enter → Open. |
| **Stay editor** | Open the booking → Stay **pencil** → change dates or room type → **Update**. |
| **New group** | Group Management → **New Group** → Group Name, Arrival/Departure, Release Block On, Rate Code WLKRO, Market Segment CORPORATE GROUPS, Business Source BRAND WEBSITE, Domicile → **No-Block**. |
| **Add a block** | Open the group → Group Block **+** → Room Type → No of Rooms → Adult → **Generate dates** (one row per night) → **Save**. |
| **Edit or delete a block** | Block panel **pencil** → "No of rooms" → **Update to all dates** → **Update**. Or: pencil → **Delete** → Yes. |
| **Change group dates** | Group Details header **pencil** → Arrival/Departure → Save. |
| **Add a rooming-list member** | Block panel → **+ Rooming List** → **+** → Last Name → **Ok** → **Save**. |
| **Hidden block night** | A block night outside the group's dates is not shown on the group screen. It is visible only in Group Management's "Total Blocked" column and in the `GroupReservation/GetGroupBlock` response (`summary`). |

---

## Summary

| ID | Bug | Severity | Screen | Last checked |
|---|---|---|---|---|
| GM-01 | The last room can be sold twice: the save doesn't re-check availability | **Critical** | Guest Management → New Reservation | 24/12, after patch |
| BK-01 | A negative night on a new block creates rooms that don't exist and breaks the group screen | **Critical** | Group Block + | 23/12, before patch |
| GM-04 / BUG-04 | Extending a group member past the group departure creates a hidden block night that is never released | High | Guest Management → member stay | 24/12, after patch |
| GM-05 / BUG-05 | Changing a group member's room type takes an extra room; the old block keeps its room | High | Guest Management → member stay | 24/12, after patch |
| BUG-01 / BK-03 | A stale block dialog writes rooms on a night no longer in the group; the group can't be cancelled | High | Block pencil + group dates | 23/12, before patch |
| BK-02 | "No of Rooms" changes what is typed: 1.5 → 15 rooms, −1 → 1, e5 → 5, 1000 → 100 | High | Group Block + | 23/12, before patch |
| BUG-02 | Copy Group fails with 866 but still creates a duplicate of the source group that holds rooms | High | More → Copy Group | 22/12, before patch |
| BUG-03 | Two users on Group Details: the second Save silently undoes the first user's change | High | Group Details header pencil | 22/12, before patch |
| RL-01 | Import of an existing member: raw 500 with the server's source path; row silently dropped in a mixed file | High | Import Excel | 23/12, after patch |
| GM-02 | Sharer outside the main guest's dates: generic "Status = (10)" | Medium | Sections → Sharers | 24/12, after patch |
| GM-03 | No occupancy check for sharers: 4th adult added to a 3-adult room | Medium | Sections → Sharers | 24/12, after patch |
| GM-06 | A Hold has no Confirm action | Medium | Guest Management → Hold booking | 24/12, after patch |
| GM-07 | A stay into 2028 can't be booked; Next shows no message | Medium | New Reservation | 24/12, after patch |
| BK-04 | A stale edit dialog re-creates a block another user deleted | Medium | Block pencil | 23/12, before patch |
| BK-05 | Block nights accept decimals and negatives; empty fields sent; raw "One or more validation errors occurred." | Medium | Group Block + | 23/12, before patch |
| BK-07 | Block ⋮ → Change Room Type has no target type and never works | Medium | Block panel ⋮ | 23/12, before patch |
| BUG-06 | Auto Release and Delete fail on a block made by Copy Group (352 / 714) | Medium | Block panel ⋮ / pencil | 22/12, before patch |
| BUG-08 | Block Adults not checked against the room type's maximum | Medium | Group Block + | 22/12, before patch |
| BUG-09 | Two users add the same block line: both told "success", one value lost | Medium | Group Block + | 22/12, before patch |
| BUG-07 | Group checkout releases the rooms but the group still shows them blocked | Medium | More → Process Checkout | 22/12, before patch |
| BUG-10 | Server accepts a group with departure before arrival, and blocks on it (API) | Medium | API | 22/12, before patch |
| RL-02 | Rooming-list dates outside the group are cleared silently; Save → raw .NET error | Medium | + Rooming List | 23/12, after patch |
| BK-06 | Over Booking can't be removed any more ("Booking Level Cannot be 0") | Medium | Availability Management | 23/12, before patch |
| GM-08 | Dead "Cancel" in More on waitlisted and cancelled bookings | Low | Guest Management → More | 24/12, after patch |
| GM-09 | A cancelled Hold still shows "Hold till …" | Low | Guest Management | 24/12, after patch |
| GM-10 | Room counter stops silently; "Upto N person(s)" shows free rooms | Low | New Reservation | 24/12, after patch |
| GM-11 | Stay editor Rooms "+" does nothing | Low | Stay editor | 24/12, after patch |
| GM-12 | Check-in page proposes an occupied, dirty room and saves it | Low | Check-in page | 24/12, after patch |
| BK-08 | Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes | Low | Block pencil | 23/12, before patch |
| BK-09 | Block dialog sends Save when availability is 0 or too low; types without rooms offered | Low | Group Block + | 23/12, before patch |
| BK-10 | Group stays CONFIRMED after its last block is deleted | Low | Group Management | 23/12, before patch |
| BK-11 | Server stores a block on a cancelled group (API) | Low | API | 23/12, before patch |
| BUG-13 | Past group dates: misleading "Please Fill All *Mandatory Fields..!"; past release date accepted | Low | New Group | 22/12, before patch |
| BUG-11 / BK-12 | Error texts: unfilled "{0}", raw braces, wrong or generic messages | Low | Group screens | 23/12, before patch |
| RL-03 | "+" pre-fills nights with no free block room, so the default entry fails 7005 | Low | + Rooming List | 23/12, after patch |
| RL-04 | "Show CX/NS also" does nothing until the refresh icon is clicked | Low | Block panel | 23/12, after patch |
| RL-05 | Sharer leaving after the group gets an unrelated message (742) | Low | Rooming list → Add sharer | 23/12, after patch |
| RL-06 | Too many rooms in one entry: UI caps silently, API answers a generic 207 | Low | + Rooming List | 23/12, after patch |
| RL-07 | Import result grid shows the Excel row number as Guest Id | Low | Import Excel | 23/12, after patch |

---

## Critical

### GM-01 The last room can be sold twice: the save doesn't re-check availability
**Severity:** Critical · **Screen:** Guest Management → New Reservation · **Users:** CR01 + CR02 · **Last checked:** 24/12/2026, after the patch · **Status:** regression (on 30/11/2026 the late save was refused with 7629)

**Preconditions**
- A room type with exactly 1 free room on the night. Used: Two Bed Residence Signature (TBP, 1 room in the hotel) on 30/10/2027.
- Check availability: TBP on 30/10/2027 = 1.

**Steps to reproduce**
1. CR01: Guest Management → New Reservation → 30/10/2027 to 31/10/2027 → Next → **+** on Two Bed Residence Signature → Next → Last Name. **Stop here**; don't click Confirm & Continue.
2. CR02: make the same booking to the end (Confirm & Continue → No). It is saved. Availability TBP on 30/10 = 0.
3. CR01, about 15 seconds later: **Confirm & Continue** → No.
4. Check availability for TBP on 30/10/2027.

**Expected result:** step 3 is refused with "Room not available. (7629)". TBP stays at 0.

**Actual result:** step 3 is saved. TBP on 30/10/2027 = **−1**: two confirmed bookings (10149823 by CR02, 10149824 by CR01) for the hotel's only TBP room.

**Also reproduces when both users click Confirm & Continue at the same moment:** Presidential Suite (RYS, 1 room) on 30/10/2027, bookings 10149821 (CR01) and 10149822 (CR02), RYS = −1.

**Evidence:** `GM_overbooking_grid_30Oct.png` (grid from 29/10; scroll down to the RYS and TBP rows).

**Notes**
- Next (`GuestReservation/CreateReservationTemp`) only checks availability and no longer holds the room. So the save (`GuestReservation/CreateReservation`) must check it again.
- The separate New Reservation run with user SACH on 24/12 (`BDAR_GM_SACH_NewReservation_Availability_Bug-List_2026-12-24.md`, BUG-01 there) found the same defect. It also happens for a multi-room booking, a Hold and Recreate (`CopyReservation`).

### BK-01 A negative night on a new block creates rooms that don't exist and breaks the group screen for every user
**Severity:** Critical · **Screen:** Group Details → Group Block **+** (add dialog) · **Users:** one · **Last checked:** 23/12/2026, before the patch

**Preconditions**
- A group with at least 3 nights, e.g. 17/08/2027–21/08/2027.
- Check availability: Two Bed Residence Park (TBS) on 19/08/2027 (it was 23).

**Steps to reproduce**
1. Open the group → Group Block **+** → Room Type **Two Bed Residence Park** → No of Rooms 2 → Adult 1 → **Generate dates**.
2. In the rooms cell of the 19/08/2027 row, type **-3** (the rows now read 2, 2, −3, 2).
3. **Save**.
4. Check availability for TBS on 19/08/2027.
5. Open the group again, as either user.

**Expected result:** step 3 is refused ("Rooms must be 0 or more") and nothing is saved. Editing an existing block to a negative number is already refused (7092).

**Actual result**
- Step 3: "Details created/updated successfully." The block is stored with −3 rooms on 19/08/2027.
- Step 4: availability goes from 23 to **26**. Three rooms that don't exist can now be sold. The block edit dialog also shows 26 available.
- Step 5: every user who opens the group gets "Arithmetic overflow error for data type tinyint, value = -3. (500)" (`GroupReservation/GetGroupProforma`). The error covers the screen and blocks Group Details editing until it is closed.

**Evidence:** `BK_negative_block_panel.png`, `BK_negative_block_panel2.png`, `BK_negative_block_tinyint_500.png`.

**Workaround:** block pencil → set the night to 0 or more → Update.

---

## High

### GM-04 / BUG-04 Extending a group member past the group departure creates a hidden block night that is never released
**Severity:** High · **Screen:** Guest Management → member booking → Stay pencil · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** open since 01/12/2026

**Preconditions**
- A group 26/10/2027–28/10/2027 with a Superior Park King (DSK) block of 2 rooms per night.
- One rooming-list member on DSK, 26/10–28/10/2027.
- Check availability: DSK on 28/10/2027.

**Steps to reproduce**
1. Guest Management → status **All** → search the member → Open.
2. Stay pencil → Departure **29/10/2027** → Update → Yes on "The new agreed rate is zero. Do you want to Continue..?".
3. Check availability for DSK on 28/10. Look at the group's DSK block panel.
4. Stay pencil → Departure back to **28/10/2027** → Update.
5. Check availability for DSK on 28/10 again.
6. Cancel the member, delete the DSK block, then More → **Cancel Group**.

**Expected result:** one of these:
- step 2 is refused, as the same change is refused in the rooming list ("Group Block not available (7005)");
- or the extra night is booked from general inventory and released again at step 4.

**Actual result**
- Step 2 is saved. The server adds a DSK block night of 1 room on **28/10/2027**, outside the group's dates. It doesn't show on the group screen (see "Hidden block night"). Availability DSK on 28/10 −1.
- Steps 4–5: the night stays and availability stays −1.
- Step 6: Cancel Group → "Cannot Cancel Group Because Group Block Exists, (7628)". It works only after the hidden night is removed: extend the group over 28/10 and delete the block, or remove it through the API.

**Also seen on 22/12 (BUG-04):** a member on Superior Park Twin in a group 02/08–05/08/2027 was extended to 06/08. This left a hidden DST night on 05/08, which stayed after the departure was set back.

### GM-05 / BUG-05 Changing a group member's room type takes an extra room; the old block keeps its room
**Severity:** High · **Screen:** Guest Management → member booking → Stay pencil → Room Type · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** open since 01/12/2026

**Case A: the new type has no block (GM-05)**

*Preconditions:* a group 26/10/2027–28/10/2027 with a Superior Park King (DSK) block of 2 rooms per night and one member on DSK. There is no Superior Park Twin (DST) block.

*Steps to reproduce*
1. Open the member → Stay pencil → Room Type **Superior Park Twin**.
2. Yes on "System Rate has been changed to 0. Do you want to modify the agreed rate.?" → Yes on "The new agreed rate is zero…" → **Update**.
3. Look at the group's block panels. Check availability for DSK and DST on 26–27/10.

*Expected result:* the member moves to DST and the DSK block gives back (or keeps unpicked) the member's room. No new block line is created, and the group still holds 2 rooms.

*Actual result:*
- A DST block line of 1 room (1 picked up) is created automatically, and availability DST is −1 on 26–27/10.
- The DSK block keeps **2 rooms with 0 picked up**.
- The group now holds 3 rooms for 1 guest.

**Case B: the new type's block is full (BUG-05, 22/12)**

*Preconditions:* a group with a DSK block of 1 room with 1 picked up (full), and a DST block of 2 rooms with one member on DST.

*Steps to reproduce:* open the DST member → Stay pencil → Room Type **Superior Park King** → Yes → Yes → Update.

*Expected result:* either the member uses the room it already holds (DST block −1, DSK block +1, group total unchanged), or the change is refused because the DSK block is full. The rooming list refuses this with 7005.

*Actual result:* the DSK block grows from 1 to 2 rooms, taken from general inventory (availability DSK −1 on each night). The DST block keeps 2 rooms with 0 picked up.

### BUG-01 / BK-03 A stale block dialog writes rooms on a night that is no longer in the group; those rooms are hidden and the group can't be cancelled
**Severity:** High · **Screen:** Group Details → block panel pencil, and header pencil (group dates) · **Users:** CR01 + CR02 · **Last checked:** 23/12/2026, before the patch

**Case A: the dialog is already open (BUG-01, 22/12)**

*Preconditions:* a group 02/08/2027–05/08/2027 with a Superior Park King (DSK) block of 2 rooms on 02, 03 and 04/08. Both users have the group open.

*Steps to reproduce*
1. CR01: DSK block panel → **pencil**. The dialog lists 02, 03 and 04/08. Leave it open.
2. CR02: header pencil → Arrival/Departure **02/08/2027 to 04/08/2027** → Save. 04/08 is no longer in the group, and its 2 rooms are released.
3. CR01, in the open dialog: No of rooms **3** → Update to all dates → **Update**.
4. Check availability for DSK on 02–04/08. Reload the group.
5. DSK block pencil → **Delete** → Yes. Then Delete again.
6. More → **Cancel Group** → reason, remarks → Ok.

*Actual result*
- Step 3: "Details created/updated successfully." The server stores 3 DSK rooms on **04/08/2027**, a night no longer in the group (availability DSK 04/08 −3). The group screen shows only 02–03/08 (see "Hidden block night").
- The dialog's "Availability" column also kept the numbers from when it opened: 97 on 04/08 while the grid had 99. This was reported as BUG-12.
- Step 5: "Data Deleted Successfully.", but only 02–03/08 are released. The second Delete fails: "Group Block Deletion Failed (714)".
- Step 6: "Cannot Cancel Group Because Group Block Exists, (7628)", with no block on screen. The group is stuck.

**Case B: the page is open, and the dialog is opened after the change (BK-03, 23/12)**

*Steps to reproduce*
1. CR01: open a group 17/08/2027–21/08/2027 with a DSK block on 17–20/08. Stay on the page.
2. CR02: change the group dates to **18/08/2027–22/08/2027** → Save. 17/08 is released for every type; 21/08 is added with 0 rooms (both correct).
3. CR01, without reloading: DSK block **pencil** → No of rooms 2 → Update to all dates → **Update**.

*Actual result:*
- Opening the pencil sends no request. The dialog lists 17–20/08, and the header still shows 17/08–21/08.
- Update stores 2 DSK rooms on **17/08/2027**, which is outside the group (availability −2). 21/08 is not updated.

**Expected result (both cases):**
- The dialog shows the group's current nights, or Update is refused because the group has changed.
- The server never stores block rooms outside the group's dates.

**Evidence:** `B_stale_dialog_hidden_night_panel.png`, `B_stale_dialog_hidden_night_editdialog.png`, `B_cancel_group_7628_no_visible_block.png`, `BK_stale_page_pencil_old_nights.png`.

**Workaround:** extend the group back over the hidden night. The rooms then appear and can be deleted.

**Likely cause:**
- `GroupReservation/UpdateGroupBlock` doesn't check the nights against the group's dates.
- The dialog sends every row it loaded without reading the group again.

### BK-02 "No of Rooms" silently changes what is typed: 1.5 blocks 15 rooms, −1 blocks 1, e5 blocks 5, 1000 becomes 100
**Severity:** High · **Screen:** Group Details → Group Block **+** · **Users:** one · **Last checked:** 23/12/2026, before the patch

**Preconditions:** a group, e.g. 17/08/2027–21/08/2027. Check availability for Ambassador Suite (DPS); it was 16.

**Steps to reproduce**
1. Group Block **+** → Room Type **Ambassador Suite**.
2. Click into No of Rooms and type **1.5** on the keyboard.
3. Adult 1 → Generate dates → **Save**.
4. Check availability for DPS.

**Expected result:** 1.5 is refused (whole numbers 0–999 only), or a message is shown.

**Actual result:** the field shows **15**, and 15 rooms are blocked per night. Availability DPS goes from 16 to 1.

Other values, same steps:

| Typed | Field shows | Result |
|---|---|---|
| `-1` (Two Bed Residence Skyline) | 1 | 1 room blocked |
| `e5` (Classic Pool Twin) | 5 | 5 rooms blocked |
| `1000` (One Bed Residence Skyline) | 100 | refused with 866 only because the type has fewer rooms |
| `1.5` (One Bed Residence Park, 14 rooms) | 15 | refused with 866 only because the type has 14 rooms |

The Adult field strips characters the same way (`-1` → 1).

**Evidence:** `BK_decimal_1_5_saved_15.png`.

### BUG-02 Copy Group fails with "(866)" but still creates a duplicate of the source group that holds rooms
**Severity:** High · **Screen:** Group Details → More → Copy Group · **Users:** one (in the run, CR02's page was out of date) · **Last checked:** 22/12/2026, before the patch · **Status:** open since 18/11/2026

**Preconditions**
- A source group 02/08/2027–05/08/2027 with these blocks on every night: Classic Pool King (DMK) 3, Superior Park King (DSK) 2, Superior Park Twin (DST) 2, Signature King (PRK) 1.
- Check availability for DMK, DSK, DST and PRK on 02–04/08.
- As in the run (optional): CR02 has the group open, and CR01 changes its dates before CR02 starts.

**Steps to reproduce**
1. Open the source group → More → **Copy Group**. The dialog already lists the source group as a row.
2. **+** → Group Name (new), Arrival **09/08/2027**, Departure **11/08/2027** → Ok → **Save**.
3. Group Management → Refresh. Check availability on 02–04/08 again.

**Expected result:** one new group (the copy) on 09–11/08, and nothing changes on the source dates.

**Actual result (22/12)**
- "Availability Failed for date -> {0}. (866)". The copy is not created.
- The request (`GroupReservationActions/CopyGroupDetails`) also sends the source row. CR02's page was out of date, so it sent the old source dates (01/08–06/08).
- The server creates a **duplicate of the source group** ("GAVA1", group 201187270801, conf 10149777, 01/08–06/08):
  - It has 1 room each on DMK, DSK and DST on 02–04/08: the PRK line's number was copied onto the other types, and there is no PRK line.
  - Availability DMK, DSK and DST is −1 on 02–04/08, for rooms nobody asked for.
- In earlier runs where the copy succeeded, the duplicate was created too, and the copy itself had no block.

**Evidence:** `C_copy_dialog_rows.png`.

**Related:** BUG-06 (the duplicate's block can't be released or deleted).

### BUG-03 Two users editing Group Details: the second Save silently undoes the first user's change
**Severity:** High · **Screen:** Group Details → header pencil · **Users:** CR01 + CR02 · **Last checked:** 22/12/2026, before the patch

**Preconditions:** a group 01/08/2027–05/08/2027.

**Steps to reproduce**
1. CR01: open the group → header **pencil**. The form shows 01/08/2027 to 05/08/2027. Leave it open.
2. CR02: open the group → header pencil → Arrival/Departure **01/08/2027 to 06/08/2027** → Save → "Details created/updated successfully.".
3. CR01: change nothing → **Save**.
4. Reload the group.

**Expected result:** one of these:
- CR01's Save is refused, or warns that another user changed the group;
- or the form is locked while CR01 has it open, as the stay editor is ("Details Locked - Please Try Again (105)").

**Actual result:**
- "Details created/updated successfully." The group is back to 01/08–05/08, and CR02's extension is lost with no message.
- Block rooms that CR02 had added on 05/08 would be released the same way.
- The same happens when both users click Save at the same moment: both succeed, and the last one wins.

**Evidence:** `L_master_stale_form.png`. For comparison, the stay editor's lock: `L_lock_cr02.png`.

### RL-01 Importing a rooming list that changes an existing member fails with a raw 500 showing the server's source path; in a mixed file the row is dropped silently
**Severity:** High · **Screen:** Group Details → block panel → Import Excel · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a group 17/08/2027–21/08/2027 with a Superior Park King (DSK) block and one member on DSK, 17/08–19/08/2027. Note the member's reservation id (Guest Id).

**Steps to reproduce**
1. DSK block panel → **Import Excel** → **Download Template**.
2. Fill one row for the existing member: Guest_Id = the member's reservation id, the other columns as in the booking, and Departure **18/08/2027** (cells formatted as dates).
3. Browse → choose the file → **Upload**.
4. Repeat with a file of 5 rows:
   - 1 new valid row;
   - 1 new row over the block;
   - the existing-member row from step 2;
   - 1 row for a room type without a block;
   - 1 more new valid row.

**Expected result:** the member's departure moves to 18/08, and the night of 18/08 goes back to the block. Or a clear message says that existing members can't be changed by import.

**Actual result**
- Step 3: "Index was out of range. Must be non-negative and less than the size of the collection. (Parameter 'index') (500)". Nothing changes.
- The response (`ReservationActions/Upload_ReservationTemplate`) contains the full .NET stack trace, including the server's source path `E:\tfs.prologicfirst.in\FrontOffice\WebWISH\QA\Source\...\DS_GroupReservation.cs:line 548`.
- Step 4: the result grid shows "Showing 1 To 4 of 4 entries".
  - The existing-member row is missing, with no message, and the member keeps 17/08–19/08.
  - The other 4 rows are handled correctly.

**Evidence:** `RL_import_existing_member_500.png`.

**Note:** stack traces and internal paths must not be sent to the browser.

---

## Medium

### GM-02 A sharer can't be added with dates outside the main guest's stay: generic "unknown problem … Status = (10)"
**Severity:** Medium · **Screen:** Guest Management → booking → Sections → Sharers → ⊕ · **Users:** one · **Last checked:** 24/12/2026, after the patch

**Preconditions:** a booking for guest A, Superior Park Twin (DST), 01/10/2027–05/10/2027.

**Steps to reproduce**
1. Open A → Sections → **Sharers** → ⊕.
2. Enter Last Name, Arrival **04/10/2027**, Departure and Expected Departure **07/10/2027**, Domicile, Pay By, and the arrival and departure times → **Save**.
3. Repeat step 2 with Arrival **30/09/2027** (before A arrives).
4. Add a sharer inside A's stay (02/10–04/10/2027) → Save. Then open that sharer → Stay pencil → Departure **07/10/2027** → Update.
5. Check availability for DST on 01–07/10.

**Expected result (Availablity.xlsx SH-002 / SH-003):** the sharer is saved, and the room is counted for every night of either guest (01–07/10).

**Actual result:**
- Steps 2 and 3: "We are sorry! Your request could not be processed due to some unknown problem. Please try again to complete your request. Status = (10)".
- Step 4 is accepted and availability is correct (DST −1 on 05 and 06/10).

The same end state is allowed through step 4, so direct entry should be allowed too, or refused with a clear reason.

### GM-03 Room occupancy is not checked for sharers: a 4th adult can be added to a room for 3
**Severity:** Medium · **Screen:** Guest Management → booking → Sections → Sharers → ⊕ · **Users:** one · **Last checked:** 24/12/2026, after the patch

**Preconditions:** a booking for guest A on Superior Park Twin (DST, max 3 adults per room) with 1 adult, plus 2 sharers of 1 adult each. The room now holds 3 adults.

**Steps to reproduce**
1. Open A → Sections → Sharers → ⊕ → a 4th guest, 1 adult, inside A's dates → **Save**.

**Expected result (SH-011):** refused because the room is full, or ⊕ is hidden once the room is full.

**Actual result:** "Details created/updated successfully." The room now has 4 adults.

**Evidence:** `GM_sharer_4th.png`.

### GM-06 A Hold reservation can't be confirmed: there is no Confirm action
**Severity:** Medium (needs a product-owner decision) · **Screen:** Guest Management → Hold booking · **Users:** one · **Last checked:** 24/12/2026, after the patch

**Steps to reproduce**
1. Guest Management → New Reservation → 24/10/2027 to 25/10/2027 → Next → **+** on Superior Park King → Next → Last Name → **Hold & Continue** → Reservation Release Date **20/10/2027** → Ok → No. Availability DSK on 24/10 is −1 (correct).
2. Open the booking. Look at the buttons, the More menu and the Guest Details edit form.

**Expected result:** a way to confirm the Hold, like the Confirm button on a waitlisted booking.

**Actual result:**
- Buttons: Cancel and View Cashiering. More: Cancel, Checkin, Copy Details, Link Group.
- There is no Confirm, and the edit form has no status field. A Hold can only be cancelled or checked in.

**Side observation:**
- More → Checkin on this Hold (arrival 24/10/**2027**, business date 24/11/2026) opens the check-in page, after "You are going to checkin the guest whose arrival is not today. Do you want to Continue?".
- The check-in finally fails with "Room not available. (7629)", because the stay would run from 24/11/2026 to 25/10/2027.
- Should Checkin be offered at all for an arrival 11 months away?
- Screenshots: `GM_future_hold_checkin_msg.png`, `GM_future_hold_checkin_page.png`.

### GM-07 A stay into 2028 can't be booked, and Next shows no message
**Severity:** Medium · **Screen:** Guest Management → New Reservation · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** open since 30/11/2026

**Steps to reproduce**
1. Guest Management → New Reservation → **30/12/2027 to 02/01/2028** → Next.
2. **+** on Superior Park King → **Next**.

**Expected result:** the booking continues, or a message explains why not (e.g. "No rates for 01/01/2028").

**Actual result:**
- The room grid shows only the 2027 nights.
- Next sends no request and shows no message; the guest form never opens.
- A stay departing 01/01/2028 works.

**Likely cause:** the default rate code WLKRO has no 2028 rates.

**Evidence:** `GM_yearend_next_does_nothing.png`.

### BK-04 A stale edit dialog silently re-creates a block that another user deleted
**Severity:** Medium · **Screen:** Group Details → block pencil · **Users:** CR01 + CR02 · **Last checked:** 23/12/2026, before the patch

**Preconditions:** a group (18/08/2027–22/08/2027 in the run) with a Two Bed Residence Skyline (TBC) block of 1 room per night. Both users have the group open.

**Steps to reproduce**
1. CR02: TBC block **pencil**. Leave the dialog open.
2. CR01: TBC block pencil → **Delete** → Yes → "Data Deleted Successfully." (availability TBC +1 per night).
3. CR02: No of rooms **2** → Update to all dates → **Update**.

**Expected result:** "This block was deleted or changed by another user", and nothing is saved.

**Actual result:** "Details created/updated successfully." The block is back with 2 rooms on every night of the group, including the night that had 0. Compared with the state after the delete, availability TBC is −2 on every night. Nobody is told.

### BK-05 Block nights accept decimals and negatives, and an empty No of Rooms is sent: raw "One or more validation errors occurred."
**Severity:** Medium · **Screen:** Group Details → Group Block **+** · **Users:** one · **Last checked:** 23/12/2026, before the patch

**Steps to reproduce**
1. Group Block **+** → Room Type Superior Park King → No of Rooms 2 → Adult 1 → Generate dates.
2. Type **1.5** in one night's cell and **-3** in another (the rows read 2, 1.5, −3, 0) → Save.
3. Group Block **+** → clear **No of Rooms** → Generate dates → Save.
4. Group Block **+** → clear **Adult** (or type 0) → Save.

**Expected result:** the dialog itself checks that:
- every night holds a whole number of 0 or more;
- No of Rooms and Adult are filled in;
- each problem gets a clear message.

**Actual result**
- Step 2: the cells keep 1.5 and −3 (the No of Rooms field strips these characters, see BK-02). Save → raw "One or more validation errors occurred.". A single whole negative number on its own is saved (BK-01).
- Step 3: the rows have empty cells. Save → raw "One or more validation errors occurred." (the request has `block_Current: null`).
- Step 4: "Adult count should be greater than 0 (352)", from the server only.

### BK-07 Block panel ⋮ → Change Room Type has no target room type and never works
**Severity:** Medium · **Screen:** Group Details → block panel ⋮ → Change Room Type · **Users:** one · **Last checked:** 23/12/2026, before the patch · **Status:** open since 01/12/2026

**Steps to reproduce**
1. Open a group with a block that has no picked-up rooms (e.g. Two Bed Residence Skyline) → block panel ⋮ → **Change Room Type**.
2. Room Type From = Two Bed Residence Skyline → **Change Room Type**.

**Expected result:** a "Room Type To" field, and the block moves to that type.

**Actual result:** the dialog has only "Room Type From*". Change Room Type → "Room types are not unique.!", and nothing is sent.

**Evidence:** `BK_change_room_type_dialog.png`.

### BUG-06 Auto Release and Delete fail on a block made by Copy Group (352 / 714)
**Severity:** Medium · **Screen:** block panel ⋮ → Auto Release; block pencil → Delete · **Users:** one · **Last checked:** 22/12/2026, before the patch

**Preconditions:** the duplicate group created in BUG-02. Its block lines have an extra night with 0 rooms and **Adult 0** (05/08/2027 in the run).

**Steps to reproduce**
1. Open the duplicate group → DSK block panel ⋮ → **Auto Release** → Yes.
2. DSK block pencil → **Delete** → Yes.

**Expected result:** the unpicked rooms are released, and the block is deleted.

**Actual result:**
- Step 1: "Adult count should be greater than 0 (352)". Nothing is released.
- Step 2: "Group Block Deletion Failed (714)".

**Workaround:** pencil → No of rooms 0 → Update to all dates → Update. After that, Delete and Cancel Group work.

### BUG-08 Block Adults is not checked against the room type's maximum
**Severity:** Medium · **Screen:** Group Details → Group Block **+** · **Users:** one · **Last checked:** 22/12/2026, before the patch

**Steps to reproduce**
1. Open a group → Group Block **+** → Room Type **Signature King** (max 3 adults per room) → No of Rooms 1 → Adult **9** → Generate dates → **Save**.

**Expected result:** refused, e.g. "Adults exceed the room type's maximum (3)".

**Actual result:** saved. The panel shows PAX 9 on every night. A member picked up from this block gets 1 adult, so the block's PAX means nothing.

**Also (API):** `GroupReservation/CreateRoomingList` accepted a member with 9 adults on Classic Pool King (max 3).

**Evidence:** `B_pax9_block_PRK.png`.

### BUG-09 Two users add the same block line: both are told "success", and one value is lost
**Severity:** Medium · **Screen:** Group Details → Group Block **+** · **Users:** CR01 + CR02 · **Last checked:** 22/12/2026, before the patch · **Status:** open

**Preconditions:** a group without a Classic Pool King (DMK) block. Both users have it open.

**Steps to reproduce**
1. CR01: Group Block **+** → Classic Pool King → No of Rooms **2** → Adult 1 → Generate dates.
2. CR02: Group Block **+** → Classic Pool King → No of Rooms **3** → Adult 1 → Generate dates.
3. Both click **Save** at the same moment.

**Expected result:** the second save is refused, or warns that the DMK line already exists.

**Actual result:** both get "Details created/updated successfully.". The stored block is 3 rooms and availability is −3, which is consistent. But CR01 was told that 2 rooms were saved.

### BUG-07 Group checkout releases the rooms, but the group still shows them as blocked
**Severity:** Medium · **Screen:** Group Details → More → Checkin Group / Process Checkout · **Users:** one · **Last checked:** 22/12/2026, before the patch · **Status:** open

**Preconditions:** a group on the business date, 24/11/2026–26/11/2026, with a Superior Park King (DSK) block of 2 rooms and two rooming-list members.

**Steps to reproduce**
1. More → **Checkin Group** → "Group Checked In.".
2. Cancel both members: open each → Cancel → reason, remarks → Ok.
3. More → **Process Checkout** → "Group Checked Out.".
4. Check availability for DSK on 24–25/11/2026. Look at the group's Block Summary and its Group Management row.

**Expected result:** the rooms are released and the group shows no blocked rooms.

**Actual result:**
- Availability DSK is +2 on 24 and 25/11, which is correct.
- But the Block Summary (and `GetGroupBlock`) still shows DSK 2 on 24–25/11.
- The departure changes to 24/11/2026.

**Note:** Process Checkout while a member is still CONFIRMED is correctly refused ("You cannot check out this group because some of the guests are already confirmed.").

### BUG-10 The server accepts a group whose departure is before its arrival, and blocks on it (API)
**Severity:** Medium · **Screen:** API only (the date picker doesn't allow it) · **Last checked:** 22/12/2026, before the patch

**Steps to reproduce**
1. In the browser's developer tools, copy the `GroupReservation/UpdateGroupMaster` request that New Group → No-Block sends.
2. Send it again as a new group with arrival **12/08/2027** and departure **10/08/2027**.
3. Send `GroupReservation/UpdateGroupBlock` for that group: Superior Park King, 1 room on 10, 11 and 12/08/2027.
4. Open the group from Group Management. Check availability for DSK on 10–12/08, then delete the block.

**Expected result:** step 2 is refused: "Departure date must be after the Arrival date".

**Actual result**
- Step 2: 200. The group appears in Group Management as "12/08/2027 – 10/08/2027".
- Step 3: 200. Availability DSK is −1 on 10, 11 and 12/08, but the group's block shows only 12/08.
- Step 4: Delete releases only 12/08. 10/08 and 11/08 had to be deleted one by one.

**Related:** `CreateRoomingList` with a departure before the arrival answers "Booking exceding block limit. (877)" instead of a date error.

### RL-02 Rooming-list dates outside the group (or a departure before the arrival) are cleared silently; Save then fails with a raw .NET error
**Severity:** Medium · **Screen:** block panel → + Rooming List (row date cells) · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a group 17/08/2027–21/08/2027 with a Superior Park King (DSK) block and one member.

**Steps to reproduce**
1. DSK block panel → **+ Rooming List**.
2. In the member's row, type Departure **22/08/2027** (after the group's departure) → Enter. The same happens with Arrival 16/08/2027, or with a Departure before the row's Arrival.
3. **Save**.

**Expected result:**
- A message such as "Dates must be within the group dates (17/08/2027 – 21/08/2027)".
- The old value is kept.
- Save stays blocked until the dates are valid.

**Actual result:**
- The date cell becomes empty, with no message.
- Save is still allowed and sends the date empty (`date_Depart` / `date_Arrive`).
- The answer is a raw "One or more validation errors occurred." (HTTP 400), and nothing is saved.

**Evidence:** `RL_inline_outside_dates_empty_cell.png`, `RL_inline_outside_dates_after_patch.png`.

### BK-06 Over Booking can no longer be removed in Availability Management ("Booking Level Cannot be 0")
**Severity:** Medium · **Screen:** Manager Functions → Availability Management → Revise Availability · **Users:** one · **Last checked:** 23/12/2026, before the patch · **Status:** regression (on 16/12, Revise ticked with no type still reset it)

**Steps to reproduce**
1. Manager Functions → Availability Management → Year 2027 → Room Type **Presidential Suite** → Advance Selection **19/08/2027** → Save → **Revise Availability** → Over Booking **2** → Save. Availability RYS on 19/08 goes from 1 to 3 (correct).
2. Same date → Save → Revise Availability (it opens already ticked) → **0** (the label says "To reset save as 0"), with Type Over Booking or with no Type → Save.

**Expected result:** the overbooking is removed and availability goes back to 1.

**Actual result:** "Booking Level Cannot be 0", and nothing is sent. The UI has no other way to remove an overbooking.

**Workaround (API):** `MgrFunctions/Availability/Update_RoomTypeAvailability` with `booking_Level: 0`.

---

## Low

### GM-08 Dead "Cancel" items in More, on a waitlisted booking and on a cancelled booking
**Severity:** Low · **Screen:** Guest Management → booking → More · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** waitlist part open since the CR03 run (BUG-03 there); cancelled-booking part new

**Steps to reproduce**
1. New Reservation → 28/10/2027 to 29/10/2027 → Next → **+** on Superior Park King → Next → Last Name → **Waitlist & Continue** → No. Open the booking → More → **Cancel**.
2. Open any cancelled booking → More → **Cancel**.

**Expected result:**
- Step 1: the Cancel Reservation dialog opens.
- Step 2: Cancel isn't listed.

**Actual result:**
- Step 1: nothing happens; no dialog opens and no request is sent.
- Step 2: Cancel is listed and does nothing.

**Also (API):** `ReservationActions/CancelationReservation` for an already-cancelled stay, sent with `reserve_Status: "CF"`, answers 200 "Details created/updated successfully.". Availability doesn't change, but the server trusts the status the client sends.

**Evidence:** `GM_cancelled_more_cancel.png`.

### GM-09 A cancelled Hold still shows "Hold till …"
**Severity:** Low · **Screen:** Guest Management → booking header · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** open since the CR03 run (BUG-06 there)

**Steps to reproduce**
1. Make a Hold as in GM-06 (release date 20/10/2027).
2. Open it → **Cancel** → reason, remarks → Ok.

**Expected result:** the header shows the booking as cancelled, without the hold date.

**Actual result:** the stay is cancelled and availability +1 (both correct), but the header badge still reads "Hold till 20/10/2027".

### GM-10 New Reservation room grid: the "+" counter stops at the free count with no message, and "Upto N person(s) per room" shows the number of free rooms
**Severity:** Low · **Screen:** Guest Management → New Reservation → room grid · **Users:** one · **Last checked:** 24/12/2026, after the patch · **Status:** open since the CR03 run (BUG-08/09 there)

**Steps to reproduce**
1. New Reservation → a stay on which Accessible Room has 2 free rooms → Next.
2. Click **+** three times on Accessible Room.
3. Read the "Upto N person(s) per room" text on a sold-out room type and on one with many free rooms.

**Expected result:**
- The third click shows a message such as "Only 2 rooms available".
- The text shows the maximum number of persons per room.

**Actual result:**
- The counter stops at 2 with no message.
- The text reads "Upto 0 person(s) per room" for a sold-out suite and "Upto 14 person(s) per room" for a type with 14 free rooms. It shows free rooms, not occupancy.

**Evidence:** `GM_CR006_counter_caps.png`.

### GM-11 Stay editor: the Rooms "+" looks enabled but does nothing
**Severity:** Low · **Screen:** Guest Management → booking → Stay pencil → Pax · **Users:** one · **Last checked:** 24/12/2026, after the patch

**Steps to reproduce**
1. Open any booking → Stay pencil → Pax dropdown → Rooms **+**.

**Expected result:** a booking's room count can't be changed here (Availablity.xlsx MR-001…004 are NA), so the control should be read-only.

**Actual result:** the control looks enabled (max 10) but stays at 1.

### GM-12 The check-in page proposes an occupied, dirty room and saves it on the booking
**Severity:** Low · **Screen:** Guest Management → booking → More → Checkin (`/DC/` page) · **Users:** one · **Last checked:** 24/12/2026, after the patch

**Preconditions:** a booking on Superior Park King. Seen on the Hold from GM-06 (arrival 24/10/2027).

**Steps to reproduce**
1. Open the booking → More → **Checkin** → check-in page → Next. The Assign Room area proposes room **101 "DI OC"** (dirty, occupied).
2. **Checkin** → Yes on "You are going to checkin the guest whose arrival is not today…" → Yes on "Encoder No. is not set. Do you still want to proceed with Check-In?".

**Expected result:** occupied rooms are not proposed, and can't be assigned.

**Actual result:**
- `ReservationCheckin/Assign_CheckinRoom` answers 200, and room 101 is saved on the booking.
- The check-in is then refused only because the room is dirty: "Can not Check-in because the assigned room (101) is not cleaned. (823)".

**Still to check:** whether a clean but occupied room ("IN OC") would be accepted for check-in.

**Evidence:** `GM_future_hold_checkin_page.png`, `GM_future_hold_checkin_done.png`.

**Cosmetic (API):** `GuestReservation/TempReservation_Release` answers success with the message "Code Already Exists".

### BK-08 Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes
**Severity:** Low · **Screen:** block pencil → Delete · **Users:** one · **Last checked:** 23/12/2026, before the patch

**Preconditions:** a Superior Park King block of 2 rooms with 2 rooming-list members (2 picked up).

**Steps to reproduce**
1. Block pencil → **Delete** → Yes.

**Expected result:** a refusal, or a message such as "Picked-up rooms can't be deleted; no rooms were released".

**Actual result:** "Data Deleted Successfully." The panel still shows 2 of 2 picked up and nothing is released, which is correct. Only the message is wrong.

### BK-09 The block dialog sends Save even when it shows availability 0 or less than requested; room types without rooms are offered
**Severity:** Low · **Screen:** Group Details → Group Block **+** · **Users:** one · **Last checked:** 23/12/2026, before the patch · **Status:** open

**Steps to reproduce**
1. Group Block **+** → open the Room Type list. Executive King and Executive Twin are listed, although the hotel has no rooms of these types (they aren't in the availability grid).
2. Pick Executive King → No of Rooms 1 → Adult 1 → Generate dates. The availability shows 0 on every night.
3. **Save**.

**Expected result:**
- Types without rooms are not listed.
- Save is blocked, with a message, when more rooms are asked for than the availability shown.

**Actual result:** the server refuses with "Availability Failed for date -> {2027-08-17}. (866)". Any number above the availability shown is sent and refused only by the server.

### BK-10 The group stays CONFIRMED after its last block is deleted
**Severity:** Low · **Screen:** Group Management · **Users:** one · **Last checked:** 23/12/2026, before the patch

**Steps to reproduce**
1. New Group → No-Block. Group Management shows status NB (No Block).
2. Add one block. The status becomes CF.
3. Delete the block → Group Management → Refresh.

**Expected result:** the status goes back to NB.

**Actual result:** the row shows "CF 0 0 0".

### BK-11 The server stores a block on a cancelled group (API), without taking availability
**Severity:** Low · **Screen:** API only (the UI correctly hides "+" on a cancelled group) · **Last checked:** 23/12/2026, before the patch

**Steps to reproduce**
1. Cancel a group: delete its blocks → More → Cancel Group.
2. Send `GroupReservation/UpdateGroupBlock` for that group: One Bed Residence Skyline, 1 room on 02–04/08/2027.
3. Open the group, check availability for OBC on 02–04/08, and try to delete the block.

**Expected result:** step 2 is refused because the group is cancelled.

**Actual result:** 200. The block is stored, availability doesn't change, and Delete then fails with 714 until the rooms are set to 0.

### BUG-13 Past group dates give "Please Fill All *Mandatory Fields..!"; Release Block On accepts a date before the business date
**Severity:** Low · **Screen:** Group Management → New Group · **Users:** one · **Last checked:** 22/12/2026, before the patch

**Steps to reproduce**
1. Group Management → New Group → Group Name, Arrival/Departure **20/11/2026 to 22/11/2026** (business date 24/11/2026), Release Block On **19/11/2026**, the required dropdowns → **No-Block**.

**Expected result:**
- A message such as "Arrival date cannot be before the business date".
- The Release Block On picker allows only dates from the business date to the arrival.

**Actual result:**
- The picker silently drops the past stay, and the message is "Please Fill All *Mandatory Fields..!" (the field note says "Stay is required.").
- Release Block On 19/11/2026, before the business date, is accepted in the field.

**Evidence:** `V_past_group_dates.png`.

### BUG-11 / BK-12 Error messages on group screens: unfilled placeholders, raw braces, wrong or generic texts
**Severity:** Low · **Screen:** group screens · **Last checked:** 23/12/2026, before the patch

| # | How to get it | Message now | Problem |
|---|---|---|---|
| 1 | Add or edit a block with more rooms than are free on a night | "Availability Failed for date -> {2027-08-19}." (866) | raw braces; names only the first night that fails |
| 2 | Copy Group that fails (BUG-02) | "Availability Failed for date -> {0}. (866)" | placeholder not filled, so the user can't tell which date failed |
| 3 | Block edit: a night below its picked-up count, or a negative number | "Group Block update Failed (7092)" | generic; it should say why |
| 4 | Rooming-list row with dates outside the group, sent through the API (`CreateRoomingList`): 01/08–06/08 for a 02/08–05/08 group | "Room already assigned to another maid in overlapping range (748)" | a housekeeping message |
| 5 | Group whose Release Block On is before the business date, sent to the server | "Block release date cannot be greater than Arrival date and smaller than Business Date" | the wording states the rule the wrong way round |

**Expected result:** messages that name the problem in the user's terms, e.g. "Only 2 rooms are free on 19/08/2027".

### RL-03 Rooming-list "+" pre-fills the whole group stay, including nights with no free block room, so the default entry fails with 7005
**Severity:** Low · **Screen:** block panel → + Rooming List → + · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a group 17/08/2027–21/08/2027 with a Superior Park King block of 3 rooms per night. Extend the group to 22/08/2027; the new night 21/08 has 0 block rooms, which is correct.

**Steps to reproduce**
1. DSK block panel → **+ Rooming List** → **+** → Last Name → Ok → **Save**.

**Expected result:** the entry pre-fills only nights that have free block rooms, or Ok warns which night has no room.

**Actual result:** the entry is pre-filled 17/08/2027–22/08/2027. Save → "Group Block not available (7005)". The same happens on a block with 0 rooms on one night (Superior Park Twin 2/0/2/2: 18/08).

### RL-04 "Show CX/NS also" does nothing until the refresh icon is clicked
**Severity:** Low · **Screen:** Group Details → block panel · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a block with one cancelled member.

**Steps to reproduce**
1. Block panel → tick **Show CX/NS also**.

**Expected result:** the cancelled member appears.

**Actual result:** no request is sent and nothing changes. Only the small refresh icon next to the tick loads them (`GroupReservation/GetRoomingList` with `get_CX_NS: true`).

**Evidence:** `RL_show_cx_ns.png`.

### RL-05 A sharer leaving after the group gets an unrelated message (742 "Additional Service Dates…")
**Severity:** Low · **Screen:** rooming-list row → Add sharer (person + icon) · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a group 17/08/2027–21/08/2027 with a member on Superior Park King, 17/08–21/08.

**Steps to reproduce**
1. In the member's row, click **Add sharer** → Last Name, Departure and Expected Departure **23/08/2027**, Domicile, Pay By, times → Save.

**Expected result:** refused with a message such as "Sharer dates must be within the group (or the main guest's stay)".

**Actual result:** "Additional Service Dates should be between Arrival and Departure Dates (742)". Refusing is right, but the text is about additional services.

### RL-06 More rooms than are free in one rooming-list entry: the UI caps the count silently, and the API answers a generic 207
**Severity:** Low · **Screen:** + Rooming List → + → Pax · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Preconditions:** a block with 1 free room left.

**Steps to reproduce**
1. UI: **+ Rooming List** → **+** → Pax → click Rooms **+** to ask for 2 → Ok → Save.
2. API: send `GroupReservation/CreateRoomingList` with one row of `no_Of_Rooms: 2`.

**Expected result:** a message that only 1 room is free. Two separate 1-room rows already get one: "Group Block not available (7005)".

**Actual result:**
- UI: the Rooms stepper stays at 1 with no message. Save creates one reservation, and nothing tells the user that only one room could be booked.
- API: "Insert/Update Failed. Status = (207)".

### RL-07 Import result grid shows the Excel row number as "Guest Id" for failed rows
**Severity:** Low · **Screen:** block panel → Import Excel → result grid · **Users:** one · **Last checked:** 23/12/2026, after the patch

**Steps to reproduce**
1. Import Excel with a file that has rows that fail (one over the block, one for a type without a block) and rows that succeed → Upload.

**Expected result:** failed rows show no Guest Id, or the row number goes in a separate "Row" column.

**Actual result:** failed rows show Guest Id "2", "4" and "5", which are their Excel row numbers. Successful rows show the real reservation id.

---

## Fixed during these runs (no ticket needed)
- **Sharer on a fully picked-up block:** refused with 7005 from 09/12 to 22/12; saves after the 23/12 patch (Rooming List run).
- **Moving a stay across sold-out nights:** a move to free dates across sold-out nights failed with 7629 in the CR03 run. It works on 24/12 (Guest Management run).
- **10-room booking:** Next no longer fails with the "pk_intermediate_guests" error (Guest Management run).
- **Save & Add New:** the block dialog's old "Please Enter Room Type" message is gone (Block run).
