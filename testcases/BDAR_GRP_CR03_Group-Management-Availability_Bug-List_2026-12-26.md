# WebWish QC2 – Group Management availability bugs (BDAR, user CR03, tested 26/12/2026)

**Scope:** availability on the Group Management path, end to end: New Group, Group Block (add / edit / Save & Add New / Validate / Delete / Auto Release / Change Room Type), Rooming List (entry, pax stepper, partial stay, sharer, inline dates, Import Excel, Show CX/NS), group date changes, member edits from Guest Management (extend, room type change, cancel, DeLink / Link Group), Copy Group, Cancel Group, day-use group, business-date group (Checkin Group / Process Checkout), and two-tab races (same CR03 login in two tabs).

**Result:** 45 scenarios run. **28 bugs**: 8 High, 10 Medium, 10 Low. 7 of the bugs are new; the others were already reported and are still open on this build. 3 earlier bugs are fixed (see the end).

Screenshots: `BDAR_GRP_CR03_2026-12-26_evidence/` (file names start with the bug ID).

---

## Setup

- **Login:** `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR03** (shows as "Sachin KUMAR"), property **BDAR**, business date **26/11/2026**.
- **Two-tab bugs** (G-02, G-05, G-11, G-12): open the same group in two tabs (or log in a second user) and follow the steps in the order given.
- **Dates used:** 01–21/12/2027 had no bookings at the start, so every change can be read as a delta. Business-date tests used 26–28/11/2026.
- **New group:** Group Management → **New Group** → Group Name, Arrival/Departure, Release Block On, Rate Code **WLKRO**, Market Segment **CORPORATE GROUPS**, Business Source **BRAND WEBSITE**, Domicile **India** → **No-Block**.
- **Add a block:** Group Details → Group Block **⊕** → Room Type → No of Rooms → **Generate dates** → **Save**.
- **Edit a block:** pencil on the room-type panel → "Group Block" dialog (Update to all dates / Validate Availability / View Availability / Update / Delete).
- **Check availability:** eye/watch button on the right edge → Quick Links → **Availability** (same numbers as `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`). The stored block is in `GroupReservation/GetGroupBlock` (`block[]` = what the panel shows, `summary[]` = the Block Summary card).

| Code | Room type (current name) | Rooms |
|---|---|---|
| DSK | Superior Park King | 102 |
| DST | Superior Park Twin | 34 (max 3 adults) |
| DMK | Classic Pool King | 90 |
| DMT | Classic Pool Twin | 17 |
| DPS | Ambassador Suite | 16 |
| HDC | Accessible Room | 2 |
| PRK | Signature King | 4 (max 3 adults) |
| RYS | Presidential Suite | 1 |

**Test data:** every test group and member was cancelled at the end, and availability for 01–21/12/2027 and 26–28/11/2026 is back where it started. Group CR03GN was checked out (that's what the test does). Group and booking numbers are given only so the screenshots can be matched.

---

## Summary

| # | Bug | Severity | Status |
|---|---|---|---|
| G-01 | Copy Group duplicates the source group and its rooms. A failed copy (866 "{0}") still creates the duplicate, which holds 1 room on every room type, including nights after its departure | High | Open (BUG-02), worse |
| G-02 | A block dialog opened before another user shortens the group saves rooms on the dropped night. Those rooms are hidden | High | Open (BUG-01) |
| G-03 | Extending a member past the group departure creates hidden block nights that are never released | High | Open (GM-04) |
| G-04 | Changing a member's room type auto-creates a block line. The old block keeps its room, and changing back leaves the new line holding a room | High | Open (GM-05) |
| G-05 | Two users editing Group Details: a stale Save silently undoes the other user's date change | High | Open (BUG-03) |
| G-06 | "No of Rooms" rewrites what is typed: 1.5 → 15, −1 → 1, e5 → 5, 1000 → 100 | High | Open (BK-02) |
| G-07 | Importing a rooming list that changes an existing member: raw 500 with .NET stack trace and server path; in a mixed file the row is dropped silently | High | Open (RL-01) |
| G-08 | **NEW** Save & Add New: a false "Please Enter Room Type" error, old rows stay, and the next Save creates a block for another room type from those rows | High | New (regression) |
| G-09 | **NEW** Hidden block nights survive Auto Release and Delete ("Data Deleted Successfully."), so the group can't be cancelled | Medium | New |
| G-10 | Delete fails with "Group Block Deletion Failed (714)" on lines with Adult-0 nights (after Auto Release / Delete) and after repeated group date changes | Medium | Open (BUG-06 family), wider |
| G-11 | A stale block dialog silently re-creates a block that another user deleted | Medium | Open (BK-04) |
| G-12 | Two users add the same new block line: both get "success", and one value is lost | Medium | Open (BUG-09) |
| G-13 | Group checkout releases the rooms, but the group's stored block still shows them | Medium | Open (BUG-07) |
| G-14 | Block Adults is not checked against the room maximum (PRK: 9 adults in 1 room saved) | Medium | Open (BUG-08) |
| G-15 | A decimal or empty night in the block grid → raw "One or more validation errors occurred." | Medium | Open (BK-05) |
| G-16 | Rooming-list inline date outside the group is cleared silently; Save → raw .NET error | Medium | Open (RL-02) |
| G-17 | **NEW** New Group: Release Block On after the arrival is cleared silently, the form posts an empty date, raw .NET error | Medium | New |
| G-18 | **NEW** Imported rooming-list members get their own confirmation number and 00:00 times, unlike members added with "+" | Medium | New |
| G-19 | Rooms stepper allows more rooms than one night has free; the server answers a generic "Status = (207)" | Low | Open (RL-06) |
| G-20 | Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes | Low | Open (BK-08) |
| G-21 | "Show CX/NS also" does nothing until the refresh icon is clicked | Low | Open (RL-04) |
| G-22 | **NEW** Block panel ⋮ → Change Room Type: the only field is labelled "Room Type From" but it is the target type | Low | New (function now works) |
| G-23 | Error texts on group screens: "{2027-12-01}" in braces, "{0}" not filled in, generic 7092, trailing comma in 7628 | Low | Open (BUG-11 / BK-12) |
| G-24 | Past group dates → generic "Please Fill All *Mandatory Fields..!"; Release Block On before the business date is accepted | Low | Open (BUG-13) |
| G-25 | The block dialog sends Save while it shows fewer rooms available than requested | Low | Open (BK-09) |
| G-26 | Rooming-list entry Domicile Code is empty although the group has one | Low | Open |
| G-27 | **NEW** Day-use group: picking one date in Arrival/Departure gives "Please Fill All *Mandatory Fields..!" (must type "d to d") | Low | New |
| G-28 | Link Group search lists cancelled groups (linking is then refused with 440) | Low | New (minor) |

---

## High

### G-01 Copy Group duplicates the source group and its rooms. A failed copy still creates the duplicate
**Case A: failed copy.**
1. Create group CR03GA, 01/12/2027–05/12/2027, with blocks DSK 3, DST 2, DMK 1, DPS 1 and RYS 1 (the last Presidential Suite room).
2. Open CR03GA → **More → Copy Group**. The grid already lists the source row CR03GA.
3. ⊕ → Name CR03GAC, 08/12/2027–12/12/2027 → Ok → **Save**.
- **Actual:** error "Availability Failed for date -> {0}. (866)" (RYS is not free on the source dates). The request `GroupReservationActions/CopyGroupDetails` sends the **source row** plus the new row. CR03GAC is not created. Instead a **second "CR03GA"** (201229271201) appears on the source dates. It blocks **1 room on every room type** (DMK, DMT, DPS, DSK, DST) for 01–06/12, including 05 and 06/12, which are after its departure. That is 30 room-nights taken from availability. Its Release Block On is reset to the arrival date.
- **Case B: successful copy.** Copy CR03GB (PRK 1 room, 02–04/12/2027) to CR03GBC 15–17/12/2027 → "Details created/updated successfully." Result: CR03GBC is created **with no block (NB)**, and a duplicate "CR03GB" (201230271202) blocks PRK 1 room on 02–03/12 again.
- **Expected:** only the new group is created, with the source's block pattern on the new dates; a failed copy changes nothing.
- **Evidence:** `G01_copy_group_grid_lists_source_row.png`, `G01_copy_failed_duplicate_group_panel.png`

### G-02 A stale block dialog writes rooms on a night that is no longer in the group (hidden rooms)
1. Group CR03GA 01/12–06/12/2027 with a DSK block (night 05/12 = 0 rooms).
2. **Tab A:** open the DSK block pencil dialog. It shows 01–05/12. Leave it open.
3. **Tab B:** header pencil → Arrival/Departure 01/12/2027 to 05/12/2027 → Save (05/12 is dropped).
4. **Tab A:** No of Rooms 3 → **Update to all dates** → **Update**.
- **Actual:** "Details created/updated successfully." The panel shows 01–04/12 = 3, but `summary` says 01–05/12 = 3, and availability for DSK on 05/12 drops by 3. Those rooms are on a night outside the group, invisible on the group screen. Group Management's Total Blocked counts them.
- **Expected:** the dialog reloads or refuses rows outside the current group dates.
- **Evidence:** `G02_stale_block_dialog_writes_dropped_night.png`

### G-03 Extending a member past the group departure creates hidden block nights that are never released
1. Group CR03GA 01/12–05/12/2027, DSK block, member CR03RL3 picked up for the whole stay.
2. Guest Management → open CR03RL3 → Stay pencil → Departure **07/12/2027** → Update → Yes ("new agreed rate is zero").
- **Actual:** saved. The group block gets DSK 1 room on 05 and 06/12 (only in Block Summary, not in the panel), and availability for DSK on 05–06/12 drops by 1.
3. Stay pencil → Departure back to 05/12/2027 → Update.
- **Actual:** the two nights stay blocked (DSK still −1 on 05–06/12).
- **Expected:** refuse the extension (the rooming list refuses the same thing with 7005), or release the nights when the member shortens again.
- **Evidence:** `G03_member_extended_past_group_departure.png`

### G-04 Changing a member's room type auto-creates a block line, and the old block keeps its room
1. Group CR03GA with DSK block 3 rooms, member CR03RL2 on DSK 01–03/12/2027. There is no DMT block.
2. Guest Management → CR03RL2 → Stay pencil → Room Type **DMT** → Yes (rate changed) → Update → Yes.
- **Actual:** a DMT block line is created (1 room on 01–02/12, 0 rooms with Adult 0 on 03–04/12), taken from general DMT availability (−1). The DSK block still holds 3 rooms with one fewer picked up, so the group now holds **one room more than it has guests**.
3. Change the member back to DSK.
- **Actual:** the DMT block keeps 1 room on 01–02/12 with nobody in it.
- **Expected:** the member moves within the group's blocks, or the change is refused like a rooming-list over-pick-up (7005).
- **Evidence:** `G04_member_type_change_DSK_to_DMT.png`

### G-05 Two users editing Group Details: a stale Save silently undoes the other user's change
1. **Tab A:** open CR03GA (01/12–05/12/2027) → header pencil (Group Details form). Leave it open.
2. **Tab B:** header pencil → 01/12/2027 to 06/12/2027 → Save → success.
3. **Tab A:** change only Contact Number → Save.
- **Actual:** "Details created/updated successfully." The request sends `date_depart` 05/12/2027, and tab B's extension is reverted with no warning.
- **Expected:** lock the record or check the version, as the stay editor does ("Details Locked - Please Try Again (105)").
- **Evidence:** `G05_stale_group_details_save.png`

### G-06 "No of Rooms" rewrites what is typed
1. Group Block ⊕ → Room Type DMK → type into **No of Rooms** → Generate dates.
- **Actual:** `1.5` becomes **15**, `-1` becomes 1, `e5` becomes 5, `1000` becomes 100. The generated rows use the changed number and Save would block it (e.g. 15 rooms instead of 1.5).
- **Expected:** reject invalid input with a message; never change the digits.
- **Evidence:** `G06_no_of_rooms_input_rewrites_value.png`

### G-07 Importing a rooming list that changes an existing member: raw 500 with a stack trace; in a mixed file the row is dropped
1. CR03GA → DSK panel → **Import Excel** → file with one row: Guest_Id 107870271201 (existing member CR03RL3), departure changed to 04/12/2027 → Upload.
- **Actual:** "Index was out of range. Must be non-negative and less than the size of the collection. (Parameter 'index') (500)". The response's `stackTrace` exposes the server source path (`E:\tfs.prologicfirst.in\FrontOffice\WebWISH\QA\Source\...\DS_GroupReservation.cs`).
2. Upload a file with the same existing row plus a new row (CR03IMP2, DST).
- **Actual:** "Guest(s) reservation successfull."; only the new row is created and the existing member is unchanged, with no message.
- **Expected:** update the member, or refuse that row with a clear message; never return a stack trace.
- **Evidence:** `G07_import_existing_member_raw500.png`

### G-08 NEW: Save & Add New gives a false error, keeps the old rows, and the next Save creates a block for another room type
1. CR03GA → Group Block ⊕ → Room Type DMK, No of Rooms 1 → Generate dates → **Save & Add New**.
- **Actual:** "Details created/updated successfully.", then a second popup **"Please Enter Room Type"**. Room Type is reset, but the table still holds the DMK rows (with DMK's availability, 90).
2. Choose Room Type **DPS**, do not click Generate dates → **Save**.
- **Actual:** "Details created/updated successfully." A **DPS block of 1 room per night** is created from the DMK rows, though nothing was typed for DPS. The request still carries `room_Type_Desc: "Classic Pool King"`. DPS availability drops by 1.
- **Expected:** Save & Add New clears the table, and Save without rows for the chosen type is refused. On 23/12/2026 Save & Add New worked; this is a regression.
- **Evidence:** `G08_save_add_new_please_enter_room_type.png`, `G08_stale_rows_saved_for_DPS.png`

---

## Medium

### G-09 NEW: Hidden block nights survive Auto Release and Delete, so the group can't be cancelled
Uses the duplicate from G-01 (blocks on 01–06/12, group dates 01–05/12; the same happens after G-02 or G-03).
1. DST panel ⋮ → **Auto Release** → Yes → "Details created/updated successfully."
- **Actual:** the panel's nights 01–04/12 go to 0, but 05–06/12 keep **2 DST rooms** (availability still −2).
2. DST pencil → **Delete** → Yes → "Data Deleted Successfully."
- **Actual:** the hidden nights still hold the rooms. The panel stays with 0-room nights, and Cancel Group is refused with 7628.
- **Workaround:** extend the group over the hidden nights (header pencil), then set them to 0 / Delete.
- **Expected:** Auto Release and Delete release every night of the line.
- **Evidence:** `G09_auto_release_dup_DST.png`, `G09_delete_dup_DST_hidden_nights_kept.png`

### G-10 Delete fails with "Group Block Deletion Failed (714)"
- **Seen 1 (reproducible):** after G-09 the DST line has 0-room nights with Adult 0. Delete → 714.
- **Seen 2 (once):** CR03GA's dates were changed several times (extend to 06/12, revert to 05/12 by a stale form (G-05), extend to 07/12). Then Delete failed with 714 on 6 of 7 lines (DMK, DMT, DPS, DST, OBC, RYS); only DSK deleted. A single extension of another group (CR03GB) did **not** reproduce it.
- **Workaround in both cases:** pencil → No of Rooms 0 → Update to all dates → Update → Delete.
- **Expected:** Delete works on any unpicked line. Until it does, Cancel Group stays blocked (7628).

### G-11 A stale block dialog silently re-creates a block that another user deleted
1. **Tab A:** CR03GA → DMK block pencil (1 room on 01–04/12). Leave it open.
2. **Tab B:** DMK pencil → Delete → Yes → "Data Deleted Successfully." (DMK back to 90).
3. **Tab A:** change night 02/12 to 2 → Update.
- **Actual:** "Details created/updated successfully."; the DMK block is back (1/2/1/1) and availability drops again.
- **Expected:** "record changed / deleted by another user".
- **Evidence:** `G11_stale_dialog_recreates_deleted_block.png`

### G-12 Two users add the same new block line: both get "success", and one value is lost
1. Tab A and tab B: CR03GA → Group Block ⊕ → Room Type OBC; tab A No of Rooms 2, tab B 3 → Generate dates.
2. Click Save in both tabs at the same time.
- **Actual:** both "Details created/updated successfully.". The stored block is 2; tab B's 3 is lost and tab B is never told.
- **Evidence:** `G12_two_tabs_same_new_line_tabB.png`

### G-13 Group checkout releases the rooms, but the stored block still shows them
1. Group CR03GN 26/11/2026–28/11/2026 (business date), DSK block 2 rooms, one rooming-list member.
2. More → Checkin Group → Yes → "Group Checked In.".
3. More → Process Checkout → refused while the member is CF (correct). Cancel the member. Process Checkout → "Group Checked Out.".
- **Actual:** availability is back (DSK 102), but `GetGroupBlock` still returns DSK 2 on 26/11 and the Block Summary 26–27/11 = 2.
- **Expected:** the stored block is cleared or archived with the release.

### G-14 Block Adults is not checked against the room maximum
1. CR03GB → Group Block ⊕ → Signature King (PRK, max 3 adults), No of Rooms 1, Adult **9** → Generate dates → Save.
- **Actual:** saved, 9 adults in 1 room.
- **Evidence:** `G14_PRK_block_9_adults.png`

### G-15 A decimal or empty night in the block grid → raw .NET error
1. Group Block ⊕ → HDC, No of Rooms 1 → Generate dates → first night **1.5** (or empty) → Save.
- **Actual:** "One or more validation errors occurred." (HTTP 400, `$.block_Details[0].block_Current` conversion). No client check.
- **Evidence:** `G15_decimal_night_raw_error.png`

### G-16 Rooming-list inline date outside the group is cleared silently; Save → raw error
1. CR03GA → DSK panel → + Rooming List → on member CR03RL3's row type Departure **10/12/2027** (after the group departure) → Enter.
- **Actual:** the cell becomes empty with no message. Save → "One or more validation errors occurred." (`$[1].date_Depart`).
- **Expected:** a clear validation message; Save disabled while a date is empty.
- **Evidence:** `G16_inline_departure_cleared.png`

### G-17 NEW: New Group with Release Block On after the arrival → raw .NET error
1. New Group → Arrival/Departure 15/12/2027 to 17/12/2027 → Release Block On **20/12/2027** → fill the rest → No-Block.
- **Actual:** the Release Block On field is cleared silently, but the form still posts `release_Block_On: ""` (the mandatory check doesn't catch it). Error "One or more validation errors occurred." (`System.Nullable DateTime`).
- **Expected:** "Release Block On must be on or before the arrival date".
- **Evidence:** `G17_release_after_arrival_raw400.png`

### G-18 NEW: Imported rooming-list members get their own confirmation number and 00:00 times
1. CR03GA (group confirmation 10149939) → DSK panel → Import Excel → a new row CR03IMP2 (DST, 01–05/12/2027) → Upload → success.
- **Actual:** CR03IMP2 (107876271201) gets confirmation **10149947**, and arrival/departure times **00:00**. Members added with "+" share the group's confirmation 10149939 and get 12:00. A search by the group's confirmation number doesn't find the imported member.
- **Evidence:** `G18_imported_member_own_conf_no.png`

---

## Low

### G-19 Rooms stepper allows more rooms than one night has free; generic 207
1. DSK block 5/5/**2**/5 with 1 room already picked up (night 03/12 has 1 free) → + Rooming List → + → Pax Rooms "+" until it stops (it stops at 2) → Ok → Save.
- **Actual:** "Insert/Update Failed. Status = (207)". Nothing is saved (correct), but the stepper offered 2 and the text doesn't say why.
- **Evidence:** `G19_rooms_stepper_2_generic_207.png`

### G-20 Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes
1. DST block 1 room with 1 picked up → pencil → Delete → Yes.
- **Actual:** "Data Deleted Successfully."; the block stays 1/1. A real message ("rooms are picked up") is expected.
- **Evidence:** `G20_delete_fully_picked_block.png`

### G-21 "Show CX/NS also" does nothing until refresh
1. DSK panel with a cancelled member → tick **Show CX/NS also**.
- **Actual:** the cancelled row appears only after clicking the panel's refresh icon.
- **Evidence:** `G21_show_cxns_toggle_no_change.png`

### G-22 NEW: Change Room Type is labelled "Room Type From"
1. Block panel ⋮ → Change Room Type. The dialog has one field, "Room Type From*". Choose DST → Change Room Type.
- **Actual:** "Room Type changed successfully." The panel's block (DMK) moved **to** DST (availability correct). The field is the target, not the source, so the label is wrong. (Until 23/12 this dialog sent nothing.)
- **Evidence:** `G22_change_room_type_label_from.png`

### G-23 Error texts on group screens
- 866: "Availability Failed for date -> **{2027-12-01}**" (braces), and "-> **{0}**" (placeholder) on Copy Group.
- 7092: "Group Block update Failed" when lowering a night below the picked-up rooms (should say so).
- 7628: "Cannot Cancel Group Because Group Block Exists**,**" (trailing comma).
- **Evidence:** `G23_866_raw_braces.png`

### G-24 Past group dates
1. New Group → Arrival/Departure 20/11/2026 to 22/11/2026 (before the business date) → No-Block.
- **Actual:** the date field empties and the message is the generic "Please Fill All *Mandatory Fields..!". Release Block On 19/11/2026 (before the business date) is accepted in the field.
- **Evidence:** `G24_past_group_dates.png`

### G-25 The block dialog sends Save with fewer rooms available than requested
1. Group Block ⊕ → RYS (dialog shows availability 1) → No of Rooms 2 → Save.
- **Actual:** the request is sent, and the server refuses it with 866. The dialog could warn first.

### G-26 Rooming-list entry Domicile Code is empty
1. Group with Domicile set → + Rooming List → +.
- **Actual:** Domicile Code is empty; members are created without it (check-in then asks for it).

### G-27 NEW: Day-use group needs "d to d" typed
1. New Group → Arrival/Departure: pick or type only **10/12/2027** → No-Block.
- **Actual:** "Please Fill All *Mandatory Fields..!". Typing `10/12/2027 to 10/12/2027` works (block and pick-up are correct for day use).

### G-28 Link Group search lists cancelled groups
1. Member → More → Link Group → Advance Search (All) → search the group name.
- **Actual:** cancelled groups are listed. Picking one is refused with "Group is not the Confirmed/ Inhouse (440)", so nothing breaks, but they shouldn't be offered.

---

## Fixed since the last runs (no ticket needed)

| Earlier bug | Now |
|---|---|
| BK-01 A negative night on a new block line created phantom rooms | Refused: "Block Count cannot be less than 0. (895)". The cell still accepts "-3" on screen. Evidence `FIXED_negative_night_895.png` |
| BK-07 Change Room Type never worked | Works (`GroupReservation/ShiftRoomType`), see G-22 for the label |
| Sharer on a fully picked-up block (7005) | Saves; Picked Up unchanged |

## Scenarios that passed

| Scenario | Result |
|---|---|
| New Group (No-Block) | NB, no availability change |
| Block DSK 3 × 4 nights, raise all to 5, one night to 2 | Exact per night; departure night untouched |
| RYS: 2 rooms (1 exists) / the last room / a second group asking for it | 866 / taken / 866: no overbooking |
| Two tabs race for the last 2 HDC rooms (Save at the same moment) | One 200, one 866; the failing multi-night save is atomic |
| Lower a night below its picked-up rooms | Refused (7092, see G-23 for the text) |
| Validate Availability with 150 rooms | 866, nothing saved |
| Rooming list: full-stay pick-up, partial stay 01–03, night full → full-range entry | Picked Up exact, availability unchanged / 7005 |
| Member cancel; DeLink Group; Link Group back | Room back to block; block −1 with the guest keeping the room; block +1 |
| Group extension (new night 0 rooms); extend + shorten via dates | Correct; moving the dates over a hidden night released it |
| Delete a block with pick-ups | Unpicked rooms released; panel keeps the picked-up count |
| Cancel Group with a block | 7628 (correct); after deleting all blocks it cancels |
| Day-use group: block DSK 2, rooming list | Only that day deducted, pick-up correct |
| Business-date group: Checkin Group, Process Checkout with a CF member | IN-HOUSE; checkout refused until the member is cancelled |
