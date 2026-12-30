# WebWish QC2 – Allotment, restriction and Out of Order bug list with steps to reproduce (BDAR, tested 16/12/2026)

**Scope:** travel agent allotment, corporate allotment, Availability Management restrictions (Close for Arrival, Close for Departure, Only Stay Thru, Stay Close, Over/Under Booking, Length of Stay, Booking Days, all room types) and Out of Order rooms (permanent and temporary). Screenshots are in `BDAR_Allotment-Restrictions-OOO_2026-12-16_evidence/`.

**Common preconditions (all bugs):** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user CR01, property BDAR (DEMO HOTEL), business date 23/11/2026. Room type One Bedroom City (OBC, 40 rooms, 33 free in May 2027 and 38 free in June 2027).

- *Check availability:* eye/watch button on the right edge → Quick Links → **Availability**. Note the numbers before and after each step.
- *Agent allotment:* header search "agent main" → **Agent Maintenance** → search the agent → card ⋮ → **Open** → **Sections** → **Allotment**. Same for a corporate via **Corporate Maintenance**.
- *Allotment usage:* shopping-bag icon on the allotment line → table with Blocked / Released / Picked Up / Available per day.
- *New booking:* Guest Management → New Reservation → date range → (Booked Thru, if needed) → Next → "+" on One Bedroom City → Next → Last Name, Market Segment, Business Source → Confirm & Continue.
- *Booked Thru:* the "Booked Thru" dropdown on New Reservation → Agent (or Corporate) → choose the account. The checkbox next to it means "use the allotment".
- *Set a restriction:* header search "ava" → **Availability Management** → Filter: Year 2027, Room Type One Bedroom City → Apply → **Advance Selection** → date range → Apply → toolbar **Save** → Set Restrictions dialog → choose → **Save**.
- *Out of Order:* Housekeeping → **HouseKeeping Operations** → search the room → tick it → **Set Permanent Out of Order** (or **Set Temporary Out of Order**) → dates → tick the row in the dialog → **Save Selected Rooms**. To release: open the same dialog, tick the saved row → **Release Selected Rooms**.
- *Test accounts:* agent **TA Alloc Test 1202** (TAQ1202) and corporate **QA Corp Alloc 1216** (QAC1216), both test-only.

| Bug | Summary | Severity | Status |
|---|---|---|---|
| AL-01 | Editing an allotment can block far more rooms than the hotel has free | High | **New** |
| AL-02 | An agent and a corporate can both block the same free rooms | High | **New** |
| AL-03 | A booking that uses the allotment (box ticked) always fails with error 254 | High | Already known, still open (now also for corporate on BDAR) |
| AL-04 | A booking with the allotment box unticked is still counted on the allotment as "Picked Up −1" and stays after cancellation | High | **New** on BDAR (same pattern known on WEBMI) |
| RS-01 | A group block is allowed on a "closed for arrival" date, but its guests cannot be picked up | High | **New** |
| RS-02 | Availability Management save responses contain the database connection settings | High | Already known, still open |
| AL-05 | Allotment does not reduce availability | Medium | Already known, still open |
| AL-06 | Allotment "Blocked" field silently changes 1.5 to 15 and −3 to 3 | Medium | **New** |
| RS-03 | "Only Stay Thru" refuses a real stay-through booking, but allows the same stay as an extension | Medium | Already known, still open (inconsistency **New**) |
| RS-04 | Over Booking accepts 12345, giving 12,383 rooms | Medium | Already known, still open |
| RS-05 | Booking Days saves Min 5 / Max 2, which blocks every booking | Medium | Already known, still open |
| RS-06 | "Revise Availability" ticked with no type and no value silently removes the existing revision | Medium | Already known, still open |
| OO-01 | Out of Order for two rooms shows an error but saves one room anyway | Medium | Already known, still open |
| RS-07 | "Close for Departure" is accepted at "+" and refused only at Next | Low | Already known, still open |
| RS-08 | "Apply on all room types" takes about 95 seconds for one day | Low | Already known, still open |
| AL-07 | Reversed allotment dates show "Date Range is overlapping.!" | Low | **New** |
| AL-08 | After Range Split, the Usage window is empty for every allotment line | Low | **New** |
| AL-09 | Booking confirmation shows "Booked Thru ," without the agent or corporate name | Low | **New** |
| OO-02 | Releasing Temporary Out of Order sets the room to Dirty even if it was Inspected | Low | Already known on WEBMI, now also on BDAR |
| OO-03 | Past Out of Order date gives "Please fill the Date To for marked rooms" | Low | **New** |

