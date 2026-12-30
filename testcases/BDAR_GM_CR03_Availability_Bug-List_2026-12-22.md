# WebWish QC2 – Guest Management availability bugs (BDAR, user CR03, tested 21–22/12/2026)

**Scope:** availability on the Guest Management path, driven through the Playwright MCP. Screenshots: `BDAR_GM_CR03_2026-12-21_evidence/`.

**Common preconditions:** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR03**, property **BDAR** (DEMO HOTEL), business date **24/11/2026**. Future tests use July 2027 (flat inventory). In-house tests use 24–27/11/2026.

- **Check availability:** eye/watch button on the right edge → Quick Links → **Availability**. Note the numbers before and after each step. The numbers equal `Sidebar/Get_AvailabilitySummary` → `avl_With_Booking`.
- **New booking:** Guest Management → **New Reservation** → type `dd/mm/yyyy to dd/mm/yyyy` → Next → **+** on the room type → Next → Last Name → status (Confirm / Hold / Waitlist / Walkin) → **… & Continue** → No to the confirmation letter.
- **Open a reservation:** Guest Management → remove the "Quick Search: Expected Arrival (Today)" chip → **All** → type the confirmation no. in the grid search → Enter → **Open**.
- **Edit a stay:** pencil next to "Stay #1" → change → **Update** → Yes on "The new agreed rate is zero…".

| # | Bug | Severity | Status |
|---|---|---|---|
| BUG-01 | A stay can't be moved to free dates when a sold-out night lies in between | High | Open since 16/12, reproduced 2× |
| BUG-02 | Second Room Transfer without a page refresh uses the old room; after an upgrade it fails with a raw database error | High | Open since 02/12, new error |
| BUG-03 | A waitlist can't be cancelled: More → Cancel does nothing | Medium | Open (menu item added, dead) |
| BUG-04 | A guest can't be waitlisted for a sold-out room type | Medium | Open, needs product owner |
| BUG-05 | Editing an in-house stay after a Paid Upgrade puts back the old agreed rate | Medium | Open (rate, not inventory) |
| BUG-06 | A cancelled Hold still shows "Hold till …" | Low | Open |
| BUG-07 | Typing an Arrival later than the current Departure clears it without a message | Low | Open |
| BUG-08 | "Upto N person(s) per room" shows the number of available rooms | Low | Open |
| BUG-09 | Room counter stops at the available number with no message | Low | Open |

---

## High

### BUG-01 A stay can't be moved to free dates when a sold-out night lies in between
- **Data:** Al Bahar Suite (RYS) has 1 room.
1. Book Al Bahar Suite, 10/07/2027 to 12/07/2027 (conf 10149746). It is sold out on 10 and 11 July.
2. Book Al Bahar Suite, 05/07/2027 to 06/07/2027 (conf 10149748).
3. Check availability: 20 and 21 July show 1 room free.
4. Open 10149748 → Edit stay → Departure 21/07/2027, Arrival 20/07/2027 → Update → Yes.
- **Expected:** the stay moves to 20–21 July.
- **Actual:** "Error Room not available. (7629)". `Update_GuestStayDetails` returns HTTP 400. The stay stays on 5 July.
- **Also:** day-use stay 10149744 on 08/07/2027, moved to 14/07/2027 (free): same 7629, because 10–11 July lie in between.
- **Control:** moving 10149748 from 5 July to 07–08 July (no sold-out night in between) works.
- **Likely cause:** the check covers every night from the old arrival to the new departure, not only the new nights.
- **Evidence:** `M07_7629.png`

