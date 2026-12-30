# WebWish QC2 – Group Management availability bugs (BDAR, user CR01, tested 28/12/2026)

**Result:** 31 open bugs: 9 High, 12 Medium, 10 Low. **4 are new** (N-01 to N-04). The other 27 were reported on 26/12/2026 (user CR03) and still happen. One earlier bug, G-19, did not reproduce.

No overbooking was possible: every attempt to block more rooms than were free was refused, including two groups saving at the same moment.

**Scope:** New Group, Group Block (add, edit, Save & Add New, Validate, Auto Release, Delete, Change Room Type), Rooming List, Import Excel, group date changes, member edits from Guest Management, DeLink / Link Group, Copy Group, Cancel, Checkin, Re-Checkin and Process Checkout, day-use group, business-date group, and two-tab conflicts.

## Setup

- Login page `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR01**, property **BDAR**, business date **26/11/2026**.
- Dates: 01–30/12/2027 (no other bookings changed during the test) and 26–28/11/2026.
- New group values: Rate Code WLKRO, Market Segment CORPORATE GROUPS, Business Source BRAND WEBSITE, Domicile India → **No-Block**.
- "Two tabs" means the same CR01 login open in two browser tabs. Two different users were not tested in this run.
- Availability changes were measured with `Sidebar/Get_AvailabilitySummary`, the service behind the eye/watch → Availability grid. The grid itself was compared with it for 26–30/11/2026 on 8 room types and matched.
- Screenshots: `BDAR_GRP_CR01_2026-12-28_evidence/`, named by bug ID.

## New bugs

### N-01 (High) Re-Checkin puts a cancelled future group IN-HOUSE
1. Create a group for a future date (C1GE, 25/12/2027 to 27/12/2027), then **More → Cancel Group**.
2. On the cancelled group, **More → Re-Checkin Group** → Yes.
- **Actual:** "Details created/updated successfully." The group is **IN-HOUSE**, 13 months before its arrival, and blocks can be added to it (HDC 1 room was taken for 25–26/12/2027).
3. **More → Process Checkout** → Yes.
- **Actual:** the group is CHECKED OUT with arrival 25/12/2027 and **departure 26/11/2026**, i.e. departure before arrival. The rooms are released.
- **Expected:** refused. The normal **Checkin Group** on a future group is refused correctly: "Arrival date cannot be greater than business date. (342)".

### N-02 (Medium, regression) Cutting group dates into a picked-up stay shows a raw SQL error
1. Group C1GB 08/12–12/12/2027, block DPS 5, one member staying 08–12/12.
2. Header pencil → Arrival/Departure 08/12/2027 to **11/12/2027** → Save.
- **Actual:** "Transaction count after EXECUTE indicates a mismatching number of BEGIN and COMMIT statements. Previous count = 0, current count = 1. (500)". Moving the arrival later gives the same error. Seen on 3 groups, every time. Nothing is saved, so availability stays correct.
- **Expected:** a clear refusal. Earlier builds answered 7668 / 7669.
- **For the developer:** the message means the procedure exits with a transaction still open; please check the error path.

### N-03 (Medium, seen once) Availability read fails with a raw SQL deadlock
- `Sidebar/Get_AvailabilitySummary` for 26/11/2026 returned HTTP 400 "Transaction (Process ID 73) was deadlocked on lock resources with another process…(500)" while other tabs were reading. The next try worked. It was not reproduced on demand.

### N-04 (Low) The ⋮ menu of the last block panel opens below the visible page
1. Group with two block lines → ⋮ on the last panel, with the page not scrolled to the end.
- **Actual:** only "Auto Release" is visible; the other items are cut off until you scroll down.

## Still open from 26/12/2026

Full steps: `BDAR_GRP_CR03_Group-Management-Availability_Bug-List_2026-12-26.md`, same IDs.

| # | Severity | Bug | Seen on 28/12/2026 |
|---|---|---|---|
| G-01 | High | Copy Group also duplicates the source group | C1GD → C1GDC: second C1GD took 1 more PRK room per night; C1GDC has no block. A failed copy (866 "{0}") also left a second C1GC, this time without rooms |
| G-02 | High | Stale block dialog writes rooms on a night no longer in the group | HDC 1 room held on 17/12, outside the group's 15–17/12 stay |
| G-03 | High | Extending a member past the group departure leaves hidden block nights | DSK −1 on 05–06/12, still held after the member was shortened back |
| G-04 | High | Changing a member's room type adds a block line; the old block keeps its room | DSK → DMT: DMT −1, DSK still blocked at 5 |
| G-05 | High | Stale Group Details save undoes another tab's date change | Departure went from 13/12 back to 12/12, "success" |
| G-06 | High | No of Rooms changes what is typed | 1.5 → 15, −1 → 1, 1000 → 100 |
| G-07 | High | Importing an existing member: raw 500 with stack trace and server path | "Index was out of range…" (mixed file not repeated) |
| G-08 | High | Save & Add New: false "Please Enter Room Type"; next Save blocks another type from old rows | DPS block created from the DMK rows |
| G-09 | Medium | Auto Release and Delete leave hidden nights blocked | HDC 17/12 still −1 after both said success |
| G-10 | Medium | Delete fails with 714 on lines with Adult-0 nights | HDC line after G-09 |
| G-11 | Medium | Stale dialog re-creates a block deleted in another tab | OBP came back with 1 and 2 rooms |
| G-12 | Medium | Two tabs add the same new line: both "success", one value lost | OBS 2 and 3 saved together, stored 2 |
| G-13 | Medium | A checked-out group still shows its block | DSK 2 in the panel, list Total Blocked 4, future postings 2,478.60; availability is correct |
| G-14 | Medium | Block Adults not checked against the room maximum | PRK (max 3) saved with 9 |
| G-15 | Medium | Decimal night → raw validation error | 1.5 on HDC (empty night not repeated) |
| G-16 | Medium | Inline date outside the group is cleared silently; Save → raw error | Departure 10/12/2027 |
| G-17 | Medium | Release Block On after arrival is cleared; Save → raw error | Arrival 27/12, release 30/12 |
| G-18 | Medium | Imported member gets its own confirmation number and 00:00 times | C1IMP1 |
| G-20 | Low | Delete on a fully picked-up block says "Data Deleted Successfully." but nothing changes | PRK 1/1 |
| G-21 | Low | Show CX/NS also needs the refresh icon | C1RLD |
| G-22 | Low | Change Room Type field is labelled "From" but is the target | |
| G-23 | Low | Error texts: "{2027-12-15}", "{0}", generic 7092, trailing comma in 7628 | |
| G-24 | Low | Past group dates → generic mandatory-fields message | 20–22/11/2026 |
| G-25 | Low | Block dialog sends more rooms than it shows as available | RYS 2, shows 1; server refuses with 866 |
| G-26 | Low | Rooming-list entry Domicile Code is empty although the group has one | |
| G-27 | Low | Day-use group with a single date → "Please Fill All *Mandatory Fields..!" | "29/12/2027 to 29/12/2027" works |
| G-28 | Low | Link Group search lists cancelled groups | Refused with 440 when picked |

**Not reproduced:** G-19 (Rooms stepper offers more than one night has free). With DSK free rooms 3/1/3/3 the stepper stopped at 1.

## Passed

| Scenario | Result |
|---|---|
| New Group with No-Block | No availability change |
| Block DSK 3 × 4 nights, all to 5, one night to 2 | Exact per night; departure night untouched |
| RYS 2 rooms (1 exists) / last room / another group asks for it | 866 / taken / 866 |
| Two groups save the last 2 OBP rooms at the same moment | One saved, one 866 |
| Validate Availability with 150 rooms; negative night | 866; 895. Nothing saved |
| Lower a night below its picked-up rooms | Refused, 7092 |
| Rooming list full and partial stay; one more guest than a night has free | Picked Up exact, availability unchanged; 7005 |
| Import a new member; import into a type with no block | Picked up; refused, 877 |
| Change Room Type: to a free type / to a type already blocked | Moved / merged (3 + 2 = 5) |
| Change Room Type: to RYS with 3 rooms / after a pick-up in another tab | 866, nothing moved / refused, 749 |
| DeLink and Link Group (overnight); DeLink (day use) | Block −1 and +1, guest keeps the room, availability unchanged |
| Extend, shorten and move a group without pick-ups | Dropped nights released; new nights start at 0 rooms, so a moved group must be blocked again |
| Day-use group with block and rooming list | Only that day changes |
| Business-date group: Checkin, checkout with a confirmed member, checkout after cancelling the member | In-house / refused / availability back |
| Cancel Group with a block | Refused, 7628; works after the blocks are deleted |
| Cancelled and checked-out groups | No ⊕ to add a block; checked-out groups have no Re-Checkin |

## Not tested in this run

Two different users, sharers, room transfer of a group member, night audit and the automatic release on the Release Block On date.

## Test data

All test groups are closed. Cancelled: 201248271221, 201249271201, 201250271215, 201251271208, 201252271215, 201253271221, 201254271227, 201256271229. Checked out (cannot be undone): 201257261126 (C1GN) and 201255271215 (C1GE, the record with departure before arrival from N-01). Availability for 01–31/12/2027 and 26–30/11/2026 is back to its starting values.