**Fixed since the 07/12/2026 run:** Length of Stay values are now saved and enforced ("Min Length of stay must be 2.", "Max Length of stay must be 3."). Over Booking with an empty value now shows "Booking Level Cannot be 0" instead of a raw SQL error.

---

## High

### AL-01 Editing an allotment can block far more rooms than the hotel has free
- **Data:** agent TA Alloc Test 1202, OBC, 05/05/2027–08/05/2027. OBC has 33 free rooms on these dates.
1. Agent → Sections → Allotment → **+** → Date From 05/05/2027, Date To 08/05/2027, Room Type OBC, Blocked **34** → Save.
   → Correctly refused: "Allot block can only be the available value (633)".
2. Enter Blocked **3** → Save → success.
3. Pencil on the line → Blocked **36** → Update → "Details created/updated successfully."
4. Pencil → Blocked **70** → Update → success. Pencil → **103** → success. Pencil → **104** → success.
5. Pencil → Blocked **71** when the line holds 37 → refused 633.
- **Expected:** Update applies the same limit as Save: at most 33 rooms (free rooms).
- **Actual:** Update allows up to *free rooms + the line's current Blocked*. Repeating the edit raises it without end: 3 → 36 → 70 → 103 → 104 rooms on a 40-room type with 33 free. The same happens for a corporate (33 → 60 → 66).
- **Evidence:** `AL-01_agent-allotment-104-rooms.png`, `AL-01_corporate-allotment-66-rooms.png`

### AL-02 An agent and a corporate can both block the same free rooms
- **Data:** OBC 12/05/2027–14/05/2027, 33 rooms free.
1. Corporate QA Corp Alloc 1216 → Allotment → **+** → 12/05/2027–14/05/2027, OBC, Blocked **33** → Save → success.
2. Agent TA Alloc Test 1202 → Allotment → **+** → 12/05/2027–14/05/2027, OBC, Blocked **33** → Save.
- **Expected:** the second allotment is refused (633), because the first one already holds all 33 free rooms.
- **Actual:** saved. 66 rooms are promised to two accounts on a night with 33 free rooms. Availability still shows 33 free, so the rooms can also be sold to walk-in guests (see AL-05).

### AL-03 A booking that uses the allotment (box ticked) always fails with error 254
- **Data:** allotment of 3 rooms (agent) or 33 rooms (corporate) on OBC.
1. New Reservation → 05/05/2027 to 06/05/2027 → Booked Thru → Agent → **TA Alloc Test 1202** → tick the checkbox.
2. Next → "+" on One Bedroom City → Next → Last Name → Confirm & Continue → No on the letter question.
3. Repeat with Booked Thru → Corporate → **QA Corp Alloc 1216** (ticked), 12/05/2027 to 13/05/2027.
- **Expected:** the booking is saved and the allotment's Picked Up becomes 1.
- **Actual:** "Room Availability Failed. Status = |1 (254)" for both the agent and the corporate. No booking. Allotments cannot be used at all on BDAR.

### AL-04 A booking with the allotment box unticked is still counted on the allotment as "Picked Up −1"
- **Data:** agent allotment OBC 05/05/2027–08/05/2027, Blocked 3.
1. New Reservation → 05/05/2027 to 06/05/2027 → Booked Thru → Agent → TA Alloc Test 1202 → leave the checkbox **unticked**.
2. Book 1 OBC room (conf 10149691 in this run). Availability falls by 1 on 5 May (correct).
3. Agent → Allotment → Usage (shopping bag) on the line.
4. Cancel the reservation, then open Usage again.
- **Expected:** the allotment does not change (the box was not ticked).
- **Actual:**
  - Usage shows **Picked Up −1** on 5 May **and on 6 May (the departure day)**, Available 4 with Blocked 3 (and Available 6 with Blocked 5 on 6 May).
  - After the cancellation the −1 stays on both days.
- **Corporate, same result:** two unticked bookings for QA Corp Alloc 1216 on 12/05/2027–13/05/2027 (10149693, 10149694) left Picked Up −1 (not −2) on 12 and 13 May, Available 34 with Blocked 33, also after both were cancelled.
- **Control:** a booking with no Booked Thru does not touch the allotment.

