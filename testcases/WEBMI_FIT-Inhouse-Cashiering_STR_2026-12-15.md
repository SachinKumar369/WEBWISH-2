# WebWish QC – FIT / In-house / Cashiering checklist: test results and steps to reproduce

- **Environment:** QC2 `https://qc2.prologicfirst.in/Webwish_APP/login/z6cQJcxmrEbhhFXqdoj64Q%3D%3D`, user CR01, property **WEBMI (WEBWISHQCMI)**
- **Business date:** 02/12/2026 (system date 15/12/2026). **Tested:** 15/12/2026
- **Status key:** PASS = works as expected · FAIL = defect · PARTIAL = works with a defect · BLOCKED = could not be tested · N/A = feature not present

**Common navigation used below**
- *Open a reservation:* Guest Management → remove the "Quick Search: Expected Arrival (Today)" chip → status legend (All / Confirmed / In-House / Cancelled) → search the conf no → row **Open**.
- *New booking:* Guest Management → New Reservation → enter the date range → Next → "+" on the room type → Next → Quick Reservation panel.
- *Guest (DE) page of a multi-guest booking:* the Stay card ⋮ → Reservation Details.
- *Cashiering:* guest page → View Cashiering → enter the login password in "Validate Password" → Ok.

---

## Summary of defects

| # | Item | Defect | Severity |
|---|---|---|---|
| D1 | 1 | Linking a profile in Quick Reservation clears Domicile, Guest Class and Market Segment. The blank Domicile later blocks check-in ("Please Enter a Domicile Code (300)") | High |
| D2 | 1 | Profile search sends the Last Name as `name_First`. The grid shows "Upto 90 person(s) per room" (available rooms, not max pax). The confirmation panel shows "example@gmail.com" as the email | Low |
| D3 | 2 | The Expected Departure picker's min date is arrival+1 05:30 (time-zone offset). A cleared expected date saves as a raw 400 "One or more validation errors occurred" | Medium |
| D4 | 3 | Extending Departure and Expected Departure in one edit: the picker max is still the old departure, the value is cleared, and the server saves `exp_Date_Depart` = 1900-01-01 (blank on screen) | Medium |
| D5 | 6 | Confirming a waitlist without a room: "Room No is mandatory. (23464)" (it worked on BDAR). The room picker offers occupied/dirty rooms | Medium |
| D6 | 7 | A waitlisted reservation has no Cancel action anywhere | High |
| D7 | 8 | Copy Details: the new guest stays linked to the source guest's Profile Id. The message says "has been hold successfully" for a CONFIRMED copy. The panel shows the source guest's name | Medium |
| D8 | 10 | Bill Routing has no charge-code field. Guest Search silently ANDs with "Expected Arrival (Today)". "All Charges" saves with Account Id 0. Apply Template silently replaces all existing routes and asks to confirm twice | High |
| D9 | 11 | Task Assignment: once a User is picked, Department is disabled and saves blank. "Task Date should be Between…" is shown 3 times | Medium |
| D10 | 12 / 26 | Arrival/Departure details are truncated to 6 characters ("EK-512 DXB 10:30" → "EK-512"). Opening the Transport popup clears the typed details | Medium |
| D11 | 18 | After a rate blend the System Rate column shows 0.00 on every night | Low |
| D12 | 19 | Daily service for 03/12–06/12 projects only 3 nights. Laundry is taxed with FOOD TAX | Medium |
| D13 | 24 | No Pre-Arrival or Departure letter. Email To/CC are read-only. The letters' totals ignore the blend and services; the Amendment letter has "Dear" with no name and "Rates &amp;" | Medium |
| D14 | 25 | Sharer on a future booking: any stay update fails with raw SQL "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls' (500)". The sharer copies the primary's pax and expected arrival | High |
| D15 | 25 / 41 / 44 / 57 | Bill Summary of a shared room shows "(2 Room)" and doubles the room revenue (e.g. 6,000 for a 3,000 room) | High |
| D16 | 29 / 30 | In-house: the pax dropdown is locked, so pax can't be added or changed | Medium |
| D17 | 34 | In-house Email Id is read-only with no editor | Low |
| D18 | 35 | Paid Upgrade to B101 at 3,000: the header shows 3,000 but the current night stays 2,000 in View Rate Plan. Room Move sends `guest_Rate 0` | High |
| D19 | 38 | A cancelled guest gets "Check In" in the grid. Checkin then fails "Please Enter Room No. (205)" and Assign Room is disabled (dead end, misleading) | Medium |
| D20 | 37 | ReCheckin of a checked-out guest runs at once: no confirmation, no reason | Medium |
| D21 | 39 / 41 | The sharer rate split counts only checked-in guests: a valid 1250+1250=2500 split is rejected (344) until the sharer is checked in. "All" status legend hides the confirmed sharer | Medium |
| D22 | 40 | Rate-code change on a shared in-house room always fails 344: the new code's rate is 0 and the plan's Agreed Rate cell isn't editable | Medium |
| D23 | 43 | Sharer transfer: rate validation is inconsistent (1500+1500+3000=6000 accepted against a 3,000 room). The moving guest's rate isn't editable. A guest moved to a vacant room keeps the half rate. "Already staying" lists the moving guest in a vacant room. The vacated room isn't offered "make dirty" | High |
| D24 | 43 | A sharer added to a room reached by a type-change transfer can't be checked in: "(INVALID) Room Block update/validate failed … Status = (40)" | High |
| D25 | 44 | Laundry Allowance reverses tax at 2 %+2 % while the Laundry charge is taxed 9 %+9 %+5 % SC; a full allowance leaves 59.70 open | Medium |
| D26 | 51 | Void Reason overwrites the transaction's Reference | Low |
| D27 | 52 | Split by amount 100 of a 300 charge produced 161.43 / 138.57 | High |
| D28 | 52 / 54 | Non Room Account search can't select an account (Account Id stays empty). It also lists system accounts (Advance Deposit 400001 etc.) | Medium |
| D29 | 49 | After a partial refund the full advance can still be transferred: the folio goes to +500 debit and its Bill Summary isn't refreshed | High |
| D30 | 47 | Cancelling a reservation with a deposit gives only "Deposit Exists. Do you want to Cancel?" with no retain/refund choice (`retention_Amount 0`) | Medium |
| D31 | 56 / 58 | The checkout page's Bill Summary isn't refreshed after the late-checkout room charge | Low |
| D32 | 57 / 60 | A late-checkout room charge for one sharer also posted RMCH 1,500 + tax on the other in-house sharer | High |
| D33 | 59 | "Checkout all sharers" from Sharer Details posts no room charge. The sharer then shows Guest Rate 0.00. Checking out one sharer leaves the other on the half rate with no prompt | High |
| D34 | 59 | Special Settlement → Transfer Bill → Update does nothing (no request, no message). Release Bill re-sends the old hold reason | High |
| D35 | all | Every page load and grid save: 400 `Settings/Get_GridSettings` / `Update_GridSettings` "Invalid object name 'prm_grid_settings'" | Low |

