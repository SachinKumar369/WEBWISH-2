# WebWish QC2 – Guest Management path: availability bugs (BDAR, user CR01, tested 24/12/2026)

**Scope:** availability effects of everything done from **Guest Management**:
- Create: 1 room, several rooms, several room types, sell-out, sold-out night inside the stay, day use, occupancy (10 adults), stay into 2028
- Statuses: Confirm, Hold, Waitlist, Waitlist → Confirm
- Modify: extend, shorten, move dates, move across a sold-out night, room type change (free / sold-out / type without rooms)
- Cancel: single, one stay of a multi-room booking, Hold; Recreate and Copy Details (free and sold-out)
- Sharers: inside / outside the main guest's dates, extend, room type change, Delink, Link
- Two clerks at the same time (second browser tab of the same CR01 login): new booking, Hold, stay modification
- In-house on the business date: book today, assign room, check-in, extend, room transfer (twice), early checkout

**Common preconditions**
- Login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR01** (shows as "Cristina Mishra"), property **BDAR**, business date **24/11/2026**.
- Future tests use **November 2027** (flat inventory, rate WLKRO = 0.00).
- **Check availability:** eye/watch button (right edge) → Quick Links → **Availability** → Filter → Date From. The numbers equal `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`.
- **New booking:** Guest Management → **New Reservation** → Check In/Check Out `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Quick Reservation: status, Last Name, Market Segment, Business Source → **… & Continue** → No (confirmation letter).
- **Second clerk:** open a second tab of the logged-in CR01 session (or log in as a second user) and use both tabs side by side.
- **Stay editor:** open the reservation → Stay Details pencil.
- Screenshots: `BDAR_GM_CR01_2026-12-24_evidence/`.

| # | Bug | Severity | Status |
|---|---|---|---|
| CR01-01 | The last room can be sold twice: a clerk who pressed Next before another clerk sold the room can still save (Confirm **and** Hold) | **Critical** | Open (regression first seen 23/12, re-confirmed) |
| CR01-02 | A sharer can be given a different room type than the guest he shares with: one room on two room types, and two rooms deducted | High | **New** |
| CR01-03 | Cancel fails with a raw SQL Server deadlock message | Medium | **New** |
| CR01-04 | A sharer can't be added outside the main guest's dates: "unknown problem … Status = (10)" | Medium | Open (GM-02 of 24/12) |
| CR01-05 | A Hold can't be confirmed: there is no Confirm action | Medium | Open (GM-06 of 24/12) |
| CR01-06 | A guest can't be waitlisted for a sold-out room type | Medium | Open (needs product owner) |
| CR01-07 | A stay into 2028: Next does nothing and shows no message | Medium | Open (GM-07; the grid now shows the 2028 dates) |
| CR01-08 | Copy Details of a confirmed booking says "has been hold successfully" | Low | **New** (same text as Recreate) |
| CR01-09 | A cancelled Hold still shows "Hold till …", and More still lists Cancel until the page is reopened | Low | Open |
| CR01-10 | Room grid: "Upto N person(s) per room" shows the number of free rooms, not the occupancy | Low | Open |
| CR01-11 | Sharer Link: the Guest Search opens with the "Expected Arrival (Today)" quick search on, so future guests are not found | Low | **New** |

Side observation, outside availability: after a **Paid Upgrade** the Cashiering screen shows the new agreed rate (1,372.34), but the future postings stay at the old room's rate (1,458.00 + taxes per night, total 7,319.16 for 4 nights). Worth a check by the billing team.

---

## Critical

### CR01-01 The last room can be sold twice (Confirm and Hold)
**Run 1: Confirm**
1. Presidential Suite (RYS) has 1 room. Availability on 15/11/2027 = **1**.
2. **Clerk A:** New Reservation → `15/11/2027 to 16/11/2027` → Next → **+** on Presidential Suite → Next. The Quick Reservation panel opens. Enter a Last Name, Market Segment and Business Source. Do **not** save.
3. **Clerk B:** the same booking to the end → Confirm & Continue → No. Saved as **10149879**. Availability RYS 15/11 = 0.
4. **Clerk A** (about 1 minute later): **Confirm & Continue** → No.
- **Actual:** saved as **10149880** (`CreateReservation` 200). Availability RYS 15/11/2027 = **−1** (`GM_last_room_sold_twice_RYS_15Nov.png`, Presidential Suite row, 15 Mon).
- **Expected:** step 4 is refused with "Room not available. (7629)". The save must check availability again, because Next only validates and does not hold the room.

**Run 2: Hold**
1. Two Bed Residence Signature (TBP) has 1 room. Availability on 23/11/2027 = **1**.
2. **Clerk A:** New Reservation → `23/11/2027 to 24/11/2027` → Next → **+** on Two Bed Residence Signature → Next → status **Hold**, Last Name, Market Segment, Business Source. Do not save.
3. **Clerk B:** books the same room as Confirm → **10149903**. Availability = 0.
4. **Clerk A:** **Hold & Continue** → Reservation Release Date 20/11/2027 → Ok.
- **Actual:** saved as **10149904**. Availability TBP 23/11/2027 = **−1**.
- **Expected:** refused with 7629.

**Checked and correct:** the same race on a **stay modification** is refused. Clerk A had the stay editor open with a new departure date, clerk B sold the last night, and clerk A's Update got "Room not available. (7629)".

**Cleanup:** all bookings cancelled; both dates back to 1.

---

## High

### CR01-02 A sharer can be given a different room type than the guest he shares with
**From the sharer's side**
1. Book guest A: Ambassador Suite (DPS), `09/11/2027 to 11/11/2027` (10149875).
2. Open A → Sections → **Sharers** → ⊕ → Last Name `GmShIn`, Arrival / Expected arrival 09/11/2027, Departure / Expected departure 10/11/2027, Domicile, Pay By → Save. Availability: no change (correct).
3. Open the sharer GmShIn → Stay pencil → Departure 12/11/2027 → Update. Availability DPS −1 on 11/11 only (correct, union of nights).
4. On the sharer: Stay pencil → **Room Type: Classic Pool Twin** → Yes (system rate changed) → Update → Yes (agreed rate zero).
- **Actual:**
  - "Details created/updated successfully."
  - The two guests are still linked to the same room: both stays keep the same sharer sequence (921 in `FrontDesk/Advance/GetAdvanceSearchData`).
  - The room is now counted twice: Classic Pool Twin −1 on 9, 10 and 11 Nov, and Ambassador Suite −1 on 9 and 10 Nov (`GM_sharer_two_room_types.png`).

**From the main guest's side**
1. Same booking, sharer back on Ambassador Suite.
2. Open guest A → Stay pencil → **Room Type: Superior Park King** → Yes → Update → Yes.
- **Actual:** saved. Guest A is on Superior Park King, the sharer stays on Ambassador Suite, and both keep sharer sequence 921. Superior Park King −1 on 9 and 10 Nov, and Ambassador Suite stays −1 on 9, 10 and 11 Nov (`GM_main_guest_type_change_sharer_left_behind.png`). Two rooms are deducted for one shared room.

**Expected:** guests who share a room always have the same room type. Either the type change moves every sharer of the room, or it is refused while the guest has sharers (or until the guest is delinked). The Link function already has this rule: linking a guest of another room type is refused with "Room Type does not match with the Joiner. (7957)". The stay editor gets around that rule.

**Cleanup:** both types changed back; the booking was cancelled; availability is back to the baseline.

---

## Medium

### CR01-03 Cancel fails with a raw SQL Server deadlock message
1. Book Classic Pool King × 5 rooms, `03/11/2027 to 05/11/2027` (10149876).
2. Guest Management → open one of its stays (107784271103) → red **Cancel** → reason "CHPL Change of plans…", Remarks → **Ok**.
- **Actual:** error swal "Transaction (Process ID 77) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction. (500)" (`CancelationReservation` 400). Nothing was cancelled, and the cancel dialog stays open (`GM_cancel_deadlock_raw_sql_error.png`). Pressing Ok again worked (+1 on 3 and 4 Nov).
- **Expected:** the server retries a deadlock itself, or shows a plain message ("Please try again"). A database message must not reach the user.
- **Note:** this happened once, while other testers were working on BDAR. It is not reproducible on demand, but the raw message is a defect.

### CR01-04 A sharer can't be added outside the main guest's dates
1. Guest A: Ambassador Suite `09/11/2027 to 11/11/2027` with one sharer inside the stay (see CR01-02).
2. Sections → Sharers → ⊕ → Last Name `GmShOut`, Arrival **10/11/2027**, Departure **12/11/2027** (after A's departure), Domicile, Pay By → Save.
- **Actual:** "We are sorry! Your request could not be processed due to some unknown problem. Please try again to complete your request. Status = (10)". `CreateSharerReservation` 400.
- **Expected:** the sharer is saved and the room is counted for the union of nights (9–11 Nov), as happens when a sharer added inside the stay is then extended (CR01-02 step 3).

### CR01-05 A Hold can't be confirmed
1. Book Two Bed Residence Signature `18/11/2027 to 19/11/2027` as **Hold** → release date → Ok (10149882). Availability −1 (correct).
2. Open it.
- **Actual:** buttons Cancel, View Cashiering, Print Registration. More: Cancel, Checkin, Copy Details, Link Group, View Cashiering. There is no **Confirm**. A Waitlist has a Confirm button, and it works.
- **Expected:** a way to turn a Hold into a confirmed booking (product owner to confirm).

### CR01-06 A guest can't be waitlisted for a sold-out room type
1. Make Two Bed Residence Signature sold out on 18/11/2027 (one booking).
2. New Reservation → `18/11/2027 to 19/11/2027` → Next → **+** on Two Bed Residence Signature.
- **Actual:** "Room not available." The counter stays 0, so a waitlist can't be created; the status is only chosen later in the Quick Reservation panel.
- **Expected:** a waitlist is possible for a full type (that is what a waitlist is for). Product owner to confirm.
- **Checked and correct:** a waitlist made while a room was free takes nothing (10149884). **Confirm** on it while the room was sold → "Room not available. (7629)". After the other booking was cancelled, Confirm → −1.

### CR01-07 A stay into 2028: Next does nothing
1. New Reservation → `30/12/2027 to 02/01/2028` → Next → **+** on Superior Park King → **Next**.
- **Actual:** the room grid now shows 30 Dec 2027 to 8 Jan 2028, but Next sends no request (no `CreateReservationTemp`), shows no message, and the Quick Reservation panel never opens (`GM_2028_stay_next_does_nothing.png`).
- **Expected:** the panel opens, or a message explains why (for example "No rates for the selected dates").

---

## Low

### CR01-08 Copy Details of a confirmed booking says "has been hold successfully"
1. Open a stay of a confirmed booking (10149877, Superior Park Twin) → More → **Copy Details** → Confirm & Continue → No → Copy Options → Ok.
- **Actual:** "Congratulations, your reservation for GmC3 Multi has been **hold** successfully" (`GM_copy_says_hold_successfully.png`). The new booking 10149902 is **CF** (confirmed), and availability −1 (correct).
- **Expected:** "…has been confirmed successfully", as for a new booking.

### CR01-09 A cancelled Hold still shows "Hold till …", and More still lists Cancel
1. Open Hold 10149904 → Cancel → reason, Remarks → Ok. Availability +1 (correct).
- **Actual:** the header still reads "**Hold till 20/11/2027**", and More still lists **Cancel** (and Checkin is gone) until the reservation is opened again (`GM_cancelled_hold_badge_and_cancel_menu.png`). After reopening a cancelled booking, More correctly shows Copy Details / Link Group / Recreate / View Cashiering.

### CR01-10 "Upto N person(s) per room" shows the number of free rooms
- New Reservation → any dates → Next. Each room type shows "Upto N person(s) per room" where N is the number of free rooms: "Upto 90 person(s)" for Classic Pool King (90 free), "Upto 1 person(s)" for Presidential Suite, "Upto 0 person(s)" for a sold-out Signature King.
- **Expected:** the maximum occupancy of the room type.

### CR01-11 Sharer Link: Guest Search opens with "Expected Arrival (Today)" on
1. Open a future reservation → Sections → Sharers → **Link**.
2. In Guest Search enter the Confirmation Number of another future booking → Search.
- **Actual:** no rows. The "Expected Arrival (Today)" quick search is highlighted and applied. Clicking it toggles it off, and then the same search lists the guests.
- **Expected:** no quick search by default when linking, or a clear sign that it is applied.

---

## Passed (no bug)

| Area | Scenario | Result |
|---|---|---|
| Create | 1 room 1 night (Superior Park King) | −1 on the night only |
| Create | 5 rooms × 2 nights (Classic Pool King) | −5 on 3 and 4 Nov |
| Create | 2 types in one booking (2 Superior Park Twin + 1 One Bed Residence Park) | −2 / −1, only those types |
| Create | Sell out Signature King (4 rooms), then **+** again / a stay that includes the sold-out night | 0 / "Room not available." / "Room not available." |
| Create | Day use (25/11/2027 to 25/11/2027) | −1 that day |
| Create | 10 adults | only the type that can hold 10 is offered (Two Bed Residence Skyline) |
| Status | Hold / Waitlist / Waitlist → Confirm (free) / Waitlist → Confirm (sold out) | −1 / 0 / −1 / 7629 |
| Modify | Extend 1 night; move to 9–11 Nov; type change to Ambassador Suite | exact deltas |
| Modify | Extend into a sold-out night; type change into a sold-out type; type with no rooms (Business King) | 7629 / 7629 at the type pick and at Update / 7629 |
| Modify | **Move a Hold across a sold-out night** (18–19 → 22–23 Nov over the sold-out 20 Nov) | saved, exact (old bug stays fixed) |
| Modify | Two clerks: stay editor open, last night sold by the other clerk, then Update | 7629 |
| Cancel | Single booking; one stay of a 5-room booking; Hold | +1, the right type and nights |
| Cancel | Recreate / Copy Details into a sold-out room | 7629 |
| Sharers | Sharer inside the stay; extend the sharer past the main guest | no change / −1 on the extra night only |
| Sharers | Delink / Link back | own room −1 / +1 again |
| Sharers | Link a guest of another room type | refused 7957 (correct) |
| In-house | Book today; assign room; check-in | −1 for the stay; no change at check-in |
| In-house | Assign Room offers 231 "IN OC" (due-out guest still in the room); check-in into it | refused "Room is not Vacant." (2744). Pre-assigning a due-out room is allowed, which is normal |
| In-house | Room type field in the stay editor | disabled for in-house guests (correct) |
| In-house | Extend in-house 26 → 28 Nov | −1 on 26 and 27 Nov |
| In-house | Paid Upgrade TBS → One Bed Residence Skyline, then Room Move 232 → 236 **without refreshing** | exact; the second transfer now sends `from_Room_No` 232 (the stale-room bug of 02/12 and 22/12 is fixed) |
| In-house | Checkout on the arrival day (departure was 28 Nov) | +1 on 24–27 Nov; status CO |

**Not run in this session:** Link Group / DeLink Group and group member edits from Guest Management (see `BDAR_GRP_CR01-CR02_Guest-Management-Path_Bug-List_2026-12-24.md`, GM-04 / GM-05), walk-in, travel-agent / corporate allotment bookings (fail 254 on BDAR), 4th adult as sharer (GM-03 of 24/12), Cancel Check-in.

## Test data and cleanup
- November 2027 is back on its exact starting availability for all 14 room types (checked through `Get_AvailabilitySummary`).
- **Cancelled:** 10149875–10149880, 10149882, 10149884, 10149886, 10149892, 10149899, 10149902–10149904.
- **Checked out (left as history):** 10149905 (GmIH1, room 236, business date 24/11/2026).
- Other testers were working on the business date at the same time, so business-date figures were read as deltas immediately before and after each step.
- The test browser was closed once by another session's cleanup; the run continued after a new login.
