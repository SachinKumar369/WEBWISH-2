# WebWish QC2 – FIT / In-house / Cashiering bugs: steps to reproduce (BDAR, tested 26/12/2026)

## Setup

- **URL:** `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`
- **User:** CR01 (shown as "Cristina Mishra"). It lands on property **BDAR – DEMO HOTEL**.
- **Business date at test time:** 24/11/2026, later 25/11/2026. Below, **BD** = the business date shown at the bottom of the screen ("Business Date: …"). **BD+1** = the day after.
- **Room type:** Classic Pool King. **Rate code:** WLKRO (default, 250.00 for 1 adult).

## Basic procedures used in the steps

**P1 – Create a booking**
1. Top search box → type `guest mana` → click **Guest Management**.
2. Click **New Reservation**.
3. In the date box type `<arrival> to <departure>` (e.g. `08/12/2026 to 11/12/2026`) and press Enter → **Next**.
4. In the room grid click **+** on the **Classic Pool King** row → **Next**. The **Quick Reservation** panel opens on the right.
5. Status buttons at the top: **Confirm** (default) / Waitlist / Hold / Walkin.
6. **Last Name**: type the name, press Tab. An "Advance Search" window opens → click **Close**.
7. **Domicile Code**: India. **Market Segment**: any (e.g. AIRLINE GROUPS). **Business Source**: any (e.g. AGODA).
8. Click **Confirm & Continue** (or "Waitlist & Continue" / "Walkin & Continue") → "Do you want to send the confirmation letter on save?" → **No**.
9. Note the confirmation number in "Guest Details <number>" → **Back**.

**P2 – Open a booking**
1. Guest Management → click the **x** on the filter chip "Quick Search : Expected Arrival (Today)".
2. Click the status legend: **All**, **Confirmed**, **Inhouse**, **Waitlisted** or **Cancelled**.
3. Search box above the grid: type the confirmation number → Enter.
4. Click the **Open** icon on the row. For a room with sharers, each guest has his own row: open the row of the guest you need.

**P3 – Check in a booking arriving today**
1. P2 → open the booking → **Checkin** → **Next** → **Assign Room** → click a room marked **IN VA** → **Checkin** → "Encoder No. is not set… proceed?" **Yes** → "Guest(s) checked in successfully".

**P4 – Open Cashiering**
1. P2 → open the guest → **View Cashiering** → "Validate Password": login password → **Ok**.
2. The **⋮** menu at the top right of Cashiering holds Add Charge, Collect Payment, Process Checkout, Settlement, Special Settlement, Post Refund, Post Retention.
3. To act on a posting: click **View all transactions** under the folio → tick the posting's checkbox → bottom bar **Transfer / Void / Split / Payment Refund**.

**P5 – Add a sharer**
1. P2 → open the guest → **Sections** → **Sharers** → **⊕** (plus icon).
2. Last Name, both **Time*** fields (e.g. 12:00), Domicile Code, Pay By (e.g. CASH) → **Save**.
3. To check the sharer in: tick the sharer's row → **Checkin** → Yes.
4. To split rates: double-click a **Guest Rate** cell → type the amount → Tab → **Save**. The refresh icon reloads the list.

**Editors on the reservation page:** the pencil on **Guest Details** = guest editor; the pencil on **Stay #1** = stay editor (save with **Update**).

---

## Bug list

