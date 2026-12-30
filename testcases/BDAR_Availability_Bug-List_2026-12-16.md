# WebWish QC2 – Availability bug list with steps to reproduce (BDAR, tested 15–16/12/2026)

**Scope:** availability on the Guest Management and Group Management paths. Screenshots are in `BDAR_Availability_2026-12-16_evidence/`.

**Common preconditions (all bugs):** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user CR01, property BDAR (DEMO HOTEL), business date 23/11/2026. Test dates are in May 2027 unless stated.

- *Check availability:* eye/watch button on the right edge → Quick Links → **Availability**. Note the numbers before and after each step.
- *New booking:* Guest Management → New Reservation → date range → Next → "+" on the room type → Next → Last Name, Market Segment, Business Source → Confirm & Continue.
- *Open a reservation:* Guest Management → remove the "Quick Search: Expected Arrival (Today)" chip → **All** → search the confirmation or guest id → **Open**.
- *Edit a stay:* pencil next to "Stay #1" → change → **Update** → Yes on "The new agreed rate is zero…".
- *New group:* Group Management → New Group → name, dates, Rate WLKRO, Market Segment, Business Source, Domicile → **No-Block**. Add rooms with Group Block **+** → room type, No of rooms → Generate dates → Save.
- *Add a member:* block panel → **+ Rooming List** → **+** → Last Name → Ok → Save.

| Bug | Summary | Severity | Status |
|---|---|---|---|
| BUG-01 | Copy Group books the rooms on the source dates, not on the new dates | High | Already known, still open |
| BUG-02 | A stay cannot be moved to free dates when a night in between is sold out | High | **New** |
| BUG-03 | Extending a group member outside the group dates keeps the extra night blocked forever | High | Already known, still open |
| BUG-04 | Changing a member's room type and back leaves a room blocked with no guest | High | Already known, still open |
| BUG-05 | Upgrading an in-house group member uses two rooms for one guest | High | Already known, still open |
| BUG-06 | Member room type change takes extra rooms although the block has free ones | High | Already known, still open |
| BUG-07 | Cancelling a guest who was linked to a group does not return the room | Medium | **New** (confirm intended rule) |
| BUG-08 | Sharer cannot be added to a group guest when the block is fully picked up | Medium | Already known, still open |
| BUG-09 | A waitlisted reservation cannot be cancelled | Medium | Already known, still open |
| BUG-10 | Availability shows 12,441 rooms for a 102-room type | Medium | Already known, still open |
| BUG-11 | Checked-out group still shows blocked rooms and future charges | Medium | Already known, still open |
| BUG-12 | Group block and group date errors are unclear or technical | Low | Already known, still open |
| BUG-13 | "Upto N person(s) per room" shows the room count | Low | Already known, still open |
| BUG-14 | Cancelled Hold still shows "Hold till…" | Low | Already known, still open |
| BUG-15 | Typed Arrival later than the current Departure is erased | Low | Already known, still open |
| BUG-16 | Room counter stops at the limit with no message | Low | Already known, still open |

---

## High

### BUG-01 Copy Group books the rooms on the source dates, not on the new dates
- **Data:** group 201161270510 (AVQG77906), 10–13/05/2027. Block per night: Deluxe Marina King 1, Deluxe Sea King 2 / 5 / 2, Deluxe Sea Twin 2.
1. Group Management → open the group → More → **Copy Group**.
2. Click **+** → Name AVQCOPY1, Arrival 24/05/2027, Departure 27/05/2027 → Ok.
3. Click **Save** → "Details created/updated successfully."
4. Check availability for 10–12 May and 24–26 May, then search "AVQ" in Group Management.
- **Expected:** one new group on 24–27 May with the same block. Availability falls on 24–26 May only.
- **Actual:**
  - Availability fell by 6 rooms per night on **10–12 May** and did not change on 24–26 May.
  - Two groups were created: a duplicate of the source on the source dates (201163270510, block 2 / 2 / 2 on every type, which does not match the source) and AVQCOPY1 (201164270524) with status NB and **no block**.
- **Cause seen in the request:** `CopyGroupDetails` sends the source group's own row together with the new one.
- **Evidence:** `BUG-01_duplicate-group-in-list.png`