### RS-01 A group block is allowed on a "closed for arrival" date, but its guests cannot be picked up
1. Set Close for Arrival (A) on OBC 01/06/2027–03/06/2027.
2. Group Management → New Group → Arrival 02/06/2027, Departure 04/06/2027, Rate WLKRO → No-Block → saved.
3. Group Block **+** → One Bedroom City, 2 rooms → Save → success. Availability falls by 2 on 2 and 3 June.
4. Block panel → **+ Rooming List** → **+** → Last Name → Ok → Save.
- **Expected:** consistent rules. Either the group/block is refused at step 2 or 3 because 2 June is closed for arrival, or the pick-up is allowed.
- **Actual:** steps 2 and 3 succeed, step 4 fails with "This date is closed for Arrival. (7133)". The hotel holds 2 rooms that no guest can ever use.
- **Evidence:** `RS-01_group-pickup-7133.png`

### RS-02 Availability Management save responses contain the database connection settings
1. Open the browser developer tools (Network).
2. Save any restriction in Availability Management (for example Remove Restriction on OBC 29/06/2027–30/06/2027).
3. Look at the response of `Update_RoomTypeAvailability`.
- **Expected:** only a success message.
- **Actual:** the response contains `data.sharedSettings` with 15 fields, including the database password. Anyone with a login can read the database credentials. (The values were not copied into this report.)

## Medium

### AL-05 Allotment does not reduce availability
1. Check OBC availability on 12/05/2027 (33).
2. Add an agent allotment of 33 OBC rooms on 12/05/2027–14/05/2027.
3. Check availability again.
- **Expected:** free rooms fall to 0, so the allotted rooms are not sold to anyone else.
- **Actual:** availability stays at 33, and a normal booking on those dates still goes through. Only the API field `avlWithTE` changes.

### AL-06 Allotment "Blocked" field silently changes 1.5 to 15 and −3 to 3
1. Allotment → **+** → 22/05/2027–23/05/2027, OBC, type **1.5** in Blocked → Save.
2. Allotment → **+** → 20/05/2027–21/05/2027, OBC, type **-3** in Blocked → Save.
- **Expected:** a message that the value must be a whole number above zero.
- **Actual:** the field drops the "." and "-" while typing and saves **15** and **3** rooms, with "Details created/updated successfully."

### RS-03 "Only Stay Thru" refuses a real stay-through booking, but allows the same stay as an extension
1. Set Only Stay Thru (B) on OBC 15/06/2027–17/06/2027.
2. New Reservation 14/06/2027 to 18/06/2027 (arrives before, leaves after the restricted days) → "+" on One Bedroom City.
3. Book OBC 08/06/2027 to 11/06/2027 (conf 10149698), then Edit stay → Departure **19/06/2027** → Update.
- **Expected:** both are allowed, because the guest only stays through the restricted days.
- **Actual:** step 2 is refused with "Only stay thru." (behaves like Stay Close), but step 3 is accepted. The same rule gives two different answers.
- **Correctly refused:** arrival on 15 June ("This date is closed for Arrival.") and departure on 16 June ("Only stay thru.").

### RS-04 Over Booking accepts 12345, giving 12,383 rooms
1. Set Restrictions on OBC 29/06/2027–30/06/2027 → tick Revise Availability → Type Over Booking → Revise Availability By **12345** → Save.
2. Check availability.
- **Expected:** the field allows only 2 digits (its maxlength is 2) or a sensible maximum.
- **Actual:** saved. OBC shows **12,383** free rooms on 29 and 30 June.

### RS-05 Booking Days saves Min 5 / Max 2, which blocks every booking
1. Set Restrictions on OBC 29/06/2027–30/06/2027 → tick Set Booking Days → Min Booking Days **5**, Max Booking Days **2** → Save.
2. Book OBC 29/06/2027 to 01/07/2027.
- **Expected:** "Min cannot be greater than Max", as Length of Stay does (Min 4 / Max 2 is blocked there).
- **Actual:** saved. Every booking is now refused at Next with "Bookings can be made up to 2 days prior to the Arrival Date. (870)", and no booking can meet both Min 5 and Max 2.

### RS-06 "Revise Availability" ticked with no type and no value silently removes the existing revision
1. OBC 29/06/2027–30/06/2027 has Over Booking 12345 (from RS-04).
2. Open Set Restrictions for the same dates → Revise Availability stays ticked → clear Type → clear the value → Save.
- **Expected:** "Please select Type and enter a value", or a clear "Reset?" question.
- **Actual:** "Details created/updated successfully." and the revision is removed (−12,345 rooms) without warning.

