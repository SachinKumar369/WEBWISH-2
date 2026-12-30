# WebWish QC2 – Group availability bugs (BDAR, users CR01 + CR02, tested 22/12/2026)

**Scope:** availability on the **Group Management** path only (group, group block, rooming list, member edits, copy, cancel, check-in / check-out), with two users working at the same time. Screenshots: `BDAR_GRP_CR01-CR02_2026-12-22_evidence/`.

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, property **BDAR** (DEMO HOTEL), business date **24/11/2026**. **CR01** (Cristina Mishra) and **CR02** (CRISTAL YADAV) logged in at the same time in two browsers. Future tests used 1–14 Aug 2027 (flat inventory); in-house tests used 24–26 Nov 2026. Group rate WLKRO, market segment CORPORATE GROUPS, business source BRAND WEBSITE.

- **Check availability:** eye/watch button on the right edge → Quick Links → **Availability** (same numbers as `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`). Note them before and after each step.
- **Group block:** Group Details → Group Block **+** → Room Type, No of rooms, Adults → Generate dates → Save. Edit: block panel **pencil** → No of rooms → Update to all dates → Update.
- **Rooming list:** block panel → **+ Rooming List** → **+** → name → Ok → Save.

| # | Bug | Severity | Status |
|---|---|---|---|
| BUG-01 | A stale block dialog saves rooms on a night that is no longer in the group; the rooms are held invisibly and the group can't be released or cancelled | High | **New** |
| BUG-02 | Copy Group fails with "(866)" but still creates a duplicate of the source group that holds rooms | High | Open (still reproduces) |
| BUG-03 | Two users editing Group Details: the second Save silently undoes the first user's change | High | **New** |
| BUG-04 | Extending a member past the group departure holds an extra room that is never released | High | Open (re-confirmed) |
| BUG-05 | Changing a member's room type into a full block takes a new room; the old block keeps its room | High | Open (re-confirmed) |
| BUG-06 | Auto Release and Delete fail on a block made by Copy Group (352 / 714) | Medium | **New** (352) |
| BUG-07 | Group checkout releases the rooms, but the group still shows them as blocked | Medium | Open (re-confirmed) |
| BUG-08 | Block Adults is not checked against the room's maximum | Medium | **New** |
| BUG-09 | Two users adding the same block line: both get "success", one value is lost | Medium | Open |
| BUG-10 | Group with Departure before Arrival is accepted and can hold rooms (server) | Medium | **New** |
| BUG-11 | Wrong or raw error messages on group screens | Low | **New** / open |
| BUG-12 | Block dialog "Availability" column doesn't match the availability grid | Low | Open |
| BUG-13 | Past group dates: misleading "Please Fill All *Mandatory Fields..!"; Release Block On before the business date is allowed in the picker | Low | **New** |

What worked correctly is listed at the end.

---

## High

### BUG-01 A stale block dialog saves rooms on a night that is no longer in the group; the rooms are held invisibly and the group can't be released or cancelled
1. CR02 creates group GAVB2, 02/08/2027 to 05/08/2027 (group 201186270802), and blocks 2 Deluxe Sea King (DSK) on every night.
2. **CR01** opens GAVB2 → DSK block **pencil**. The dialog shows 02, 03 and 04 Aug. Leave it open.
3. **CR02** opens GAVB2 → header pencil → Arrival/Departure **02/08/2027 to 04/08/2027** → Save. 4 Aug leaves the group; its rooms are released.
4. **CR01**, in the dialog from step 2: No of rooms **3** → Update to all dates → **Update**.
- **Expected:** the save is refused ("the group has changed, reload"), or only 02 and 03 Aug are updated.
- **Actual:** "Details created/updated successfully.". The server stores **3 DSK on 04/08/2027**, outside the group dates. Availability DSK 4 Aug drops by 3. The group screen shows only 2 and 3 Aug (`B_stale_dialog_hidden_night_panel.png`, `…_editdialog.png`). Only `GetGroupBlock.summary` and the Group Management list (Total Blocked) show it.
5. Follow-on:
   - **Delete** the DSK block → "Data Deleted Successfully.", but only 2–3 Aug are released. The 3 rooms on 4 Aug stay held.
   - **Delete** again → "Group Block Deletion Failed (714)".
   - More → **Cancel Group** → "Cannot Cancel Group Because Group Block Exists, (7628)", with no visible block (`B_cancel_group_7628_no_visible_block.png`). The group is stuck.