### BUG-02 A stay cannot be moved to free dates when a night in between is sold out
- **Data:** conf 10149666. Al Bahar Suite has only 1 room, which makes it easy to sell out.
1. Book Al Bahar Suite 15–17/05/2027 (conf 10149672). It is now sold out on 15 and 16 May.
2. Book a second reservation in Al Bahar Suite for 10–12/05/2027.
3. Check availability: 22 and 23 May show 1 room free.
4. Open the second reservation → Edit stay → Departure 24/05/2027, then Arrival 22/05/2027 → Update → Yes.
- **Expected:** the stay moves to 22–24 May, because those nights are free.
- **Actual:** "Room not available. (7629)". The stay is not moved.
- **Reproduced 3 of 3:** 5–6 → 22–24 May, 10–12 → 22–24 May, 10–12 → 17–18 May.
- **Control:** moving 5 May → 10–12 May, with no sold-out night in between, works.
- **Likely cause:** the check covers every night from the old arrival to the new departure instead of only the new nights.

### BUG-03 Extending a group member outside the group dates keeps the extra night blocked forever
- **Data:** group 201161270510, 10–13/05/2027, member 107505270510 in Deluxe Sea King.
1. Open the member → Edit stay → Departure 14/05/2027 → Update. Deluxe Sea King on 13 May drops by 1 (correct).
2. Edit the stay again → Departure back to 13/05/2027 → Update.
3. Check availability for 13 May.
- **Expected:** 13 May goes back up by 1.
- **Actual:** 13 May stays 1 lower, with no guest in it. The group block panel has no 13 May row; the night appears only in Block Summary.
- **Also happens when:** the member arrives earlier than the group (Arrival 09/05 and back to 10/05 leaves 9 May blocked), and for an in-house member (group 201165261123, 25/11/2026).
- **Workaround:** the rooms came back only after the group's own dates were changed, or after group check-out.

### BUG-04 Changing a member's room type and back leaves a room blocked with no guest
- **Data:** same group and member as BUG-03. The group has no Deluxe Marina King block.
1. Open the member → Edit stay → Room Type **Deluxe Marina King** → Update.
2. Edit the stay again → Room Type back to **Deluxe Sea King** → Update.
3. Check availability for 10–12 May and open the group.
- **Expected:** Deluxe Marina King returns to its original number, and the group has no block for it.
- **Actual:** Deluxe Marina King stays 1 lower on all three nights. The group now has a Deluxe Marina King block, 1 room per night, Picked Up 0.
- **Evidence:** `BUG-04_marina-king-block-with-no-guest.png`

### BUG-05 Upgrading an in-house group member uses two rooms for one guest
- **Data:** group 201165261123, 23–25/11/2026, Deluxe Sea King block 2, member 107509261123 in room 319.
1. Group → More → Checkin Group. Open the member, set Domicile, then check in.
2. Member → More → **Room Transfer** → Free Upgrade → Deluxe Marina King → Next → pick a vacant room (116) → Next → reason → Transfer Room.
3. Check availability for 23 and 24 November.
- **Expected:** Deluxe Marina King −1 and Deluxe Sea King +1; total unchanged.
- **Actual:** Deluxe Marina King −1, Deluxe Sea King **unchanged**, Total Available −1. The group holds 3 rooms instead of 2. Cancelling the member afterwards released nothing.
- **Control:** the same upgrade for a guest who is not in a group is correct (conf 10149682).

### BUG-06 Member room type change takes extra rooms although the block has free ones
- **Data:** group 201166270517, 17–20/05/2027. Deluxe Sea King block 2 / 1 / 2 with 1 picked up, so only 18 May is full. Deluxe Sea Twin block 1 with 1 picked up (member QC AVQT).
1. Open member AVQT → Edit stay → Room Type **Deluxe Sea King** → Update.
2. Check availability for 17–19 May and open the group.
- **Expected:** the free block rooms are used on 17 and 19 May. Only 18 May needs an extra room, or the change is refused.
- **Actual:** the Deluxe Sea King block became 3 / 2 / 3 and availability fell by 1 on **all three** nights. The Deluxe Sea Twin block also keeps its now empty room.

---

## Medium