| # | Bug | Severity |
|---|---|---|
| FIC-01 | Adding an adult offers System Rate -500 and saves a negative agreed rate | Critical |
| FIC-02 | Room Move sets the guest rate to 0, and the night audit posts no room charge | Critical |
| FIC-03 | Stay update on a sharer of a future booking fails with a raw SQL error | High |
| FIC-04 | Main guest's room-type change doesn't move the sharer; cancelling the sharer sets the main guest's rate to -500 | High |
| FIC-05 | Sharer rate split on a future booking says "success" but isn't saved | High |
| FIC-06 | Paid Upgrade changes only the header rate, not the nights or the bill | High |
| FIC-07 | Sharer room transfer accepts wrong rate totals and lists the moving guest in an empty room | High |
| FIC-08 | Full advance can be transferred after a partial refund | High |
| FIC-09 | Split by Amount splits the wrong amount | High |
| FIC-10 | Cancel does nothing on a waitlisted booking | High |
| FIC-11 | Daily service skips the last date; one-time service isn't projected | Medium |
| FIC-12 | Shared in-house room: rate-code change fails; new agreed rate applies to night 1 only | Medium |
| FIC-13 | Confirmed sharer in an in-house room: rate split refused | Medium |
| FIC-14 | Bill Routing: no charge code, account list not filtered, All Charges saves without account, template overwrites silently, guest search hidden | Medium |
| FIC-15 | Arrival / Departure Details cut to 6 characters | Medium |
| FIC-16 | Guest email can't be entered, so emailing letters always fails; no Pre-Arrival / Departure letter | Medium |
| FIC-17 | Linking a profile clears Guest Class | Medium |
| FIC-18 | Check-in fails for missing Domicile; room picker lists occupied rooms | Medium |
| FIC-19 | Cancelled guest: Check In offered but impossible | Medium |
| FIC-20 | In-house guest: pax can't be added or changed | Medium |
| FIC-21 | Copy Details keeps source profile, says "hold", doesn't copy ticked sections | Medium |
| FIC-22 | Check out all sharers sets the second sharer's guest rate to 0.00 | Medium |
| FIC-23 | Sharer on an in-house room: past default arrival, later departure accepted, check-in fails 832 | Medium |
| FIC-24 | Late check-out charge offered as 0.00 for a sharer | Medium |
| FIC-25 | Cancel with deposit: no retain / refund choice | Low |
| FIC-26 | ReCheckin without confirmation; checked-out guest offers checkout actions | Low |
| FIC-27 | ReCheckin moves Departure but not Expected Departure | Low |
| FIC-28 | Bill Summary shows the old room type after an upgrade | Low |
| FIC-29 | Guest message cut to 40 characters | Low |
| FIC-30 | Sharer arrival time 4 hours off | Low |
| FIC-31 | Copy panel: picking Arrival first clears it | Low |
| FIC-32 | Intermittent raw validation error in Quick Reservation | Low |
| FIC-33 | Rate plan column header switches name | Low |

---

## Critical

