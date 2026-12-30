# WebWish QC2 – Guest Management → New Reservation: availability bug list (BDAR, user SACH, retest 24/12/2026 afternoon)

**Scope:** availability on the **Guest Management → New Reservation** path: create (every status, day use, multi-room), the Quick Reservation panel, edits to a saved booking (dates, room type, guests), Copy Details, Recreate, Waitlist → Confirm, Hold, cancel, date and occupancy checks, and two clerks booking the same last room.
This retest repeats the morning run (`BDAR_GM_SACH_NewReservation_Availability_Bug-List_2026-12-24.md`) and adds the scenarios that run did not cover.

Screenshots: `BDAR_GM_SACH_Retest_2026-12-24_evidence/`.

**Common preconditions**
- QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **SACH** (lands on BDAR, DEMO HOTEL), business date **24/11/2026**.
- Test dates: **October 2027** (no other bookings). Room types with 1 room: **Presidential Suite (RYS)** and **Two Bed Residence Signature (TBP)**. **Accessible Room (HDC)** has 2. Classic Pool King (DMK) takes at most **3** persons per room.
- **Check availability:** eye/watch button on the right edge → Quick Links → **Availability** → Filter → Date From → Apply.
- **New booking:** Guest Management → **New Reservation** → type `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Last Name, Market Segment, Business Source → status → **Confirm & Continue** → **No** to the confirmation letter.
- **Two clerks:** SACH can be logged in only once, so clerk B is a **second browser tab** of the same login. Any two users get the same result, because the save does not check availability (BUG-01).

| # | Bug | Severity | Status |
|---|---|---|---|
| BUG-01 | Two clerks can both book the last room. The save does not check availability again, so the hotel is overbooked | **Critical** | Still open (morning BUG-01) |
| BUG-02 | **Copy Details** also overbooks the last room. Its success message says "hold" for a confirmed booking | **High** | **New** (Copy Details variant) |
| BUG-03 | A waitlisted booking can't be cancelled from the screen: no Cancel button, and More has no Cancel | Medium | **New** (it used to be a dead menu item) |
| BUG-04 | Changing the departure in the Quick Reservation panel leaves the Expected Departure Date and the cart on the old date, and shows "Please Enter Rate Code (236)" | Medium | **New** |
| BUG-05 | A saved booking accepts more guests than the room holds (6 adults in a 3-person Classic Pool King) | Medium | **New** |
| BUG-06 | Updating a stay can fail with a raw SQL Server deadlock message | Medium | **New** (intermittent) |
| BUG-07 | A guest can't be waitlisted for a sold-out room type | Medium | Still open (needs product owner) |
| BUG-08 | A Hold booking can't be confirmed: there is no Confirm action | Medium | Still open (needs product owner) |
| BUG-09 | A past or invalid stay date is replaced by another date with no message | Low | **New** |
| BUG-10 | Hold release date outside the allowed range is cleared silently; the only message is "Please Fill All *Mandatory Fields..!" | Low | **New** |
| BUG-11 | A cancelled Hold still shows "Hold till …" | Low | Still open |
| BUG-12 | Right after a cancel, More still offers "Cancel" | Low | Still open |
| BUG-13 | Room grid: "Upto N person(s) per room" shows a room count, even "Upto −1 person(s)" | Low | Still open |
| BUG-14 | Cosmetic texts: "Are u want to Confirm these Guests.?"; `TempReservation_Release` says "Code Already Exists" on success | Cosmetic | New / still open |

---

## Critical

### BUG-01 Two clerks can both book the last room. The save does not check availability again, so the hotel is overbooked
**Data:** Presidential Suite (RYS), 1 room, free on 01–02/10/2027.
1. **Clerk A (tab 1):** New Reservation → `01/10/2027 to 03/10/2027` → Next → **+** on Presidential Suite → Next → Last Name "GMB01 Basic", Market Segment, Business Source. **Do not save yet.**
2. **Clerk B (tab 2):** New Reservation → the same dates → Next → **+** on Presidential Suite. The grid still shows 1 room, because clerk A's Next did not take it. → Next → Last Name "GMB01 RaceB", Market Segment, Business Source.
3. Clerk A: **Confirm & Continue** → No. Booking **10149881** is confirmed. Availability on 1 and 2 Oct: 1 → 0 (correct).
4. Clerk B: **Confirm & Continue** → No.
- **Expected:** clerk B's save is refused with "Room not available. (7629)".
- **Actual:** clerk B's booking **10149883** is CONFIRMED. Presidential Suite shows **−1** on 1 and 2 Oct, in the room grid and in the eye/watch Availability. The grid also reads "Upto −1 person(s) per room".
- **Why:** Next calls `CreateReservationTemp`, which checks availability but takes no room. Saving (`CreateReservation`) does not check again.
- **The other paths do check, and they hold up against two clerks:**
  - Waitlist → Confirm: two clerks confirmed two waitlists for the last room **72 ms apart**. The first got "Details created/updated successfully", the second "Room not available. (7629)".
  - A stale edit of a saved stay: clerk A changed a saved booking's type to Presidential Suite but did not click Update; clerk B then booked the last suite; A's Update was refused with 7629.
  - Changing a saved stay onto a sold-out night: 7629.
- **Evidence:** `BUG01_a_clerkA_saved_10149881.png`, `BUG01_b_clerkB_saved_same_room_10149883.png`, `BUG01_c_grid_minus1_and_upto_minus1.png`

---

## High

### BUG-02 Copy Details also overbooks the last room. Its success message says "hold" for a confirmed booking
**Data:** Accessible Room (HDC), 2 rooms, free on 05/10/2027.
1. Book 1 Accessible Room for `05/10/2027 to 06/10/2027`, Last Name "GMB04 CopySrc" → **10149889**. One room left.
2. **Clerk A:** open 10149889 → **More → Copy Details**. The Quick Reservation panel opens with "Being copy From …". Change Last Name to "GMB04 CopyA". **Do not save yet.**
3. **Clerk B:** New Reservation → `05/10/2027 to 06/10/2027` → **+** Accessible Room → Next → fill → Confirm & Continue → No → **10149890**. Accessible Room on 5 Oct: 0.
4. Clerk A: close the "Advance Search" side panel if it opens → **Confirm & Continue** → Ok on "Copy Options" → No.
- **Expected:** refused with "Room not available. (7629)".
- **Actual:** saved as **10149891** (CONFIRMED, `CopyReservation` status CR). Accessible Room on 5 Oct = **−1** in the eye/watch Availability.
- **Also:** the success card says "Congratulations, your reservation for GMB04 CopyA has been **hold** successfully", but the booking is confirmed. The morning run saw the same text after Recreate.
- **What is checked:** Copy Details of a booking whose type is already sold out is refused with 7629 when the copy opens. Nothing is checked again at save.
- **Evidence:** `BUG02_a_copy_saved_says_hold.png`, `BUG02_b_eye_widget_HDC_minus1_5Oct.png`

---

## Medium

### BUG-03 A waitlisted booking can't be cancelled from the screen
1. New Reservation → Presidential Suite `14/10/2027 to 15/10/2027` → status **Waitlist** → Waitlist & Continue → **10149897**.
2. Open 10149897.
- **Expected:** a Cancel action, as on confirmed and hold bookings.
- **Actual:**
  - The only button is **Confirm**.
  - **More** lists only Copy Details / Link Group / View Cashiering.
  - The waitlist can only be confirmed, never cancelled. In the earlier runs More → Cancel was listed but did nothing; now it is gone.
  - (The cleanup cancelled it through the API, `CancelationReservation` with `reserve_Status: "WL"`, which works.)
- **Evidence:** `BUG03_waitlist_more_no_cancel.png`

### BUG-04 Changing the departure in the Quick Reservation panel leaves the Expected Departure Date and the cart on the old date
1. New Reservation → Presidential Suite `06/10/2027 to 07/10/2027` → Next → fill Last Name "GMB05 PanelDates", Market Segment, Business Source.
2. In the panel, Stay #1 **pencil** → Departure **08/10/2027** → Yes ("System Rate has been changed to 0…") → **Update** → Yes ("agreed rate is zero").
- **Actual:**
  - An error popup "**Please Enter Rate Code (236)**" (`Cashiering/GetBillingSummary` 400).
  - The panel shows Arrival/Departure **06/10–08/10**, but **Expected Departure Date stays 07/10/2027**, and the cart at the bottom still shows **06/10–07/10**.
  - **Confirm & Continue** saves booking **10149893** for 06–08 Oct (2 nights, availability −1 on 6 and 7 Oct, correct), with **Expected Departure Date 07/10/2027**.
- **Expected:** Expected Departure Date and the cart follow the new departure, and no rate-code error appears.
- **Contrast:** the same change on a saved booking (stay pencil on the reservation page) updates the Expected Departure Date correctly.
- **Evidence:** `BUG04_a_panel_dates_mismatch.png`, `BUG04_b_saved_expected_departure_stale.png`

### BUG-05 A saved booking accepts more guests than the room holds
1. Book 1 **Classic Pool King** (max 3 persons per room) for `16/10/2027 to 17/10/2027`, 1 adult → **10149898**.
2. Open it → Stay pencil → **Rooms & No. of Guest** → Adults **+** up to **6** (answer Yes to each "System Rate has been changed" popup) → **Update** → Yes.
- **Actual:** "Details created/updated successfully." The stay reads **1-Rooms, 6-A**. 4 adults also saved.
- **Expected:** refused, or Adults **+** stops at 3.
- **Contrast:** on the first New Reservation page, 6 adults makes the grid list only the types that can hold 6 in one room (Presidential Suite, Two Bed Residence Skyline). That check is missing on the edit.
- **Evidence:** `BUG05_saved_6_adults_in_3pax_room.png`

### BUG-06 Updating a stay can fail with a raw SQL Server deadlock message
1. In BUG-05 step 2, with 5 adults selected → **Update** → Yes.
- **Actual:** a popup: "Transaction (Process ID 77) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction. (500)" (`Update_GuestStayDetails` 400). The retry gave the same with Process ID 78. Nothing was saved; the stay stayed at 1 adult.
- A few minutes later the same updates (2, 4 and 6 adults) worked. It happened 2 times out of 5, so it depends on what else runs on the server at that moment. Other testers were active on QC2.
- **Expected:** no database text shown to the user. The server should retry the transaction, or show a plain "please try again".
- **Evidence:** `BUG06_deadlock_error.png`

### BUG-07 A guest can't be waitlisted for a sold-out room type (confirm the rule with the product owner)
1. While Presidential Suite is sold out on 01/10/2027: New Reservation → `01/10/2027 to 02/10/2027` → Next → **+** on Presidential Suite.
- **Actual:** "Room not available." The counter stays 0, so no Waitlist can be made for a full type, which is the main reason to waitlist. Same for a day use (`01/10/2027 to 01/10/2027`).
- **Expected:** the type can be picked when the status will be Waitlist.
- **Evidence:** `BUG07_grid_waitlist_sold_out.png`

### BUG-08 A Hold booking can't be confirmed (confirm the rule with the product owner)
1. New Reservation → Presidential Suite `12/10/2027 to 13/10/2027` → status **Hold** → Hold & Continue → Release date **10/10/2027** → Ok → No → **10149895** (availability −1, correct).
2. Open it.
- **Actual:** buttons Cancel / View Cashiering / Print Registration. More: Cancel / Checkin / Copy Details / Link Group / View Cashiering. There is **no Confirm**.
- **Expected:** a Confirm action, as a waitlist has.

---

## Low

### BUG-09 A past or invalid stay date is replaced by another date with no message
1. New Reservation → type `20/11/2026 to 22/11/2026` (before the business date 24/11/2026) → Next.
   - **Actual:** the date field is emptied and the room grid opens for **24/11/2026 – 25/11/2026** with no message. A clerk who doesn't read the date badges books the wrong dates.
2. New Reservation → type `31/02/2027 to 02/03/2027` → Next.
   - **Actual:** the date becomes **02/03/2027 to 03/03/2027** with no message (31 Feb is rolled over into March).
- **Expected:** a message such as "Arrival date cannot be before the business date" / "Invalid date", and no change to the dates.
- (A reversed range `05/10/2027 to 03/10/2027` is swapped to `03/10 to 05/10`. That is acceptable.)

### BUG-10 Hold release date outside the allowed range is cleared silently
1. New Reservation → Presidential Suite `12/10/2027 to 13/10/2027` → status Hold → **Hold & Continue**.
2. In "Reservation Release Date" type **20/10/2027** (after arrival), or **20/11/2026** (before the business date) → Ok.
- **Actual:** the field is emptied and the only message is "**Please Fill All *Mandatory Fields..!**".
- **Expected:** "Release date must be between the business date and the arrival date". (A date inside the range, 10/10/2027, saves correctly.)

### BUG-11 A cancelled Hold still shows "Hold till …"
1. Open Hold 10149895 → **Cancel** → reason + remarks → Ok → "Details created/updated successfully".
- **Actual:** the badge still reads "**Hold till 10/10/2027**". Availability is given back correctly (+1).
- **Expected:** badge CANCELLED.
- **Evidence:** `BUG11_cancelled_hold_badge.png`

### BUG-12 Right after a cancel, More still offers "Cancel"
1. Open confirmed booking 10149881 → **Cancel** → reason + remarks → Ok → badge CANCELLED.
2. On the same page click **More**.
- **Actual:** Cancel / Copy Details / Link Group / Recreate / View Cashiering. **Cancel** is still listed until the booking is reopened.
- **Expected:** no Cancel on a cancelled booking.

### BUG-13 Room grid: "Upto N person(s) per room" shows a room count
- On the New Reservation room grid every type reads e.g. "Classic Pool King, 90 Rooms, **Upto 90 person(s) per room**". While Presidential Suite was overbooked (BUG-01) it read "**Upto −1 person(s) per room**". The label should show the maximum occupancy (Classic Pool King: 3).

### BUG-14 Cosmetic texts
- Waitlist → Confirm asks "**Are u want to Confirm these Guests.?**". Suggested: "Do you want to confirm this guest?"
- `GuestReservation/TempReservation_Release` answers success with the message "Code Already Exists" each time Next is clicked.

---

## Scenarios that passed (exact availability change)

| Scenario | Booking | Result |
|---|---|---|
| Next opens the panel: no timer, nothing taken | — | 0 |
| Confirm 1 room × 2 nights | 10149881 | −1 per night at save |
| Saved stay: arrival moved onto a sold-out night | 10149887 | refused 7629, no change |
| Saved stay: shorten 03–05 → 03–04 Oct | 10149887 | +1 on 4 Oct; Expected Departure updated |
| Saved stay: room type Presidential Suite → Two Bed Residence Signature | 10149887 | RYS +1 / TBP −1 |
| Stale saved-stay edit after another clerk took the last room | 10149887 | Update refused 7629 |
| Copy Details of a booking whose type is sold out | 10149881 | refused 7629 |
| Panel: stay pencil dates onto a sold-out night | — | refused 7629 (`ValidateRateAvailability`) |
| Day use on a free day | 10149894 | −1 that day; blocks an overnight from that day, not one ending that day |
| Hold with release date inside the range | 10149895 | −1 |
| Waitlist (free type) | 10149896, 10149897 | 0 |
| Two clerks Waitlist → Confirm on the last room, 72 ms apart | 10149896 / 10149897 | first −1, second 7629 |
| 6 adults on the first page | — | grid lists only types for 6 |
| Saved stay: 2 adults in a 3-person room | 10149898 | saved |
| Cancel CF / Hold (UI), CF / WL (API) | all | +1 per night; nothing released twice |

## Test data and cleanup
- Bookings made: 10149881, 10149883, 10149887–10149891, 10149893–10149898 (last names "GMB…"). **All are cancelled.**
- October 2027 is back to its exact starting availability (checked 01–18/10/2027 in `Get_AvailabilitySummary`).
- No setup data (rates, restrictions, rooms) was changed.