### BUG-07 Cancelling a guest who was linked to a group does not return the room
- **Data:** group 201166270517 (17–20/05/2027), individual reservation 10149666, Deluxe Sea King, same dates.
1. Open the individual reservation → More → **Link Group** → All → Search → select the group. The block grows by 1 (correct so far).
2. Open the same reservation → **Cancel** → reason and remarks → Ok.
3. Check availability for 17–19 May.
- **Expected:** the room the guest brought into the group becomes available again.
- **Actual:** availability does not change; the group keeps the extra room with no guest. With BUG-06, the group ended up holding 4 / 3 / 4 Deluxe Sea Kings and no members, although only 2 / 1 / 2 were ever blocked.
- **To confirm with the product owner:** returning a cancelled member's room to the block is correct for rooms the group blocked itself. The question is whether it should apply to a linked guest's own room.

### BUG-08 Sharer cannot be added to a group guest when the block is fully picked up
- **Data:** group 201166270517, Deluxe Sea Twin block 1 / picked up 1, member QC AVQT.
1. Open the member → Sections → Sharers → **+**.
2. Enter the sharer with the same dates → Save.
- **Expected:** the sharer is saved. A sharer uses the same room and needs no extra inventory.
- **Actual:** "Group Block not available (7005)".

### BUG-09 A waitlisted reservation cannot be cancelled
- **Data:** conf 10149671 and 10149679.
1. New booking → status **Waitlist** → Waitlist & Continue.
2. Open the reservation and look for Cancel on the page and under More.
- **Expected:** a Cancel option.
- **Actual:** there is no Cancel button, and More shows only Copy Details, Link Group and View Cashiering. The only way out is to confirm it first, which fails when the room type is sold out.

### BUG-10 Availability shows 12,441 rooms for a 102-room type
- **Data:** Deluxe Sea King, 01–09/01/2027. Saved overbooking limits: 999 (1–3 January) and 12345 (4–9 January).
1. New Reservation → 04/01/2027 to 05/01/2027 → Next → look at Deluxe Sea King. Or open the Availability grid for January 2027.
- **Expected:** an overbooking limit is restricted to a sensible value, and overbooking rooms are shown separately from real rooms.
- **Actual:** "12441 Rooms" and "Upto 12441 person(s) per room" for a type with 102 rooms. Total Available for the hotel is above 12,600.
- **Note:** these limits look like leftover test data. They should also be removed from BDAR, because they distort every January 2027 availability check.
- **Evidence:** `BUG-10_12441-rooms.png`

### BUG-11 Checked-out group still shows blocked rooms and future charges
- **Data:** group 201165261123, no members left in it.
1. Open the in-house group → More → **Process Checkout** → Yes → "Group Checked Out."
2. Look at Group Block, Block Summary and Bill Summary.
- **Expected:** blocked rooms 0 and no future postings.
- **Actual:** availability is released correctly, but the group still shows Deluxe Marina King 1 and Deluxe Sea King 2 per night, plus 25/11 outside its dates. Bill Summary shows Future Postings of **4,207.13**.
- **Evidence:** `BUG-11_checked-out-group-still-blocked.png`

---

## Low

### BUG-12 Group block and group date errors are unclear or technical
In every case below the change is correctly refused and availability does not move. Only the message is wrong.

| Action | Message shown | Should say |
|---|---|---|
| Block rooms = −2 | "Group Block update Failed (7092)" | Rooms cannot be negative |
| Block rooms = 1.5 | "One or more validation errors occurred." | Enter a whole number |
| Block rooms below the picked-up count | "Group Block update Failed (7092)" | N rooms are already picked up |
| Group departure moved into a member's stay | "Date cannot be greater than or equal to departure date. (7668)" | A member stays until {date} |
| Group arrival moved after a member's arrival | "…unknown problem… Status = (7669)" | A member arrives on {date} |

### BUG-13 "Upto N person(s) per room" shows the room count
1. New Reservation → any date → Next → read the text under a room type.
- **Expected:** the maximum number of guests per room.
- **Actual:** it shows the available rooms: "Upto 90 person(s) per room" for Deluxe Marina King, and "Upto 0 person(s) per room" when sold out.
- **Evidence:** `BUG-13_upto-0-persons.png`

### BUG-14 Cancelled Hold still shows "Hold till…"
- **Data:** conf 10149670.
1. New booking → status **Hold** → release date 10/05/2027 → save. Open it → **Cancel** → Ok.
- **Expected:** badge CANCELLED, as for a confirmed booking.
- **Actual:** the badge still reads "Hold till 10/05/2027". The rooms are released correctly.

