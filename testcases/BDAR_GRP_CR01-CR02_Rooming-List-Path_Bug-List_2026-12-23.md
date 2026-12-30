# WebWish QC2 – Rooming List path: availability bugs (BDAR, users CR01 + CR02, tested 23/12/2026)

**Scope:** availability on the **Rooming List** path of a group:
- "+ Rooming List" → "+" entry (rooms, pax, dates, room no.), inline row dates, row pencil (Edit) and Sharers
- Show CX/NS also, Import Excel, block panel ⋮ → Dummy List
- cancelling members, two users editing the same list

The run started before the QC patch of 23/12 and continued after it. Every open item below was checked again **after the patch**. Screenshots: `BDAR_GRP_CR01-CR02_2026-12-22_evidence/` (files `RL_*`).

**Common preconditions:**
- QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, property **BDAR**, business date **24/11/2026**.
- Users **CR01** (Cristina Mishra) and **CR02** (CRISTAL YADAV).
- Group **GRL1** (201197270817, conf 10149808), 17/08/2027 to 21/08/2027, rate WLKRO. Blocks:
  - Deluxe Sea King (DSK) 3 rooms every night
  - Deluxe Sea Twin (DST) 2 / **0** / 2 / 2 (no rooms on 18 Aug)
  - Al Bahar Suite (RYS) 1 room every night; the hotel has only 1, so the grid shows 0
- **Check availability:** eye/watch button → Quick Links → **Availability** (= `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`). A pick-up must not change it; only the block's "Picked Up" changes.
- **Rooming list:** Group Details → block panel → **+ Rooming List** → **+** → Last Name … → Ok → **Save** (`GroupReservation/CreateRoomingList`).

| # | Bug | Severity | Status |
|---|---|---|---|
| RL-01 | Importing a rooming list that changes an existing member fails with a raw 500 that shows the server's source code path; in a mixed file the row is silently dropped | High | **New** |
| RL-02 | Inline row dates outside the group (or departure before arrival) are cleared silently; Save then fails with a raw .NET error | Medium | Open (still after the patch) |
| RL-03 | "+" pre-fills the whole group stay, including nights with no free block room, so the default entry always fails with 7005 | Low | Open |
| RL-04 | "Show CX/NS also" does nothing until the small refresh icon is clicked | Low | **New** |
| RL-05 | A sharer leaving after the group is refused with an unrelated message (742 "Additional Service Dates…") | Low | **New** |
| RL-06 | Asking for more rooms than are free in one row gives a generic "Insert/Update Failed. Status = (207)"; the UI caps the Rooms count silently | Low | **New** |
| RL-07 | Import result grid shows the Excel row number in the "Guest Id" column of failed rows | Low | **New** |

**Fixed since the last run:** a sharer on a **fully picked-up** block now saves (picked up unchanged, no availability change, `RL_sharer_full_block_ok.png`). It was refused with "Group Block not available (7005)" from 09/12 to 22/12.

---

## High

### RL-01 Importing a rooming list that changes an existing member fails with a raw 500 that shows the server's source code path; in a mixed file the row is silently dropped
1. Block panel **Deluxe Sea King** → **Import Excel** → **Download Template**.
2. Fill one row for an existing member: Guest_Id **107669270817** (RlTwo, stay 17/08–19/08/2027), Departure changed to **18/08/2027** (cells formatted as dates) → Browse → **Upload**.
- **Expected:** the member's stay is updated (night of 18 Aug released to the block), or a clear message that existing members can't be changed by import.
- **Actual:**
  - Swal "Index was out of range. Must be non-negative and less than the size of the collection. (Parameter 'index') (500)" (`RL_import_existing_member_500.png`).
  - The response (`ReservationActions/Upload_ReservationTemplate`) contains the full **.NET stack trace with the server's source path**: `E:\tfs.prologicfirst.in\FrontOffice\WebWISH\QA\Source\...\DS_GroupReservation.cs:line 548`. Internal paths must not reach the browser.
  - Nothing changes.
3. **Mixed file** with 5 rows (1 new valid, 1 new over the block, the same existing-member change, 1 unblocked type, 1 more new row):
   - The result grid says "Showing 1 To 4 of 4 entries": the existing-member row is **missing**.
   - RlTwo stays 17/08–19/08 with no message.
   - The other rows behave correctly (see "Passed").

---

## Medium