### FIC-01 Adding an adult offers System Rate -500 and saves a negative agreed rate
1. P1: future booking `08/12/2026 to 11/12/2026`, Last Name TESTPAX, 1 adult → note the number.
2. P2: open it → stay editor (pencil on Stay #1).
3. Click **Rooms & No. of Guest** → in the drop-down click **+** next to **Adults** (now 2 adults).
4. Message: "System Rate has been changed to -500. Do you want to modify the agreed rate.?" → click **Yes**.
5. Look at **Agreed Rate** → click **Update**.
6. Click the **View Rate Plan** icon on the stay card.
- **Actual:** Agreed Rate -500.00 is saved; View Rate Plan shows System Rate -500.00 on every night; Bill Summary 0.00.
- **Expected:** a positive 2-adult rate; a negative agreed rate is never accepted.
- Also: on this booking, More → Copy Details → stay editor → change any date → the same -500 message appears.

### FIC-02 Room Move sets the guest rate to 0, and the night audit posts no room charge
1. P1: booking `BD to BD+2`, Last Name TESTMOVE. P3: check in (e.g. room 118).
2. Note **Due Amount** in Bill Summary (500.00 + taxes for 2 nights).
3. Click **Transfer Room** → select **Room Move** → **Next** → click a vacant room of the same type (e.g. 122) → **Next** → type a Transfer Reason → **Transfer Room** → "Do you want to make the room Dirty?" **Yes** → "Room Transfer Successful".
4. Look at Bill Summary and at the guest's row in Guest Management (column Guest Rate).
5. After the next night audit: P4 → **View all transactions**.
- **Actual:** Due Amount drops by one night's rate (250); Guest Rate 0.00; after the night audit the folio has **no ROOM CHARGES** posting for that night.
- **Expected:** the guest rate stays 250.00 and the room charge is posted.

---

## High

### FIC-03 Stay update on a sharer of a future booking fails with a raw SQL error
1. P1: future booking `08/12/2026 to 12/12/2026`, Last Name TESTMAIN.
2. P5: add sharer SHARERONE → Save.
3. P2: open **SHARERONE's** row → stay editor.
4. Change **Agreed Rate** to 300 (or change Room Type, or Rate Code, or change nothing) → **Update**.
- **Actual:** "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls'. Cannot insert duplicate key in object 'WISH.account_forecast_if_dtls'… (500)". Nothing saved.
- **Expected:** the change is saved, or a readable message.

### FIC-04 Main guest's room-type change doesn't move the sharer; cancelling the sharer sets the main guest's rate to -500
1. P1: future booking `08/12/2026 to 12/12/2026`, Last Name TESTMAIN2, then stay editor → Adults 2 → answer **No** to the rate message → Agreed Rate 500 → Update.
2. P5: add sharer SHARERTWO.
3. Open **TESTMAIN2** → stay editor → **Room Type** = Superior Park King → "System Rate has been changed to 777.66…" **Yes** → **Update**.
4. P2: open **SHARERTWO** → look at the room type on the stay card.
5. On SHARERTWO click **Cancel** → Cancellation Reason + Remarks → **Ok**.
6. Open TESTMAIN2 → look at **Agreed Rate**.
- **Actual:** step 4: SHARERTWO is still **Classic Pool King** (one shared room on two room types). Step 6: TESTMAIN2's Agreed Rate is **-500.00**.
- **Expected:** the sharer follows the room type (or the change is refused while a sharer exists); cancelling the sharer leaves the main guest's rate unchanged.

### FIC-05 Sharer rate split on a future booking says "success" but isn't saved
1. P1: future booking `08/12/2026 to 12/12/2026`, Last Name TESTSPLIT; stay editor → Agreed Rate 500 → Update.
2. P5: add sharer SHARERTHREE.
3. In Sharer Details double-click **Guest Rate** of TESTSPLIT → 250; SHARERTHREE → 250 → **Save** → "Details created/updated successfully".
4. Click the **refresh** icon in Sharer Details.
- **Actual:** SHARERTHREE's Guest Rate is back to **0.00**.
- **Expected:** 250 / 250 kept, or a message saying why not.

### FIC-06 Paid Upgrade changes only the header rate, not the nights or the bill
1. P1: booking `BD to BD+2`, Last Name TESTUPG. P3: check in.
2. Note the nightly rates in **View Rate Plan** and the Bill Summary Due Amount.
3. **Transfer Room** → **Paid Upgrade** → **New Room Type** = One Bed Residence Skyline → **Next** → pick a room that is vacant for all nights (e.g. 232) → **Next** → "System Rate has been changed to 1372.34…" **Yes** → Transfer Reason **No Reason Specified** → **Transfer Room** → Yes → "Room Transfer Successful".
4. Look at the stay header, **View Rate Plan**, and Bill Summary.
- **Actual:** header Agreed Rate 1,372.34, but every night in View Rate Plan keeps the old rate (250.00) and Bill Summary is unchanged (still "Classic Pool King").
- **Expected:** the remaining nights and the bill use the new rate.

### FIC-07 Sharer room transfer accepts wrong rate totals and lists the moving guest in an empty room
Preparation:
1. P1 **Walkin**: `BD to BD+2`, Last Name ROOMA → in Quick Reservation click the Stay #1 pencil → **Room Number** → pick a room (e.g. 120) → Update → Walkin & Continue. Guest is in-house.
2. P5 on ROOMA: add sharer MOVER → tick MOVER → **Checkin**.
3. Sections → Sharers → Agreed Rate 400, Guest Rates ROOMA 200 / MOVER 200 → Save.
4. P1 + P3: a second booking `BD to BD+1`, Last Name ROOMB, checked in alone in another room (e.g. 204), rate 250.

Case a) to a room with 1 guest:
5. P2: open **MOVER** → **Transfer Room** → **Room Move** → tick **MOVER**, enter ROOMA's rate **400** → **Next** → pick ROOMB's room (204) → **Next**.
6. Final page: "We found some guests already staying in new room# 204", **New Agreed Rate 400**. Enter ROOMB = 50 → **Transfer Room** → refused "Sum of guest rates is not equal to manual room rate". Enter 200 → refused. Enter **400** → accepted, "Please adjust your Guest Rates Manually".
7. Open ROOMB → Sections → Sharers.
- **Actual:** room 204 = ROOMB 400 + MOVER 200 = **600 against an agreed rate of 400**; ROOMB's own rate changed from 250 to 400 without being asked. The new agreed rate offered is the old room's (400), not room 204's (250).