---

## FIT

**1. Quick reservation without / with profile link** – PARTIAL (D1, D2)
1. Open a new booking for 03/12–04/12, Classic Heritage, 1 room → Next.
2. Enter Last Name, then Tab. The profile "Advance Search" opens.
3. a) Without a profile: Close the search → Confirm & Continue → "Do you want to send the confirmation letter on save?" → No.
   b) With a profile: click the link icon on a profile row → check Domicile / Guest Class / Market Segment → Confirm & Continue.
- Expected: the booking saves, and linking fills the guest from the profile without clearing mandatory fields.
- Actual: a) **100000660** saved (an auto profile was created). b) **100000661** saved, but linking cleared Domicile, Guest Class and Market Segment ("Please Enter Guest Class"). On check-in the blank Domicile gave error 300.

**2. Create reservation with expected dates** – PARTIAL (D3)
1. New booking 03/12–06/12. On the Stay #1 card click the pencil → Stay Details.
2. a) Expected Arrival = Arrival, Expected Departure = Departure → Update → save.
   b) Expected Arrival 04/12 (later than the arrival) → save.
   c) Expected Departure later than the Departure → the picker won't allow it.
   d) Clear Expected Departure → Update.
- Expected: valid dates save, and invalid ones show a clear message.
- Actual: **100000662** saved, and the expected dates are stored correctly (the BDAR defect is fixed). d) gives a raw 400 "One or more validation errors occurred". The picker min date is arrival+1 05:30.

