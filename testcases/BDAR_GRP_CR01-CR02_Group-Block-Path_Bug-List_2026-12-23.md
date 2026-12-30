# WebWish QC2 – Group Block path: availability bugs (BDAR, users CR01 + CR02, tested 23/12/2026)

**Scope:** availability on the **Group Block** path only. Covered: the add dialog (Room Type, No of Rooms, Adults, Generate dates, per-night cells, Save, Save & Add New); the edit dialog (pencil: Update to all dates, per-night edit, Update, Delete, Validate Availability, View Availability); and panel ⋮ (Auto Release, Change Room Type). Also tested: blocks against other groups and FIT bookings, group date changes, pick-ups, year end, the inventory horizon, and Over Booking. Two users worked at the same time. Screenshots: `BDAR_GRP_CR01-CR02_2026-12-22_evidence/` (files `BK_*`).

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, property **BDAR**, business date **24/11/2026**. Users **CR01** (Cristina Mishra) and **CR02** (CRISTAL YADAV) logged in together.
- Test groups (all cancelled afterwards):
  - GBK1 201193270817, 17/08–21/08/2027, later moved to 18/08–22/08/2027.
  - GBK2 201194270818, 18/08–21/08/2027.
  - GBKYE 201195271230, 30/12/2027–03/01/2028.
  - GBKHZ 201196281121, 21/11–24/11/2028.
- **Check availability:** eye/watch button → Quick Links → **Availability** (= `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`).
- **Add a block:** Group Details → Group Block **+** → Room Type → No of Rooms → Adult → **Generate dates** (one row per night, each with its own rooms cell) → **Save**.
- **Edit a block:** block panel **pencil** → "No of rooms" + **Update to all dates**, or edit a night's cell → **Update**.

| # | Bug | Severity | Status |
|---|---|---|---|
| BK-01 | A night with a negative number of rooms is accepted on a new block: it ADDS rooms that don't exist and breaks the group screen | **Critical** | New |
| BK-02 | "No of Rooms" silently changes what is typed: 1.5 blocks 15 rooms, −1 blocks 1, e5 blocks 5, 1000 becomes 100 | High | New |
| BK-03 | The block edit dialog uses the dates the page loaded earlier: after another user moves the group, Update writes rooms on a night outside the group | High | New |
| BK-04 | Another user's block delete is silently undone by a stale edit dialog | Medium | New |
| BK-05 | Per-night cells accept decimals and negatives; empty No of Rooms; no client checks: raw "One or more validation errors occurred." | Medium | New |
| BK-06 | Over Booking can no longer be removed from Availability Management ("Booking Level Cannot be 0") | Medium | New (regression) |
| BK-07 | Block panel ⋮ → Change Room Type has no target room type and never works | Medium | Open (re-confirmed) |
| BK-08 | Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes | Low | New |
| BK-09 | The dialog shows availability 0 (or less than requested) but still lets Save go to the server; types without rooms are offered | Low | Open |
| BK-10 | The group stays CONFIRMED after its last block is deleted | Low | New |
| BK-11 | A block can be stored on a CANCELLED group through the API, without taking availability | Low | New (API) |
| BK-12 | Error texts: "{2027-08-19}" braces in 866; generic "Group Block update Failed (7092)" for a negative or below-picked-up value | Low | Open |

The scenarios that worked are listed at the end.

---

## Critical

### BK-01 A night with a negative number of rooms is accepted on a new block: it ADDS rooms that don't exist and breaks the group screen
1. CR01: open GBK1 → Group Block **+** → Room Type **Two Bedroom Sea** (23 rooms) → No of Rooms 2 → Adult 1 → **Generate dates**.
2. In the 19/08/2027 row type **-3** in the rooms cell (rows: 2, 2, **-3**, 2) → **Save**.
- **Expected:** "Rooms must be 0 or more", nothing saved. (Editing an existing block to a negative value is refused with 7092.)
- **Actual:**
  - "Details created/updated successfully.". The block is stored with **−3 on 19 Aug** (`BK_negative_block_panel.png`, `BK_negative_block_panel2.png`).
  - Availability for Two Bedroom Sea on 19/08/2027 goes **from 23 to 26**: 3 rooms are created out of nothing and can be sold.
  - The block edit dialog then shows 26 available for a 23-room type.
  - From then on, **every user** who opens the group gets the error "**Arithmetic overflow error for data type tinyint, value = -3. (500)**" (`GroupReservation/GetGroupProforma`, `BK_negative_block_tinyint_500.png`). The message covers the screen and blocked the Group Details edit (date change) until it was dismissed.
