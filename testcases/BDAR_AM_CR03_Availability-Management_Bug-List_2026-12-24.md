# WebWish QC2 – Availability Management: bug list (BDAR, user CR03, tested 24/12/2026)

**Screen:** Manager Functions → **Availability Management** (`pms/ManagerFunctions/FOMF_QMFN01`).

**Common preconditions**
- QC2 login `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR03**, property **BDAR**, business date **24/11/2026**, shift 1.
- Open the screen: header search → type `availability man` → **Availability Management**. The Filter panel opens.
- Test room type: **OBP One Bed Residence Signature** (2 rooms, nothing booked in April–May 2027). Unless a step says otherwise, Filter = Year **2027**, Room Type **One Bed Residence Signature**, no Rate Code → **Apply**.
- "Select dates" below means: toolbar **Advance Selection** → type the range `DD/MM/YYYY to DD/MM/YYYY` → Enter → **Apply** → toolbar **Save** (opens **Set Restrictions**). Dragging across the calendar → **No** gives the same dialog.
- To see what was stored: DevTools → Network → `MgrFunctions/Availability/Get_RoomTypeAvailability` (fields `booking_Level`, `close_Indicator`, `min_Los`, `max_Los`, `min_Booking_Days`, `max_Booking_Days`), or the calendar cell tooltip. Availability = Quick Access (eye button) → Availability (`avl_With_Booking`).
- All test data was restored afterwards. Every 2027 room type was re-checked and is clean, apart from entries that were there before this run: OBS 09–11/03/2027 and 09/04/2027 (+5) and DSK 1–9/01/2027 (999 / 12345).

| # | Bug | Severity | Status vs. 23/12/2026 |
|---|---|---|---|
| AM-01 | "Apply above restrictions on all room types" fails with an error but has **already saved** the change on some room types (no rollback) | **High** | New |
| AM-02 | Booking Days Min > Max is saved again (Min 5 / Max 2), so the dates can't be booked at all | Medium | **Regression** (was blocked on 23/12) |
| AM-03 | "Only Stay Thru" refuses a real stay-through booking | Medium | Open |
| AM-04 | Revise Availability with no Type and a value is saved as **Under Booking**, without asking | Medium | New |
| AM-05 | Revise Availability ticked with no Type and no value = silent reset to 0 | Medium | Open |
| AM-06 | Over Booking 12345 accepted on a 2-room type (availability 12,347) | Medium | Open |
| AM-07 | Number fields silently change what is typed: Revise By "2.5" → **25**, "-5" → 5; LOS "a-1" → 1 | Medium | New (Revise) / Open (LOS) |
| AM-08 | Advance Selection turns an invalid date into another one: 31/02/2027 → **03/03/2027**, which is selected | Medium | New |
| AM-09 | Year cleared in the Filter: raw "One or more validation errors occurred." and a "Room Restrictions 0" calendar | Medium | Open |
| AM-10 | Apply to all room types takes 94–103 s (1–2 dates) | Medium | Open |
| AM-11 | Save with nothing chosen says "success", writes a blank restriction code and an empty Log entry | Low | Open |
| AM-12 | Advance Selection: a range over 31 Dec drops the next-year dates; a range starting before the business date is cut and refused with "Date is Mandatory" | Low | Open |
| AM-13 | Filter can be applied without Room Type and Rate Code; an empty calendar is shown and the error only comes at Save | Low | New |
| AM-14 | Error 2761 "Total Rooms cannot be less than Max Booked Rooms" when nothing is booked, and it never names the room type | Low | New |
| AM-15 | One restriction, four names: "Stay Close" (dropdown, legend), "Stop Sell" (calendar tooltip), "Stay Closed" (Log), "Stay Close" (booking) | Low | New |
| AM-16 | Log: "Min Book Days updated From None To 0" for fields that were not touched | Low | Open |
| AM-17 | Set Restrictions dialog: duplicate element ids, labels not linked to their inputs | Low | Open (+ new ids) |
| AM-18 | A single-room-type save takes 7–10 s (rate-code save: 0.4 s) | Low | New |

**Fixed since 23/12/2026:** save responses no longer return the database server, user and password (`sharedSettings`). `Update_RoomTypeAvailability`, `Update_RateCodeAvailability` and `Update_MultipleRoomTypeRateCodeAvailability` now answer `{"is_success":true,"data":"","message":"Details created/updated successfully."}`. The password exposed before should still be rotated.

---

## High

### AM-01 Apply to all room types fails with an error, but some room types are already changed
1. Filter: Year 2027, Room Type **One Bed Residence Signature** → Apply.
2. Select dates **07/05/2027 to 07/05/2027** → Save.
3. Set Restrictions: tick **Revise Availability**, Type **Under Booking**, Revise Availability By **3**, tick **Apply above restrictions on all room types** → **Save**. Wait ~45 s.
- **Expected:** either every room type gets −3, or (because Accessible Room and One Bed Residence Signature have only 2 rooms) nothing is saved and the message names the room types that failed.
- **Actual:** error "**Total Rooms cannot be less than Max Booked Rooms. (2761)**". The user concludes nothing was saved, but **Ambassador Suite (DPS), Classic Pool King (DMK), Classic Pool Twin (DMT), Superior Park King (DSK) and Superior Park Twin (DST) are saved with Under Booking −3**. Their availability drops by 3, and the Log shows e.g. DMK 07/05/2027 "Booking Level updated From 0 To -3". The other 9 types are unchanged. The room types are processed alphabetically by code, and the save stops at the first failure (HDC, 2 rooms) without rolling back the earlier ones.
- Impact: a revenue manager who sees the error and retries per room type, or gives up, leaves 5 room types with 3 rooms fewer to sell, without knowing it.

---

## Medium

### AM-02 Booking Days Min > Max is saved (regression)
1. Select dates **30/04/2027 to 30/04/2027** → Save.
2. Tick **Set Booking Days** only. Min Booking Days **5**, Max Booking Days **2** → **Save**.
- **Expected:** "Min Booking Days cannot be greater than Max Booking Days" (on 23/12 this was blocked, with the LOS wording). Length of Stay Min > Max *is* still blocked inline ("Min Los Cannot be greater than Max Los").
- **Actual:** "Details created/updated successfully." Stored `min_Booking_Days 5 / max_Booking_Days 2`. A new reservation for 30/04–01/05/2027 is then refused at Next with "Bookings can be made up to 2 days prior to the Arrival Date. (870)", although the arrival is 157 days away, so the date can't be sold.

### AM-03 "Only Stay Thru" refuses a real stay-through booking
1. Select dates **21/04/2027 to 22/04/2027** → Save → Set Restrictions **B Only Stay Thru** → Save.
2. Guest Management → **New Reservation** → Check In/Check Out `20/04/2027 to 23/04/2027` → Next.
3. Click **+** on One Bed Residence Signature.
- **Expected:** allowed. The guest arrives before and leaves after the restricted nights, which is what "Only Stay Thru" (legend: "Stay thru (Closed for arrival and departure)") permits.
- **Actual:** popup "**Only stay thru.**" and the room is not added. It behaves like Stay Close. (Arriving on 21/04 is refused with "This date is closed for Arrival.", which is correct.)

### AM-04 Revise Availability with no Type is saved as Under Booking
1. Select dates **15/04/2027 to 15/04/2027** → Save.
2. Tick **Revise Availability**. Leave **Type** on `--select--`. Revise Availability By **5** → **Save**.
- **Expected:** "Please select Type (Over Booking / Under Booking)".
- **Actual:** the request is sent with `booking_Level: -5`, i.e. **Under Booking 5**. On OBP (2 rooms) it fails with 2761. On a room type with enough free rooms it is saved, so a user who meant "+5" removes 5 rooms from sale.

### AM-05 Revise Availability ticked with no Type and no value is a silent reset
1. Select a date that has a revision, e.g. after AM-06, **15/04/2027** (Over Booking 12345) → Save.
2. Tick **Revise Availability**, clear **Type** (×) and **Revise Availability By** → **Save**.
- **Expected:** "Revise Availability By is mandatory" (with a Type, an empty value is blocked with "Booking Level Cannot be 0").
- **Actual:** "Details created/updated successfully." and `booking_Level 0`: the existing revision is removed without confirmation.

### AM-06 Over Booking 12345 is accepted
1. Select dates **15/04/2027 to 15/04/2027** → Save.
2. Revise Availability, Type **Over Booking**, Revise Availability By **12345** → Save.
- **Expected:** the field has `maxlength="2"`, so at most 99, or a sensible limit related to the room count.
- **Actual:** saved. OBP (2 rooms) shows **12,347** available rooms on 15/04/2027 (eye → Availability, `avl_With_Booking`), and the Log shows "Booking Level updated From 0 To 12345".

### AM-07 Number fields silently change what is typed
Select dates **15/04/2027 to 15/04/2027** → Save → tick the section and type with the keyboard:

| Field | Typed | Field shows / saved |
|---|---|---|
| Revise Availability By (Over Booking) | `2.5` | **25** (saved Over Booking 25) |
| Revise Availability By (Over Booking) | `-5` | 5 (saved +5) |
| Min length of stay | `a-1` | 1 |
| Max length of stay | `x` | empty → saved 0 |

- **Expected:** reject the invalid input with a message.
- **Actual:** the characters are dropped without any message. "2.5" becomes ten times the typed value and is saved as Over Booking 25.

### AM-08 Advance Selection turns an invalid date into another date
1. Toolbar **Advance Selection** → type `31/02/2027 to 31/02/2027` → Enter → **Apply**.
- **Expected:** "Invalid date".
- **Actual:** the field changes to **03/03/2027**, and 3 March 2027 is selected on the calendar. Clicking Save would apply the restriction to a date the user never entered.

### AM-09 Year cleared in the Filter
1. Toolbar **Filter** → click × on **Year** → Room Type One Bed Residence Signature → **Apply**.
- **Expected:** "Year is mandatory", and the filter stays open.
- **Actual:** the request goes out with `year:""` → HTTP 400, popup "**Error – One or more validation errors occurred.**", and the calendar is headed "**Room Restrictions 0**". The Year chip disappears.

### AM-10 Apply to all room types is very slow
1. Select dates **06/05/2027 to 06/05/2027** → Save → **D Close for Departure** → tick **Apply above restrictions on all room types** → Save.
- **Actual:** the loader stays on for **93.8 s** (one date, 14 room types); two dates took **102.7 s**. The result is correct. Nothing tells the user how long it will take, and closing the browser in the meantime leaves the room types half updated (see AM-01).

---

## Low

### AM-11 Save with nothing chosen reports success
1. Select dates **01/05/2027 to 01/05/2027** → Save → leave Set Restrictions on `--select--`, tick nothing → **Save**.
- **Expected:** "Select at least one restriction" (nothing to save).
- **Actual:** "Details created/updated successfully." The date is written with `close_Indicator " "` (blank instead of N), and the Log gets an entry "One Bed Residence Signature(01/05/2027)" with no changes. Every Revise / LOS / Booking Days save without a restriction code also turns `N` into a blank.

### AM-12 Advance Selection: year-end and past ranges
1. Advance Selection → `29/12/2027 to 03/01/2028` → Apply.
   - **Actual:** only 29–31 Dec 2027 are selected; 1–3 Jan 2028 are dropped without a message.
2. Advance Selection → `22/11/2026 to 26/11/2026` (business date 24/11/2026) → Apply.
   - **Actual:** the field changes to `26/11/2026`, and then "**Date is Mandatory**". A range that is entirely in the past is cleared and also gives "Date is Mandatory".
- **Expected:** "Range crosses into 2028, only 2027 dates will be selected" / "Dates before the business date cannot be selected"; a partly past range should start at the business date.

### AM-13 Filter applies without Room Type and Rate Code
1. Toolbar Filter → Year 2027, clear Room Type, no Rate Code → **Apply**.
- **Actual:** accepted. Only the "Year : 2027" chip is shown, and the calendar has no restrictions on any day (`Get_RoomTypeAvailability` with `room_Type:""` returns an empty list). Selecting a date and clicking Save opens Set Restrictions; only its Save says "**Select Either Room Type or Rate Code**".
- **Expected:** Room Type (or Rate Code) is mandatory in the Filter.

### AM-14 Error 2761 wording
1. Select dates **12/04/2027 to 14/04/2027** → Revise Availability, Under Booking **3** → Save (OBP has 2 rooms, **0 booked**).
- **Actual:** "Total Rooms cannot be less than Max Booked Rooms. (2761)". Nothing is booked, so the message doesn't explain the problem. With "Apply on all room types" (AM-01) it also doesn't say which room type failed.
- **Expected:** e.g. "Under Booking 3 is more than the 2 free rooms of One Bed Residence Signature on 12/04/2027".

### AM-15 One restriction, four names
Set **S Stay Close** on 23/04/2027:
- Set Restrictions dropdown and legend: "Stay Close"
- calendar cell tooltip / aria-label: "**Stop Sell**"
- Log: "Restriction updated From Restriction Removed To **Stay Closed**"
- New Reservation "+": "Stay Close"
Also "B Only Stay Thru" is logged as "Arrival and Departure Closed". Use one name everywhere.

### AM-16 Log shows untouched fields
1. Filter with Rate Code **BARBB** → select 05/05/2027 → Save → **A Close for Arrival** + Set Length of Stay Min 2 / Max 4 → Save → toolbar **Log**.
- **Actual:** "Min Book Days updated From None To 0", "Max Book Days updated From None To 0" (Booking Days were not touched), plus "From None" for the old values.

### AM-17 Duplicate ids in the Set Restrictions dialog
- `checkbox-control id="chkbookingDays"` is used twice ("Set Booking Days" and "Apply above restrictions on all room types").
- The Min length of stay input is wrapped in `input-control id="txtMaxLOS"`, the same id as Max length of stay. The same for `txtMaxBD` (Min and Max Booking Days).
- `label-control for="txtMinLOS"` / `"txtMinBD"` / `"txtBookingLevelType"` / `"txtUnderBooking"` point to ids that don't exist, so screen readers and test tools can't link labels to inputs.

### AM-18 Single room type save is slow
- Revise / restriction saves for one room type took **6.7–9.7 s** (1–22 dates), during which the dialog shows a loader. The same save at rate-code level took **0.45 s**.

---

## What works correctly (24/12/2026)
- Over Booking 5 and Under Booking 2 (= free rooms) are applied exactly to `avl_With_Booking` (2 → 7, 2 → 0). Values are absolute (a new value replaces the old one). Under Booking 3 (> free) is refused with 2761.
- Type + 0, and Type + empty value → "Booking Level Cannot be 0". Reset via Type cleared + 0 works.
- Dialog pre-fills the existing values for a single day; a mixed range opens blank.
- A / D / B / S are stored and shown in the calendar. Enforcement on New Reservation: A at "+" ("This date is closed for Arrival."), D at Next ("This date is closed for Departure. (7134)"), S at "+" ("Stay Close"), LOS at "+" ("Min Length of stay must be 2." / "Max Length of stay must be 3."), Booking Days at Next (870), Under Booking to 0 at "+" ("Room not available."). Over Booking +5 lets 7 rooms be selected (and no more), and a 2-night stay inside LOS 2–3 passes.
- LOS Min > Max is blocked inline.
- Rate-code level: saved on the rate code only (`Update_RateCodeAvailability`), room-type level untouched; Revise and Apply-all are hidden in that mode.
- Apply on all room types (when it succeeds) updates all 14 types.
- Advance Selection: reversed range is sorted, weekday filters (Mondays of May = 5 days, weekends of June = 8 dates) send exactly those dates.
- Calendar: dates before the business date can't be selected (click/drag); drag → "select more days?" Yes keeps selecting, No opens Set Restrictions; Refresh clears the selection.
- Log lists each change with user, time and date; filtered by room type.

**Not covered in this run:** two users editing the same dates at the same time (CR03 allows one login per session), and the effect of restrictions on group blocks and allotments (covered on 16/12 and 23/12).
