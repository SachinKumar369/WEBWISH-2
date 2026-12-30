# FIT reservation functions on BDAR (verified 2026-12-07, CDP probes, user CR01)

> Part of the central [webwish](../SKILL.md) skill. Exploratory run of the 25-item "FIT" checklist (quick reservation,
> create/modify/cancel, waitlist, copy, bill routing, task, transfer, images, pax, rate blend, autopost, notes/messages,
> proforma, meal plan, check-in, documents, sharers). Business date 16/11/2026, stays Jan 2027.

Test bookings: 10149516 (CX), 10149519, 10149520, 10149523 (+ sharer 107281270110 CX), 10149527 (copy), 10149528
(recreate), 10149529 (WL → CF), 10149530 (checked in, Cancel Checkin, CX).

## Screens / locators (this build)

- New Reservation: `date-range-control input[type=text]` (type `DD/MM/YYYY to DD/MM/YYYY` + Enter) → Next →
  `GuestReservation/GetRoomRateAvailability` grid, "+" per room type → Next → Quick Reservation floating panel
  (`ngb-modal-window.wish-floating-panel`, NOT `.offcanvas`). Status buttons Waitlist / Confirm / Hold / Walkin change the
  save button to "<Status> & Continue". Fields are `div#<CODE>` (e.g. `#MKTS`) with `app-smart-dropdown`.
- Smart dropdown option lists are **virtual-scrolled** (`cdk-virtual-scroll-viewport`, ~20 rendered): type to filter.
- Stay pencil = `icon-button-control button:has(i.mdi-pencil)`. On the reservation page pencils are nth(0) guest,
  nth(1) stay, nth(2) payment. Expected arrival/departure are flatpickr with min/max; **typed out-of-range dates are
  silently cleared** — click the calendar day (`jumpToDate` + `.flatpickr-day[aria-label="January 11, 2027"]`).
- Pressing Escape closes most NGB modals (Pax Details etc.); close flatpickr with `_flatpickr.close()` instead.
- Sections menu: Activities, Amenities & Membership, Bill Routing, Billing Details, Interfaces, Limits, Logs, Messages,
  Notes, Notifications, Options, Personal Details, Police & Sponsor, Sharers, Task Details, View Other Guest,
  View/Print Documents. More (CF): Cancel / Checkin / Copy Details / Link Group / View Cashiering; (CX): + Recreate;
  (IH): Cancel Checkin / Room Transfer.
- Accompanying pax: appears as "Accompaning Pax (n) + Add Pax" once Adults > 1 (stay modal → Rooms & No. of Guest
  dropdown, `.dropdown-menu.show button.plus` order Rooms/Adults/Youth/Children). Pax limit enforced: 23471.
- Rate blend: stay card `button:has(i.mdi-file-eye)` → "View Rate Plan" grid; double-click
  `.dg-cell[data-row-index=N][data-col-field=rate_Code] .dg-cell-content` → `<select>` of rate codes → Ok.
- Additional Services: "+ Add Services" → checkbox list → Next → per service: `date-range-control`, `amount-control
  input`, Daily toggle → Save → `Update_AdditionalServices`.
- Notes: section modal → ⊕ → rich-text `[contenteditable]` → Save (adds to list) → outer **Save** persists
  (`Update_GuestNotes`). Several sections need that second Save (Task assignment → Task "Update").
- Documents: `label[for="<P|V|E|U>dcmntdtlsactnbtns"]` = Print / View / Email / Upload; footer button changes text.
  Email To/CC are readonly (from guest email); example.com recipients are rejected by SMTP (RFC 2606).
- Sharer add form: both Time* fields start empty and are mandatory.
- Dashboard business date stays 16/11/2026; WLKRO is 0.00 in Jan 2027 but 250.00 on 16/11/2026.

## Defects found (2026-12-07)

1. Expected Arrival / Expected Departure set in the Quick Reservation stay modal are sent in `CreateReservation`
   (`exp_Date_Arrive` 2027-01-11 / `exp_Date_Depart` 2027-01-11) but saved as arrival/departure dates (10149520, 10149523,
   copy 10149527). Editing them later on the reservation works for Expected arrival.
2. Clearing Expected arrival/departure (or typing an out-of-range date) → Update sends `""` → raw 400 "One or more
   validation errors occurred."; the panel then re-sends it on every timer tick and on Close, so the panel can't be
   closed until a page reload.