- **Workaround:** pencil → set the night to a positive value → Update (the arithmetic is then correct).

---

## High

### BK-02 "No of Rooms" silently changes what is typed: 1.5 blocks 15 rooms, −1 blocks 1, e5 blocks 5, 1000 becomes 100
Group Block **+**, type the value with the keyboard into **No of Rooms** → Generate dates → Save:

| Typed | Field shows / sent | Result |
|---|---|---|
| `1.5` (Diplomatic Suite) | **15** | **15 rooms blocked per night**, availability 16 → 1 (`BK_decimal_1_5_saved_15.png`) |
| `1.5` (One Bedroom Sea, 14 rooms) | 15 | 866 only because the type has fewer than 15 rooms |
| `-1` (Two Bedroom City) | 1 | 1 room blocked |
| `e5` (Deluxe Marina Twin) | 5 | 5 rooms blocked |
| `1000` (One Bedroom City) | 100 (4th digit dropped) | 866 only because the type has 39 rooms |
- **Expected:** a whole number 0–999, or a message. A user who types 1.5 by mistake gets ten times the rooms with no warning.
- The same character-stripping happens in **Adult** (`-1` → 1).

### BK-03 The block edit dialog uses the dates the page loaded earlier: after another user moves the group, Update writes rooms on a night outside the group
1. CR01 has GBK1 (17/08–21/08/2027, DSK block on 17–20 Aug) open on screen.
2. CR02 changes GBK1 to **18/08–22/08/2027** (17 Aug is released for every type, 21 Aug is added with 0 rooms). Correct so far.
3. CR01, **without leaving the page**, clicks the DSK block **pencil** → No of rooms **2** → Update to all dates → **Update**.
- **Expected:** the dialog loads the group's current nights (18–21 Aug), or the save is refused because the group changed.
- **Actual:**
  - Opening the pencil sends **no request**. The dialog lists **17–20 Aug** from the old page, and the header still shows 17/08/2027–21/08/2027 (`BK_stale_page_pencil_old_nights.png`).
  - Update sends 17 Aug with 2 rooms → "Details created/updated successfully.". The server stores **2 DSK on 17/08/2027, a night that is no longer in the group** (availability −2, not shown on the group screen). 21 Aug is not updated.
- **Same family as BUG-01 of 22/12** (stale dialog): the hidden night then blocks Delete (714) and Cancel Group (7628). Removed here through the API.

---

## Medium

### BK-04 Another user's block delete is silently undone by a stale edit dialog
1. CR02: GBK1 → Two Bedroom City block **pencil** (1 room per night). Leave the dialog open.
2. CR01: GBK1 → Two Bedroom City block pencil → **Delete** → Yes → "Data Deleted Successfully." (availability +1).
3. CR02: No of rooms **2** → Update to all dates → **Update**.
- **Expected:** "This block was deleted / changed by another user", nothing saved.
- **Actual:** "Details created/updated successfully.". The block is re-created with **2 rooms per night (now also on 21 Aug)**, availability −1/−1/−1/−2 against step 2. Nobody is told.

### BK-05 Per-night cells accept decimals and negatives; empty No of Rooms; no client checks: raw "One or more validation errors occurred."
- Add dialog → Generate dates → type **1.5** or **-3** into a night's cell: kept as typed (the top field strips the same characters). Save with 2, 1.5, −3, 0 → raw "One or more validation errors occurred.". A whole negative number on its own saves (BK-01).
- Clear **No of Rooms** → Generate dates → rows with empty cells → Save → raw "One or more validation errors occurred." (request `block_Current: null`).
- Clear **Adult** → Save → "Adult count should be greater than 0 (352)" (server only); Adult **0** → also refused by the server only.

### BK-06 Over Booking can no longer be removed from Availability Management ("Booking Level Cannot be 0")
1. Manager Functions → Availability Management → Year 2027 → Room Type Al Bahar Suite → Advance Selection 19/08/2027 → Save → Revise Availability → Over Booking **2** → Save → saved. Availability 1 → 3 (correct).
2. Same date → Save → Revise Availability (already ticked) → **0** (the label says "To reset save as 0"), with Type Over Booking or with no Type → Save.
- **Actual:** "Booking Level Cannot be 0", nothing is sent. There is no way left in the UI to remove an overbooking. (On 16/12 "Revise ticked with no type" still reset it.) It was removed through the API (`Update_RoomTypeAvailability`, `booking_Level: 0`).