- **Workaround (used for cleanup):** extend the group again to 05/08/2027. The hidden 3 rooms appear on 4 Aug and can then be deleted.
- **Likely cause:** `UpdateGroupBlock` accepts nights outside the group's arrival/departure, and the dialog sends every row it loaded, without re-reading the group.

### BUG-02 Copy Group fails with "(866)" but still creates a duplicate of the source group that holds rooms
1. Group GAVA1 (201185270802) with blocks DMK 3, DSK 2, DST 2, PRK 1 on 2–4 Aug 2027. CR02 has the group open; CR01 has meanwhile changed its dates (CR02's page still shows 01/08–06/08).
2. CR02: More → **Copy Group**. The dialog lists the **source group as a row** (`C_copy_dialog_rows.png`). **+** → Name GAVACOPY, Arrival 09/08/2027, Departure 11/08/2027 → Ok → **Save**.
- **Expected:** one new group GAVACOPY, 9–11 Aug; nothing changes on the source dates.
- **Actual:**
  - Error "Availability Failed for date -> {0}. (866)". GAVACOPY is **not** created.
  - The request (`GroupReservationActions/CopyGroupDetails`) sends the source row too, with CR02's out-of-date dates 01/08–06/08.
  - The server creates a **duplicate "GAVA1" (201187270801, conf 10149777)**, 01/08–06/08, with **1 room each on DMK, DSK and DST** on 2–4 Aug. That is the PRK line's number copied onto the other types; PRK itself is missing.
  - Availability DMK, DSK and DST drop by 1 on 2–4 Aug. No user asked for these rooms.
- **History:** seen since 18/11/2026. New this time: the failed copy also took the source dates from a stale page.

### BUG-03 Two users editing Group Details: the second Save silently undoes the first user's change
1. Group GAVA1, 01/08/2027 to 05/08/2027.
2. **CR01**: Group Details header **pencil**. The form shows 01/08/2027 to 05/08/2027. Leave it open.
3. **CR02**: header pencil → 01/08/2027 to **06/08/2027** → Save → "Details created/updated successfully.".
4. **CR01**: without changing anything → **Save** (`L_master_stale_form.png`).
- **Expected:** a warning that the group was changed by another user, or a lock like the stay editor's ("Details Locked - Please Try Again (105)").
- **Actual:** "Details created/updated successfully." and the group is back to **01/08–05/08**. CR02's extension is lost with no message. Any night CR02 had blocked in the meantime would be released the same way. The same happens when both save at the same moment (both 200, last one wins).
- **Note:** the member stay editor does lock (CR02 got "Details Locked - Please Try Again (105)" while CR01 had it open, `L_lock_cr02.png`). The group form doesn't.

### BUG-04 Extending a member past the group departure holds an extra room that is never released
1. Group GAVA1 02/08–05/08/2027, member 107630270802 (Deluxe Sea Twin, DST) 02/08–05/08.
2. CR02: Guest Management → open the member → Stay pencil → Departure **06/08/2027** → Update → Yes ("The new agreed rate is zero…").
3. Then the same member → Departure back to **05/08/2027** → Update.
- **Expected:** step 2 refused (outside the group) or the night is taken as a normal booking; after step 3, 5 Aug is free again.
- **Actual:** step 2 creates a **DST block night on 05/08/2027** (1 room, outside the group dates, not shown on the group screen). Availability DST 5 Aug −1. After step 3 it **stays** −1. It was released only when the group dates were changed later.

### BUG-05 Changing a member's room type into a full block takes a new room; the old block keeps its room
1. Group GAVA1: DSK block 1 room with 1 picked up (full); DST block 2 rooms with member 107630270802 on DST.
2. CR01: open member 107630270802 → Stay pencil → Room Type **Deluxe Sea King** → Yes on "System Rate has been changed to 0…" → Yes on "new agreed rate is zero" → Update.
- **Expected:** the member uses the room it already holds: DST block −1, DSK block +1, total unchanged. Or a refusal because the DSK block is full (the rooming list refuses the same thing with 7005).
- **Actual:** DSK block grows **1 → 2** (taken from general inventory, availability DSK −1 on 2–4 Aug), while the DST block stays **2 with 0 picked up**. The group now holds one room more than it uses.

---

## Medium

### BUG-06 Auto Release and Delete fail on a block made by Copy Group (352 / 714)
1. Use the duplicate group from BUG-02 (201187270801). Its blocks have an extra 0-room night (05/08/2027) with **Adult 0**.
2. DSK block panel **⋮ → Auto Release** → Yes.
- **Actual:** "Adult count should be greater than 0 (352)". Nothing is released.
3. DSK block pencil → **Delete** → Yes.
- **Actual:** "Group Block Deletion Failed (714)".
- **Workaround:** block pencil → No of rooms 0 → Update to all dates → Update (works), then Delete and Cancel Group.

### BUG-07 Group checkout releases the rooms, but the group still shows them as blocked
1. CR01 creates GAVIH (201190261124) for 24/11/2026 to 26/11/2026 and blocks 2 DSK. CR01 and CR02 each add one rooming-list member.
2. CR02: More → **Checkin Group** → "Group Checked In." (no availability change; correct).
3. Process Checkout with a member still CONFIRMED → "You cannot check out this group because some of the guests are already confirmed." (correct). Cancel both members, then More → **Process Checkout** → "Group Checked Out.".
- **Actual:** availability DSK +2 on 24 and 25 Nov (correct), but `GetGroupBlock` and the group's Block Summary still show **DSK 2 on 24–25 Nov**, and the departure becomes 24/11/2026.
- **Expected:** a checked-out group shows no blocked rooms.

### BUG-08 Block Adults is not checked against the room's maximum
1. Group GAVA1 → Group Block **+** → Room Type **Premium King** (max 3 adults per room) → No of rooms 1 → **Adults 9** → Generate dates → Save.
- **Expected:** "Adults exceed the room's maximum (3)".
- **Actual:** saved. The panel shows PAX 9 on every night (`B_pax9_block_PRK.png`). The member picked up from it gets 1 adult, so the block PAX is meaningless.
- **Also:** `CreateRoomingList` accepts a member with **adult 9** on Deluxe Marina King (max 3) (reservation 107633270802).

### BUG-09 Two users adding the same block line: both get "success", one value is lost
1. Group GAVA1 without a Deluxe Marina King (DMK) block.
2. At the same moment: CR01 adds a DMK block of **2**, CR02 adds a DMK block of **3** (same nights).
- **Actual:** both get "Details created/updated successfully.". The stored block is 3 and availability −3 (consistent, no leak), but CR01 was told 2 rooms were saved.
- **Expected:** the second save is refused or warns that the line already exists.

### BUG-10 Group with Departure before Arrival is accepted and can hold rooms (server)
- **Found with direct API calls** (the date picker doesn't offer it). It shows the server doesn't validate.
1. `GroupReservation/UpdateGroupMaster` with arrival 2027-08-12 and departure 2027-08-10 → 200, group **GAVREVAPI 201189270812** "12/08/2027 – 10/08/2027" appears in Group Management.
2. `UpdateGroupBlock` DSK 1 on 10, 11 and 12 Aug → 200. Availability DSK −1 on all three nights, but the group's block shows only 12 Aug. Delete releases only 12 Aug; 10–11 Aug had to be deleted one by one.
- **Expected:** "Departure date must be after the Arrival date".
- **Related:** `CreateRoomingList` with a departure before its arrival answers "Booking exceding block limit. (877)" instead of a date error.
- Cleaned up: block deleted, group cancelled.

---

## Low

### BUG-11 Wrong or raw error messages on group screens
- Block or copy refused for availability: "Availability Failed for date -> **{2027-08-02}**." (braces), and on Copy Group "Availability Failed for date -> **{0}**. (866)" (placeholder not filled; the user can't tell which date failed).
- `CreateRoomingList` with dates outside the group (01/08–06/08 for a 02/08–05/08 group): "**Room already assigned to another maid in overlapping range (748)**", a housekeeping message.
- Server message for a past release date: "Block release date cannot be greater than Arrival date and smaller than Business Date" (the rule is the reverse of the wording).

### BUG-12 Block dialog "Availability" column doesn't match the availability grid
- GAVB2 DSK block pencil showed **97** for 2, 3 and 4 Aug. The grid had 97, 97 and **99** (only 2–3 Aug carried GAVB2's rooms). The column repeats one value. Compare against the eye/watch grid only.

### BUG-13 Past group dates: misleading "Please Fill All *Mandatory Fields..!"; Release Block On before the business date is allowed in the picker
1. New Group → Arrival/Departure 20/11/2026 to 22/11/2026 (business date 24/11/2026), Release Block On 19/11/2026 → No-Block.
- **Actual:** the picker silently drops the past stay, and the message is "Please Fill All *Mandatory Fields..!" (field note "Stay is required."). Release Block On **19/11/2026** (before the business date) is accepted in the field (`V_past_group_dates.png`).
- **Expected:** "Arrival date cannot be before the business date", and the release picker limited to business date … arrival.

---

## Passed (no bug)

| Scenario | Result |
|---|---|
| Create group (No-Block) | no availability change |
| Block DSK 3 / DST 2 for 3 nights; CR02 adds a block to CR01's group | exact −3 / −2 per night; departure night untouched |
| Last Al Bahar Suite (1 room): CR01 group A and CR02 group B save at the same moment | one success, one 866; no overbooking |
| Block more than available (also with a forged `availability` 999 in the request); "Validate" mode (`check_Only_Avl`); forged `block_Old`; −1; unknown type | 866 / nothing saved / stored block used / 7092 / "Invalid Room Type" |
| Rooming-list pick-up (UI, both users) | availability unchanged; Picked Up exact |
| CR01 + CR02 pick up the last unpicked block room at the same moment | one success, one 7005 |
| Rooming-list row on an unblocked type | 877 |
| CR01 cancels a member while CR02 lowers the block below the picked-up count (same moment) | 7092 for the lowering, member cancelled; consistent |
| CR01 deletes a block while CR02 picks up from it (same moment) | delete OK, pick-up 7005; unpicked rooms released |
| Stay editor lock between users; save on a member another user just cancelled | "Details Locked - Please Try Again (105)"; 438 refused |
| Day-use group (10/08/2027, DSK 2) + pick-up | −2 on that day only; pick-up no change |
| Checkin Group; Process Checkout while a member is CONFIRMED | no availability change; correctly refused |
| Delete block / Cancel Group after members cancelled | all rooms back; group CANCELLED |

## Test data and cleanup
All test data was undone. 1–14 Aug 2027 and 24–28 Nov 2026 are back on their exact starting availability.
- **Cancelled groups:** GAVA1 201185270802 (conf 10149775), GAVB2 201186270802 (10149776), the Copy Group duplicate 201187270801 (10149777), GAVDAY 201188270810 and GAVREVAPI 201189270812.
- **Checked out:** GAVIH 201190261124 (it still shows the stale block from BUG-07).
- **Cancelled members:** 107627–107636.
