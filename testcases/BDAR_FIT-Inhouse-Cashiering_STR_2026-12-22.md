# WebWish QC – FIT / In-house / Cashiering checklist (60 items): results and steps to reproduce

- **Environment:** QC2 `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR01**, property **BDAR – DEMO HOTEL**
- **Business date:** 24/11/2026 (system date 21–22/12/2026). **Tested:** 21–22/12/2026
- **Status key:** PASS = works · FAIL = defect · PARTIAL = works with a defect · N/A = feature not present
- Room type used: Deluxe Marina King (DMK), rate code WLKRO (250.00 for 1 adult).

**Common navigation**
- *New booking:* Guest Management → New Reservation → type the range `DD/MM/YYYY to DD/MM/YYYY` + Enter → Next → "+" on Deluxe Marina King → Next → Quick Reservation panel.
- *Open a reservation:* Guest Management → remove the chip "Quick Search: Expected Arrival (Today)" → status legend (All / Confirmed / Inhouse / Waitlisted / Cancelled / Checked-out) → search box: conf no + Enter → row **Open**.
- *Sharer's own page:* in the grid search the conf no; each guest of the room has its own row → Open.
- *Cashiering:* guest page → View Cashiering → "Validate Password" (login password) → Ok. Page menu ⋮ (top right) holds Add Charge, Collect Payment, Process Checkout, Settlement, Special Settlement, Post Refund, Post Retention…
- *Folio transactions:* Cashiering → "View all transactions" under a folio → tick the row → bottom bar Transfer / Void / Split / Payment Refund.

---

## Summary of defects

| # | Item | Defect | Severity |
|---|---|---|---|
| B1 | 15 | Changing Adults 1 → 2 on WLKRO gives "System Rate has been changed to **-500**. Modify the agreed rate?" Yes saves Agreed Rate **-500.00** and the Bill Summary becomes 0.00. A negative rate is accepted everywhere (setup: WLKRO double rate = -500) | **Critical** |
| B2 | 25 | Any stay update on a sharer of a future booking (room type, rate code, agreed rate) fails with raw SQL "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls' (500)" | High |
| B3 | 25 | Upgrading the primary's room type (DMK → DSK) leaves the linked sharer on DMK, with no rate check. Cancelling the sharer then resets the primary's Agreed Rate to **-500.00** | High |
| B4 | 35 | Room Move sends `guest_Rate: 0`: after 114 → 120 the Guest Rate is 0.00 and the projected room revenue drops by 250. Late check-out later offers a room charge of 0.00 | High |
| B5 | 35 | Paid Upgrade to DSK at 777.66: the header shows 777.66 but the nights stay 250 / 753 and the bill is unchanged | High |
| B6 | 43 | Sharer transfer rate check is inconsistent: totals of 600 and 800 are accepted against a 400 room; a guest moved to a vacant room keeps half the rate; the moving guest is listed as "already staying" in an empty target room; the target guest's rate is changed silently (250 → 400) | High |
| B7 | 57 | Late check-out room charge for one sharer (CXCHECKIN) **also posted ROOM CHARGES 200 on the other sharer** (WALKINONE) | High |
| B8 | 59 | "Check out all sharers" posts no room charge for the second sharer; its Guest Rate becomes 0.00 | High |
| B9 | 49 | After a partial refund (100 of 300) the full 300 advance can still be transferred; the source folio is left at **+100 debit** (Due 600) | High |
| B10 | 52 | Split by Amount 100 of a 300 charge gives 139.05 / 160.95 instead of 200 / 100 (the split is taken from the pre-tax amount 239.05) | High |
| B11 | 7 | Waitlisted reservation: More → **Cancel** is listed but does nothing (no dialog, no request) | High |
| B12 | 19 / 32 | Daily services skip the last date (laundry 10–13/12 projects 10, 11, 12 only; valet 24–25/11 projects one night). A one-time service (valet 11/12) is not projected at all | Medium |
| B13 | 40 / 41 | Shared in-house room: changing a night's rate code always fails 344 (one guest-rate split can't match different nightly rates). Changing the room Agreed Rate in Sharer Details applies only to the first night | Medium |
| B14 | 59 / 39 | Adding a new sharer to an in-house room: the CF sharer can't be checked in (200 + 0 ≠ 400, 344) and the 200/200 split is refused (344) because only in-house guests count. Workaround: give the in-house guest the full rate, check in, then split | Medium |
| B15 | 10 | Bill Routing: no charge-code field; Account list isn't filtered by Department; "All Charges" saves with **no Account Id** ("success"); Apply Template asks twice, then silently replaces every existing route (and the All Charges route). Guest Search returns nothing until the default quick search "Expected Arrival (Today)" is switched off | Medium |
| B16 | 12 / 26 | Arrival / Departure Details are stored as 6 characters ("EK-512 DXB 10:30" → "EK-512", "AI-101 DXB-BOM 23:55" → "AI-101") | Medium |
| B17 | 24 / 3 / 13 / 34 | Guest Email can't be entered anywhere (guest card, Personal Details: read-only), so Documents → Email always fails "Please Fill All *Mandatory Fields". The input's `type` attribute is the literal text `allowMultiple ? 'text' : 'email'`. No Pre-Arrival or Departure letter type | Medium |
| B18 | 1 | Linking a profile in Quick Reservation clears Guest Class (default Regular Guest), Market Segment, Business Source and Domicile; the profile's mobile number isn't brought in | Medium |
| B19 | 23 | Domicile isn't mandatory when booking but check-in fails "Please Enter a Domicile Code (300)" after the encoder prompt. The check-in room picker lists occupied rooms (416, 418, 716, 902 "DI OC") | Medium |
| B20 | 38 | Cancelled guest: Guest Management row offers **Check In** → Checkin fails "Please Enter Room No. (205)" while Assign Room is disabled (dead end). The real path is More → Recreate | Medium |
| B21 | 29 / 30 | In-house: the Rooms & No. of Guest selector is locked (`pointer-events: none`) and there's no "+ Add Pax" | Medium |
| B22 | 8 / 9 / 38 | Copy Details / Recreate: new guest keeps the source Profile Id; message says "has been **hold** successfully" for a CONFIRMED copy; Personal Details images, bill routing, tasks, services, pax, meal plan and rate blend aren't copied; the source's -500 agreed rate is copied | Medium |
| B23 | 47 | Cancelling with a deposit only asks "Deposit Exists. Do you want to Cancel..?" – no retain / refund choice | Low |
| B24 | 37 | ReCheckin runs immediately with no confirmation or reason; a checked-out guest still shows Process Checkout and Change Room | Low |
| B25 | 18 / 22 | BRBB night (inclusion BEV) posts everything to Room (no F&B split), while a Breakfast-BB plan set in the grid does split (MPBF + MPBV). System Rate column shows -500.00 on WKRO nights | Low |
| B26 | 20 | Guest message text silently cut to 40 characters ("…airport picku") | Low |
| B27 | 11 | One Save on Task Details produced the task twice in the list; success swal shown twice | Low |
| B28 | 33 / 42 | Walk-in / sharer arrival time differs by 4 h between Sharer Details (05:01) and the grid (09:01) | Low |
| B29 | 56 | Checkout page Bill Summary isn't refreshed after the late-checkout posting | Low |
| B30 | 8 | In the copy panel, picking an Arrival after the current Departure clears it ("Arrival date cannot be greater than the Departure date"); picking a Departure then gives raw 400 "One or more validation errors occurred" | Low |

**Fixed / better than the WEBMI run (15/12):** expected arrival/departure now save correctly (item 2); departure + expected departure extend together (item 3); waitlist confirms without a room (item 6); a Cancel entry now exists for waitlists (but is dead, B11); Transfer Bill works (item 59); bill summary of a shared room no longer doubles. **Correction:** the Guest / Non Room Account search *can* return a selection – click the **→ arrow** at the end of the row (ticking the checkbox or double-clicking does nothing).

---

## FIT

**1. Quick reservation without / with profile link** – PARTIAL (B18)
1. New booking 10/12–12/12, DMK, 1 room → Next.
2. Last Name, Tab → "Advance Search" opens.
   a) Close it → Market Segment, Business Source → Confirm & Continue → "send the confirmation letter?" No → **10149736**.
   b) Last Name KUMAR → click the link icon on profile 329902 "Kumar Kamal" → Domicile, Guest Class, Market Segment, Business Source are now empty → refill → save → **10149737**.
- Expected: linking fills the guest from the profile and keeps mandatory defaults. Actual: b) cleared Guest Class (was Regular Guest) and the other codes; profile mobile not copied. The confirmation panel shows "example@gmail.com" as the email.

**2. Create reservation with expected dates** – PASS
1. New booking 10/12–13/12 → Stay #1 pencil → Expected arrival = 11/12 (> arrival), Expected departure = 12/12 (< departure) → Update → save → **10149738**.
2. Open 10149738: Expected Arrival 11/12, Expected Departure 12/12 stored. (arr = exp arr: 10149736.)

**3. Modify reservation** – PASS (B17)
1. 10149738 → Guest pencil → First Name "Modified", Contact 0501234567 → Update ✓ (Email field read-only).
2. Stay pencil → Departure 14/12 and Expected departure 14/12 → Update ✓ (both saved).

**4. Cancel reservation** – PASS: 10149736 → Cancel → Cancellation Reason + Remarks (both mandatory) → Ok → CANCELLED.

**5. Waitlist** – PASS: New booking 15/12–17/12 → **Waitlist** → "Waitlist & Continue" → **10149739**, **10149740**.

**6. Confirm waitlist** – PASS: 10149739 → Confirm → "Are u want to Confirm these Guests.?" Yes → CONFIRMED (no room needed).

**7. Cancel waitlist** – FAIL (B11): 10149740 (Waitlisted legend) → More → Cancel → nothing happens (no dialog, no API call).

**8. Copy reservation** – PARTIAL (B22, B30)
1. 10149738 → More → Copy Details ("Being copy From 107581261210") → Last Name COPYGUEST → Stay pencil → Departure 20/12 first, then Arrival 18/12 (other order gives B30) → Update → Confirm & Continue → Copy Options (all pre-ticked) → Ok.
- Actual: **10149741** created ("…has been hold successfully" although CONFIRMED), still on the source Profile Id 455903.

**9. Copy details from reservation screen** – PARTIAL (B22): same path, defaults ticked → **10149766**. Notes copied ✓; Personal Details images, bill routing, task, services, pax, meal plan, rate blend and notifications not copied; Agreed Rate -500 copied.

**10. Bill routing** – FAIL (B15)
1. 10149738 → Sections → Bill Routing → ⊕ → Department ROOMS, Account (any, e.g. MEETING ROOM RENTAL – list not filtered), Transfer To Folio 2 → Save ✓.
2. ⊕ → Department ROOM SERVICE, Account BEVERAGES → Transfer To Account → "Guest ▾" → Guest → Confirmation 10149737 → Search → **no rows** → click "Expected Arrival (Today)" to switch it off → Search → row → click the **→ arrow** → Account Id filled → Save ✓.
3. All Charges → Save with Account Id empty → "Details created/updated successfully".
4. Templates → "BTA – BILL TO AGENT" → Apply Template → confirm twice → all existing routes replaced by RM/CH → folio 2.
- No charge-code field anywhere (only Department + Account).

**11. Add task (department)** – PASS (B27)
1. Sections → Task Details → ⊕ → Date From 10/12, To 11/12, Status Pending, Area CAR PARKING, Description → Save.
2. Row edit (pencil) → Task Assignment ⊕ → Department (All Departments) → User becomes disabled (and vice-versa) → Description, Task / Expected / Alert dates → Save → Update. One assignment line per department.

**12. Transfer details (arrival & departure)** – FAIL (B16): Stay pencil → Arrival Details "EK-512 DXB 10:30", Departure Details "EK-513 BOM 22:45" → Update → stored "EK-512" / "EK-513".

**13. Guest image** – PASS: Guest pencil → image upload (png) → Update ✓ (modal stays open after Update).

**14. More images** – PASS (note): Sections → Personal Details → 4 unlabeled image slots → upload → Update ✓; saved without ID type/number.

**15. Add pax** – PASS (B1 found here)
1. Stay pencil → Rooms & No. of Guest → Adults + → "System Rate has been changed to **-500**…" → (Yes gives Agreed -500 → saved, Bill 0.00 – **B1**). Set Agreed Rate 500 → Update.
2. "Accompaning Pax (0) + Add Pax" → Last Name PAXONE, First Riya, Arrival/Departure 10/12–14/12, DOB 15/05/1995 (Age 31), image → Save ✓.

**16. Modify pax** – PASS: Accompaning Pax → pencil on the pax card → First Name "Riya-Mod" → Save ✓. Adults 2 → 1 while a pax exists → "Total Accompany Adult Pax is more than Adult. (23471)" ✓.

**17. Pax images** – PASS (image shown on the pax card).

**18. Rate blend** – PASS (B25): Stay card "View Rate Plan" icon → double-click Rate Type of 11/12 → BARBB → Yes → Ok → night 1,500, total 3,000 ✓.

**19. Autopost charges** – FAIL (B12): + Add Services → LAUNDRY GUEST (10/12–13/12, 150, Daily) + VALET PARKING (11/12, 50, once) → Save → Proforma Invoice: laundry on 10, 11, 12 only; no valet line.

**20. Notification / note / messages** – PASS (B26): Notes ⊕ → text → Save → Save ✓; Notifications → Access / Check-in tabs → Update ✓ (Access text pops up when the booking is opened); Messages ⊕ → Caller, Caller No, Type, Message → Save ✓ (text cut to 40 chars).

**21. Proforma invoice** – PASS: Bill Summary → Proforma Invoice → Date Wise / Charge Wise views.

**22. Meal plan** – PASS: View Rate Plan → double-click "Inclusion Plan" cell of 10/12 → Breakfast - BB → Ok → Meal Plan BF; proforma shows MEAL BREAK FAST + MEAL PLAN BEVERAGE.

**23. Check-in** – PARTIAL (B19)
1. New booking 24/11–26/11 → **10149750** → Checkin → Next → Assign Room (picker also lists OC rooms) → 114 → Checkin → "Encoder No. is not set… proceed?" Yes → "Please Enter a Domicile Code (300)".
2. Guest pencil → Domicile India → Update → Checkin → "Guest(s) checked in successfully" ✓.

**24. Documents – email** – FAIL (B17): Sections → View/Print Documents → types: Amendment, C Form, Confirmation, Lease Agreement, Operator/Agent Invoice, Other, Registration Card, Cancellation (only on cancelled bookings), Offer Letter – **no Pre-Arrival / Departure**. Email mode → To/CC read-only and empty → Email → "Please Fill All *Mandatory Fields..!". View works (Confirmation, Amendment; Cancellation on 10149736).

**25. Sharer** – FAIL (B2, B3)
1. 10149738 → Sections → Sharers → ⊕ → Last Name SHARERONE, both Time* fields, Domicile, Pay By → Save ✓ (sharer copies the primary's 2 adults and contact no).
2. Guest Rate 250 / 250 → Save ✓ (grid row still shows the sharer at 0.00).
3. Sharer's page → Stay pencil → change Room Type / Rate Code / Agreed Rate → Update → raw SQL PK error (500) every time.
4. Primary's page → Stay pencil → Room Type Deluxe Sea King → Yes → Update ✓ → sharer still DMK.
5. Sharer's page → Cancel (reason + remarks) ✓ → primary's Agreed Rate becomes -500.00.

## INHOUSE (10149750 CHECKINONE, 10149752 WALKINONE)

**26. Departure transfer details** – FAIL (B16): stored "AI-101".
**27. Guest image** – PASS. **28. More images** – PASS (Personal Details, 4 slots).
**29. Add pax / 30. Modify pax** – FAIL (B21).
**31. Rate blend** – PASS: night 25/11 → BARRO 753 → due 1,003.
**32. Autopost** – PARTIAL (B12): Valet 50 daily 24–25/11 → projected 50 once.
**33. Walk-in** – PASS: New booking 24/11–26/11 → Last Name WALKINONE → **Walkin** → Stay #1 pencil → Room Number → 118 → Update → Domicile India → "Walkin & Continue" → **10149752** IN-HOUSE (room no and domicile needed).
**34. Modify in-house details** – PARTIAL (B17): name / contact saved; email not enterable.

**35. Room transfer** – FAIL (B4, B5) on 10149750 → Transfer Room:
1. Room Move → Next → room 120 → Next → reason → Transfer Room → "make the room Dirty?" Yes → "Room Transfer Successful" → Guest Rate 0.00, bill 1,065.75 → 815.75.
2. Paid Upgrade → New Room Type Deluxe Sea King → room 113 → Yes (777.66) → reason DRMU → Transfer → header 777.66, nights 250 / 753, bill unchanged.
3. Free Upgrade → One Bedroom City → room 236 → Transfer ✓ (rate kept).
- The transfer room list shows only HK status ("122 [IN]"), so occupied rooms look vacant.

**36. Room swap** – N/A: Transfer Room offers Room Move / Paid Upgrade / Free Upgrade only; moving into an occupied room makes the guests sharers.

**37. Re-checkin** – PARTIAL (B24): checked-out 10149761 → More → ReCheckin → "Guest(s) checked in successfully" at once (room 324 DI).

**38. Check-in cancelled guest** – FAIL (B20): cancel today-arrival **10149756** → Guest Management → Cancelled → row Check In → Next → Checkin → 205; Assign Room disabled. Workaround: More → **Recreate** → **10149759** → Checkin → Assign Room 122 → checked in ✓.

**39. Check in sharer** – PASS: 10149752 → Sections → Sharers → ⊕ IHSHARER → Save → tick IHSHARER → Checkin → Yes → checked in ✓.

**40. Rate code (shared room)** – FAIL (B13): View Rate Plan → 25/11 → BARRO → Yes → Ok → "Sum of guest rates is not equal to manual room rate (344)".

**41. Agreed rate (shared room)** – PARTIAL (B13): Sharer Details → 125 / 125 → Save ✓. Agreed Rate 400 + 200 / 200 → Save ✓ but View Rate Plan: 24/11 = 400, 25/11 = 250.

**42. Modify sharer** – PASS: IHSHARER page → Guest pencil → First Name ShareMod, Contact → Update ✓.

**43. Sharer room transfer** – FAIL (B6). From the sharer's page → Transfer Room → first page: tick the moving guest, enter the staying guests' rates:
- b) IHSHARER → 122 (CXCHECKIN alone): 200 for CXCHECKIN refused; accepted only with CXCHECKIN = 400 → IHSHARER keeps 200 (room 600 vs 400), CXCHECKIN's rate silently 250 → 400. "Please adjust your Guest Rates Manually".
- a) IHSHARER → vacant 222: moved, keeps 200 against a 400 room.
- c) CXCHECKIN → 222 (WALKINONE + IHSHARER): 200 + 200 + mover 400 = 800 vs 400 accepted.
- d) IHSHARER → Paid Upgrade Deluxe Sea King, vacant 309: final page lists IHSHARER as "already staying in new room# 309"; Agreed 777.66 → transferred.

**44. Post charge to a sharer** – PASS: WALKINONE cashiering → Add Charge → LAUNDRY GUEST (LDLG) 100, Reference → Post ✓.

## CASHIERING

**45. Post advance** – PASS: 10149741 → View Cashiering → Collect Payment → CASH COLLECTION (CACO) → 300, Reference → Post → Print Voucher? No → folio -300.
**46. Void advance** – PASS: post 100 → View all transactions → tick → Void → reason → Save → "Selected Charges successfully Voided".
**47. Retain advance** – PARTIAL (B23): 10149739 → advance 200 → Cancel → "Deposit Exists. Do you want to Cancel..?" Yes → cashiering ⋮ Post Retention 150 ✓ → ⋮ Post Refund → CASH REFUND 50 (amount not pre-filled) ✓ → balance 0.
**48. Refund advance** – PASS: 10149741 tick the 300 → Payment Refund → CASH REFUND (pre-filled 300) → 100 → Post ✓.
**49. Transfer advance** – FAIL (B9): tick the 300 advance → Transfer → Account → Account Id 107600261124 → Save → success; 10149741 left at +100, Due 600.
**50. Advance applied** – PASS: **10149761** (24/11–25/11) → advance 200 → check in 324 → Due 250 − 200 = 50.
**51. Post & void charge** – PASS: Add Charge LDLG 120 → tick → Void → reason → voided with its taxes.
**52. Split transaction** – FAIL (B10): LDLG 300 → tick → Split → Amount, 100, "Transfer split… of selected Folio" on, folio 2 → Save → folio 1 139.05 / folio 2 160.95. Then folio-2 part → Transfer → Account → "Guest ▾" → Non Room Account → Search → **→ arrow** on FRONT OFFICE CASH SALES 400006 → Save ✓ (the list also shows system accounts 400001–400008).
**53. Post & void on audit date** – PASS: all postings/voids carry business date 24/11 (system date 22/12). Night audit not run (shared QC).
**54. Transfer charges** – PASS: LDLG 80 → Transfer → Folio 3 → "Rearrangement of Folios succeeded"; → Account 107600261124 → "Transaction Transferred successfully".
**55. Settle guest bill** – PASS: 10149761 → ⋮ Process Checkout → late-checkout box (250, Post at Night Audit = No, Reference) → Next → Checkout → "Account not balanced (8020)" → Settlement → CASH (pre-filled 189.05) → Reference → Settle ✓.
**56. Settle and checkout** – PASS (B29): Checkout → "Guest Checked out.".
**57. Room charge to sharers with divided rates** – FAIL (B7): CXCHECKIN → Process Checkout → late charge offered 200 (its share ✓) → No → Next → WALKINONE's folio now also has ROOM CHARGES 200.
**58. Post charge from sharer checkout window** – PASS: WALKINONE Process Checkout → Next → View Cashiering → Add Charge LDLG 50 → Post → browser Back → checkout page, Due 350 (no button back from cashiering).
**59. Checkout all sharers + hold / release / transfer bill** – PARTIAL (B8, B14)
1. WALKINONE checkout page → Special Settlement → tick Update Hold Bill → Hold Bill + reason → Update ✓.
2. Checkout → Sharer Details → tick WALKINONE + SHARERTWO → Checkout → both CHECKED OUT; WALKINONE leaves 350 on hold; SHARERTWO no room charge, Guest Rate 0.00, no early-departure warning.
3. Checked-out WALKINONE cashiering → ⋮ Special Settlement → Release Bill → "Cannot Release Bill without an Ar Id (8010)" → Ar Id GOV3037 → Update ✓ (old hold reason re-sent).
4. 10149750 (bill held, checked out) → ⋮ Special Settlement → Update Hold Bill → Transfer Bill → Update → "Transfer Bill" panel → Account Id 107611261124 → Save ✓ (folio 0, IHSHARER -220).
**60. Checkout one of the sharers** – PARTIAL: CXCHECKIN settled (Cash 200) → Checkout → Sharer Details → tick CXCHECKIN → Checkout ✓; WALKINONE stays on 200 of a 400 room with no prompt.

---

## QC data created or changed (BDAR, business date 24/11/2026)

| Record | State now |
|---|---|
| 10149736 QRNOPROF | CANCELLED |
| 10149737 Kumar Kamal (profile 329902) | CONFIRMED 10–12/12 |
| 10149738 EXPDATES (+ sharer SHARERONE cancelled) | CONFIRMED 10–14/12, DSK, **Agreed Rate -500.00**; routes, task, notes, notifications, message, pax, images, services, rate blend |
| 10149739 WAITLISTONE | CANCELLED (advance 200 → retention 150, refund 50; balance 0) |
| 10149740 WAITLISTTWO | WAITLISTED (cannot be cancelled) |
| 10149741 COPYGUEST | CONFIRMED 18–20/12, folio **+100 debit** |
| 10149750 CHECKINONE | CHECKED OUT (OBC 236); bill transferred to 107611261124 |
| 10149752 WALKINONE / IHSHARER / SHARERTWO | WALKINONE checked out, 350 released to AR **GOV3037**; SHARERTWO checked out; **IHSHARER IN-HOUSE DSK 309, balance -220** |
| 10149756 CXCHECKIN | CANCELLED → recreated as 10149759 (checked out, room 122) |
| 10149761 ADVAPPLY | checked out, then ReCheckin → **IN-HOUSE 324** |
| 10149766 COPYTWO | CONFIRMED 10–14/12 (copy of 10149738) |
| Special account 400006 FRONT OFFICE CASH SALES | +160.95 (split part transferred in) |
| Rooms | 114, 118, 120, 113, 122, 222, 324 left dirty by moves / check-outs |