3. Expected departure picker `minDate` = arrival+1 **05:30** (timezone leak): typing that date clears the field.
4. Extending Departure on the stay doesn't move Expected departure (10149520: 13/01 vs 12/01).
5. Arrival/Departure Details: UI maxlength 255, server stores 6 chars ("EK-512 DXB 10:30" → "EK-512").
6. Bill routing: All Charges saves with Account Id 0; grid not refreshed after a Specific Charge save (reload query
   reuses the template filter); default "Expected Arrival (Today)" quick search silently ANDs with Confirmation No in
   the Guest Search; Account list isn't filtered by Department.
7. Task assignment: Department* is disabled and saved as `department: ""`.
8. Transport for Arrival/Departure: `Master/TransportParameter/Load_TransportParameters` → [] on BDAR (no masters).
9. Copy Details / Recreate: new guest stays linked to the source profile (COPYDET on profile 455656); BB inclusion plan
   (WTBF) not copied, revenue posts all to room (no Food Revenue); sharer changed to BRBB also gets no meal plan.
10. Sharer room type can be changed alone (DMK primary, DPS sharer) while still linked as sharers.
11. Waitlist still has no Cancel anywhere in the UI (More: Copy Details / Link Group / View Cashiering).
12. Check-in picker lists OC and dirty rooms; assigning OC room 316 (no in-house guest, pre-assigned to group guest
    10149491 arriving the same day) was accepted and **Checkin succeeded** (`Checkin_MultiReservations` 200). Dirty
    room is refused only at Checkin (823).
13. Documents: no Pre-Arrival / Departure letter types. Confirmation letter PDF: Guest Name shows "12/01/2027 12:00:00 AM",
    Departure Date = arrival date, Tel/Email blank, rate 1084.0001, truncated headings, typos "SOOM", "PACAKAGE".
    Amendment letter: "Dear" without name, Email blank. Email input `type` attribute is the literal
    `allowMultiple ? 'text' : 'email'`.
14. Cosmetic: placeholder "example@gmail.com" shown as the value on confirmation panel / guest card; "Upto 83 person(s)
    per room" shows available rooms instead of max pax; "zero for {{2027-01-10}}" template text; "Are u want to Confirm
    these Guests.?"; "Accompaning Pax"; success swal shown twice after section saves; Cancel offered in More on a
    cancelled reservation and does nothing; Extra Bed daily 10→12/01 posts only 10 and 11/01.

## WEBMI retest (verified 2026-12-15, CDP probes, user CR01, business date 02/12/2026)
CR01 on the z6cQJ… login URL lands on WEBMI. Test data: 100000660 (cancelled), 661 (later checked in/out), 662, 663 (cancelled),
664 (waitlist → confirmed → cancelled), 665 (waitlist), 666 (copy).
- **Quick Reservation**: tabbing out of Last Name opens the profile "Advance Search" (Close it, or link with the row `mdi-link`).
  Save asks "Do you want to send the confirmation letter on save? Yes/No/Cancel". Status buttons: Waitlist / Confirm / Hold /
  Walkin; the save button text changes to "<Status> & Continue". Walk-in needs a Room No (23464): Stay #1 card pencil →
  Stay Details → "Room Number" (`.form-control` div, opens "Choose Room (<type>)" picker, click the room text).
- Rack Rate for DLX (Family Heritage) is 0.00 for every rate code on WEBMI, so the agreed rate must be typed.
- Expected Arrival/Departure pickers use the arrival/departure as min/max **as they were when the modal opened** (+05:30 offset);
  a date outside is cleared silently, and an empty expected departure fails with raw 400 (`exp_Date_Depart`).
- Confirm waitlist on WEBMI needs a room first ("Room No is mandatory. (23464)"); Assign Room, then Confirm.
- Waitlisted stays have no Cancel anywhere (More = Copy Details / Link Group / View Cashiering).
- Bill Routing has no charge-code field; "Apply Template" silently replaces all existing routes.
- Arrival/Departure Details are stored as 6 characters ("EK-512 DXB 10:30" → "EK-512"). Use `pressSequentially`; `fill()` doesn't register.
- Linking a profile clears Domicile / Guest Class / Market Segment; a blank Domicile later blocks check-in (300).
- Copy Details keeps the source Profile Id on the new guest and says "has been hold successfully" for a CONFIRMED copy.
- Documents: no Pre-Arrival or Departure letter types; Email To/CC are read-only; letter totals ignore rate blend and services.
- Sharer added to a future booking: any stay update on the sharer's DE page fails with raw SQL "Violation of PRIMARY KEY
  constraint 'pk_account_forecast_if_dtls'" (500); Bill Summary shows "(2 Room)" with the room revenue doubled.
