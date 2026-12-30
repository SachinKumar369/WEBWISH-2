# WebWish QC2 – New Reservation screen (no timer): availability bugs (BDAR, user SACH, tested 23–24/12/2026)

**What changed in this build:** Guest Management → **New Reservation** is now a full page (`FDSK_QWGST01`). The Quick Reservation panel has **no "Availability release after" timer**. Clicking Next still calls `CreateReservationTemp`, but that call no longer takes a room. Availability is only deducted when the booking is saved (`CreateReservation` / `CopyReservation`).

**Scope:** availability on the New Reservation path: every status, multi-room, day use, walk-in, Recreate, edits in the panel, edits after saving, cancellation, and two people booking the same last room. Screenshots: `BDAR_GM_SACH_NewRes_2026-12-24_evidence/`.

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **SACH** (lands on BDAR, DEMO HOTEL), business date **24/11/2026**. Future tests use September 2027 (flat inventory). Presidential Suite (RYS) and Two Bed Residence Signature (TBP) have **1 room**, Accessible Room (HDC) has **2**.

- **Check availability:** eye/watch button on the right edge → Quick Links → **Availability** → Filter → Date From → Apply. The numbers equal `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`.
- **New booking:** Guest Management → **New Reservation** → type `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Last Name, Market Segment, Business Source → status → **Confirm & Continue** → No to the confirmation letter.
- **Two clerks:** SACH can only be logged in once (a second login logs out the first), so the second clerk was a **second browser tab of the same login**. Any two users show the same thing, because nothing is checked at save time (see BUG-01).

| # | Bug | Severity | Status |
|---|---|---|---|
| BUG-01 | Two clerks can both book the last room: saving doesn't re-check availability, so the hotel is overbooked | **Critical** | New (regression from removing the timer) |
| BUG-02 | A guest can't be waitlisted for a sold-out room type | Medium | Open since 22/12, needs product owner |
| BUG-03 | Recreate always says "has been **hold** successfully", even for a confirmed booking | Low | New |
| BUG-04 | Right after a cancel, More still offers "Cancel" on the cancelled booking | Low | New |
| BUG-05 | A cancelled Hold still shows "Hold till …" | Low | Open since 02/12 |
| BUG-06 | "Upto N person(s) per room" shows the number of rooms | Low | Open since 22/12 |

---

## Critical

### BUG-01 Two clerks can both book the last room: saving doesn't re-check availability, so the hotel is overbooked
- **Data:** Presidential Suite (RYS), 1 room, free on 05–06/09/2027 (no overbooking level set: `saleableUnits` 1, `bookingLevel` 0).
1. **Clerk A:** New Reservation → 05/09/2027 to 07/09/2027 → Next → **+** on Presidential Suite → Next → Last Name "GMA02 RaceA", Market Segment, Business Source. **Don't save yet.**
2. **Clerk B:** New Reservation → the same dates → Next → **+** on Presidential Suite (the grid still shows it free, because clerk A's Next took nothing) → Next → Last Name "GMA02 RaceB" → fill.
3. Clerk A: **Confirm & Continue** → No → confirmed (10149838). Availability on 5 and 6 Sep: 1 → 0.
4. Clerk B: **Confirm & Continue** → No.
- **Expected:** clerk B's save is refused with "Room not available. (7629)", as it was before this build. In the 30/11 run the second save got 7629.
- **Actual:** clerk B's booking is **CONFIRMED** (10149839). Presidential Suite shows **−1** on 5 and 6 Sep in the eye/watch Availability grid. `Get_AvailabilityDetail`: `totalBooked` 2, `occupancyPc` 200.
- **Reproduced 5 times, in every variant tried:**

| Variant | Room type / dates | Bookings | Result |
|---|---|---|---|
| Confirm + Confirm | RYS 05–06/09 | 10149838, 10149839 | RYS −1 |
| Confirm + Confirm, B saves first | TBP 08/09 | 10149840, 10149841 | TBP −1 |
| Multi-room: A picks **2** Accessible Rooms, B books 1 and saves first, then A saves | HDC 12/09 | 10149858, 10149859 | HDC −1 (A's booking saved both rooms) |
| A saves a **Hold**, B a Confirm | RYS 03/09 | 10149860, 10149861 (Hold) | RYS −1 |
| A **Recreates** a cancelled booking (More → Recreate), B books the room first | RYS 05–06/09 | 10149862, 10149863 (Recreate) | RYS −1 |

- **Where availability IS checked (these all work):**
  - Next on a stale grid after the type sold out: `CreateReservationTemp` 400 "Room not available. (7629)", no panel.
  - Picking a sold-out room type in the panel's stay pencil, or in a saved booking's stay pencil: `ValidateRateAvailability` 7629.
  - Changing a saved stay onto a sold-out night: `Update_GuestStayDetails` 7629.
  - Waitlist → Confirm when the type is full: `WLToCF_Reservation` 7629.
  - Two clerks assigning the **same room number**: the second save is refused "Cannot make booking on same Room No. Please add as a sharer. (822)".
- **So:** the only check is at Next. Before this build the temporary hold took the room, so that was enough. Now the hold takes nothing, so `CreateReservation` and `CopyReservation` must check availability again when the booking is saved.
- **Evidence:** `BUG01_a_first_save_RYS.png`, `BUG01_b_second_save_same_room_confirmed.png`, `BUG01_c_TBP_repro_second_save.png`, `BUG01_d_multiroom_HDC_overbooked.png`, `BUG01_e_hold_overbooked.png`, `BUG01_f_recreate_overbooked.png`, `BUG01_g_eye_widget_minus1.png` (Presidential Suite −1 on 3, 5, 6 Sep, Accessible Room −1 on 12 Sep)

---

## Medium

### BUG-02 A guest can't be waitlisted for a sold-out room type (confirm the rule with the product owner)
1. While Presidential Suite is sold out on 05/09/2027: New Reservation → 05/09/2027 to 06/09/2027 → Next → **+** on Presidential Suite.
- **Expected:** the room can be picked and saved as a Waitlist.
- **Actual:** "Room not available." The counter stays 0, so no waitlist can be made for a full type, which is the main use of a waitlist. Same as the 22/12 run.

---

## Low

### BUG-03 Recreate always says "has been hold successfully", even for a confirmed booking
1. Open a cancelled confirmed booking (e.g. 10149836) → More → **Recreate** → Confirm & Continue → Ok on Copy Options → No.
- **Expected:** "Congratulations, your reservation for GMA01 Basic has been **confirmed** successfully".
- **Actual:** "… has been **hold** successfully". The new booking (10149867) is CONFIRMED, and the request sends status CR. Seen 2/2 (10149863, 10149867), after a Hold and after a Walk-in, so it isn't left over from the previous booking.
- **Evidence:** `BUG03_recreate_says_hold.png`

### BUG-04 Right after a cancel, More still offers "Cancel" on the cancelled booking
1. Open a confirmed booking (10149839) → Cancel → reason + remarks → Ok → badge CANCELLED.
2. On the same page, click **More**.
- **Expected:** Copy Details / Link Group / Recreate / View Cashiering.
- **Actual:** the list still starts with **Cancel**. After reopening the booking the item is gone.

### BUG-05 A cancelled Hold still shows "Hold till …"
1. Open Hold 10149846 → Cancel → reason + remarks → Ok → "Details created/updated successfully".
- **Expected:** badge CANCELLED.
- **Actual:** the badge still reads "Hold till 30/11/2026" (same for 10149861). Availability is restored correctly.

### BUG-06 "Upto N person(s) per room" shows the number of rooms
- On the room-type grid each type reads e.g. "Classic Pool King, 90 Rooms, **Upto 90 person(s) per room**". Still open from the 22/12 run.

---

## Fixed since the last run
- **A stay can now be moved past a sold-out night** (22/12 BUG-01): 10149864 Presidential Suite 04/09 → 10/09/2027 across the sold-out 5–6 Sep saved; +1 on 4 Sep, −1 on 10 Sep.

## Scenarios that passed (exact availability change)
| Scenario | Booking | Result |
|---|---|---|
| Next opens the panel: no timer, no change in availability | — | 0 |
| Confirm 1 room × 2 nights | 10149836 | −1 per night at save only |
| Multi-type: 2 Superior Park King + 1 Classic Pool Twin × 3 nights | 10149845 | −2 / −1 per night |
| Hold (release date 30/11/2026) | 10149846 | −1 per night |
| Waitlist | 10149847 | 0 |
| Day use (arrival = departure) | 10149849 | −1 on that day, `dayUse` 1 |
| Walk-in on the business date (room 103, Domicile) | 10149866 | −1 |
| Panel left open ~10 minutes, then saved | 10149855 | saved, −1 |
| Close the panel, Next again on the same cart, save | 10149844 | nothing leaked, −1 once |
| Double-click Confirm & Continue | 10149853 | no duplicate (the popup opens and closes, the next click saves once) |
| Back on the success card | — | cart cleared |
| Recreate onto a sold-out type | — | refused 7629 |
| UI cancel (Confirm, Hold, Walk-in after Cancel Checkin) | several | +1 per night |

**Cleanup:** all test bookings (10149836…10149867, guest names "GMA…") are cancelled. September 2027 is back to its baseline. The only difference, Classic Pool King 85 and Classic Pool Twin 12 on 21/09/2027, belongs to another tester and was there before.