### BUG-02 Second Room Transfer without a page refresh uses the old room; after an upgrade it fails with a raw database error
1. Book Deluxe Sea King 24/11/2026 to 26/11/2026, set the guest's Domicile (guest pencil) and **check in** (conf 10149760).
2. More → Room Transfer → **Free Upgrade** → Deluxe Marina King → Next → pick a vacant room (310) → Next → Upgrade Reason → Transfer Room → Yes → OK. The page is **not** refreshed.
3. On the same page: More → Room Transfer → **Room Move** → Next.
- **Expected:** the dialog shows the guest's current room (DMK 310).
- **Actual:** the dialog shows "Current Room Type **DMT**, Current Room No **208**" (the room before the upgrade). Pick a vacant room → Next → Transfer Reason → Transfer Room → Yes:
  - The request sends `from_Room_No: "208"`.
  - The server answers HTTP 500 and shows: "String or binary data would be truncated in table '**pmsdb.WISH.guests**', column '**room_upgrade_reason_code**'. Truncated value: 'Automation'. (500)". This exposes the database, table and column names to the user.
  - No availability change.
- **Control:** the same Room Move after refreshing the page (reopen the reservation) works: 310 → 324, no availability change.
- **History:** on 02/12/2026 the same stale request left a phantom occupied room.
- **Evidence:** `I10_stale_current_room.png`

---

## Medium

### BUG-03 A waitlist can't be cancelled: More → Cancel does nothing
1. New booking → Deluxe Marina Twin, 15/07/2027 to 17/07/2027 → status **Waitlist** → Waitlist & Continue (conf 10149753).
2. Open it. There is no red Cancel button. Click **More → Cancel**.
- **Expected:** the Cancel Reservation dialog (reason and remarks).
- **Actual:** nothing happens: no dialog and no server request. The badge stays WAIT-LISTED.
- **Workaround:** Confirm first (this takes a room), then Cancel.
- **Evidence:** `S04_wl_more_cancel_nothing.png`

### BUG-04 A guest can't be waitlisted for a sold-out room type (confirm the rule with the product owner)
1. While Al Bahar Suite is sold out on 10/07/2027: New Reservation → 10/07/2027 to 11/07/2027 → Next → **+** on Al Bahar Suite.
- **Expected:** the room can be picked and saved as a Waitlist.
- **Actual:** "Room not available." The counter stays 0, so no waitlist can be created for the type that is full, which is the main use of a waitlist.

### BUG-05 Editing an in-house stay after a Paid Upgrade puts back the old agreed rate
1. In-house guest on Deluxe Sea King, agreed rate 777.66 (as in BUG-02).
2. More → Room Transfer → **Paid Upgrade** → Deluxe Marina Twin → Next → room → Next → **Yes** on "System Rate has been changed to 640.43. Do you want to modify the agreed rate.?" → reason → Transfer Room.
3. Edit the stay → Departure + 1 day → Update.
- **Expected:** the agreed rate stays the upgraded rate (640.43).
- **Actual:** the agreed rate reads **777.66**, the old Deluxe Sea King rate. Seen on 16/12 (CR01) and today (CR03). On 16/12 the rate code also changed from WKRO to WLKRO, and the posted DMT charge was 619.66.
- **Availability:** the transfer itself was correct.

---

## Low

### BUG-06 A cancelled Hold still shows "Hold till …"
1. New booking → One Bedroom City, 12/07/2027 to 13/07/2027 → status **Hold** → Hold & Continue → Reservation Release Date 05/07/2027 → Ok (conf 10149751).
2. Open it → Cancel → reason and remarks → Ok.
- **Expected:** badge CANCELLED.
- **Actual:** the badge still reads "Hold till 05/07/2027". The room is correctly released (+1 on 12 July).
- **Evidence:** `S02_cancelled_hold_badge.png`

### BUG-07 Typing an Arrival later than the current Departure clears it without a message
1. Open a reservation for 08/07/2027 → Edit stay.
2. Type Arrival 22/07/2027 + Enter, then Departure 24/07/2027 + Enter → Update.
- **Expected:** both dates are kept, or a message explains the order.
- **Actual:** Arrival is emptied silently, and Update says "Please Fill All *Mandatory Fields..!". It works only if Departure is changed first.
- **Evidence:** `M11_arrival_cleared.png`