**3. Modify reservation** – PARTIAL (D4)
1. Open 100000662 → Guest card pencil → First Name "Modified", Contact 9876543210 → Update. This passes.
2. Stay pencil → Departure 07/12 while Expected Departure is 05/12 → Update → "Expected Departure Date can only be one day less than Departure (7044)".
3. In the same edit set Departure 07/12 and Expected Departure 07/12 → Update.
- Expected: both dates saved.
- Actual: Expected Departure is cleared (the picker max is the old departure) and saved as 1900-01-01, so it shows blank. Re-opening and setting it again works.

**4. Cancel reservation** – PASS
1. Open 100000663 → Cancel → pick the Cancellation Reason (R001–R010) and fill Remarks (both mandatory) → Ok.
- Actual: "Details created/updated successfully", status CANCELLED. The log doesn't record the reason or remarks.

**5. Waitlist** – PASS
1. New booking 08/12–10/12 → Quick Reservation → **Waitlist** button → "Waitlist & Continue". This created **100000664**.

**6. Confirm waitlist** – PARTIAL (D5)
1. Open 100000664 → Confirm → "Are u want to Confirm these Guests.?" → Yes. This gives "Room No is mandatory. (23464)".
2. Assign Room (the picker also lists OC/DI rooms) → A170 → Confirm. The status changes to CONFIRMED.

**7. Cancel waitlist** – FAIL (D6)
1. Create waitlist **100000665** → open it.
- Expected: a Cancel button.
- Actual: none. More = Copy Details / Link Group / View Cashiering; the grid row has Open / Check In / Check Out / View Guest.

**8. Copy reservation** – PARTIAL (D7)
1. Open 100000661 → More → Copy Details. The panel is prefilled "Being copy From 101975261202".
2. Change the name to COPYGUEST Anil and the dates to 10/12–12/12. Copy Options = Select All → Confirm & Continue.
- Actual: **100000666** created, but still linked to the source Profile Id 15. The message says "has been hold successfully" while the status is CONFIRMED. If the arrival is changed, the expected-date pickers keep the old range until the modal is reopened.

**9. Copy details from reservation screen** – PARTIAL
- Same path as 8. The section copy options (Amenities, Billing Details, Guest Notes, Guest Options, Personal Details, Police & Sponsor, Apply Discount) were applied. Section-by-section content was not compared.

**10. Bill routing** – FAIL (D8)
1. Open 100000662 → Sections → Bill Routing → ⊕ → Department RM, Account CH, dates, Transfer To Account → "Guest ▾" → Guest → Guest Search → pick account → Save.
2. ⊕ → Department RS, Account CH → Transfer To Folio 2 → Save.
3. Apply Template "BTA" → confirm twice.
- Actual: steps 1 and 2 saved and the grid refreshed. There is no charge-code field. Guest Search returns nothing until the "Expected Arrival (Today)" quick search is removed. "All Charges" saves with Account Id 0. Step 3 **replaced every existing route** without warning.

**11. Add task (department)** – PARTIAL (D9)
1. Sections → Task Details → ⊕ → Date From/To, Status Pending, Area, Description → Save.
2. Row edit → ⊕ Task Assignment → pick User → Department becomes disabled → Save.
- Actual: the task saved, with Department blank. The date validation message is shown 3 times.

**12. Transfer details (arrival & departure)** – FAIL (D10)
1. Stay pencil → Arrival Details "EK-512 DXB 10:30", Departure Details "EK-513 BOM 22:45" → Update → reopen.
- Actual: stored as "EK-512" / "EK-513" (6 characters). The Transport for Arrival popup is empty (no masters), and closing it clears both fields.

**13. Guest image** – PASS
- Guest card pencil → image input → png → Update. The image saved (the modal stays open after Update).

**14. More images** – PARTIAL
- Sections → Personal Details → ID Image 1 / ID Image 2 / Other / Signature → Update. These saved, even without an ID type or number. There's no general "more images" gallery.

**15. Add pax / 17. Pax images** – PASS
1. Stay pencil → Adults 2 → "Accompaning Pax (0) + Add Pax" → Last Name + DOB (mandatory) + Arrival/Departure (mandatory, not prefilled) + image → Save. "Riya PAXONE" saved with an image.

**16. Modify pax** – PASS (with a note)
- Edit the pax → "Riya-Mod" saves. Reducing Adults to 1 while a pax exists gives "Total Accompany Adult Pax is more than Adult. (23471)", which is correct. Changing adults asks "System Rate has been changed to 2000…".

