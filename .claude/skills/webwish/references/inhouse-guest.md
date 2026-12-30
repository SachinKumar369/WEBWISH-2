# In-house guest functions on BDAR (verified 2026-12-08, CDP probes, user CR01)

> Part of the central [webwish](../SKILL.md) skill. Exploratory run of the "INHOUSE GUEST" checklist items 26–44 (transfer
> details, images, pax, rate blend, autopost, walk-in, modify, room transfer, room swap, re-checkin, check in a cancelled
> guest, sharers). Business date 16/11/2026. Companion of [fit-reservation.md](fit-reservation.md).

Test data: 10149536 (IH, 716 → 116 → 517 DSK → 726 DPS, sharer SHARERIH 107294261116), 10149538 (walk-in OBC 232, checked
out, ReCheckin, + sharer SHARERTWO 107295261116 and SHARERIH moved in), 10149539 (CX), 10149543 (IH 241, 2 adults + pax).

## Screens / locators (this build)

- Today-arrival booking: `newres.js` flow with `RANGE='16/11/2026 to 17/11/2026'`. After save the app returns to the New
  Reservation room grid (no confirmation panel); reload and find the booking in Guest Management.
- Guest Management legend "All" sometimes doesn't load the row (search: Current); click the matching legend instead
  (Confirmed / Inhouse / Checked-out). Clicking near the left edge opens the list's Advance Search floating panel; close it.
- Reservation page (CF): direct buttons Cancel / Checkin / View Cashiering. In-house: Transfer Room / Cancel Checkin /
  View Cashiering; More is hidden until the guest has a sharer.
- Check-in picker labels: `IN VA` clean vacant, `DI VA` dirty. Walk-in picker (Quick Reservation stay modal → Room Number
  `i.mdi-arrow-down`) lists only `IN VA` rooms.
- Room Transfer radios are now `label[for="RrmtrnsferRadio"|"PrmtrnsferRadio"|"FrmtrnsferRadio"]` (the 2026-12-01
  `…FrmtrnsferRadio` ids with an extra "F" are gone). Room Move keeps the room type (New Room Type ignored); use Paid/Free Upgrade to change type. Grid cells read
  `416 [IN]`, so match `^416\b`. When the guest has sharers the first step shows one checkbox + rate input per guest
  (ticked = moves); the guests left behind must sum to the room rate or "Sum of remaining guest rates is not equal to
  manual room rate".
- In-house stay modal: Arrival, Room Type, Rate Code, Agreed Rate disabled; pax toggle has `pointer-events: none`.
  Rate plan (`mdi-file-eye`) still edits nightly rate codes.
- Sharer guest page: SE summary → "View all bookings" → stay ⋮ → Reservation Details (`…/DE/<sharer id>`). The outer card
  contains every stay, so pick the ⋮ whose nearest "Stay #n" ancestor holds only that guest.