Case b) to a vacant room:
8. Open MOVER → Transfer Room → Room Move → tick MOVER, ROOMB rate 400 → Next → a vacant room → Next → Transfer Room.
- **Actual:** MOVER alone in the room at **200**, while the room's agreed rate is 400.

Case c) to another room type:
9. Open MOVER → Transfer Room → **Paid Upgrade** → New Room Type One Bed Residence Skyline → tick MOVER → Next → a vacant room → Next.
- **Actual:** the final page lists **MOVER itself** as "already staying in new room#"; rate 0 refused, 1,372.34 accepted.

- **Expected (all cases):** the guests in each room add up to that room's agreed rate; no rate is changed without the user entering it; the moving guest is never listed as already staying.

### FIC-08 Full advance can be transferred after a partial refund
1. P1: future booking `18/12/2026 to 20/12/2026`, Last Name TESTADV (total 500 + taxes).
2. P4 → ⋮ **Collect Payment** → tile **CASH COLLECTION** → **Next** → Amount **300**, Reference → **Post** → "Print Voucher?" **No**.
3. **View all transactions** → tick the −300 posting → **Payment Refund** → **CASH REFUND** → Next → Amount **100** (pre-filled 300) → Reference → **Post** → No.
4. Tick the same −300 posting again → **Transfer** → **Account** → Account Id = the account id of any other confirmed guest → **Save**.
5. Back on Cashiering, look at Folio Total and Due Amount.
- **Actual:** "Transaction Transferred successfully"; the whole 300 moved; Folio Total **+100.00** (the refund is left as a debit), Due Amount is 100 more than the stay total.
- **Expected:** only the 200 still available can be transferred, or the transfer is refused.

### FIC-09 Split by Amount splits the wrong amount
1. Any in-house guest → P4 → ⋮ **Add Charge** → tile **LAUNDRY GUEST** → Next → Amount **300**, Reference → **Post**.
2. **View all transactions** → tick the 300 posting → **Split**.
3. **Split Charge By: Amount** → Split Amount **100** → tick "Transfer split Amount/Percentage of selected Folio" → folio **2** → **Save**.
4. Look at both postings.
- **Actual:** folio 1 = **139.05** (remark "Split of 239.05…"), folio 2 = **160.95**.
- **Expected:** folio 1 = 200.00, folio 2 = 100.00.

### FIC-10 Cancel does nothing on a waitlisted booking
1. P1 with status **Waitlist**: `14/12/2026 to 16/12/2026`, Last Name TESTWL → **Waitlist & Continue**.
2. P2 (legend **Waitlisted**) → open it → **More** → **Cancel**.
- **Actual:** nothing happens (no dialog, no message); the booking stays WAITLISTED.
- **Expected:** the Cancel Reservation dialog (reason + remarks), and the booking is cancelled.

---

## Medium

### FIC-11 Daily service skips the last date; one-time service isn't projected
1. P1: future booking `08/12/2026 to 12/12/2026`, Last Name TESTSVC.
2. P2: open it → **+ Add Services** → tick **LAUNDRY GUEST** and **VALET PARKING** → **Next**.
3. LAUNDRY GUEST: Date Range **08/12/2026 – 11/12/2026**, Amount 150, switch **Daily** on.
4. VALET PARKING: Date Range **09/12/2026** (single date), Amount 50, Daily off → **Save**.
5. Bill Summary → **Proforma Invoice** → Date Wise Summary.
- **Actual:** LAUNDRY GUEST only on 08, 09 and 10/12 (11/12 missing); **no VALET PARKING line**.
- **Expected:** laundry on 08, 09, 10 and 11/12; valet once on 09/12.
- Same on an in-house guest: valet BD to BD+1 Daily → only on BD.