### OO-01 Out of Order for two rooms shows an error but saves one room anyway
1. Set Under Booking 37 on OBC 29/06/2027–30/06/2027, which leaves 1 free room.
2. HouseKeeping Operations → tick rooms **638** and **642** → Set Permanent Out of Order → both rows 29/06/2027 to 01/07/2027 → tick both rows → Save Selected Rooms.
- **Expected:** all or nothing, or a message that names the room that was saved and the room that failed.
- **Actual:** "Cannot Make New Room Block. (885)" and the dialog stays open, but room **638 is saved** as Out of Order (availability −1 on 29 and 30 June). 642 is not. The user cannot tell that anything was saved.

## Low

### RS-07 "Close for Departure" is accepted at "+" and refused only at Next
1. Set Close for Departure (D) on OBC 08/06/2027–10/06/2027.
2. New Reservation 07/06/2027 to 09/06/2027 → "+" on One Bedroom City (accepted, counter 1) → Next.
- **Expected:** refused at "+", as Close for Arrival and Stay Close are.
- **Actual:** refused only at Next with "This date is closed for Departure. (7134)".

### RS-08 "Apply on all room types" takes about 95 seconds for one day
1. Set Restrictions for 28/06/2027 → Close for Arrival → tick "Apply above restrictions on all room types" → Save.
- **Actual:** the loader runs about 95 seconds for one day and 14 room types. The result is correct (all 14 types closed), and Remove on all types works the same way.

### AL-07 Reversed allotment dates show "Date Range is overlapping.!"
1. Allotment → **+** → Date From **27/05/2027**, Date To **26/05/2027** (no other line near these dates) → OBC → Blocked 3 → Save.
- **Expected:** "Date To must be after Date From."
- **Actual:** "Date Range is overlapping.!"

### AL-08 After Range Split, the Usage window is empty for every allotment line
1. Allotment line 05/05/2027–08/05/2027 → scissors icon (Range Split) → 06/05/2027 to 07/05/2027 → Save. The line splits correctly into 05/05, 06–07/05 and 08/05.
2. Click the shopping-bag icon (Usage) on any line.
- **Expected:** the daily usage table.
- **Actual:** only the column headers, with no rows, for every line (also lines that were not split), until the agent is closed and reopened.

### AL-09 Booking confirmation shows "Booked Thru ," without the agent or corporate name
1. Book OBC with Booked Thru → Agent → TA Alloc Test 1202, or Corporate → QA Corp Alloc 1216 (box unticked).
2. Look at the green confirmation panel.
- **Actual:** "Booked Thru ," with an empty name. Opening the corporate booking (10149693) shows "Booked Thru QA Corp Alloc 1216," so the name is stored. Only the confirmation panel is wrong.

### OO-02 Releasing Temporary Out of Order sets the room to Dirty even if it was Inspected
1. HouseKeeping Operations → room **642** (Inspected, Vacant) → Set Temporary Out of Order → Till Date 25/11/2026, Till Time 12:00 → tick → Save Selected Rooms.
2. Open the same dialog → tick → Release Selected Rooms.
- **Expected:** the room goes back to Inspected.
- **Actual:** the room is **DI** (Dirty). It had to be marked Inspected again by hand.

### OO-03 Past Out of Order date gives "Please fill the Date To for marked rooms"
1. Tick room 638 → Set Permanent Out of Order → type Date From 01/11/2026 and Date To 03/11/2026 (before the business date) → tick → Save Selected Rooms.
- **Expected:** "Date cannot be before the business date."
- **Actual:** the typed dates disappear and the message is "Please fill the Date To for marked rooms".

---

## Coverage

### Agent and corporate allotment

| Scenario | Result |
|---|---|
| Add 10 rooms; availability (`avlWithTE`) per day | Pass (but grid unchanged: AL-05) |
| Add with overlapping dates | Pass (refused "Date Range is overlapping.!") |
| Add with reversed dates | **AL-07** |
| Add with a past date / without room type / Blocked 0 | Pass (refused) |
| Add with −3, 1.5 | **Fail – AL-06** |
| Add with 34 (above 33 free) | Pass (refused 633) |
| Edit Blocked up and down, edit above free | **Fail – AL-01** |
| Exceptions (Thursday 5); exception of 50 | Pass; 50 refused 633 |
| Auto Release (1 room, 2 days before) | Pass (saved) |
| Range Split | Pass; Usage display **AL-08** |
| Usage after bookings | **AL-04** |
| Delete a clean line; delete a line with Picked Up −1 | Pass |
| Agent + corporate on the same rooms | **Fail – AL-02** |
| Booking with the allotment box ticked (agent, corporate) | **Fail – AL-03** |
| Booking with the box unticked (agent, corporate), then cancel | Booking pass; allotment **AL-04**; confirmation **AL-09** |
| Normal booking during an allotment | Pass (allotment unchanged) |