- Sharer Details grid: double-click `.dg-cell[data-col-field="guest_Rate"] .dg-cell-content` → input → Enter; footer Save →
  `UpdateSharerInfo` (sends the header Agreed Rate as every guest's Agreed_Rate). Grid doesn't refresh after ⊕ add: click
  `button:has(i.mdi-refresh)`. Footer becomes Checkout / Save / Close once a guest is IH.
- Checked-out guest More: Copy Details / Link Group / Process Checkout / ReCheckin / View Cashiering. ReCheckin runs at once
  (no confirm) → "Guest(s) checked in successfully".
- Cashiering Add Charge tiles: the first "MINI BAR BEVERAGE ..." tile is MBBA (allowance, posts negative); pick by exact
  description `getByText('MINI BAR BEVERAGE', { exact: true })`. Allowance posting asks "Do you want to Print Voucher".
- Header search has no Room Swap screen ("swap", "exchange" → nothing); Booking Calendar bars only show a tooltip.

## Defects found (2026-12-08)

1. **Room Move zeroes Guest Rate** (still): `RoomTransfer_Update` `guest_Rate: 0`; 10149536 guest rate 250 → 0. Bill Summary
   then projects the room at 0 (room line −269.83 = minus its own taxes, total = Extra Bed only 251.00); sharer check-in
   refused 344 until Guest Rate fixed in Sharer Details.
2. Paid Upgrade with "modify agreed rate? Yes" sets the header Agreed Rate 777.66 but View Rate Plan nights stay 250/828/250;
   same after Sharer Details agreed-rate change (1000 header, nights 1000/828/250).
3. Rate-blended BRBB night posts all to room (no food split); on the sharer the BRBB night shows plan WTHB.
4. Rack/Transfer grid shows occupied 416 as free (2 in-house guests) — server then offers merge as sharers. Check-in
   picker listed 416 "IN VA" too. Transfer into Dirty room 116 accepted without warning.
5. In-house pax count locked (pointer-events none) → can't add a new pax or change pax number after check-in; "+ Add Pax"
   absent in-house. Pax still `reserve_status: "CF"` after check-in.
6. Guest Details: one image only (no "more images"); modal stays open after Update; transfer details stored as 6 chars
   ("EK-512 DXB 10:30" → "EK-512") in-house too; `Load_TransportParameters` → [].
7. Walk-in check-in time stored +5:30 (created 08:53 → arrival 14:23; checkout 09:06 shows before arrival on the same day).
8. ReCheckin: no confirmation/reason; departure becomes BD+1 (17/11, was 18/11) while Expected departure stays 18/11;
   checked-out guest still offered Process Checkout (More) and Change Room.
9. Cancelled guest: no way to check in (no Checkin, Assign Room disabled); More still offers Cancel. Only Recreate.
10. No Room Swap function anywhere.
11. Sharer: inherits primary's Email Id, Contact Number and Comments; agreed rate defaulted to 250 (DMK rate of the primary's
    original type) in a DPS room; copies the primary's nightly rate blend; in-house sharer's Rate Code can't be changed
    (stay modal disabled; rate-plan change → Update 400 344; no rate-code column in Sharer Details); Room Number empty in
    the sharer's stay modal; Rate Plan header Guest Name blank. Sharer billing summary `no_Of_Rooms: 2`.
12. Sharer moved alone to vacant room keeps guest rate 400 while the new room's agreed rate is 1000 (bill 400/night).
    Moved into 232 (other guests leave 17/11): rack shows 232 empty from day 2.
13. Allowance (MBBA) posts on a folio with no original charge → folio −50.00.
14. Labels on a guest with sharers differ from the normal view: "Mail Id", "Domicile", "External Refrence" (typo),
    "Payment*", "Debtor Id".
15. Booking Calendar / New Reservation availability absurd: hotel row 12,362 for 377 rooms, DSK 11,349, DPS 1,016 (16 rooms).
16. Extra Bed daily 16→18/11 on a 16→19 stay projects only 2 nights (+251.00); late-checkout posting rounds 1,372.34 → 1,372.