### FIC-12 Shared in-house room: rate-code change fails; new agreed rate applies to night 1 only
1. Preparation from FIC-07 steps 1–3 (in-house ROOMA + MOVER, stay BD to BD+2).
2. Open ROOMA → **View Rate Plan** icon → double-click **Rate Type** of the 2nd night → choose **BARRO** → **Ok**.
- **Actual:** "Sum of guest rates is not equal to manual room rate (344)".
3. Sections → **Sharers** → **Agreed Rate** 400 → Guest Rates 200 / 200 → **Save** → "success".
4. **View Rate Plan**.
- **Actual:** night 1 = 400.00, **night 2 = 250.00**.
- **Expected:** rate code can be changed (guest rates re-split); the new agreed rate applies to all remaining nights.

### FIC-13 Confirmed sharer in an in-house room: rate split refused
1. P1 + P3: booking `BD to BD+1`, Last Name TESTIH, checked in.
2. P5: add sharer SHARERCF (do **not** check it in).
3. Guest Rates: TESTIH 125, SHARERCF 125 → **Save**.
- **Actual:** "Sum of guest rates is not equal to manual room rate (344)". Only checked-in guests are counted.
- **Expected:** the split is saved.

### FIC-14 Bill Routing problems
1. P1: future booking, Last Name TESTROUTE. P2: open it → **Sections** → **Bill Routing** → **Specific Charge** → **⊕**.
2. Look at the Bill Mask fields. **Actual:** only Department, Account, Date From/To, Transfer To Account / Folio. **No charge-code field.**
3. Open the **Account** list, close it, choose **Department = ROOMS**, open **Account** again. **Actual:** the same full list both times (A/P GUEST BALANCE REFUND, A/R CHEQUE POSTING, AMEX CARD…), not filtered by department.
4. Department ROOM SERVICE, Account BEVERAGES → **Transfer To Account** → **Guest ▾** → **Guest** → Confirmation Number = any other future booking → **Search**. **Actual:** **no rows**. Click the tile "Expected Arrival (Today)" to switch it off → Search → the guest appears (pick it with the **→ arrow** at the end of the row) → Save.
5. Click **All Charges** → fill Date From/To, leave **Account Id*** empty → **Save**. **Actual:** "Details created/updated successfully".
6. Templates → **BTA - BILL TO AGENT** → **Apply Template** → Yes. **Actual:** all existing routes are replaced by the template's route, without warning.
- **Expected:** routing by charge code; Account list filtered by Department; the guest search not limited by a hidden default filter; Account Id required; a warning before routes are overwritten.

### FIC-15 Arrival / Departure Details cut to 6 characters
1. P1: any booking → P2: open → stay editor.
2. **Arrival Details**: `EK-512 DXB 10:30`; **Departure Details**: `EK-513 BOM 22:45` → **Update** → "success".
3. Close and reopen the booking.
- **Actual:** "EK-512" and "EK-513".
- **Expected:** the full text.

### FIC-16 Guest email can't be entered, so emailing letters always fails
1. P2: open any booking → guest editor → click **Email Id**. **Actual:** read-only. Same in Sections → Personal Details.
2. **Sections** → **View/Print Documents** → Document Type **Confirmation Letter** → Select Mode **Email**. **Actual:** **To** and **CC** read-only and empty.
3. Type a Subject → click **Email**. **Actual:** "Please Fill All *Mandatory Fields..!".
4. Look at the Document Type list. **Actual:** no Pre-Arrival letter and no Departure letter.
- **Expected:** email can be entered and letters emailed; Pre-Arrival and Departure letters available.

### FIC-17 Linking a profile clears Guest Class
1. P1 up to step 5: Quick Reservation shows **Guest Class = Regular Guest**.
2. **Last Name** `KUMAR` → Tab → in "Advance Search" click the **link** icon on any profile row.
3. Look at Guest Class and Domicile Code.
- **Actual:** Guest Class is empty ("Select option…"), Domicile empty: both must be entered again.
- **Expected:** profile data filled in, and defaults kept where the profile has no value.

