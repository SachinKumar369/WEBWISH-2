# WebWish QC – FIT / In-house / Cashiering checklist (60 items): results and steps to reproduce

- **Environment:** QC2 `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR01**, property **BDAR – DEMO HOTEL**
- **Tested:** 26/12/2026 (system date). **Business date:** 24/11/2026, then **25/11/2026** from about 12:16, when another user (Harshit) ran the night audit during the run. Items 50–60 were tested on 25/11.
- **Status key:** PASS = works · FAIL = defect · PARTIAL = works with a defect · N/A = feature not present
- Room type used: **Classic Pool King (DMK)** (renamed from "Deluxe Marina King" on 23/12), rate code **WLKRO** (250.00 for 1 adult).
- Defect numbers B1–B30 are the same as in the previous run (`BDAR_FIT-Inhouse-Cashiering_STR_2026-12-22.md`). New defects are N1–N7.

**Common navigation**
- *New booking:* Guest Management → New Reservation → type the range `DD/MM/YYYY to DD/MM/YYYY` + Enter → Next → "+" on Classic Pool King → Next → Quick Reservation panel. Last Name + Tab opens "Advance Search": Close it (or link a profile) → Market Segment, Business Source → Confirm & Continue → "send the confirmation letter on save?" No.
- *Open a reservation:* Guest Management → remove the chip "Quick Search: Expected Arrival (Today)" → status legend (All / Confirmed / Inhouse / Waitlisted / Cancelled) → search box: conf no + Enter → row **Open**.
- *Sharer's own page:* in the grid search the conf no; every guest of the room has its own row → Open.
- *Cashiering:* guest page → View Cashiering → "Validate Password" (login password) → Ok. The page menu ⋮ (top right) holds Add Charge, Collect Payment, Process Checkout, Settlement, Special Settlement, Post Refund, Post Retention…
- *Folio transactions:* Cashiering → "View all transactions" under a folio → tick the row → bottom bar Transfer / Void / Split / Payment Refund.

---

## Summary

| Area | PASS | PARTIAL | FAIL | N/A |
|---|---|---|---|---|
| FIT (1–25) | 15 | 4 | 6 | 0 |
| In-house (26–44) | 7 | 3 | 8 | 1 |
| Cashiering (45–60) | 10 | 4 | 2 | 0 |

### Defects still open (re-confirmed today)

| # | Item | Defect | Severity |
|---|---|---|---|
| B1 | 15, 8 | Adults 1 → 2 on WLKRO: "System Rate has been changed to **-500**. Modify the agreed rate?" Yes saves Agreed Rate **-500.00**. The same prompt comes back in the Copy panel whenever the dates of a 2-adult booking are changed | **Critical** |
| B4 | 35 | Room Move sends `guest_Rate: 0`. Due dropped 1,065.75 → 815.75, and **the night audit then posted no room charge at all** for that guest (only the valet service). Real revenue loss | **Critical** |
| B2 | 25 | Any stay Update on a sharer of a future booking (rate code, agreed rate, room type, even with no change) fails with raw SQL "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls' (500)" | High |
| B3 | 25 | Upgrading the primary's room type (DMK → DSK) leaves the sharer on DMK. Cancelling the sharer then resets the primary's Agreed Rate to **-500.00** | High |
| B5 | 35 | Paid Upgrade to OBC at 1,372.34: header shows 1,372.34, nights stay at 250 / 753, bill unchanged | High |
| B6 | 43 | Sharer transfer rate check is inconsistent: 400 + 200 = 600 accepted against a 400 room; a sharer moved to a vacant room keeps half the rate; the moving guest is listed as "already staying" in an empty target room; the target guest's rate is changed silently (250 → 400) | High |
| B9 | 49 | After a partial refund (100 of 300) the full 300 advance can still be transferred; the source folio is left at **+100 debit** (Due 1,100) | High |
| B10 | 52 | Split by Amount 100 of a 300 charge gives 139.05 / 160.95 instead of 200 / 100 ("Split of 239.05", the pre-tax amount) | High |
| B11 | 7 | Waitlisted reservation: More → **Cancel** does nothing (no dialog, no request) | High |
| B12 | 19, 32 | Daily services skip the last date (laundry 08–11/12 projected on 08, 09, 10 only; valet 24–25/11 on 24/11 only). A one-time service (valet 09/12) is not projected at all | Medium |
| B13 | 40, 41 | Shared in-house room: a night's rate-code change always fails 344. A new room Agreed Rate (400) in Sharer Details is applied only to the first night | Medium |
| B14 | 25, 57 | Sharer rate split is refused (344) or silently not saved while a sharer is CF (see N2) | Medium |
| B15 | 10 | Bill Routing: no charge-code field; Account list not filtered by Department (same 20+ accounts before and after picking ROOMS); "All Charges" saves with **Account Id empty** ("success"); Apply Template silently replaces every existing route (now asks once instead of twice); Guest Search returns nothing until "Expected Arrival (Today)" is switched off | Medium |
| B16 | 12, 26 | Arrival / Departure Details stored as 6 characters ("EK-512 DXB 10:30" → "EK-512", "AI-101 DXB-BOM 23:55" → "AI-101") | Medium |
| B17 | 3, 24, 34 | Guest Email can't be entered anywhere (read-only); Documents → Email always fails "Please Fill All *Mandatory Fields..!"; input `type` attribute is the literal text `allowMultiple ? 'text' : 'email'`. No Pre-Arrival or Departure letter type | Medium |
| B18 | 1 | Linking a profile in Quick Reservation clears Guest Class (default Regular Guest) and leaves Domicile empty | Medium |
| B19 | 23, 38 | Domicile isn't mandatory when booking, but check-in fails "Please Enter a Domicile Code (300)". The check-in room picker lists occupied rooms (416, 418, 716, 902 "OC") | Medium |
| B20 | 38 | Cancelled guest: grid row offers **Check In** → Checkin fails "Please Enter Room No. (205)" while Assign Room is disabled. Workaround: More → Recreate | Medium |
| B21 | 29, 30 | In-house: Rooms & No. of Guest selector locked (`pointer-events: none`), no "+ Add Pax" | Medium |
| B22 | 8, 9 | Copy keeps the source Profile Id; message says "has been **hold** successfully" for a CONFIRMED copy; Personal Details images are not copied although "Personal Details" is ticked; bill routing, task, services, pax, meal plan, arrival/departure details not copied | Medium |
| B8 | 59 | "Check out all sharers": afterwards the second sharer shows Guest Rate 0.00 | Medium |
| B23 | 47 | Cancelling with a deposit only asks "Deposit Exists. Do you want to Cancel..?", no retain / refund choice | Low |
| B24 | 37 | ReCheckin runs at once with no confirmation; a checked-out guest still shows Process Checkout and Change Room | Low |
| B26 | 20 | Guest message text cut to 40 characters ("…airport picku") | Low |
| B28 | 39, 60 | Sharer arrival time in Sharer Details is 4 h earlier than in the grid (07:58 vs 11:58) | Low |
| B30 | 8 | Copy panel: picking an Arrival after the current Departure clears it ("Arrival date cannot be greater than the Departure date"); pick the Departure first | Low |

### New defects (found today)

| # | Item | Defect | Severity |
|---|---|---|---|
| N2 | 25 | Future booking, sharer rate split 250 / 250 → Save says "Details created/updated successfully" and the request carries 250 / 250, but the server keeps the sharer at **0.00** (GetSharer returns `guest_Rate: 0`) | High |
| N3 | 57 (setup) | Sharer added to an in-house room: the form defaults Arrival to the primary's arrival (already in the past) → "Date Cannot Be Less than Business Date (206)"; the form accepts a Departure after the main guest's departure, and check-in then fails "Sharer Contiguity Error (832)". After shortening the departure on the sharer's page, Sharer Details still shows the old date and check-in still fails 832 | Medium |
| N4 | 57 | Process Checkout of sharer IHSHARER (Guest Rate 200): the late-checkout box offers "Room Charge amount to be posted **0.00**" (read-only) | Medium |
| N6 | 37 | ReCheckin moves Departure to business date + 1 (26/11) but leaves Expected Departure at 25/11; the room shows DI (dirty) for an in-house guest | Low |
| N7 | 35 | After Paid / Free Upgrade the Bill Summary still names the old room type ("Classic Pool King") | Low |
| N1 | 2 | Intermittent: Quick Reservation → Stay pencil → Expected arrival/departure → Update showed raw "Error One or more validation errors occurred." (values were still saved); not reproduced on a second try | Low |
| N5 | 18 | View Rate Plan column header reads "Exclusion Plan" until a meal plan is set, then "Inclusion Plan" | Low |

### Fixed or better than the 22/12 run
- **B7 not reproduced:** late check-out room charge for one sharer no longer appears on the other sharer (room 104: each sharer got exactly one 125 charge).
- **B25 fixed:** a BRBB night now splits into ROOM CHARGES + MEAL BREAK FAST + MEAL PLAN BEVERAGE.
- **B27 not reproduced:** one Save on Task Details now creates one task, with one success message.
- Night-audit room posting for sharers with divided rates is correct (200 / 200 posted on each sharer's folio).

---

## FIT

**1. Quick reservation without / with profile link** – PARTIAL (B18)
1. New booking 05/12–07/12, Classic Pool King, 1 room → Next.
2. a) Last Name QRNOPROF, Tab → Close "Advance Search" → Market Segment, Business Source → Confirm & Continue → No → **10149919** ✓.
   b) Last Name KUMAR, Tab → in "Advance Search" click the link icon on profile 428070 → **Guest Class is now empty** (was Regular Guest), Domicile empty → refill → save → **10149920**.
- Expected: linking fills the guest from the profile and keeps the mandatory defaults. Actual: Guest Class cleared.

**2. Create reservation with expected dates** – PASS (N1)
1. New booking 08/12–11/12 → Stay #1 pencil → Expected arrival 09/12 (> arrival), Expected departure 10/12 (< departure) → Update → save → **10149921**.
2. Open 10149921: Expected Arrival 09/12, Expected Departure 10/12 stored ✓ (arr = exp arr: 10149919).
- Once, Update showed raw "One or more validation errors occurred." although the dates were kept (N1).

**3. Modify reservation** – PASS (B17)
1. 10149921 → Guest pencil → First Name "Modified", Contact 0501234567 → Update ✓. Email field read-only.
2. Stay pencil → Departure 12/12 and Expected departure 12/12 → Update ✓ (both saved, 4 nights).

**4. Cancel reservation** – PASS: 10149919 → Cancel → Cancellation Reason + Remarks (both mandatory) → Ok → CANCELLED.

**5. Waitlist** – PASS: New booking 14/12–16/12 → **Waitlist** → "Waitlist & Continue" → **10149922**, **10149923**.

**6. Confirm waitlist** – PASS: 10149922 (Waitlisted legend) → Confirm → "Are u want to Confirm these Guests.?" Yes → CONFIRMED.

**7. Cancel waitlist** – FAIL (B11)
1. Open 10149923 (Waitlisted legend) → More → Cancel.
- Expected: Cancel Reservation dialog. Actual: nothing happens, no API call.

**8. Copy reservation** – PARTIAL (B1, B22, B30)
1. 10149921 → More → Copy Details ("Being copy From 107846261208") → Last Name COPYGUEST.
2. Stay pencil → pick Arrival 18/12 first → swal "Arrival date cannot be greater than the Departure date", Arrival cleared (B30).
3. Pick Departure 20/12 first, then Arrival 18/12 → swal "System Rate has been changed to -500…" (B1) → No → Agreed Rate 500 → Update → Confirm & Continue → Copy Options (all 7 pre-ticked) → Ok → No.
- Actual: **10149925** created, message "…has been **hold** successfully" while it is CONFIRMED; Profile Id 456092 = the source's profile.

**9. Copy details from reservation screen** – PARTIAL (B22): open 10149925 and compare with 10149921.
- Copied: guest notes, contact, rate. **Not copied:** Personal Details images (option ticked), bill routing, task, services, pax, meal plan, arrival/departure details.

**10. Bill routing** – FAIL (B15)
1. 10149921 → Sections → Bill Routing → Specific Charge → ⊕ → Bill Mask: fields are only Department*, Account*, Date From/To, Transfer To Account / Folio (**no charge code**).
2. Department ROOMS → Account list is the same full list as before (not filtered); Account MEETING ROOM RENTAL → Transfer To Folio → folio icon 2 → Save ✓.
3. ⊕ → Department ROOM SERVICE, Account BEVERAGES → Transfer To Account → "Guest ▾" → Guest → Confirmation Number 10149920 → Search → **0 rows** → click "Expected Arrival (Today)" to switch it off → Search → 1 row → click the **→ arrow** → Account Id 107845261205 → Save ✓.
4. All Charges → Date From/To filled, **Account Id* empty** → Save → "Details created/updated successfully".
5. Templates "BTA - BILL TO AGENT" → Apply Template → "Do you want to Apply this Template." Yes → both routes replaced by one RM/CH → folio 2 route, no warning.

**11. Add task (department)** – PASS
1. Sections → Task Details → ⊕ → Date From 08/12, To 09/12, Status Pending, Area CAR PARKING, Description → Save → one row ✓.
2. Row edit icon → Task Assignment ⊕ → Department HOUSE KEEPING (User becomes disabled) → Task Description, Task 08/12, Expected 09/12, Alert 08/12 → Save → Update ✓.

**12. Transfer details (arrival & departure)** – FAIL (B16)
1. Stay pencil → Arrival Details "EK-512 DXB 10:30", Departure Details "EK-513 BOM 22:45" (maxlength 255) → Update.
- Expected: full text stored. Actual: "EK-512" / "EK-513".

**13. Guest image** – PASS: Guest pencil → image upload (png) → Update ✓ (modal stays open after Update).

**14. More images** – PASS: Sections → Personal Details → 4 unlabeled image slots → upload → Update → reopen: 4 images ✓.

**15. Add pax** – PASS (B1)
1. Stay pencil → Rooms & No. of Guest → Adults + → "System Rate has been changed to **-500**. Do you want to modify the agreed rate.?" → Yes → Agreed Rate **-500.00** (B1). Set Agreed Rate 500 → Update ✓.
2. "Accompaning Pax (0) + Add Pax" → Last Name PAXONE, First Riya, Arrival/Departure 08/12–12/12, DOB 15/05/1995 (Age 31), image → Save ✓.

**16. Modify pax** – PASS: Accompaning Pax → pencil on the card → First Name "Riya-Mod" → Save ✓. Adults 2 → 1 while a pax exists → Update → "Total Accompany Adult Pax is more than Adult. (23471)" ✓.

**17. Pax images** – PASS (image shown on the pax card).

**18. Rate blend** – PASS (N5): Stay card "View Rate Plan" icon → double-click Rate Type of 09/12 → BARBB → Ok → night 1,500, total 3,000 ✓; proforma splits it into room + breakfast + beverage (B25 fixed).

**19. Autopost charges** – FAIL (B12)
1. + Add Services → tick LAUNDRY GUEST + VALET PARKING → Next.
2. Laundry 08/12–11/12, 150, Daily; Valet 09/12 (single date), 50 → Save ✓.
3. Bill Summary → Proforma Invoice.
- Expected: laundry on 08, 09, 10, 11/12; valet on 09/12. Actual: laundry on 08, 09, 10 only; no valet line at all.

**20. Notification / note / messages** – PASS (B26)
1. Sections → Notes → ⊕ → text → Save → outer Save ✓.
2. Sections → Notifications → Access text → Update ✓ (pops up as an "i" message when the booking is opened ✓); Check-in Notification tab → Update ✓.
3. Sections → Messages → ⊕ → Caller, Caller No, Message Type, Message "Please call back regarding airport pickup" → Save → stored "…airport picku" (40 chars).

**21. Proforma invoice** – PASS: Bill Summary → Proforma Invoice → Date Wise / Charge Wise / Date & Charge Wise views.

**22. Meal plan** – PASS: View Rate Plan → double-click the plan cell of 08/12 → Breakfast - BB → Ok → Meal Plan BF; proforma shows MEAL BREAK FAST + MEAL PLAN BEVERAGE.

**23. Check-in** – PARTIAL (B19)
1. New booking 24/11–26/11, Last Name CHECKINONE, **Domicile left empty** → **10149928**.
2. Checkin → Next → Assign Room (picker also lists OC rooms 416, 418, 716, 902) → 118 → Checkin → "Encoder No. is not set… proceed?" Yes → "Please Enter a Domicile Code (300)".
3. Guest pencil → Domicile India → Update → Checkin → "Guest(s) checked in successfully" ✓.

**24. Documents – email** – FAIL (B17)
1. Sections → View/Print Documents → types: Amendment, Confirmation, C Form, Lease Agreement, Operator/Agent Invoice, Other, Registration Card, Cancellation, Offer Letter. **No Pre-Arrival / Departure letter.**
2. Confirmation Letter → Email mode → To/CC read-only and empty → Subject → Email → "Please Fill All *Mandatory Fields..!".
- View works: Confirmation ✓, Amendment ✓, Cancellation on cancelled 10149919 ✓.

**25. Sharer** – FAIL (B2, B3, N2)
1. 10149921 → Sections → Sharers → ⊕ → Last Name SHARERONE, both Time* fields, Domicile, Pay By → Save ✓ (copies the primary's 2 adults and contact).
2. Double-click Guest Rate → 250 / 250 → Save → "success", but after Refresh SHARERONE is still **0.00** (server value 0) – **N2**.
3. Open SHARERONE's page → Stay pencil → change Rate Code / Agreed Rate 300 / Room Type Superior Park King → Update → raw "Violation of PRIMARY KEY constraint 'pk_account_forecast_if_dtls'… (500)" every time (B2).
4. Primary's page → Stay pencil → Room Type Superior Park King → "System Rate 777.66" Yes → Update ✓ → SHARERONE still on DMK (B3).
5. SHARERONE's page → Cancel (reason + remarks) ✓ → primary's Agreed Rate becomes **-500.00** (B3).

## INHOUSE (10149928 CHECKINONE, 10149929 WALKINONE + IHSHARER, 10149931 CXCHECKIN)

**26. Departure transfer details** – FAIL (B16): 10149928 → Stay pencil → Departure Details "AI-101 DXB-BOM 23:55" → Update → stored "AI-101".

**27. Guest image** – PASS. **28. More images** – PASS (Personal Details, 4 slots).

**29. Add pax / 30. Modify pax** – FAIL (B21): in-house stay pencil → Rooms & No. of Guest has `pointer-events: none` (doesn't open); Arrival and Agreed Rate read-only; no "+ Add Pax" on the page.

**31. Rate blend** – PASS: View Rate Plan → night 25/11 → BARRO → Ok → 753.00, due 1,003 ✓.

**32. Autopost** – FAIL (B12): + Add Services → VALET PARKING 24/11–25/11, 50, Daily → Save → proforma: valet on 24/11 only.

**33. Walk-in** – PASS: New booking 24/11–26/11 → Last Name WALKINONE → **Walkin** → Stay #1 pencil → Room Number → picker (only IN VA rooms) → 120 → Update → Domicile India → "Walkin & Continue" → **10149929** IN-HOUSE in 120.

**34. Modify in-house details** – PARTIAL (B17): Guest pencil → First Name, Contact → Update ✓; Email not enterable.

**35. Room transfer** – FAIL (B4, B5, N7) on 10149928 → Transfer Room:
1. Room Move → Next → room 122 → Next → reason → Transfer Room → "make the room Dirty?" Yes → "Room Transfer Successful". Request sends `guest_Rate: 0`; due 1,065.75 → **815.75**. After the night audit, the guest's folio has **no room charge for 24/11** (B4).
2. Paid Upgrade → New Room Type One Bed Residence Skyline → vacant room 232 → "System Rate has been changed to 1372.34" Yes → reason DRMU → Transfer ✓ → header Agreed Rate 1,372.34, but View Rate Plan nights stay 250 / 753 and the bill is unchanged (B5).
3. Free Upgrade → Two Bed Residence Skyline → room 234 → Transfer ✓ (rate kept). Bill Summary still says "Classic Pool King" (N7).
- The transfer room grid shows only HK status ("122 [IN]"), so occupied rooms look vacant. Room 117 (PRK) looked free but Transfer failed "Room not available (7629)" (booked on the next night).

**36. Room swap** – N/A: Transfer Room offers Room Move / Paid Upgrade / Free Upgrade only; moving into an occupied room makes the guests sharers.

**37. Re-checkin a checked-out room** – PARTIAL (B24, N6): checked-out SHARERTWO (10149931, room 236) → More → ReCheckin → "Guest(s) checked in successfully" at once, no confirmation. Departure becomes 26/11, Expected Departure stays 25/11, room status DI. Before the ReCheckin the checked-out guest still offered Process Checkout and Change Room.

**38. Check-in cancelled guest** – FAIL (B20)
1. Today-arrival **10149930** CXCHECKIN → Cancel.
2. Guest Management → Cancelled → row action Check In → Next → Assign Room is **disabled** → Checkin → "Please Enter Room No. (205)".
- Workaround: More → **Recreate** → Confirm & Continue → **10149931** → Checkin → Assign Room 204 → checked in ✓.

**39. Check in sharer** – PASS: 10149929 → Sections → Sharers → ⊕ IHSHARER → Save → tick IHSHARER → Checkin → Yes → checked in ✓.

**40. Rate code (shared room)** – FAIL (B13): 10149929 → View Rate Plan → 25/11 → BARRO → Ok → "Sum of guest rates is not equal to manual room rate (344)".

**41. Agreed rate (shared room)** – PARTIAL (B13): Sharer Details → 125 / 125 → Save ✓. Agreed Rate 400 + 200 / 200 → Save ✓, but View Rate Plan shows 24/11 = 400 and 25/11 = 250.

**42. Modify sharer** – PASS: IHSHARER's page → Guest pencil → First Name, Contact → Update ✓.

**43. Sharer room transfer** – FAIL (B6). From the sharer's page → Transfer Room → page 1: tick the moving guest and enter the staying guests' rates → Next → room → Next → final page:
- b) to an occupied room with 1 guest: IHSHARER (120) → 204 (CXCHECKIN alone, 250). Final page proposes New Agreed Rate 400 (the old room's rate). CXCHECKIN 50 → refused; 200 → refused; **400 → accepted** → room 204 = CXCHECKIN 400 + IHSHARER 200 = 600 against 400; CXCHECKIN's rate changed silently 250 → 400. Info "Please adjust your Guest Rates Manually".
- a) to a vacant room: IHSHARER (204, staying CXCHECKIN 400) → 206 → moved, keeps 200 against a 400 room.
- c) to an occupied room with sharers: SHARERTWO (204) → 120 (WALKINONE + IHSHARER), 200 + 200 → accepted ✓ (mover at 0).
- d) to another room type: SHARERTWO → Paid Upgrade One Bed Residence Skyline, vacant 236 → the final page lists **SHARERTWO itself** as "already staying in new room# 236" → 0 refused, 1,372.34 accepted.

**44. Post charge to a sharer** – PASS: WALKINONE Cashiering → ⋮ Add Charge → LAUNDRY GUEST (LDLG) 100, Reference → Post ✓.

## CASHIERING

**45. Post advance** – PASS: 10149925 → View Cashiering → ⋮ Collect Payment → CASH COLLECTION (CACO) → 300, Reference → Post → Print Voucher? No → due 1,000 → 700.

**46. Void advance** – PASS: Collect Payment 100 → View all transactions → tick → Void → reason → Save → "Selected Charges successfully Voided".

**47. Retain advance** – PARTIAL (B23): 10149922 → advance 200 → Cancel → "Deposit Exists. Do you want to Cancel..?" Yes → Cashiering ⋮ Post Retention 150 ✓ → ⋮ Post Refund → CASH REFUND 50 (amount not pre-filled, 0.00) ✓ → balance 0.

**48. Refund advance** – PASS: 10149925 → tick the 300 → Payment Refund → CASH REFUND (pre-filled 300) → 100 → Post ✓.

**49. Transfer advance** – FAIL (B9)
1. 10149925 (advance 300, refund 100) → tick the 300 advance → Transfer → Account → Account Id 107845261205 → Save → "Transaction Transferred successfully".
- Expected: only the 200 left can move, or a warning. Actual: 300 moved; 10149925 is left with Folio Total **+100.00**, Due 1,100.

**50. Advance applied** – PASS: **10149933** (25/11–26/11) → advance 200 → Checkin room 104 → Due 250 − 200 = 50 ✓. (The first try, 10149932 dated 24/11, was set to NO SHOW by the night audit another user ran.)

**51. Post & void charge** – PASS: 10149928 → Add Charge LDLG 120 → tick → Void → reason → voided ✓.

**52. Split transaction (to folio, in-house, special account)** – FAIL (B10)
1. 10149928 → Add Charge LDLG 300 → tick → Split → Amount, 100, "Transfer split… of selected Folio" on, folio 2 → Save → folio 1 **139.05** ("Split of 239.05") / folio 2 **160.95**.
2. Folio 2 part → Transfer → Account → "Guest ▾" → Non Room Account → Search → **→ arrow** on FRONT OFFICE CASH SALES 400006 → Save ✓.
3. Folio 1 part → Transfer → Account → "Guest ▾" → Guest → switch off "Expected Arrival (Today)" → Confirmation 10149929 → Search → → arrow on WALKINONE → Save ✓ (in-house guest).
- Splitting a split part again is refused "Cannot Split already Split transaction. (8213)".

**53. Post & void charge on audit date** – PASS: all postings and voids carry the business date (25/11). A charge the night audit posted on 24/11 (VALET 50) offers **Revenue Correction** instead of Void.

**54. Transfer charges** – PASS: LDLG 80 → Transfer → Folio 3 → "Rearrangement of Folios succeeded" → Folio 3 → tick → Transfer → Account 107855261124 → "Transaction Transferred successfully".

**55. Settle guest bill** – PASS: SHARERTWO (room 236, departs 25/11) → ⋮ Process Checkout → Next → Checkout → "Check out Failed. Account not balanced… (8020)" → Settlement → CASH (pre-filled 1,372.34) → Reference → Settle ✓.

**56. Settle and checkout** – PASS: Checkout → "Guest Checked out.".

**57. Room charge to sharers with divided rates** – PARTIAL (N4)
1. Room 120 WALKINONE 200 / IHSHARER 200 → night audit (24/11) posted ROOM CHARGES 200 on each folio ✓.
2. IHSHARER → Process Checkout → late-checkout box "Room Charge amount to be posted **0.00**" (read-only) although the Guest Rate is 200 (N4).
3. Room 104 ADVAPPLYTWO / SHARERFOUR 125 / 125 → each sharer's Process Checkout → No → Reference → Next → each folio has one ROOM CHARGES 125; nothing extra on the other sharer (B7 fixed).

**58. Post charge from sharer checkout window** – PASS: WALKINONE → Process Checkout → Next → View Cashiering → ⋮ Add Charge LDLG 50 → Post → browser Back → checkout page Due 519.05 → 569.05 (no Back button on that Cashiering page).

**59. Checkout all sharers + hold / release / transfer bill** – PARTIAL (B8)
1. SHARERFOUR → Process Checkout → Next → Special Settlement → tick Update Hold Bill → Hold Bill + reason → Update ✓. Same for ADVAPPLYTWO.
2. ADVAPPLYTWO checkout page → Checkout → Sharer Details → tick ADVAPPLYTWO + SHARERFOUR → Checkout → "Guest Checked out." → both CHECKED OUT with held bills (185.00 and −75.00); SHARERFOUR's Guest Rate now 0.00 (B8).
3. SHARERFOUR Cashiering → ⋮ Special Settlement → Update Hold Bill → Release Bill → Update → "Cannot Release Bill without an Ar Id. (8010)" → Ar Id GOV3037 → Update ✓ (old hold reason re-sent).
4. ADVAPPLYTWO → ⋮ Special Settlement → Update Hold Bill → Transfer Bill → Update → "Transfer Bill" panel → Account Id 107855261124 → Save ✓ → Folio Total 0.00.

**60. Checkout one of the sharers** – PARTIAL: IHSHARER settled (Cash 200) → Checkout → Sharer Details → tick IHSHARER → Checkout ✓ (early departure, no warning). WALKINONE stays on 200 of a 400 room with no prompt.

---

## QC data created or changed (BDAR, business date now 25/11/2026)

| Record | State now |
|---|---|
| 10149919 QRNOPROF | CANCELLED |
| 10149920 (profile 428070) | CONFIRMED 05–07/12 |
| 10149921 EXPDATES (+ sharer SHARERONE cancelled) | CONFIRMED 08–12/12, DSK, **Agreed Rate -500.00**; routes, task, notes, notifications, message, pax, images, services, rate blend, meal plan |
| 10149922 WAITLISTONE | CANCELLED (advance 200 → retention 150, refund 50; balance 0) |
| 10149923 WAITLISTTWO | WAITLISTED (can't be cancelled) |
| 10149925 COPYGUEST | CONFIRMED 18–20/12, folio **+100.00 debit** |
| 10149928 CHECKINONE | IN-HOUSE TBC 234, Agreed 1,372.34, nights 250 / 753, **no 24/11 room charge** |
| 10149929 WALKINONE / IHSHARER | WALKINONE IN-HOUSE 120 (balance 569.05); IHSHARER CHECKED OUT |
| 10149930 CXCHECKIN | CANCELLED → recreated as 10149931 |
| 10149931 CXCHECKIN / SHARERTWO / SHARERTHREE | CXCHECKIN IN-HOUSE 204 (400, departs 25/11); SHARERTWO checked out then ReCheckin → **IN-HOUSE OBC 236**; SHARERTHREE CANCELLED |
| 10149932 ADVAPPLY | NO SHOW (night audit), advance −200 on folio |
| 10149933 ADVAPPLYTWO / SHARERFOUR | both CHECKED OUT; SHARERFOUR 185.00 released to AR **GOV3037**; ADVAPPLYTWO −75.00 transferred to 107855261124 |
| 10149920 account 107845261205 | received the 300 advance from 10149925 |
| Special account 400006 FRONT OFFICE CASH SALES | +160.95 (split part transferred in) |
| Rooms | 118, 122, 232, 120, 204, 206, 236 left dirty by moves / check-outs |