## WEBMI retest (verified 2026-12-15, CDP probes, user CR01, business date 02/12/2026)
Test data: 100000661 (Rakesh, A175 → A176 → B101 → C101, checked out), 100000670 (walk-in WALKINONE + sharers IHSHARER /
SHARERTWO), 100000671 (ADVAPPLY, checked out then ReCheckin, in-house A147).
- **Room Transfer** modal: radios `label[for="RrmtrnsferRadio|PrmtrnsferRadio|FrmtrnsferRadio"]`; New Room Type is an ng-select
  (options "CODE Name"); Next → room grid (`input[placeholder="Room No."]`, click the row's first `td`) → Next → final step.
  Room Move: Transfer Reason is a textarea; Paid/Free Upgrade: Transfer Reason is an ng-select (only "DRMU No Reason Specified")
  and Paid Upgrade has an editable "Agreed Rate*". Then swal "Do you want to make the room Dirty?" → "Room Transfer Successful.".
  POST `ReservationActions/RoomTransfer_Update` (sends `guest_Rate: 0` for a single guest).
- Paid Upgrade A176 → B101 at 3,000: the header shows 3,000 but the current night in View Rate Plan stays 2,000.
- Moving into an occupied room = becomes a sharer ("We found some guests already staying in new room#"), with per-guest rate
  inputs. There is **no Room Swap** function.
- Sharer transfers: the moving guest's rate is not editable; client check "Sum of guest rates is not equal to manual room rate"
  is applied inconsistently (to a 1-guest room the moving guest counts 0, to a room with sharers it keeps its own rate, so
  1500+1500+3000 = 6000 against 3000 was accepted). After the move: info swal "Please adjust your Guest Rates Manually.".
  Sharer → vacant room keeps its old guest rate (1500 vs room 3000). Transfer to another type lists the moving guest itself as
  "already staying" in the vacant target room. The vacated room is not offered "make dirty" (`make_Room_Dirty:"N"`).
- Sharer rate split (UpdateSharerInfo) counts only IH guests: a CF sharer's split 1250/1250 → 344; after checking the sharer
  in, it saves. Changing the rate code of a shared room fails 344 (new rate 0, plan Agreed Rate cell not editable in-house).
- Sharer check-in: Guest Management **Confirmed** legend → row "Check In" (the "All" legend shows one row per confirmation and
  hides the CF sharer). A sharer added to a room reached by a type-change transfer (A101) fails check-in with
  "(INVALID) Room Block update/validate failed … Status = (40)".
- Cancelled guest: grid row offers "Check In" → SC page → Checkin fails "Please Enter Room No. (205)" while Assign Room is disabled.
- Checked-out guest: More → **ReCheckin** (POST `ReservationActions/ReCheckin_Reservation`) re-checks in immediately with no
  confirmation. More also still lists "Process Checkout".

## BDAR retest (verified 2026-12-22, CR01, business date 24/11/2026)
- Room Move still sends `guest_Rate: 0` (guest rate 0.00, bill drops); Paid Upgrade still leaves the nights at the old rate.
- Transfer room grid shows only HK status (`122 [IN]`), so an occupied room looks vacant: picking the first "[IN]" row can
  land in an occupied room (then the "already staying" sharer page appears).
- Sharer transfer first page: `tbody tr` with a checkbox (tick = moves) and `amount-control input` per guest; final page
  lists target-room guests with rate inputs. Accepted totals are inconsistent (600 / 800 against 400).
- Sharer check-in from Sharer Details: tick the row checkbox, then the Checkin button. A new CF sharer in an in-house room
  deadlocks on 344 until the in-house guest carries the full rate.
- Cancelled guest: row Check In → 205 dead end; More → Recreate (copy panel) then check in works.
- In-house: `+ Add Pax` absent, pax toggle `pointer-events: none`.

## BDAR 2nd retest (verified 2026-12-26, CR01, business date 24/11 → 25/11/2026)
- Room Move still sends `guest_Rate: 0`, and **the next night audit posts no room charge** for that guest (only services).
- Paid/Free Upgrade target types come from an ng-select whose options read "CODE Name" (e.g. "OBC One Bed Residence Skyline").
  The list differs per mode (Paid: 11 types; Free: higher types only). Pick a vacant room from the `GetRoomTransferGridData`
  response: `fd_Status === 'VA'` and no `|` in any `dayN` field (a room free tonight but booked tomorrow fails 7629).
- Bill Summary keeps the old room-type name after an upgrade.
- Sharer transfer: the final page proposes the OLD room's agreed rate; target-room guest must carry it (400) for the transfer
  to pass; a guest moved into a 1-guest room is sent with `guest_Rate: 0`.
- Adding a sharer to an in-house room after the date rolled: the form defaults Arrival to the primary's (past) arrival → 206;
  a departure past the main guest's is accepted and check-in then fails "Sharer Contiguity Error (832)"; editing the sharer's
  departure on its own page doesn't update Sharer Details (still old date, still 832). Cancel such a sharer.
- ReCheckin: departure → business date + 1, Expected Departure unchanged, room shown DI.