### FIC-18 Check-in fails for missing Domicile; room picker lists occupied rooms
1. P1: booking `BD to BD+2`, Last Name TESTDOM, **leave Domicile Code empty** → saved without error.
2. P2: open → **Checkin** → **Next** → **Assign Room**.
   - **Actual:** the picker also lists occupied rooms (e.g. 416, 418, 716, 902 marked **OC**).
3. Pick an **IN VA** room → **Checkin** → Yes.
   - **Actual:** "Please Enter a Domicile Code => <guest id> (300)".
- **Expected:** Domicile required when booking (or not at check-in); the picker shows vacant rooms only.

### FIC-19 Cancelled guest: Check In offered but impossible
1. P1: booking `BD to BD+1`, Last Name TESTCX → open → **Cancel** → reason + remarks → **Ok**.
2. Guest Management → remove the Quick Search chip → legend **Cancelled** → search the number → row action **Check In** → **Next**.
3. **Assign Room** is greyed out → click **Checkin** → Yes.
- **Actual:** "Please Enter Room No. => <guest id> (205)". No way to continue. Only **More → Recreate** (a new booking) can be checked in.
- **Expected:** no Check In on cancelled guests, or the room can be assigned and the check-in completed.

### FIC-20 In-house guest: pax can't be added or changed
1. P1 + P3: any checked-in guest → open → stay editor → click **Rooms & No. of Guest**.
- **Actual:** nothing opens (field locked); there is no "+ Add Pax" on the page.
- **Expected:** adults / children and accompanying pax can be added after check-in.

### FIC-21 Copy Details keeps source profile, says "hold", doesn't copy ticked sections
1. Use a future booking that has: an image in **Sections → Personal Details**, a bill route, a task, an Additional Service, an accompanying pax, a meal plan, Arrival Details.
2. Open it → **More** → **Copy Details** → Last Name COPYTEST → stay editor → pick **Departure** first, then **Arrival** (new dates) → Update → **Confirm & Continue** → Copy Options (all ticked, incl. **Personal Details**) → **Ok** → No.
3. Read the message, then open the new booking.
- **Actual:** "…has been **hold** successfully" for a CONFIRMED booking; **Profile Id** is the source's; Personal Details images not copied; bill routing, task, services, pax, meal plan and Arrival/Departure Details not copied (only notes are).
- **Expected:** "confirmed" message; a new profile (or a choice); every ticked section copied.

### FIC-22 Check out all sharers sets the second sharer's guest rate to 0.00
1. P1: booking `BD to BD+1`, Last Name MAINCO. P3: check in.
2. P5: add sharer SHARERCO → tick → Checkin. Rates 125 / 125 → Save.
3. Open MAINCO → P4 → ⋮ **Process Checkout** → **Next** → settle if asked (Settlement → CASH → Reference → Settle) → **Checkout** → Sharer Details opens → tick **MAINCO** and **SHARERCO** → **Checkout**.
4. Guest Management → All → search the number.
- **Actual:** both CHECKED OUT; SHARERCO's Guest Rate **0.00**.
- **Expected:** the guest rate stays 125.00.

### FIC-23 Sharer on an in-house room: past default arrival, later departure accepted, check-in fails 832
1. A guest checked in **yesterday** who departs **today** (e.g. a BD to BD+1 booking, after the night audit).
2. P5: add a sharer → **Save**. **Actual:** "Date Cannot Be Less than Business Date (206)", because Arrival defaults to the main guest's arrival (yesterday).
3. Set **Arrival** = today → Save → saved with **Departure = tomorrow** (after the main guest's departure).
4. Tick the sharer → **Checkin** → Yes. **Actual:** "Sharer Contiguity Error => <id> (832)".
5. Open the sharer's own row → stay editor → Departure = today → Update → "success". Back in Sections → Sharers: departure still **tomorrow**; Checkin → 832 again.
- **Expected:** Arrival defaults to today; a departure after the room's departure is refused when saving; both screens show the same dates.

### FIC-24 Late check-out charge offered as 0.00 for a sharer
1. Preparation of FIC-07 steps 1–4 and case a): MOVER now shares ROOMA's room via a transfer.
2. In ROOMA's room set Guest Rates 200 / 200 → Save (check with refresh).
3. Open MOVER → P4 → ⋮ **Process Checkout**.
- **Actual:** "This booking qualifies for late-checkout postings" → "Room Charge amount to be posted **0.00**" (read-only).
- **Expected:** 200.00 (the guest rate), as for sharers that were not transferred.

