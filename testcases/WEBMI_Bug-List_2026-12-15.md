# WebWish QC2 – Bug list with steps to reproduce (WEBMI, tested 15/12/2026)

**Common preconditions (all bugs):** QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/z6cQJcxmrEbhhFXqdoj64Q%3D%3D`, user CR01, property WEBMI (WEBWISHQCMI), business date 02/12/2026.
- *Open a reservation:* Guest Management → remove the "Quick Search: Expected Arrival (Today)" chip → status legend → search the conf no → row **Open**.
- *New booking:* Guest Management → New Reservation → date range → Next → "+" on the room type → Next → Quick Reservation.
- *Guest page of a multi-guest booking:* Stay card ⋮ → Reservation Details.
- *Cashiering:* guest page → View Cashiering → enter the login password in "Validate Password" → Ok.
- Example records are the ones used during testing.

---

## High

### BUG-01 Split by amount splits the wrong value
- **Data:** in-house guest IHSHARER, account 101986261202
1. Cashiering → Add Charge → search "Laundry" → select **LACH** → Amount 300 → Reference → Post.
2. Folio 1 → View all transactions → tick the Laundry row → **Split**.
3. Split Charge By = Amount, Split Amount = 100, tick "Transfer split Amount/Percentage of selected Folio", folio 2 → Save.
- **Expected:** folio 2 gets Laundry 100 (+ its tax); folio 1 keeps Laundry 200.
- **Actual:** "Selected transaction Split successfully". The remark reads "Split of 300 into 161.43/138.57": folio 2 gets 138.57 (171.70 with tax) and folio 1 keeps 161.43 (200.00 with tax). The request sent `break_Amount: "100.00"`.

### BUG-02 Late-checkout room charge for one sharer is also posted on the other sharer
- **Data:** room C101 with two in-house sharers at guest rates 1,500 / 1,500 (agreed rate 3,000): WALKINONE (100000670) and Rakesh Kumar (100000661)
1. Open WALKINONE's guest page → View Cashiering → ⋮ → **Process Checkout**.
2. Late-checkout box: Room Charge 1,500 → Post Charge at Night Audit = **No** → Reference → Next.
3. Open Rakesh's cashiering → folio 1 → View all transactions.
- **Expected:** only WALKINONE is charged.
- **Actual:** Rakesh also got Room Charge 1,500 + room CGST 90 + Room SGST 90, with the same reference and posting time.

### BUG-03 "Checkout all sharers" from Sharer Details posts no room charge and resets the guest rate
- **Data:** C101 with Rakesh (100000661) + SHARERTHREE, in-house, rates 1,500 / 1,500, both folios settled to 0
1. Rakesh's guest page → Sections → Sharers → tick both guests → **Checkout**.
2. Open SHARERTHREE's cashiering.
- **Expected:** the late-checkout room charge is offered/posted for each guest (as on the Process Checkout page), with a warning for an early departure.
- **Actual:** "Guest Checked out." for both, with no room charge posted (SHARERTHREE folio 0.00). Its header now shows Guest Rate 0.00 and Agreed Rate 1,500. Rakesh (departure 04/12) was checked out 2 days early with no early-departure warning.

### BUG-04 Remaining sharer keeps the split rate after the other sharer checks out
1. Room agreed 3,000, guests split 1,500 / 1,500.
2. Sharer A → Process Checkout → settle (or Hold Bill) → Checkout → Sharer Details → tick sharer A only → Checkout.
3. Open sharer B → Sections → Sharers.
- **Expected:** a prompt to adjust sharer B to 3,000 (or an automatic change).
- **Actual:** no prompt. Sharer B stays at 1,500 for a 3,000 room (`GuestCheckout` sent manual_Rate 1500, system_Rate 3000).

### BUG-05 Special Settlement → Transfer Bill does nothing
1. Checked-out guest (e.g. WALKINONE, 100000670) → Cashiering → ⋮ → **Special Settlement**.
2. Ar Id = 2HUBMP (2HUB PRIVATE LIMITED) → tick Update Hold Bill → select **Transfer Bill** → Update.
- **Expected:** the bill moves to the AR account and a success message appears.
- **Actual:** nothing happens. No request is sent, no message is shown, and the dialog stays open.

### BUG-06 Sharer can't be checked in to a room reached by a room-type transfer
1. In-house sharer IHSHARER (100000670) → Transfer Room → **Paid Upgrade** → New Room Type Classic Heritage → Next → A101 → Next → Agreed Rate 2000, Reason → Transfer Room.
2. IHSHARER's guest page → Sections → Sharers → ⊕ → Last Name SHARERTWO, times, Domicile, Pay By → Save.
3. Guest Management → **Confirmed** legend → SHARERTWO row → Check In → Checkin → "Encoder No. is not set…" Yes.
- **Expected:** the sharer is checked in.
- **Actual:** "(INVALID) Room Block update/validate failed for booking (Id: 101988261202) … Status = (40)" (HTTP 400).

### BUG-07 Sharer transfer: rate validation is inconsistent and the moving guest's rate can't be edited
- **Scenario A** (into a room with 1 guest, agreed 3,000):
  1. Sharer's guest page → Transfer Room → Room Move → Next → C101 → Next.
  2. Enter the existing guest's rate 1,500 → Reason → Transfer Room.
  - **Actual:** "Sum of guest rates is not equal to manual room rate". It is accepted only with the existing guest at 3,000, which leaves the moving guest at 0. The moving guest's rate has no input.
- **Scenario B** (into a room with 2 guests): move WALKINONE (own rate 3,000) into C101 with the existing guests at 1,500 / 1,500 → Transfer Room.
  - **Actual:** accepted. Sharer Details shows 1,500 + 3,000 + 1,500 = 6,000 against a room rate of 3,000.
- **Expected:** one consistent rule (the sum of all guests = room rate), and an editable rate for the moving guest.

### BUG-08 Bill Summary doubles a shared room's revenue
1. Walk-in 100000670 (agreed 3,000) → Sections → Sharers → ⊕ add a sharer → check the sharer in → Sharer Details 1,500 / 1,500 → Save.
2. Look at the Bill Summary on the reservation and in each sharer's cashiering.
- **Expected:** room 3,000 for the night; each guest's projection = its guest rate.
- **Actual:** "Family Heritage (2 Room) 6,000". Each sharer's cashiering shows Future Postings 3,000 although its guest rate is 1,500. After its own transfer, IHSHARER (agreed 2,000) shows Classic Heritage 3,000.

### BUG-09 Sharer on a future booking: every stay update fails with raw SQL error
1. Open 100000662 (confirmed 03/12) → Sections → Sharers → ⊕ → add SHARERONE → Save.
2. View all bookings → SHARERONE card ⋮ → Reservation Details → Stay pencil → change Room Type to Classic Heritage Family (or Rate Code, or Agreed Rate) → Update.
- **Expected:** saved.
- **Actual:** "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls'… (WEBMI, 101976261203, N). (500)". Also, the new sharer copied the primary guest's pax (2 adults) and expected arrival.

### BUG-10 Paid Upgrade: the new agreed rate isn't applied to the current night
1. In-house 100000661 in A176, agreed 2,000 → Transfer Room → **Paid Upgrade** → New Room Type Classic Heritage Family → Next → B101 → Next.
2. "System Rate has been changed to 2000. Do you want to modify the agreed rate?" → Yes → Agreed Rate 3000 → Reason → Transfer Room → dirty Yes.
3. Stay card → View Rate Plan.
- **Expected:** night 02/12 at 3,000.
- **Actual:** the header shows 3,000, but the 02/12 row still has Agreed Rate 2,000.

### BUG-11 The full advance can be transferred after a partial refund
1. Future reservation 100000666 → Cashiering → Collect Payment → Cash Collection → 2000 → Reference → Post.
2. View all transactions → tick the payment → Payment Refund → cash refund → 500 → Post.
3. Tick the 2,000 payment → Transfer → Account → Account Id 101975261202 → Save.
- **Expected:** transfer blocked, or limited to the remaining 1,500.
- **Actual:** the full 2,000 is transferred. The folio is left at **+500 debit**, and the Bill Summary still shows Payment −1,500 / Due 2,980.

### BUG-12 Bill Routing: Apply Template silently replaces the existing routes
1. Open 100000662 → Sections → Bill Routing → add two routes (RM/CH → account; RS/CH → folio 2) → Save each.
2. Apply Template **BTA** → confirm → confirm again.
- **Expected:** template routes are added, or a warning says the existing routes will be replaced. One confirmation.
- **Actual:** both existing routes are deleted and replaced with no warning. The confirmation is asked twice, and the template's folio 2 is sent as folio_no 0.

### BUG-13 A waitlisted reservation can't be cancelled
1. New booking 08/12–09/12 → Quick Reservation → **Waitlist** → Waitlist & Continue (e.g. 100000665).
2. Open it. Check the buttons, the More menu, and the Guest Management row actions.
- **Expected:** a Cancel action.
- **Actual:** none. More = Copy Details / Link Group / View Cashiering; the grid row = Open / Check In / Check Out / View Guest.

### BUG-14 Linking a profile clears Domicile, Guest Class and Market Segment
1. New booking → Quick Reservation → Last Name "Kumar" → Tab → the Advance Search opens.
2. Click the link icon on profile 15 (Kumar Rakesh).
3. Check Domicile / Guest Class / Market Segment → Confirm & Continue.
- **Expected:** profile values are filled in and existing mandatory values are kept.
- **Actual:** all three are blank, and save fails with "Please Enter Guest Class". After filling Guest Class and saving (100000661), check-in fails with "Please Enter a Domicile Code (300)", although `Validate_ChekinMandatoryFields` passed.

---

## Medium

### BUG-15 Sharer rate split is rejected until the sharer is checked in
1. In-house walk-in (agreed 2,500) → Sections → Sharers → ⊕ add a sharer (status CF).
2. Sharer Details → guest rates 1,250 / 1,250 → Save.
- **Expected:** saved (1,250 + 1,250 = 2,500).
- **Actual:** "Sum of guest rates is not equal to manual room rate (344)". 2,500 / 0 saves. After the sharer is checked in, 1,250 / 1,250 saves. The reverse also happens: checking in a sharer is blocked (344) while the primary guest has half the rate.

### BUG-16 Rate-code change on a shared in-house room always fails
1. Shared in-house room (2 guests, 1,500 / 1,500) → primary guest page → View Rate Plan.
2. Double-click the 02/12 Rate Code → BAR Rate1 → Ok → Yes → "The new agreed rate is zero for {{2026-12-02}}" → Yes.
- **Expected:** saved, with the agreed rate editable.
- **Actual:** "Sum of guest rates is not equal to manual room rate (344)". The plan's Agreed Rate cell can't be edited in-house, so no rate code can be changed. The message also shows a raw `{{…}}` placeholder.

### BUG-17 Sharer moved to a vacant room keeps its half rate
1. Sharer with guest rate 1,500 in a 3,000 room → Transfer Room → Room Move → vacant C103 → Transfer Room.
- **Expected:** the guest rate becomes the new room's agreed rate (3,000).
- **Actual:** "Room Transfer Successful", then "Please adjust your Guest Rates Manually". The guest stays at 1,500 (sent `guest_Rate: 1500`, cons_Room_Rate 3000).

### BUG-18 Cancel with a deposit gives no retain/refund choice
1. Reservation 100000664 → Cashiering → Collect Payment → Cash 1000 → Post.
2. Open the reservation → Cancel → reason R001 + remarks → Ok → "Deposit Exists. Do you want to Cancel..?" → Yes.
- **Expected:** choose to retain or refund (amount).
- **Actual:** cancelled with `retention_Amount: 0`. Retention and refund must be posted manually afterwards (⋮ Post Retention / Post Refund).

### BUG-19 Cancelled guest: "Check In" is offered but is a dead end
1. Guest Management → **Cancelled** legend → 100000660 → row **Check In** → Next → Checkin → Yes.
- **Expected:** Check In not offered for cancelled reservations (or a reinstate step first).
- **Actual:** "Please Enter Room No. => 101974261202 (205)", and Assign Room is disabled.

### BUG-20 ReCheckin happens immediately with no confirmation
1. Checked-out 100000671 → open → More → **ReCheckin**.
- **Expected:** confirmation (and a reason), since this reverses a checkout.
- **Actual:** in-house again at once ("Guest(s) checked in successfully"). More also still offers "Process Checkout" on the checked-out guest.

### BUG-21 Bill Routing: no charge-code field; "All Charges" saves with Account Id 0
1. 100000662 → Sections → Bill Routing → ⊕.
2. Check the fields for a charge code. Then choose All Charges + Transfer To Account, leave the account empty → Save.
- **Expected:** a charge-code option; Account Id required.
- **Actual:** there is no charge-code field (`charge_code: ""`), and the route saves with Account Id 0.

### BUG-22 Bill Routing guest search is silently filtered to today's arrivals
1. Bill Mask → Transfer To Account → "Guest ▾" → Guest → Guest Search → Confirmation No 100000666 → Search.
- **Expected:** the reservation is found.
- **Actual:** no results until the hidden quick search "Expected Arrival (Today)" (`quick_Button_Ind: EA`) is switched off.

### BUG-23 Extending the departure clears the expected departure (saved as 1900-01-01)
1. 100000662 (03/12–06/12) → Stay pencil → Departure **07/12** and Expected Departure **07/12** in the same edit → Update → reopen.
- **Expected:** both 07/12.
- **Actual:** Expected Departure is blank. The picker's max is still the old departure, so the value is cleared and the server stores 1900-01-01. Setting it again in a second edit works.

### BUG-24 Expected-date pickers: wrong limits, and an empty value gives a raw 400
1. Quick Reservation → Stay #1 pencil → Expected Departure picker: the earliest selectable date is arrival+1 05:30 (time-zone offset).
2. Change the Arrival in the same modal: the expected-date pickers keep the old range until the modal is reopened.
3. Leave Expected Departure empty (or let it clear) → Update → Confirm & Continue.
- **Actual:** raw "One or more validation errors occurred" (400, `exp_Date_Depart` can't be converted to DateTime). Setting Arrival after Departure gives "Arrival date cannot be greater than the Departure date" and clears fields.

### BUG-25 Arrival/Departure details truncated to 6 characters
1. Stay pencil → Arrival Details "EK-512 DXB 10:30", Departure Details "EK-513 BOM 22:45" → Update → reopen. Also in-house: Departure Details "AI-101 …".
- **Expected:** the full text (field maxlength 255).
- **Actual:** "EK-512" / "EK-513" / "AI-101". Also: opening and closing the "Transport for Arrival" popup clears both fields.

### BUG-26 Task Assignment: Department disabled after selecting a User, saved blank
1. Sections → Task Details → ⊕ → dates, Status, Area, Description → Save.
2. Row edit → ⊕ Task Assignment → select a **User** → check Department → Save.
- **Actual:** Department becomes disabled and saves blank. "Task Date should be Between Date From and Date To" is shown 3 times. Also there is no Department on the main Task Details form.

### BUG-27 Daily additional service skips the last night and uses food tax
1. 100000662 → + Add Services → Laundry, 150, Daily, 03/12–06/12 → Save.
2. Bill Summary (only updates after Refresh) / Proforma.
- **Expected:** 4 postings (03, 04, 05, 06/12) with the laundry tax.
- **Actual:** only 03/04/05 projected, taxed as FOOD TAX CGST/SGST 9 % + 5 % service charge.

### BUG-28 Laundry Allowance tax doesn't mirror the charge
1. Cashiering → Add Charge → LACH 300 → Post (SC 15 + CGST 28.35 + SGST 28.35).
2. Add Charge → LAAL (Laundry Allowance) −300 → Post.
- **Expected:** the allowance reverses the charge with the same taxes (balance 0).
- **Actual:** the allowance reverses only 2 % + 2 % (−6 / −6), leaving 59.70 open.

### BUG-29 Non Room Account search can't return a selection and lists system accounts
1. Folio row → Transfer → Account → "Guest ▾" → **Non Room Account** → Search.
2. Tick FRONT OFFICE CASH SALES (or double-click the row) → Close.
- **Expected:** Account Id filled with 400006.
- **Actual:** Account Id stays empty (typing 400006 works). The list also offers system accounts such as ADVANCE DPST A/C (SYS) 400001 and ADV.DPST RETN.A/C (SYS) 400002.

### BUG-30 Copy Details links the copy to the source guest's profile and shows a wrong message
1. 100000661 → More → Copy Details → change Last/First Name to COPYGUEST Anil, dates 10/12–12/12 → Copy Options Select All → Confirm & Continue.
- **Actual:** 100000666 keeps Profile Id 15 (the source guest's profile). The message says "has been hold successfully" while the status is CONFIRMED. The confirmation panel shows the source name "Rakesh Kumar".

### BUG-31 Confirming a waitlist requires a room, and the picker offers occupied/dirty rooms
1. Waitlist 100000664 → Confirm → "Are u want to Confirm these Guests.?" → Yes.
- **Actual:** "Room No is mandatory. (23464)" (on BDAR it confirmed without a room). Assign Room lists OC/DI rooms. Please confirm whether a room should be mandatory.

### BUG-32 Documents: no Pre-Arrival / Departure letters; email can't be entered
1. Sections → View/Print Documents.
- **Expected:** Confirmation, Amendment, Pre-Arrival, Cancellation and Departure letters; editable email.
- **Actual:** no Pre-Arrival or Departure letter type. Email To/CC are read-only (the guest Email field is also read-only), so Email always fails with a mandatory error. The input's type attribute is the literal text "allowMultiple ? 'text' : 'email'".

### BUG-33 Letter content is wrong
1. View/Print Documents → Confirmation → View, then Amendment → View (100000662).
- **Actual:** totals show 2,000/night and 8,000, ignoring the rate blend and services. Email blank. "check out 1200 noon" while ETD is 14:00; "From12:00:00". The Amendment letter starts "Dear" with no name, has an empty Meal Plan heading and shows "Rates &amp;".

### BUG-34 In-house: pax can't be added or changed
1. In-house guest (100000661) → Stay pencil → Rooms & No. of Guest dropdown.
- **Actual:** the dropdown can't be opened and there is no "+ Add Pax".

---

## Low

### BUG-35 Void reason overwrites the transaction reference
1. Folio row → Void → reason "Posted by mistake" → Save.
- **Actual:** voided, but the reason is written into `reference`, so the original reference is lost.

### BUG-36 Checkout page Bill Summary not refreshed after the late-checkout charge
1. Process Checkout → late-checkout box → No → Reference → Next.
- **Actual:** Bill Summary still shows the old Due amount (e.g. −1,500 or 0.00) until the page is reloaded.

### BUG-37 Release Bill re-sends the old hold reason
1. Hold a bill with a reason → after checkout → Special Settlement → Ar Id → Release Bill → Update.
- **Actual:** the request carries the old hold reason; the reason box is disabled for Release.

### BUG-38 Guest Management "All" legend hides a confirmed sharer
1. Add a sharer (CF) to an in-house reservation → Guest Management → All → search the conf no.
- **Actual:** only the primary row is shown; the sharer is visible under "Confirmed" only.

### BUG-39 In-house Email Id can't be entered
1. In-house guest → Guest pencil → Email Id.
- **Actual:** read-only with no editor.

### BUG-40 Rate plan System Rate shows 0.00 after a blend
1. View Rate Plan → change one night's rate code → save → reopen.
- **Actual:** the System Rate column shows 0.00 on every night of the future reservation.

### BUG-41 Quick Reservation display issues
- The profile search sends the Last Name as `name_First`.
- The availability grid says "Upto 90 person(s) per room", showing available rooms instead of max pax.
- The confirmation panel and guest card show "example@gmail.com" as the email value.

### BUG-42 Split rows show time 05:30
1. Split a charge (BUG-01) → view the new folio's transactions.
- **Actual:** the split rows show time 05:30:00 instead of the original posting time (time-zone offset).

### BUG-43 Grid settings table missing
- On every screen load and grid save: 400 `Settings/Get_GridSettings` / `Update_GridSettings` "Invalid object name 'prm_grid_settings'". Grid layouts can't be saved.
