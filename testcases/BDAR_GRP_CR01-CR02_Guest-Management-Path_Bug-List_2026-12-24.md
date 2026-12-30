# WebWish QC2 – Guest Management path: availability bugs (BDAR, users CR01 + CR02, tested 23–24/12/2026)

**Scope:** availability on the **Guest Management** path, following the sections of `Availablity.xlsx` → "Availability Test Cases":
- Create (CR-001…010), Modify (MR-001…010), Cancel (CN-001…008), Sharer Booking (SH-001…020)
- Booking statuses (Confirm / Hold / Waitlist / day use), Copy Details and Recreate
- Two users working on the same rooms
- Group members handled from Guest Management (Link / DeLink Group, member edits)
- In-house steps on the business date (check-in, early check-in, extend / shorten, upgrade, cancel check-in, checkout)

Screenshots: `BDAR_GRP_CR01-CR02_2026-12-22_evidence/` (files `GM_*`).

**Common preconditions:**
- QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, property **BDAR**, business date **24/11/2026**.
- **CR01** (Cristina Mishra) and **CR02** (CRISTAL YADAV) logged in at the same time.
- Future tests used **October 2027** (flat inventory). In-house tests used 24–27/11/2026.
- **Check availability:** eye/watch button → Quick Links → **Availability** (= `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`).
- **New booking:** Guest Management → **New Reservation** → `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Last Name → status → **… & Continue** → No (confirmation letter).
- **Room type names changed during the run** (≈16:00 on 23/12; codes unchanged). This list gives both:

  | Code | Old name | New name |
  |---|---|---|
  | DSK | Deluxe Sea King | Superior Park King |
  | DST | Deluxe Sea Twin | Superior Park Twin |
  | DMK | Deluxe Marina King | Classic Pool King |
  | PRK | Premium King | Signature King |
  | RYS | Al Bahar Suite | Presidential Suite |
  | TBP | Premium Two Bedroom | Two Bed Residence Signature |
  | HDC | Handicap | Accessible Room |

| # | Bug | Severity | Status |
|---|---|---|---|
| GM-01 | The last room can be sold twice: a user who opened the booking before another user sold the room can still save it | **Critical** | **Regression** (fixed 30/11, back now) |
| GM-02 | A sharer can't be added outside the main guest's dates: generic "unknown problem … Status = (10)" | Medium | **New** |
| GM-03 | Room occupancy is not checked for sharers: a 4th adult was added to a 3-adult room | Medium | **New** |
| GM-04 | Extending a group member past the group departure (from Guest Management) holds an extra room that is never released | High | Open (re-checked after the 23/12 patch) |
| GM-05 | Changing a group member's room type creates an automatic block and leaves the old block's room held | High | Open (re-checked after the patch) |
| GM-06 | A Hold reservation can't be confirmed: there is no Confirm action | Medium | **New** (product-owner question) |
| GM-07 | A stay into 2028 can't be booked and Next gives no message | Medium | Open (seen 30/11) |
| GM-08 | Dead "Cancel" menu items: waitlist More → Cancel, and More → Cancel on a cancelled reservation | Low | Open (waitlist) / **New** (cancelled) |
| GM-09 | A cancelled Hold still shows "Hold till …" | Low | Open (CR03 BUG-06) |
| GM-10 | Room grid: the counter stops at the available number with no message; "Upto N person(s) per room" shows the number of free rooms | Low | Open (CR03 BUG-08/09) |
| GM-11 | Stay editor: the Rooms "+" looks enabled (max 10) but does nothing | Low | **New** |
| GM-12 | Assign Room on the check-in page offers an occupied / dirty room and saves it | Low | **New** (check) |

**Fixed since the CR03 run (22/12):**
- Moving a stay to free dates across sold-out nights now works (Presidential Suite 27/10 → 31/10/2027 over the sold-out 29–30 Oct). It used to fail with 7629.
- A 10-room booking saved first time, with no "pk_intermediate_guests" error.

---

## Critical

### GM-01 The last room can be sold twice: a user who opened the booking before another user sold the room can still save it
**Run 1, both users press Confirm at the same moment:**
1. Presidential Suite / Al Bahar Suite (RYS, 1 room) is free on 30/10/2027.
2. CR01 and CR02 each: New Reservation → 30/10/2027 to 31/10/2027 → **+** on RYS → Next → Last Name.
3. Both press **Confirm & Continue** at the same moment (69 ms apart) → No on the letter.
- **Actual:** both saved: **10149821** (CR01) and **10149822** (CR02). The two saves reached the server about 2 s apart. Availability RYS 30 Oct = **−1**.

**Run 2, one after the other (shows it is not a timing race):**
1. Two Bed Residence Signature / Premium Two Bedroom (TBP, 1 room) is free on 30/10/2027.
2. **CR01**: New Reservation → 30/10–31/10/2027 → **+** on TBP → Next → Last Name. Stop before Confirm & Continue.
3. **CR02**: books the same room to the end → **10149823**. Availability TBP 30 Oct = 0.
4. **CR01**, about 15 s later: **Confirm & Continue** → No.
- **Actual:** saved as **10149824**. TBP 30 Oct = **−1**.
- **Expected:** step 4 is refused with "Room not available. (7629)", as it was on 30/11/2026. The save must re-check availability, because the temporary hold at Next no longer takes the room.
- **Evidence:** both types read −1 on 30 Oct in the eye/watch grid and in `Get_AvailabilitySummary` (`GM_overbooking_grid_30Oct.png`: grid from 29 Oct; the RYS and TBP rows are below the visible part).
- **Cleanup:** 10149822 and 10149824 cancelled; both nights back to 0.

---

## High

### GM-04 Extending a group member past the group departure (from Guest Management) holds an extra room that is never released
1. Group GGM1 (201203271026), 26/10–28/10/2027, block Superior Park King 2 rooms per night, member GgmMem (107753271026) 26–28 Oct.
2. Guest Management → open the member → Stay pencil → Departure **29/10/2027** → Update → Yes ("agreed rate is zero").
- **Actual:**
  - Saved. A block night of 1 room is created on **28/10/2027**, outside the group (only `GetGroupBlock.summary` shows it). Availability DSK 28 Oct −1.
  - Changing the departure back to 28/10 keeps it.
  - Later it blocked Cancel Group (7628) until it was deleted through the API.
- **Contrast:** the same extension from the **rooming list** is refused with 7005. Re-checked after the 23/12 patch.

### GM-05 Changing a group member's room type creates an automatic block and leaves the old block's room held
1. Same member, Stay pencil → Room Type **Superior Park Twin** (no block for that type) → Yes, Yes → Update.
- **Actual:**
  - An automatic Superior Park Twin block line of 1 room (1 picked up) is created; availability DST −1 on 26–27 Oct.
  - The Superior Park King block keeps **2 rooms with 0 picked up**. The group holds 3 rooms for 1 guest.
- **Expected:** the member moves to the new type and the old block releases (or keeps) one room, with no new block line.

---

## Medium

### GM-02 A sharer can't be added outside the main guest's dates: generic "unknown problem … Status = (10)"
1. Book guest A: Superior Park Twin 01/10–05/10/2027 (10149837).
2. Open A → Sections → **Sharers** → ⊕ → Last Name, **Arrival 04/10/2027, Departure 07/10/2027**, Domicile, Pay By, times → Save.
- **Actual:** "We are sorry! Your request could not be processed due to some unknown problem. Please try again to complete your request. Status = (10)". The same happens for a sharer arriving **before** A (30/09/2027).
- **Expected (sheet SH-002 / SH-003):** the sharer is saved and the room is counted for the union of nights (01–07 Oct).
- **Inconsistent:** a sharer added **inside** A's dates (02–04 Oct) and then extended to 07 Oct with the Stay pencil is accepted, and availability is correct (−1 on 5 and 6 Oct).

### GM-03 Room occupancy is not checked for sharers: a 4th adult was added to a 3-adult room
1. Superior Park Twin room of A (max 3 adults per room) already holds A + 2 sharers, 1 adult each.
2. Sections → Sharers → ⊕ → a 4th guest (1 adult) → Save.
- **Actual:** "Details created/updated successfully."; the room now has 4 adults (`GM_sharer_4th.png`).
- **Expected (sheet SH-011):** refused, or the ⊕ hidden when the room is full.

### GM-06 A Hold reservation can't be confirmed: there is no Confirm action
1. New Reservation → Superior Park King 24/10–25/10/2027 → status **Hold** → Release date 20/10/2027 → Hold & Continue (10149816). Availability −1 (correct).
2. Open it.
- **Actual:**
  - Buttons: Cancel, View Cashiering. More: Cancel / Checkin / Copy Details / Link Group.
  - No **Confirm**, and the Guest Details edit form has no status field.
  - (A waitlist has a Confirm button, which works: WLToCF, −1.)
- **Question for the product owner:** how should a Hold be confirmed?
- **Side observation:** More → **Checkin** on this Hold (arrival 24/10/**2027**) opened the check-in page. It asked "You are going to checkin the guest whose arrival is not today. Do you want to Continue?". It was finally refused with "Room not available. (7629)": the stay would run 24/11/2026 → 25/10/2027. Early check-in works for a next-day arrival (see "Passed").

### GM-07 A stay into 2028 can't be booked and Next gives no message
1. New Reservation → **30/12/2027 to 02/01/2028** → Next → **+** on Superior Park King → **Next**.
- **Actual:**
  - The room grid shows only the 2027 nights.
  - Next sends **no request** and shows **no message**; the Guest Details form never opens (`GM_yearend_next_does_nothing.png`).
  - The default rate code WLKRO has no 2028 rates. A stay departing 01/01/2028 works (10149818: −1 on 30 and 31 Dec).
- **Expected:** a message such as "No rates for the selected dates".

---

## Low

### GM-08 Dead "Cancel" menu items: waitlist More → Cancel, and More → Cancel on a cancelled reservation
- **Waitlist** 10149833 (28–29/10/2027): More → **Cancel** does nothing (no dialog, no request). Still open after the patch (CR03 BUG-03).
- **Cancelled** reservation 10149819: More still lists **Cancel**, which does nothing (`GM_cancelled_more_cancel.png`). It should not be listed.
- **API:** `CancelationReservation` for that cancelled stay sent with `reserve_Status: "CF"` answers 200 "Details created/updated successfully." Availability doesn't move (no double release), but the server trusts the status the client sends.

### GM-09 A cancelled Hold still shows "Hold till …"
- Hold 10149816 → Cancel → reason → Ok. The stay is CX and availability +1 (correct), but the header badge still reads "Hold till 20/10/2027".

### GM-10 Room grid: the counter stops at the available number with no message; "Upto N person(s) per room" shows the number of free rooms
- **+** three times on Accessible Room / Handicap (2 free): the counter stops at 2 with no message (`GM_CR006_counter_caps.png`).
- The room grid shows "Upto 0 person(s) per room" for a sold-out suite and "Upto 14 person(s)" for a type with 14 free rooms. The label shows free rooms, not occupancy.

### GM-11 Stay editor: the Rooms "+" looks enabled (max 10) but does nothing
- Stay pencil → Pax dropdown → Rooms **+** → stays 1. A booking's room count can't be changed (sheet MR-001…004 = NA); the control should be read-only.

### GM-12 Assign Room on the check-in page offers an occupied / dirty room and saves it
- On the check-in page of reservation 10149816, Assign Room offered room **101 "DI OC"** (dirty, occupied) and saved it (`Assign_CheckinRoom` 200). The check-in was then refused only because the room is "not cleaned" (823).
- **Worth checking:** whether a clean but occupied room ("IN OC") can be assigned and checked into.

Cosmetic: `GuestReservation/TempReservation_Release` answers success with the message "Code Already Exists".

---

## Passed (no bug)

| Area | Scenario | Result |
|---|---|---|
| Create | CR-001 1 room / CR-009 3 nights / CR-010 three room types in one booking | exact; departure night untouched; only the chosen types |
| Create | CR-002 5 rooms / CR-003 10 rooms | −5 / −10 (no PK error) |
| Create | CR-004 all 4 Signature King rooms / CR-005 CR02 "+" at 0 / CR-006 stay including a sold-out night | 0 / "Room not available." / "Room not available." |
| Create | CR-007 Next, then close the panel | temporary hold released; no change |
| Create | Hold / Waitlist / day use / stay departing 01/01/2028 | −1 / no change / −1 that day / −1 on 30, 31 Dec |
| Modify | MR-005 arrival later / earlier, MR-006 extend, MR-007 shorten, MR-008 type change, MR-010 no change | exact |
| Modify | MR-009 extend into a sold-out night; type change into a sold-out type | 7629 / 7629 |
| Modify | Waitlist → Confirm; Copy Details; Recreate; Recreate into sold-out | −1 / −1 / −1 / 7629 at the temporary hold |
| Modify | Two users editing the same stay | "Details Locked - Please Try Again (105)", released when the editor closes |
| Cancel | CN-001 (UI), CN-002 5 rooms, CN-003 3 nights, CN-005 one stay of three, CN-006 after a type change, CN-008 sold-out type, Hold | exact; the correct type and nights restored |
| Cancel | CN-004 cancel again | no further change |
| Sharers | SH-001/003/010 sharers inside the stay | one room counted |
| Sharers | SH-012/013 extend a sharer, SH-014 shorten the last one, SH-016 cancel the primary, SH-017 cancel all | union of nights recalculated correctly |
| Sharers | SH-015 Delink, SH-019 month end, SH-020 two sharer rooms | own room −1; correct across 31 Oct → 1 Nov; each room counted once |
| Groups | Link Group / DeLink Group | block +1 / −1; availability unchanged |
| Groups | Link with arrival / departure outside the group | 23084 / 23085 |
| Groups | Copy Details of a member | new FIT booking from general inventory; block untouched |
| In-house | Book today (−1), check-in (no change), extend (−1; arrival locked), shorten (+1) | exact |
| In-house | Free Upgrade DST → Two Bed Residence Skyline | DST +1 / TBC −1 |
| In-house | Cancel Checkin (no change) then Cancel (+1) | exact |
| In-house | Early check-in of a next-day arrival | arrival moved to today; −1 for tonight |
| In-house | Settle (CASH) + checkout today | released today and the remaining nights |

**Not run:**
- CN-007 (cancelling an allocation booking): agent / corporate pick-ups fail with 254 on BDAR.
- SH-005…007 (sharer departures while others remain): these need in-house sharers.
- Walk-in status: covered in the CR03 run.

## Test data and cleanup
All test data was undone. October 2027 and 27/12/2027–05/01/2028 are back on their exact starting availability. On the business date the type used (Superior Park Twin) is back to its start; other testers were working there at the same time.
- **Cancelled bookings:** 10149810–10149825, 10149833–10149835, 10149837, 10149842, 10149852, 10149854, 10149856.
- **Checked out (left as history):** 10149865.
- **Cancelled group:** GGM1 201203271026, after its member was cancelled and its blocks deleted.

**During the run:**
- Both users were logged out once (≈15:50 on 23/12).
- QC2 returned 500 and then timed out for about 10 minutes around 00:00 on 24/12.
- All BDAR room type names were changed by someone else.