### RL-02 Inline row dates outside the group (or departure before arrival) are cleared silently; Save then fails with a raw .NET error
1. **+ Rooming List** on Deluxe Sea King (or Deluxe Sea Twin). In a member's row, type a Departure after the group departure (22/08/2027 or 24/08/2027), or an Arrival before the group arrival (16/08/2027), or a Departure before the row's Arrival → Enter.
- **Actual:**
  - The date cell becomes **empty** with no message.
  - **Save** is still allowed. The request sends `date_Depart` / `date_Arrive` empty → raw swal "One or more validation errors occurred." (HTTP 400).
  - Nothing is saved (`RL_inline_outside_dates_empty_cell.png`, re-checked after the patch: `RL_inline_outside_dates_after_patch.png`).
- **Expected:** "Dates must be within the group dates (17/08/2027 – 21/08/2027)", the old value kept, Save blocked until it is valid.

---

## Low

### RL-03 "+" pre-fills the whole group stay, including nights with no free block room, so the default entry always fails with 7005
- GRL1 extended to 17/08–22/08/2027 (the new night 21 Aug has 0 rooms; that alone is correct). Deluxe Sea King **+** pre-fills **17/08/2027 to 22/08/2027** → Ok → Save → "Group Block not available (7005)".
- The same happens on Deluxe Sea Twin, whose block has 0 rooms on 18 Aug.
- **Expected:** pre-fill only nights that have free block rooms, or warn on Ok.

### RL-04 "Show CX/NS also" does nothing until the small refresh icon is clicked
- Block panel → tick **Show CX/NS also**: no request, cancelled members don't appear.
- Only the refresh icon next to it loads them (`GroupReservation/GetRoomingList` `get_CX_NS: true`) → CX rows shown (`RL_show_cx_ns.png`).
- **Expected:** the tick reloads the list.

### RL-05 A sharer leaving after the group is refused with an unrelated message (742 "Additional Service Dates…")
- Row icon **Add sharer** (person+) on a Deluxe Sea King member (17/08–21/08) → Departure and Expected departure **23/08/2027** → Domicile, Pay By → Save.
- **Actual:** "Additional Service Dates should be between Arrival and Departure Dates (742)". The refusal is right; the text is about additional services.
- **Expected:** "Sharer dates must be within the group / the main guest's stay".

### RL-06 Asking for more rooms than are free in one row gives a generic "Insert/Update Failed. Status = (207)"; the UI caps the Rooms count silently
- `CreateRoomingList` with one row of 2 rooms when only 1 block room is free → **"Insert/Update Failed. Status = (207)"** (two separate 1-room rows → the proper "Group Block not available (7005)").
- In the UI the entry's Rooms stepper simply stops at the free count. With Rooms set to 2, one reservation was created (RlUiOver) with no message that only 1 could be booked.

### RL-07 Import result grid shows the Excel row number in the "Guest Id" column of failed rows
- Failed rows show Guest Id "2", "4", "5" (Excel row numbers); successful rows show the real reservation id.

---

## Passed (no bug)

| Scenario | Result |
|---|---|
| One room, full stay (UI) | Picked Up +1 per night, availability unchanged |
| One entry with Rooms 2, Adults 2 | 2 reservations, 2 adults each |
| Block full | "+" is hidden |
| Stay across the 0-room night / partial stays on either side | 7005 (nothing saved) / exact pick-up |
| Pick-up on a block that holds the hotel's only room of the type (grid 0), by CR02 | allowed; block 1/1 |
| Inline: shorten, extend back, later arrival, day use (arrival = departure) | the right nights released / taken; availability unchanged |
| Row pencil (Edit, button "Update"): new dates | exact; Rooms can't be raised for an existing member |
| Sharer on a block with free rooms / on a full block / shorter than the main guest | saved; Picked Up unchanged; same group confirmation number |
| Cancel a main guest that has a sharer / then the sharer | room stays picked up / room back to the block |
| Rooming-list dialog with cancelled members | cancelled rows not included; Save doesn't reinstate them |
| Same room number, overlapping stays / back-to-back | 822 "Cannot make booking on same Room No…" / allowed |
| Room of another type / unknown room number | 614 / 215 |
| Two rows in one save, one over the block | all-or-nothing (nothing saved) |
| Existing member extended into a night with 0 block rooms (via rooming list) | 7005, block not grown (unlike the Guest Management path, BUG-04 of 22/12) |
| CR02 cancels a member while CR01 has the list open, CR01 saves another change | CR01's change saved; the cancelled member is not reinstated |
| Import: new row with a free block room / over the block / unblocked type | created / 877 "Booking exceding block limit." / 877 |
| Panel ⋮ → Dummy List | opens the same entry form; creates a normal CONFIRMED member that picks up exactly |
| Rate code without 2027 rates / unknown rate code (API) | 615 / 236 |

## Test data and cleanup
All test data was undone. 16–31 Aug 2027 is back to its exact starting availability.
- **Cancelled group:** GRL1 201197270817, after all blocks were deleted.
- **Cancelled members:** 107668–107683.