### BUG-15 Typed Arrival later than the current Departure is erased
1. Open a reservation for 05–06/05/2027 → Edit stay.
2. Type Arrival 22/05/2027 + Enter, then Departure 24/05/2027 + Enter → Update.
- **Expected:** both dates are accepted, or a message explains the order.
- **Actual:** Arrival is emptied without a message, and Update then says "Please Fill All *Mandatory Fields..!". It works only if Departure is changed first.

### BUG-16 Room counter stops at the limit with no message
1. New Reservation → 18–19/05/2027 → click **+** six times on Premium King (4 available).
- **Expected:** a message such as "Only 4 rooms available".
- **Actual:** the counter stays at 4 with no message. No overbooking happens.

---

## Coverage

Availability was compared before and after each action for all 14 room types.

### Guest Management

| Scenario | Result |
|---|---|
| Availability grid against the server values, 14 room types × 31 days; Booking Calendar totals against the grid | Pass |
| Create: 1 night, several nights, 3 rooms, 8 rooms, mixed room types, day use, across month end | Pass |
| Create: last room, sold-out type, more rooms than available | Pass (no overbooking; BUG-16) |
| Hold: create, extend, cancel | Pass (BUG-14) |
| Waitlist: create, extend, confirm, confirm when sold out, confirm after a room is freed | Pass (BUG-09) |
| Extend, shorten, earlier arrival, later arrival, day use, room type change | Pass |
| Move or extend into sold-out nights | Pass (refused) |
| Move the whole stay to other dates | **Fail – BUG-02** |
| Cancel: confirmed, day use, one stay of a multi-room booking | Pass |
| Recreate, Copy Details, copy as waitlist, copy when sold out | Pass |
| Sharer: add, stay longer than the main guest, cancel main guest, cancel sharer | Pass |
| In-house: check-in, extend, shorten, room move, free upgrade, cancel check-in, cancel | Pass |
| Early check-out (3 nights, left on day 1) | Pass |
| Booking by dragging on the Booking Calendar, then cancel | Pass |

### Group Management

| Scenario | Result |
|---|---|
| Group without block; block for one and two room types | Pass |
| Block: raise, lower, change one night, set to the exact maximum | Pass |
| Block: one above the maximum, 200 rooms, negative, decimal, below picked up | Pass (refused; BUG-12) |
| Rooming list pick-up; member shortened and extended inside the group dates | Pass |
| Member outside the group dates | **Fail – BUG-03** |
| Member room type change | **Fail – BUG-04, BUG-06** |
| Group dates: extend, shorten, cut into a member's stay | Pass (BUG-12) |
| Group takes all rooms of a type, then an individual booking is tried | Pass (refused) |
| Group block on nights sold out to individual guests | Pass (refused) |
| Day-use group; business-date group; group check-in | Pass |
| Cancel member; delink member and cancel | Pass |
| Link an individual guest, then cancel | **BUG-07** |
| Sharer on a fully picked-up block | **Fail – BUG-08** |
| In-house member: extend past the group, free upgrade | **Fail – BUG-03, BUG-05** |
| Copy Group | **Fail – BUG-01** |
| Auto Release, delete block, cancel group with and without a block | Pass |
| Group check-out | Availability pass; display **BUG-11** |

### Not covered in this run

- **Two users at the same time** (last-room race, two users editing one block): needs a second login. Last tested on BDAR in December 2026.
- **Two room transfers in a row without Refresh:** not repeated because it leaves a room wrongly occupied. Open as of 02/12/2026.
- **Night audit effects** (automatic release on "Release Block On", no-show): would close the business date for all testers.
- **Rooming list Excel import:** last tested on 09/12/2026.
- **Walk-in, paid upgrade, out of order rooms, agent/corporate allotment and Availability Management restrictions:** not repeated here.

## Test data left on BDAR

- All test reservations and groups are cancelled or checked out, and May 2027 availability is back to its starting values.
- Checked out, so they stay in the system: reservation 10149690 (777.66 settled in cash) and group 201165261123.
- Rooms **309, 317, 319 and 517** were left vacant and **Dirty** by the test guests. Please have them set to clean if needed.