**18. Rate blend** – PARTIAL (D11)
1. Stay card View Rate Plan icon → double-click the Rate Code cell of 04/12 → BAR Rate1 → Ok → "System Rate Code has been Changed… Yes" → Ok → "The new agreed rate is zero for {{2026-12-04}}" → Yes.
- Actual: saved, and future postings drop 8,000 → 6,000. The System Rate column shows 0.00 on every night. The message shows a raw `{{…}}` placeholder.

**19. Autopost** – PARTIAL (D12)
- + Add Services → Laundry 150, Daily, 03/12–06/12 → Save. The Bill Summary updates only after Refresh, includes only 3 nights, and taxes Laundry as FOOD TAX 9 %+9 % + 5 % SC.

**20. Notification / Note / Messages** – PASS
- Notes ⊕ → text → Save → Save. Notifications → check-in/checkout text → Update; the toast shows when the reservation is opened. Messages ⊕ → Caller, No, Type, Message → Save (the stored text is concatenated, e.g. "Advance CallPlease call back…").

**21. Proforma** – PASS
- Bill Summary → Proforma Invoice → Date Wise / Charge Wise views.

**22. Meal plan** – BLOCKED
- WEBMI has no meal-plan control or rate code with a plan (setup).

**23. Check-in** – PARTIAL (D1)
1. Open 100000661 → Checkin → Next → Assign Room → (occupied/dirty A102 is accepted by Assign) → Checkin → "Encoder No. is not set… proceed?" Yes.
- Actual: dirty room refused (823) ✓. Missing Domicile → 300. After fixing it, checked in to A175 ✓.

**24. Documents email** – FAIL (D13)
- Sections → View/Print Documents. The types are Amendment, C Form, Confirmation, Lease Agreement, Operator/Agent Invoice, Other, Registration Card, Cancellation (disabled), Offer Letter. **No Pre-Arrival or Departure letter.** Email To/CC are read-only, and an empty To gives a mandatory error. View → the PDF has the wrong totals (2,000/night, 8,000) and a blank email; the Amendment letter starts "Dear" with no name.

**25. Sharer (add, cancel, modify, room type, rate code, agreed rate, upgrade)** – FAIL (D14, D15)
1. Open 100000662 → Sections → Sharers → ⊕ → Last Name SHARERONE, the Time fields (empty by default), Domicile, Pay By → Save. Created **101983261203**, but it copied the primary's 2 adults and expected arrival.
2. Sharer Details → guest rates 1000/1000 → Save. This passes, but the Bill Summary shows "Classic Heritage (2 Room) 12,000".
3. View all bookings → sharer ⋮ → Reservation Details → Stay pencil → change Room Type / Rate Code / Agreed Rate → Update. Every change fails with raw SQL "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls' (500)".
4. Cancel the sharer (R002). The cancel passes and the bill returns to 1 room.

## INHOUSE

**26. Departure transfer details** – FAIL (D10): saved as "AI-101" (truncated).
**27. Guest image** – PASS.
**28. More images** – PARTIAL: same Personal Details screen as item 14.
**29. Add pax / 30. Modify pax number** – FAIL (D16): in-house the Adults dropdown can't be opened and there is no + Add Pax.
**31. Rate blend** – PASS: night 2 changed to OTA2 on 100000661.
**32. Autopost** – PASS: Tips 100 daily saved.

**33. Walk-in** – PASS
1. New booking 02/12–03/12, Family Heritage → Last Name WALKINONE → **Walkin** → "Walkin & Continue". This gives "Room No is mandatory. (23464)".
2. Stay #1 pencil → Room Number → Choose Room → C102 → Agreed Rate 2500 → Update → Walkin & Continue.
- Actual: **100000670** IN-HOUSE in C102. Note: Family Heritage Rack Rate is 0.00 on WEBMI (setup).

**34. Modify in-house details** – PARTIAL (D17): Contact No and image saved; Email Id can't be entered.

**35. Room transfer** – PARTIAL (D18). Guest 100000661:
1. Transfer Room → Room Move → Next → search A176 → click the room → Next → Transfer Reason → Transfer Room → "make the room Dirty?" Yes → "Room Transfer Successful". A175 → **A176** ✓.
2. Paid Upgrade → New Room Type Classic Heritage Family → Next → B101 → Next → "System Rate has been changed to 2000. Modify the agreed rate?" Yes → Agreed Rate 3000, Reason DRMU → Transfer Room. Moved to **B101** ✓, but the current night 02/12 still shows 2,000 in View Rate Plan.
3. Free Upgrade → Family Heritage → C101 → Transfer Room. Moved to **C101** at 3,000 ✓.