### BUG-08 "Upto N person(s) per room" shows the number of available rooms
1. New Reservation → any date → Next.
- **Expected:** the maximum number of guests per room.
- **Actual:** it shows the available room count, e.g. "Upto 102 person(s) per room" for Deluxe Sea King, and "Upto 0 person(s) per room" for a sold-out type.
- **Evidence:** `C06_soldout_header.png`

### BUG-09 Room counter stops at the available number with no message
1. New Reservation → 09/07/2027 to 10/07/2027 → Next → click **+** six times on Premium King (4 available).
- **Expected:** a message such as "Only 4 rooms available", as a sold-out type shows "Room not available.".
- **Actual:** the counter stops at 4 with no message. No overbooking happens.
- **Evidence:** `C07_counter_limit.png`

---

## Coverage: scenarios that passed

Availability was compared before and after every step, for all 14 room types.

| Area | Scenario | Result |
|---|---|---|
| Create | 1 room × 2 nights; 4 DSK + 2 DST + 1 OBC in one booking; day use; across the month end (30/06 → 02/07) | Exact |
| Create | Last 2 rooms of a type (Handicap); last room (RYS) | Exact |
| Create | Sold-out type; overlapping a sold-out night; more rooms than available | Refused, no overbooking (BUG-09) |
| Modify | Extend, shorten, later arrival, earlier arrival, move whole stay (nothing sold out in between) | Exact |
| Modify | Move across a sold-out night | **BUG-01** |
| Modify | Extend into a sold-out night | Refused 7629 (correct) |
| Modify | Room type change (DSK → OBS, PRK → RYS, RYS → HDC); day use → overnight | Exact |
| Multi-room | Cancel 1 stay of 7; extend 1 stay | Exact |
| Cancel | Single, day use, every stay of a multi-room booking | Exact |
| Hold | Create (takes the room), cancel (returns it) | Exact (BUG-06) |
| Waitlist | Create (no room taken), confirm (room taken) | Exact |
| Waitlist | Cancel | **BUG-03** |
| Waitlist | On a sold-out type | **BUG-04** |
| Copy / Recreate | Copy Details as Confirm; Copy as Waitlist (now really a waitlist; fixed since 17/11) | Exact |
| Copy / Recreate | Copy of a sold-out booking | Refused 7629 (correct) |
| Copy / Recreate | Recreate a cancelled booking | Exact |
| Copy / Recreate | Recreate after the room was resold | Refused 7629 (correct) |
| Sharer | Add (no change); extend the sharer past the main guest (+1 night); cancel main guest (room kept); cancel sharer (all nights released) | Exact |
| In-house | Check-in; extend; shorten; Room Move; Free Upgrade; Paid Upgrade; Cancel Check-in; cancel afterwards | Exact (BUG-05) |
| In-house | Second transfer without refresh | **BUG-02** |
| Walk-in | Without a room → "Room No is mandatory (23464)"; without Domicile → "Please Enter a Domicile Code (300)"; with both → in-house, room taken | Exact |
| Walk-in | Early check-out on the arrival day after cash settlement | All nights released |

**Not covered:**
- **Two users at the same time:** this run used one login.
- **Night audit** (no-show, hold auto-release): it would close the business date for every tester.
- **Booking Calendar drag-to-book:** a separate screen.

**Note on November dates:** other testers were active on 24–26/11/2026. Each in-house delta was cross-checked against the room occupancy grid (`GetRoomTransferGridData`). For example, a DMK −1 seen during one step was another user's check-in (CXCHECKIN, room 122), not a defect.

## Test data left on BDAR
- **Active bookings:** none. Every test reservation (10149742–10149765) is cancelled, and July 2027 is back to its exact starting values.
- **Checked out:** walk-in 10149762 (777.66 settled in cash).
- **Rooms set Dirty by the transfers:** 219, 225, 302, 208, 310, 324 and 111.