### BK-07 Block panel ⋮ → Change Room Type has no target room type and never works
- GBK1 → Two Bedroom City panel ⋮ → **Change Room Type** → the dialog has only "Room Type From*" (`BK_change_room_type_dialog.png`). Pick Two Bedroom City → Change Room Type → "Room types are not unique.!", nothing sent. Open since 01/12/2026.

---

## Low

### BK-08 Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes
- GBK1 DSK block 2 rooms, 2 picked up → pencil → Delete → Yes → "Data Deleted Successfully.". The panel stays with 2/2 and nothing is released (correct), but the message says the opposite.
- **Expected:** "Block has picked-up rooms; only unpicked rooms were released" (or similar).

### BK-09 The dialog shows availability 0 (or less than requested) but still lets Save go to the server; types without rooms are offered
- Executive King / Executive Twin are in the Room Type list but have no rooms (not in the availability grid). Generate dates shows 0, Save → "Availability Failed for date -> {2027-08-17}. (866)".
- Any No of Rooms above the shown availability is sent and refused only by the server.

### BK-10 The group stays CONFIRMED after its last block is deleted
- GBKHZ: delete its only block → Group Management shows "CF 0 0 0". It was NB (No-Block) before the first block.

### BK-11 A block can be stored on a CANCELLED group through the API, without taking availability
- **Found with direct API calls.** The UI hides **+** on a cancelled group (correct).
- `UpdateGroupBlock` on cancelled GAVA1 (201185270802), OBC 1 room on 2–4 Aug 2027 → 200. The block is stored, but availability doesn't change, and Delete then fails with 714 until the rooms are set to 0. Cleaned up.

### BK-12 Error texts
- 866 prints the date in raw braces: "Availability Failed for date -> **{2027-08-19}**." It names only the first failing night.
- Negative value or a value below picked up in the edit dialog: generic "Group Block update Failed (7092)". It should say why.

---

## Passed (no bug)

| Scenario | Result |
|---|---|
| Different rooms per night (DSK 3/5/2/4) | exact −3/−5/−2/−4; departure night untouched |
| Save & Add New (DST 2, then DMK 1 in the same dialog) | both exact; the old "Please Enter Room Type" message is gone |
| Same type saved twice with the same value | not doubled |
| Room types already blocked | removed from the add dropdown |
| Edit: Update to all dates (3/5/2/4 → 6) | exact −3/−1/−4/−2 |
| Edit: one night over availability plus one valid night in the same Update | 866, nothing saved (all-or-nothing) |
| Validate Availability (200 / 7) | "866" / "Rooms are available for the specified dates." – nothing saved |
| View Availability | same numbers as the eye/watch grid |
| Whole type blocked (Premium King 4/4/3/4) | other group: 866 on the sold-out night; 0,1,0 takes exactly the one free room; FIT: shows 0, "+" → "Room not available." |
| Block deleted → FIT books the freed room (10149805) → group re-block | +1 / −1 / 866 |
| Stale dialog (CR01) raising the last Diplomatic Suite after CR02 took it | 866, no overbooking |
| Group dates moved 17–21 → 18–22 | 17 Aug released for every type; new 21 Aug = 0 rooms |
| Block lowered to the picked-up count / below it | saved / refused (7092) |
| Auto Release with 1 of 5 picked up | releases the 4 unpicked rooms, keeps 1; ⋮ hides Change Room Type when rooms are picked up |
| Year end (30/12/2027–03/01/2028, DSK 2) | −2 on 30, 31 Dec, 1 and 2 Jan |
| Inventory horizon (data up to 22/11/2028) | block running past it refused whole (866); 1,1,0 saves (−1 on 21–22 Nov 2028) |
| Over Booking +2 on Al Bahar Suite 19/08/2027 | block of 3 uses it; lowering the overbooking afterwards refused "Total Rooms cannot be less than Max Booked Rooms." |

## Test data and cleanup
All test data was undone. 16–31 Aug 2027, 27/12/2027–05/01/2028 and 20–22/11/2028 are back on their exact starting availability. The Al Bahar Suite overbooking was removed (no revisions left in 2027).
- **Cancelled groups:** GBK1, GBK2, GBKYE and GBKHZ.
- **Cancelled members:** 107665–107667.
- **Cancelled FIT booking:** 10149805.