- No meal-plan control anywhere on WEBMI (setup).

## BDAR retest of all 60 items (verified 2026-12-21/22, CDP probes, user CR01, business date 24/11/2026)
Report: `testcases/BDAR_FIT-Inhouse-Cashiering_STR_2026-12-22.md`. "DEMO hotel" = BDAR. Test data 10149736–10149766.
- **Account/guest search pickers select with the → arrow** in the last column of the result row (`tbody tr td:last-child i`).
  Ticking the checkbox or double-clicking does nothing. This applies to Bill Routing → Guest / Non Room Account and to
  Cashiering Transfer → Account. The earlier "search can't return a selection" defects (WEBMI D8/D28) were wrong.
- Bill Routing Guest Search ANDs the default "Expected Arrival (Today)" quick search; click that tile to switch it off (it
  toggles and keeps its state). Department/Account are `app-smart-dropdown[formcontrolname="department"|"account_type"]`;
  the lists are virtual-scrolled: type to filter, options read "ROOMSRM" (no space), so match `/^ROOMS\s*RM$/`.
- Apply Template is an `<a>` "Apply Template" inside the accordion header, not a button.
- Copy Details → Copy Options are **all pre-ticked**; clicking "Select All" UNticks everything (copy_Options []).
- Meal plan: View Rate Plan grid column `meal_Plan_Id` ("Inclusion Plan") → double-click → `<select>` (Breakfast - BB …).
- Task Assignment: `userid` and `department` are mutually exclusive (picking one disables the other); department is a
  multi-select sdd that stays open (press Escape).
- Pax: "+ Add Pax" in the "Accompaning Pax (n)" accordion; edit = `button:has(i.mdi-pencil-outline)` on the pax card.
  DOB set via `_flatpickr.setDate` on the hidden input.
- Notifications popup ("i" swal with the Access text) appears when the reservation is opened: dismiss it before clicking.
- WLKRO on BDAR has a double rate of **-500**: Adults 1→2 offers System Rate -500 and saves Agreed Rate -500 (bill 0).
- Waitlist: More now lists Cancel, but it does nothing. Confirm works without a room.
- Expected arrival/departure and departure+expected departure extension now save correctly (fixed).
- Domicile is not mandatory in Quick Reservation but check-in fails 300 without it. Quick Reservation Domicile options read
  just "India" (no code).

## BDAR retest of all 60 items, 2nd run (verified 2026-12-26, CDP probes, user CR01, business date 24/11 → 25/11/2026)
Report: `testcases/BDAR_FIT-Inhouse-Cashiering_STR_2026-12-26.md`. Test data 10149919–10149933. Room type DMK is now "Classic Pool King".
- **Another user ran the night audit mid-run** (~12:16 system time, user "Harshit"): business date 24/11 → 25/11, unchecked
  today-arrivals became NO SHOW (status NS in the grid, More = Copy Details / Link Group / Recreate). A long-lived session keeps
  showing the old date in the footer until a reload. Re-read the footer before date-dependent steps.
- A page reload with two CDP clients crashed the session on a native dialog ("No dialog is showing"). session.ts now registers
  `page.on('dialog', d => d.accept().catch(() => {}))` plus `process.on('unhandledRejection'|'uncaughtException')` loggers.
- Still open: B1 (-500 double rate, also re-prompted in the Copy panel on every date change), B2, B3, B11, B12, B15–B19, B22, B30.
- NEW: future-booking sharer split 250/250 → "success" but `GetSharer` returns `guest_Rate: 0` for the sharer (N2).
- Copy Options "Personal Details" ticked, yet images are not copied. Copy message still "hold successfully".
- Fixed: BRBB night now splits room + MPBF + MPBV (B25); one task per Save (B27). Apply Template asks once (still replaces).
- Bill Mask folio is a row of icons 1–8: click `getByText('2', { exact: true })` inside the Bill Mask modal (not a dropdown).
  All Charges mode has no ⊕: the form (Date From/To, Account Id*, Guest ▾, Save) is inline.
- Task row edit icon is `i.bx-edit-alt` (no pencil). Domicile option text content is "IndiaIN" (no space): match `/^\s*India\s*(IN)?\s*$/`.
- View Rate Plan plan column header reads "Exclusion Plan" until a plan is set, then "Inclusion Plan".