**36. Room swap** – N/A: no swap function. A move into an occupied room turns the guests into sharers instead.

**37. Re-checkin a checked-out room** – PARTIAL (D20)
- Checked-out 100000671 → More → **ReCheckin**. It is IN-HOUSE again at once (A147), with no confirmation and no reason. More still lists "Process Checkout" on a checked-out guest.

**38. Check-in of a cancelled guest** – FAIL (D19)
- Guest Management → Cancelled legend → 100000660 → row **Check In** → Next → Checkin → Yes. This gives "Please Enter Room No. => … (205)", and Assign Room is disabled. A cancelled guest should either not offer Check In or be reinstated first.

**39. Check in a sharer** – PARTIAL (D21)
1. Open 100000670 (in-house) → Sections → Sharers → ⊕ IHSHARER → Save (CF).
2. Guest Management → **Confirmed** legend (it isn't listed under "All") → row Check In → Next → Checkin → "Guest(s) checked in successfully".

**40. Rate code (sharer room)** – FAIL (D22)
- View Rate Plan → Rate Code BARD → Yes → "The new agreed rate is zero…" → Yes → "Sum of guest rates is not equal to manual room rate (344)". The plan's agreed-rate cell can't be edited.

**41. Agreed rate (sharer room)** – PARTIAL (D21)
1. While the sharer is CF: Sharer Details → 1250 / 1250 (= 2,500 agreed) → Save. This gives **344**.
2. After the sharer is checked in, the same split saves. Agreed Rate 3000 with 1500/1500 → saves.

**42. Modify sharer** – PASS: sharer DE → Guest pencil → First Name "ShareMod", Contact → Update. Note: the sharer shares the primary's Profile Id.

**43. Sharer room transfer** – FAIL (D23, D24). From IHSHARER's DE page → Transfer Room:
- a) to vacant C103: page 1 lists the room's sharers (enter the staying guest's rate) → C103 → Transfer. This passes, then "Please adjust your Guest Rates Manually": the sharer kept 1,500 against a 3,000 room.
- b) to C101 occupied by one guest: the moving guest's rate isn't editable. With the existing guest at 1500 the app says the sum is wrong; it is accepted only with the existing guest at 3000 and the mover at 0.
- c) WALKINONE into C101 occupied by 2 guests: 1500/1500 + mover 3000 = 6,000 against 3,000 is **accepted**. C102 was vacated with no dirty prompt.
- d) to another type (Paid Upgrade to Classic Heritage A101): the "already staying in A101" list shows the moving guest itself. The transfer succeeds, but a sharer later added to A101 can't check in (Status 40).

**44. Post charge to a sharer** – PASS (tax defect D25)
- IHSHARER cashiering → Add Charge → search Laundry → **LACH** → 300, Reference → Post. Laundry 300 + SC 15 + CGST/SGST 28.35 each. The first tile in the search is LAAL (Laundry Allowance, −300), which reverses only 6+6 of tax.

## CASHIERING

**45. Post advance** – PASS: future 100000666 → View Cashiering → Collect Payment → Cash Collection → 2000, Reference → Post → voucher 128, folio −2,000.
**46. Void advance** – PASS: post 500 → View all transactions → tick the row → Void → reason → Save → "Selected Charges successfully Voided" (D26: the reason replaces the Reference).
**47. Retain advance** – PARTIAL (D30)
1. 100000664 → advance 1000 → Cancel (R001 + remarks) → "Deposit Exists. Do you want to Cancel..?" Yes. Cancelled, with no retention prompt.
2. Cashiering ⋮ → **Post Retention** → 600 → Post → RTDR 600, balance −400.
**48. Refund advance** – PASS: payment row → Payment Refund → cash refund 500 (666). Cancelled 664: ⋮ Post Refund → cash refund 400 → balance 0.
**49. Transfer advance** – FAIL (D29): on 666 (after the 500 refund) tick the 2,000 advance → Transfer → Account → Account Id 101975261202 → Save → success. 666 is left at +500 debit, and its Bill Summary still shows Payment −1,500.
**50. Advance applied** – PASS: new 100000671 (today) → advance 1500 → check in A147 → the advance stays on folio 1 and Due = 2,240 − 1,500 = 740.
**51. Post and void charges** – PASS: see 44 / 46 (charge and its taxes voided together).