### Availability Management restrictions

| Scenario | Result |
|---|---|
| Close for Arrival: booking arriving on the closed day | Pass (refused at "+") |
| Close for Arrival: stay through it; leave on it; extend through it | Pass (allowed) |
| Close for Arrival: move an existing arrival onto it | Pass (7133) |
| Close for Arrival: waitlist arriving on it | Pass (refused at "+") |
| Close for Arrival: group and group block arriving on it | **Fail – RS-01** |
| Close for Departure: leave on it | Pass (refused), only at Next **RS-07** |
| Close for Departure: arrive on it; stay through it | Pass (allowed) |
| Close for Departure: extend or shorten an existing stay onto it | Pass (7134) |
| Only Stay Thru: arrive on it, leave on it | Pass (refused) |
| Only Stay Thru: true stay through (new booking / extension) | **Fail – RS-03** |
| Stay Close: any night inside; leave on its first day | Pass (refused; allowed) |
| Stay Close: extend an existing stay into it | Pass (779) |
| Remove Restriction | Pass |
| Over Booking 5, Under Booking 38 (= free), Under 39 | Pass (exact; 39 refused 2761) |
| Booking when Under Booking leaves 0 | Pass (refused "Room not available.") |
| Over Booking empty | Pass (now "Booking Level Cannot be 0") |
| Over Booking 12345 | **Fail – RS-04** |
| Revise ticked, no type, no value | **Fail – RS-06** |
| Length of Stay Min 2 / Max 3: 1 night, 2 nights, 4 nights | Pass (fixed since 07/12) |
| Length of Stay Min 4 / Max 2 | Pass (blocked) |
| Booking Days Min 5 / Max 2 | **Fail – RS-05**; booking refused 870 |
| Apply on all room types (set and remove) | Pass; speed **RS-08** |
| Save response content | **Fail – RS-02** |

### Out of Order

| Scenario | Result |
|---|---|
| Permanent OOO 1 room, 01/06–04/06/2027 | Pass (−1 on 1, 2, 3 June; To is exclusive) |
| Overlapping second period on the same room | Pass (refused with clear dates) |
| To before From | Pass (refused) |
| Past dates | Refused; message **OO-03** |
| Two rooms when only 1 free | **Fail – OO-01** |
| OOO takes the last free room, then a booking | Pass (booking refused) |
| Release (single room, partially saved room) | Pass (availability restored) |
| Temporary OOO set and release | Pass; availability unchanged (tempOOOcount only); HK status **OO-02** |

### Not covered in this run

- **Night audit effects** (automatic allotment release by Auto Release, Temporary OOO ending): would close the business date for all testers.
- **Rate-code level restrictions:** tested on 07/12/2026 (loader 53–65 s); not repeated.
- **Out of Order on a room assigned to a stay (202) and extending a stay into OOO (775):** passed on 02/12/2026; not repeated, because it needs a room assigned to a future stay.
- **Allotment with two different room types and Auto Release taking effect:** the release only happens in night audit.
- **Channel allocation:** not requested.

## Test data left on BDAR

- All allotment lines on TA Alloc Test 1202 and QA Corp Alloc 1216 are deleted; `avlWithTE` is 0 for all of May 2027.
- New test corporate **QA Corp Alloc 1216** (Id QAC1216, Address "QA availability test - do not use") stays in Corporate Maintenance; please deactivate it if it is not wanted.
- All restrictions set in this run are removed: every room type is back to "no restriction" for May–June 2027 (checked through the API).
- All Out of Order periods are released; room 642 was set back to Inspected.
- All test reservations are cancelled: 10149691, 10149692, 10149693, 10149694, 10149695, 10149696, 10149698, 10149699. Group RSQG (201167270602) has no block and is cancelled.
- Availability for June 2027 and 1–28 May 2027 is back to its starting values. On 29–31 May the numbers differ from this morning because of other users' OBC/TBC reservations ending on those days, not because of this test.