---

## Low

### FIC-25 Cancel with deposit: no retain / refund choice
1. P1: future booking → P4 → Collect Payment → CASH COLLECTION 200 → Post → No.
2. Open the booking → **Cancel** → reason + remarks → **Ok**.
- **Actual:** only "Deposit Exists. Do you want to Cancel..?" Yes / No. After Yes, the 200 stays on the folio; it must be cleared with ⋮ **Post Retention** / **Post Refund** (refund amount not pre-filled).
- **Expected:** a retain / refund choice during the cancel.

### FIC-26 ReCheckin without confirmation; checked-out guest offers checkout actions
1. P1 + P3: booking `BD to BD+1`. P4 → Process Checkout → Next → Settlement → CASH → Reference → Settle → **Checkout** → "Guest Checked out.".
2. P2 (legend All) → open the guest. **Actual:** button **Change Room**; **More** still has **Process Checkout**.
3. **More** → **ReCheckin**. **Actual:** "Guest(s) checked in successfully" at once, no confirmation, no reason.
- **Expected:** a confirmation with reason; no checkout / room-change actions on a checked-out guest.

### FIC-27 ReCheckin moves Departure but not Expected Departure
1. After FIC-26 step 3, look at the stay card and the Guest Management row.
- **Actual:** Departure = BD+1, **Expected Departure Date = the old departure (BD)**; housekeeping status **DI** for an in-house room.
- **Expected:** both dates match; status reflects the occupied room.

### FIC-28 Bill Summary shows the old room type after an upgrade
1. Do FIC-06 (Paid Upgrade), or Transfer Room → **Free Upgrade** → Two Bed Residence Skyline → vacant room → Transfer.
2. Look at Bill Summary.
- **Actual:** "Future Postings: **Classic Pool King** (1 Room)".
- **Expected:** the new room type.

### FIC-29 Guest message cut to 40 characters
1. P2: open any booking → **Sections** → **Messages** → **⊕** → Caller, Caller No, Message Type, Messages = `Please call back regarding airport pickup` → **Save**.
2. Look at the saved message.
- **Actual:** "Please call back regarding airport picku".
- **Expected:** the full text, or a visible limit.

### FIC-30 Sharer arrival time 4 hours off
1. FIC-07 steps 1–2 (walk-in + checked-in sharer), note the time of the actions.
2. Compare **Sections → Sharers** (Arrival Time) with the Guest Management grid row.
- **Actual:** Sharer Details shows 4 hours earlier (e.g. 07:46 vs 11:46).
- **Expected:** the same time.

### FIC-31 Copy panel: picking Arrival first clears it
1. Booking `08/12/2026 to 12/12/2026` → **More** → **Copy Details** → stay editor → pick **Arrival = 18/12/2026** (after the current departure).
- **Actual:** "Arrival date cannot be greater than the Departure date" and Arrival is emptied.
- **Expected:** the departure adjusts, or the arrival is accepted first.

### FIC-32 Intermittent raw validation error in Quick Reservation
1. P1 up to step 7 for `08/12/2026 to 11/12/2026`.
2. Click the **Stay #1** pencil in the panel → **Expected arrival** 09/12/2026, **Expected departure** 10/12/2026 → **Update**.
- **Actual (1 of 2 tries):** "Error One or more validation errors occurred." The dates were kept and the booking could be saved.
- **Expected:** no error.

### FIC-33 Rate plan column header switches name
1. Any booking without a meal plan → **View Rate Plan**: last column "**Exclusion Plan**".
2. Double-click that cell on a night → **Breakfast - BB** → Ok → reopen View Rate Plan: "**Inclusion Plan**".
- **Expected:** one consistent name.

---

**Fixed (no longer reproduced on 26/12):** late check-out charge also posted on the other sharer; BRBB night posted all to room; task saved twice.

**Reference bookings from the test run (BDAR):** 10149919–10149933. Details per item: `BDAR_FIT-Inhouse-Cashiering_STR_2026-12-26.md`.