**52. Split transaction (folio / in-house / special account)** – FAIL (D27, D28)
1. Tick Laundry 300 → Split → Amount, 100, tick "Transfer split… of selected Folio", folio 2 → Save. This gives "Split of 300 into 161.43/138.57".
2. To in-house: tick the split part → Transfer → Account → Account Id 101975261202 → Save. This passes.
3. To a special account: Transfer → Account → "Guest ▾" → Non Room Account → Search → tick FRONT OFFICE CASH SALES. Account Id is not filled. Typing **400006** manually transfers it.

**53. Post and void on audit date** – PASS: charges and voids post with business date 02/12 and system date 15/12. Night audit was **not** run (shared QC).
**54. Transfer charges to another folio / account** – PASS: Transfer → Folio 3 → "Rearrangement of Folios succeeded". Account → another guest → "Transaction Transferred successfully".

**55. Settle guest bill** – PASS
- 671 → ⋮ Process Checkout → late-checkout box (Room Charge 2,000, Post at Night Audit = No, Reference) → Next → Checkout gives "Account not balanced… (8020)" → Settlement → **Cash** → amount pre-filled 740 → Reference → Settle → Due 0.
**56. Settle and checkout** – PASS (D31): Checkout → "Guest Checked out." The page's Bill Summary didn't show the late room charge until reload.

**57. Room charge to sharers with divided rates** – PARTIAL (D15, D32): the late-checkout room charge offered to a sharer is its guest rate (1,500 of 3,000) ✓. Posting it for WALKINONE **also posted 1,500 + tax on Rakesh**. Bill Summary projects the full room for each sharer. Night-audit posting was not tested.

**58. Post charge from sharer checkout window** – PASS: on the sharer's checkout page → View Cashiering → Add Charge LACH 200 → Post → browser Back to the checkout page. The charge shows and the late charge isn't repeated. The checkout page has no direct Add Charge and no button back from cashiering.

**59. Checkout all sharers + hold / release / transfer bill** – FAIL (D33, D34)
1. Hold: WALKINONE checkout page → Special Settlement → tick Update Hold Bill → **Hold Bill** + reason → Update → success. Checkout → Sharer Details opens → tick WALKINONE → Checkout → "Guest Checked out." with 1,927.80 unpaid ✓.
2. Release: checked-out cashiering → ⋮ Special Settlement → Release Bill → "Cannot Release Bill without an Ar Id. (8010)" → pick Ar Id 2HUBMP → Release → success.
3. Transfer Bill: Special Settlement → Ar Id → Transfer Bill → Update. **Nothing happens.**
4. Checkout all: in C101 (Rakesh + SHARERTHREE) settle every account → Sharer Details → tick both → Checkout. Both are checked out, but **no room charge was posted for SHARERTHREE**. Its cashiering then shows Guest Rate 0.00. Rakesh was checked out 2 days early with no warning.

**60. Checkout one of the sharers** – PARTIAL (D33): WALKINONE checked out (step 59.1). Rakesh stayed on 1,500 for a 3,000 room with no prompt to adjust.

---

## QC data created or changed (WEBMI, business date 02/12/2026)

| Record | State now |
|---|---|
| 100000660 QRNOPROF | CANCELLED |
| 100000661 Rakesh Kumar + sharer SHARERTHREE | CHECKED OUT (C101). Domicile changed to IO, Tips service, OTA2 blend |
| 100000662 | CONFIRMED 03/12–07/12, with routes, task, notes, messages, pax, images. Sharer SHARERONE cancelled |
| 100000663 | CANCELLED |
| 100000664 WAITLIST1 | CANCELLED (advance 1000, retention 600, refund 400; balance 0) |
| 100000665 WAITLIST2 | WAITLISTED (cannot be cancelled) |
| 100000666 COPYGUEST | CONFIRMED 10/12–12/12. Folio **+500 debit** (refund left after the advance transfer) |
| 100000670 WALKINONE / IHSHARER / SHARERTWO | WALKINONE CHECKED OUT (balance 1,927.80 released to AR 2HUBMP); IHSHARER IN-HOUSE A101; SHARERTWO CANCELLED |
| 100000671 ADVAPPLY | Checked out, then ReCheckin → IN-HOUSE A147 |
| Special account 400006 FRONT OFFICE CASH SALES | +200.00 (laundry split transferred in) |
| Rooms | A175, A176, B101, C102, C103 marked dirty by transfers / checkouts |
