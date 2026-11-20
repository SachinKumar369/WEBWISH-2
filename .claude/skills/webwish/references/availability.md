# Availability module

> Part of the central [webwish](../SKILL.md) skill.

Specs live in `tests/Availability/`, page objects in `src/pages/Availability/`. Almost every test
follows the same pattern: **capture availability → change something → capture again → assert
the exact delta per room type/day.**

## Specs

| Spec | Test IDs | What it does | Page objects |
|---|---|---|---|
| `recreate-availability.spec.ts` | SU_AVAIL_001…006 | System Utilities → Recreate Availability; book 1 / all rooms; zero-availability and overbooking attempts blocked; SU_AVAIL_006 overbooking via Availability Management | `RecreateAvailabilityPage`, `ManagerFunction/AvailabilityManagementPage` |
| `revise-availability.spec.ts` | REV_AVAIL_001…003 | Over Booking +10 / Under Booking 10 / reset via Availability Management. See [revise-availability.md](revise-availability.md) | `ReviseAvailabilityPage` + `RecreateAvailabilityPage` |
| `agent-allotment.spec.ts` | AGENT_ALLLOT_001, AGENT_MODIFY_002, AGENT_DECREASE_003 | Create agent → Allotment blocks 5 rooms → edit to 10 → reduce to 5; availability must drop/rise by the delta | `AgentMaintenancePage`, `AgentAllotmentPage` |
| `agent-maintenance.spec.ts` | — | Marketing → Agent Maintenance create | `AgentMaintenancePage` |
| `group-availability.spec.ts` | — | Group Management: create group, fetch availability, group block, rooming list | `GroupAvailabilityPage` (delegates to `FrontDesk/GroupManagementPage`) |
| `reservation-cancel-availability.spec.ts` | AVAIL_CXL_001…003 | Capture → book 3 rooms (1 night, one multi-guest reservation) → availability −3 on business date → cancel every stay → back to baseline (room type + Total Available, all ~31 days) | `ReservationCancelAvailabilityPage` (+ `RecreateAvailabilityPage`) |
| `cancel-reservation-room-count-availability.spec.ts` | CXL_RM_001…006 | Book a 1-room reservation BD+1 → BD+3 (−1 on cols 1–2, 1 stay CONFIRMED) → cancel → baseline; then a 5-room reservation (5 stays, distinct ids, −5) → cancel Stay #1 only (`cancelStays`, −4: exactly 1 room released) → cancel the other 4 → baseline | `ReservationCancelAvailabilityPage` + `FutureReservationAvailabilityPage` |
| `future-reservation-availability.spec.ts` | FUT_AVAIL_001…003 | Capture → book 2 rooms arriving business date +5 for 3 nights → −2 on the 3 stay nights only (not the departure day) → cancel both stays → back to baseline | `FutureReservationAvailabilityPage` (+ `ReservationCancelAvailabilityPage`) |
| `multi-night-reservation-availability.spec.ts` | MULTI_NIGHT_001…004 | Capture → book 1 room arriving on the business date for 4 nights → −1 on the 4 nights only → reservation shows Arrival/Departure, Nights = 4, CONFIRMED → cancel → baseline | `MultiNightReservationPage` (wraps `FutureReservationAvailabilityPage`) |
| `multi-room-type-reservation-availability.spec.ts` | MULTI_RT_001…004 | Capture ALL room types → book 3 room types × 1 room, 2 nights, in ONE reservation → each booked type −1 on the stay nights, unbooked types unchanged, Total Available −3 → Reservation Details (3 CONFIRMED stays, 3 distinct type codes, Bill Summary Future Postings = selection) → cancel all stays → baseline | `MultiRoomTypeReservationPage` (wraps `MultiNightReservationPage` + `FutureReservationAvailabilityPage`) |
| `change-arrival-date-availability.spec.ts` | CHG_ARR_001…005 | Book 1 room BD+1 → BD+4 (−1 on cols 1–3) → postpone arrival to BD+2 (col 1 restored, 2 nights) → bring arrival forward to BD (cols 0–3 taken, 4 nights) → cancel → baseline. Departure stays fixed | `ChangeArrivalDatePage` (+ `MultiNightReservationPage`) |
| `extend-departure-date-availability.spec.ts` | EXT_DEP_001…004 | Book 1 room BD+1 → BD+2 (−1 on col 1, charge = rate × 1) → extend departure to BD+4 (cols 2–3 also −1, col 4 untouched, 3 nights, charge = rate × 3) → cancel → baseline. Arrival stays fixed | `ExtendDepartureDatePage` (+ `ChangeArrivalDatePage` modal steps) |
| `shorten-departure-date-availability.spec.ts` | SHORT_DEP_001…004 | Book 1 room BD+1 → BD+5 (−1 on cols 1–4, charge = rate × 4) → shorten departure to BD+3 (cols 3–4 back to baseline, cols 1–2 still −1, 2 nights, charge = rate × 2) → cancel → baseline. Arrival stays fixed | `ShortenDepartureDatePage` (wraps `ExtendDepartureDatePage`) |
| `change-room-type-availability.spec.ts` | CHG_RT_001…004 | Pick 2 room types with headroom → book 1 room of type A BD+1 → BD+3 (A −1 on cols 1–2, B unchanged) → change room type to B (A back to baseline, B −1, Total Available still −1; card code, Future Postings = B, dates/nights/agreed rate unchanged) → cancel → both baseline | `ChangeRoomTypePage` (wraps `ExtendDepartureDatePage` + `MultiRoomTypeReservationPage`) |
| `cancel-after-room-type-change-availability.spec.ts` | CXL_RTC_001…004 | Capture the whole grid → book 1 × type A BD+1 → BD+3 → change to type B (A on the baseline, B −1) → cancel → stay CANCELLED, card still shows B's code → EVERY room type + Total Available + Total Booked on the baseline (A not released twice) | `CancelAfterRoomTypeChangePage` (wraps `ChangeRoomTypePage`) |
| `inhouse-cancel-after-room-type-change-availability.spec.ts` | IH_CXL_RTC_001…006 | Book 1 × type A BD → BD+2 → change to B → check in (room of B) → IN-HOUSE, availability unchanged → Cancel Checkin → CONFIRMED, unchanged → cancel → every room type on the baseline | `InHouseCancelAfterRoomTypeChangePage` (wraps `CancelAfterRoomTypeChangePage`) |
| `room-type-sellout-availability.spec.ts` | SELLOUT_001…006 | Pick type A with the fewest rooms (≥ 2) left on BD+1 (~100 on WEBMI) → book 1 (−1) → book all remaining in one reservation (A = 0) → "+" on A is blocked ("Room not available.", counter 0, Next doesn't continue) → type B: select N then +1, counter stays N, nothing booked. One night BD+1 → BD+2. **Reservations are NOT cancelled** (too slow stay by stay, user's choice); conf nos are logged in afterAll | `RoomTypeSelloutPage` (wraps `FutureReservationAvailabilityPage`) |
| `group-block-rooming-list-modify.spec.ts` | GRP_BLK_001…007 | Create group BD+1 → BD+4 (No-Block) → 3 group blocks (one per room type, 2 rooms/night: each type −2 and Total Available −6 on the 3 nights) → one rooming-list reservation per block (Picked Up 1, grid unchanged, group 18 blocked / 9 picked up) → open one reservation (group conf no) → moving it past the group departure is refused (7005) → change arrival AND departure to BD+2 → BD+3 (block Picked Up 0/1/0, group 7 picked up, grid unchanged) → extend the group departure to BD+5 (each block gets the new night with 0 rooms; totals, stays and grid unchanged). **No cleanup** (user's choice); ids logged in afterAll. See [Groups](#group-block--rooming-list--modify-a-group-stay-verified-2026-11-06) | `GroupBlockRoomingListPage` (+ `ChangeArrivalDatePage` modal steps) |
| `modify-reservation-guest-details-availability.spec.ts` | MOD_GUEST_001…005 | Book 1 room BD+1 → BD+3 (−1 on cols 1–2) → change last name, first name, contact number, remarks via the Guest Details dialog → page shows the new values, stay (dates, nights, room type code, agreed rate, status, id) unchanged, and EVERY room type + Total Available + Total Booked identical before/after (cols 0–3) → cancel → baseline → try to cancel again (blocked, still baseline). See [Guest details](#modify-guest-details-without-changing-rooms-dates-verified-2026-11-09) | `ModifyGuestDetailsPage` (wraps `MultiNightReservationPage`) |
| `sharer-booking-availability.spec.ts` | SH-001…009 | Several guests in ONE room. Block A: guest 1 BD → BD+4 (−1 on cols 0–3) → sharer BD+3 → BD+6 (cols 4–5 also −1, overlap stays −1) → sharer BD → BD+5 (no change) → all three overlap on col 3 (−1, three CONFIRMED stays) → cancel sharer 2 (col 5 released) → cancel the rest → baseline. Block B (own room, all arriving on BD, leaving BD+2/+3/+4): check in all three to one room → check out one by one (no change while a guest remains) → last check-out releases every night. **Block B's reservation stays CHECKED OUT on QC.** See [Sharers](#sharers-several-guests-in-one-room-verified-2026-11-10) | `SharerBookingPage` (+ `MultiNightReservationPage`, `InHouseCancelAfterRoomTypeChangePage.assignRoom`, `Cashiering/PostAdvancePage.validatePassword`) |
| `sharer-booking-advanced-availability.spec.ts` | SH-010…019 | Block 1 (P + 2 sharers BD+1 → BD+5): SH-012 move a sharer to BD+3 → BD+7 (two new nights taken) → SH-016 cancel the primary guest, sharers stay CONFIRMED and keep the room → SH-013 extend / SH-014 shorten the last remaining sharer → cancel → baseline. Block 2 (room BD+1 → BD+3): SH-011 add sharers until ⊕ disappears (still one room) → SH-015 Delink one sharer (two rooms held) → SH-017 cancel all sharers (primary keeps the room) → baseline. Block 3: SH-010 sharer added to a checked-in room, then both checked out (**stays CHECKED OUT on QC**). Block 4: SH-018 sharer on a group rooming-list guest (**group left on QC**). SH-019 (month / year boundary) is `test.fixme`: skipped at the user's request, room rates don't load for year-end dates (2026-11-11) | `SharerBookingPage` (+ `GroupBlockRoomingListPage`) |
| `group-cancellation-availability.spec.ts` | GC-001…008 | Each test creates its own group (WEBMI) and cancels it: GC-001 10-room block (Cancel Group refused with 7628 while the block exists → delete block → baseline → cancel) · GC-002 no pick-up · GC-003 block 10 / pick-up 4 (block delete releases 6, the 4 picked-up rooms only after their reservations are cancelled and the block deleted again) · GC-004 5 nights · GC-005 two room types · GC-006 already cancelled (Cancel Group not offered) · GC-007 after a group date change · GC-008 an individual reservation on the same nights survives. Cancelled groups stay on QC as CANCELLED (no rooms held). See [Group cancellation](#group-cancellation-verified-2026-11-11) | `GroupCancellationPage` (+ `GroupBlockRoomingListPage`) |
| `group-date-change-availability.spec.ts` | GD-001…010 | Each test creates its own group with one 3-room block (WEBMI), changes its dates, asserts the grid per day, then cancels the group and asserts the baseline: GD-001 arrival later · GD-002 arrival earlier · GD-003 departure later · GD-004 departure earlier · GD-005 whole group to another period · GD-006 more rooms than free on the new night (rejected, 866) · GD-007 after a partial pick-up (extend ok, cutting into the picked-up stay refused, 7669) · GD-008 changed twice · GD-009 across the month boundary (year end only when it is inside the grid) · GD-010 cancel after a date change. Uses `PageFactory.create`. See [Group date change](#group-date-change-verified-2026-11-11) | `GroupDateChangePage` (+ `GroupCancellationPage`, `GroupBlockRoomingListPage`) |
| `travel-agent-allocation-availability.spec.ts` | TA-001…012 | Each test creates its own travel agent (WEBMI), allocates rooms of one room type for BD+1 … BD+3 and asserts the grid per day (cols 0–5, every room type + Total Available), then cancels its reservations and releases the allotment: TA-001 allocate 10 · TA-002 10 → 15 · TA-003 10 → 5 · TA-004 agent books within the allocation (picked up, grid unchanged) · TA-005 booking exceeds the allocation (general inventory) · TA-006 cancel the agent reservation · TA-007 extend / TA-008 shorten the agent stay · TA-009 delete the allocation · TA-010 one date only · TA-011 change dates (delete + add) · TA-012 Blocked below picked up refused (7634). Pick-up checks are `expect.soft` (app defects, see below). Uses `PageFactory.create`. See [Travel agent allocation](#travel-agent-allocation-allotment-verified-2026-11-11) | `TravelAgentAllocationPage` (+ `AgentMaintenancePage`, `AgentAllotmentPage.openAgent`, `ExtendDepartureDatePage`, `ShortenDepartureDatePage`) |
| `housekeeping-ooo.spec.ts` | — | Set 5 rooms Permanent Out of Order → availability −5; release 1 → +1; occupied room is rejected | `HousekeepingOperationsPage` |
| `AgentAllocate.spec.ts`, `group-availability-seed.spec.ts` | — | Empty/placeholder files | — |

⚠ `recreate-availability.spec.ts` has `test.only` on SU_AVAIL_002 (left over), so running the
file runs only that test. SU_AVAIL_006 uses the old, unverified revise methods in
`AvailabilityManagementPage`. Prefer `ReviseAvailabilityPage` for that flow.

## AVAIL suite: Availablity.xlsx automation (2026-11-03)

Standalone suite for the "Availability Test Cases" sheet of `Availablity.xlsx` (root). It does NOT import from
`src/pages/Availability`. Page objects: `src/pages/AVAIL/` (`AvailabilityGridPage`, `ReservationBookingPage`,
`ReservationManagePage`, `AvailabilityManagementPage`, `HousekeepingOooPage`, shared `AvailBasePage` + `AvailTypes`).
Specs: `tests/AVAIL/` (`npm run test:avail`). Test titles are the sheet IDs.

| Spec | Sheet IDs |
|---|---|
| `basic-availability.spec.ts` | AV-001 … AV-009 |
| `create-reservation.spec.ts` | CR-001 … CR-010 |
| `modify-reservation.spec.ts` | MR-001 … MR-010 (MR-001…004 skipped: NA in sheet, room count can't be changed) |
| `cancel-reservation.spec.ts` | CN-001 … CN-008 (CN-007 fixme: allocations, Phase 2) |
| `permanent-ooo.spec.ts` | OOO-001 … OOO-008 (OOO-005 fixme: component room types, Phase 2) |
| `end-to-end.spec.ts` | AV-E01 |

Design rules:
- `tests/AVAIL/avail-session.ts`: one login per file, a **cleanup registry** (`cleanup.booking/revision/ooo`) undone in
  afterAll even on failure, and `expectDelta()` which compares **by ISO date**, not grid column.
- `tests/AVAIL/avail-fixtures.ts` `prepareNearlySoldOutDay()`: sold-out cases Under Book one future day (with no
  existing revision) down to N rooms instead of booking ~100 rooms; reset in afterAll.
- Room counts and offsets: `tests/AVAIL/avail.config.ts` (env-overridable, e.g. `AVAIL_ROOMS_AV_003=50`).

Verified on QC2 (`https://qc2.prologicfirst.in/...`, the old `qc2webwish` host returns 404):
- **The shared QC business date rolls forward during a run** (someone runs Night Audit every ~20 min). Never cache it
  across tests; compare grid values by date.
- Room types on WEBMI (code → name): BEAC Classic Heritage, BTRM Classic Heritage Family, DLX Family Heritage,
  STD Superior Heritage Rooms, SUIT 3 Bedroom Bunglow (~100 rooms each), ABC Manual Room Type (not in the grid).
- Room selection table: `tr > th.cgc__rowhead` (h5 = name) + one `td > button.cgc__cell` per date
  (aria-label `"<name>, YYYY-MM-DD: <rate>"`, `.ra-avail` = "97 Rooms") + counter `td`. Reading `td` index 1 as the
  first night (old layout) is wrong on this build.
- Guest Details is a floating panel "Quick Reservation" (`ngb-modal-window.wish-floating-panel`); the last name opens a
  static floating panel "Advance Search" (`app-profile-search`) that ignores Escape and blocks every click until its
  Close is used. The booking confirmation is shown in the same panel and blocks the page until **Back**.
- Availability Management single-day selection: a click or one-cell drag selects nothing. Use toolbar
  **Advance Selection** → range `D to D` + All Days → Apply → toolbar **Save** opens Set Restrictions.
- Under Booking below the booked count → HTTP 400 "Error Total Rooms cannot be less than Max Booked Rooms. (2761)".
  Over/Under Booking changes the room type row and Total Available, not Total Saleable.
- Recreate Availability: System Utilities → Recreate Availability → Play → `SystemUtilities/RecreateAvailability`
  (~25 s) → "Availability has been Recreated.". No channel-allocation option on that screen.
- HouseKeeping Operations opens in LIST view (`[data-col-field]` cells). P-OOO dialog `app-permanent-out-of-order`:
  row dates are per row (td 6/7; header Apply copies only Remarks); From must be > business date (error 774), To > From;
  a room holding a booking → "Selected Room/Parent Room Already Blocked. (202)". P-OOO From…To removes the room from
  the room type, Total Saleable and Total Available for nights From…To−1. Release → `HouseKeepingPOORelease`.
- Cancelling one stay takes ~12 s. If clicks suddenly take 4–6 s each, a floating panel is still open and every click
  only succeeds through the JS fallback: `AvailBasePage.closeFloatingPanels()` runs before each navigation for that reason.
  Guest Management has its own toolbar Filter (a floating panel), so "toolbar Filter visible" doesn't mean you are on
  Availability Management: check the URL (`FOMF_QMFN01`).
- QC2 occasionally fails a request and shows a swal "Error [object ProgressEvent]" (e.g. loading cancellation
  reasons). Opening a reservation and the cancel dialog are retried once; cleanup runs two passes.
- Moving a stay onto a sold-out date (Stay Details → Update) → HTTP 400 "Error Room not available. (7629)".
  Room type change (MR-008) works on this build (old type +1, new type −1), although the sheet records it as Failed.
- The HK list's Selling Status is TODAY's: a P-OOO starting tomorrow still shows "VA" there. Check the grid instead.
- HK Operations toolbar Filter panel (verified 2026-11-09): its dropdowns are `app-smart-dropdown`, NOT ng-select:
  `.col-6` with label → `.sdd-control[role=combobox]` → options `.sdd-option` (`.sdd-option__label` = name,
  `.sdd-option__secondary` = code, e.g. "Classic Heritage"/BEAC). Selling Status options: `HOUSE Use`, `Occupied`,
  `Permanent Out Of Order`, `PRE-ASSIGN`, `Vacant`. Apply closes the panel. List room numbers render with a leading space
  (" A102"), so anchor regexes with `\s*`.
- Set Permanent Out Of Order dialog for a room that already has a P-OOO (verified 2026-11-10): the table lists each
  existing P-OOO as its own row with Date From/To text inputs `disabled` (class `backdisabled`; ISO dates in the
  sibling hidden inputs) plus one editable row for the new P-OOO. A new P-OOO that overlaps an existing one is rejected:
  "Room A102 has overlapping dates". `HousekeepingOperationsPage.setRoomPermanentOutOfOrder` therefore releases the
  existing rows first (tick → Release Selected Rooms), reopens the dialog, fills the editable row, and returns
  `existingPeriods` so specs can expect 0 change for nights the room was already OOO.
- HK Quick Access → Availability dialog: column 0 = business date. Read only `.dg-cell`; `.dg-cell-value-wrap` is nested
  inside it, so selecting both returns every value twice.

## The watch/eye availability grid (shared building block)

- Button: `.side-button.shadow-lg` (bottom-right, mdi-clock-fast). It can be overlaid, so it's
  **JS-clicked** (`RecreateAvailabilityPage.openQuickAccessPanel()`).
- It opens an NGB offcanvas (`.offcanvas.show`) with "Quick Links" tiles:
  `button.action-btn` + `.btn-label` (Global Search, Availability, Cashier Scroll, House
  Position, Rate Inquiry, Room Block, …). Match the label exactly: `/^\s*Availability\s*$/`.
- The Availability grid is an `<app-data-grid>` (div-based, no `<table>`) inside an
  `ngb-modal-window.show`:
  - rows: `.dg-row`, cells: `.dg-cell` → `[roomType, day0, day1, …]`; header dates in
    `.dg-header-cell` ("2\nFri"). **Column 0 = business date**, about 31 columns.
  - pinned rows at the end: Total Saleable, Total Booked, Occupancy %, Total Available.
  - `AgentAllotmentPage` parses the same grid via `app-availability-enquiry .dg-body-row /
    .dg-cell-text`. Both work.
- Close: `getByRole('button', { name: 'Close' })` (falls back to Escape).
- Reuse `RecreateAvailabilityPage`: `openQuickAccessPanel()`, `clickAvailabilityQuickLink()`,
  `captureAvailabilityGrid(): AvailabilityGridData`, `closeAvailabilityModal()`, `getBusinessDate()`.
  (`RoomAvailability.availableRooms` index 0 is the business date, despite its old comment.)

## Cancel a reservation (verified 2026-10-19)

- Confirmation page after booking (`app-guest-confirmation`): heading `Guest Details <conf no>` gives the
  confirmation number. Buttons: Open Booking / Print Registration / Back.
- A multi-room booking is ONE Guest Management row with a green **M** badge and N stays ("Stay #1…N", each
  with its own 12-digit reservation id). It can't be cancelled from the grid. Cancel each stay: Stay card ⋮ →
  Reservation Details (`…/DE/<reservation id>`) → red **Cancel** (`.card.hstack button.btn-soft-danger`).
  "View all bookings" (`button[title="View all bookings"]`) goes back to `…/SE/<conf no>`. According to the
  user, single-guest bookings can be cancelled straight from the grid, but that path hasn't been verified.
- Cancel dialog (`ngb-modal-window` "Cancel Reservation"): Cancellation Reason ng-select (required;
  `****  No Reason Specified`, `R001…R010`) + Remarks textarea (required) → Ok → POST
  `ReservationActions/CancelationReservation` → swal `Details created/updated successfully.` → badge CANCELLED.
- Availability updates immediately: +1 per cancelled stay.
- Partial cancellation (verified 2026-10-20 with 5 stays): cancelling one stay leaves the others CONFIRMED, and the stay numbers
  and ids don't change. `cancelStays(confNo, expectedStays, [stayNos])` cancels only the listed stays. `cancelReservation()` skips
  stays that are already CANCELLED, so it finishes a partially cancelled reservation.
- Guest Management grid: search `input.search` (type + Enter), rows `app-data-grid .dg-row`, open `[title="Open"]`.
  A right-click opens only the layout context menu. Header search needs typed keys (`pressSequentially`); `fill` shows no results.
- Two CDP clients on one page both auto-handle native dialogs and crash (`No dialog is showing`). In probes,
  register `page.on('dialog', …)` so that client doesn't auto-dismiss.

### Guest Management grid "Cancel Confirm" (verified 2026-10-21)

- Row checkbox: `app-data-grid .dg-row [data-col-field="__dg_select__"] input.dg-select-checkbox` (header select-all:
  `.dg-header .dg-select-checkbox`). Ticking a **single-room (F)** row shows a bottom bar `.card.actionButtons` (Reservation Details,
  View Cashiering, Auto Assign Room, Print …, **Cancel Confirm**, Checkin, Link Group, Close). Unticking hides it.
- Cancel Confirm → POST `ReservationActions/Get_AdvanceDepositeAmount` → the same "Cancel Reservation" dialog (reason + remarks) →
  POST `CancelationReservation` with that row's `account_Id` (`get_By_Confirmation_No: "N"`) → swal `Details created/updated successfully.`
  It cancels ONE stay.
- **Multi-room (M) reservations never show the bar**, whether you tick one row, every stay row or select all, for today's and future arrivals alike. Cancel them
  stay by stay (`cancelReservation`, about 8 s per stay). The grid shows an M reservation as one row (stay #1's id) after a fresh load,
  but as one row per stay after a grid search.

### Large bookings, ~100 rooms in one reservation (verified 2026-10-21)

- Clicking "+" 99–100 times works (about 1 min). On Confirm & Continue → No, the reservation IS saved and the confirmation panel shows
  `Guest Details <conf no>`, but a 99-room save also shows an error swal **"Please Enter Rate Code (236)"** (seen twice, possibly an app
  defect). That swal sets `aria-hidden` on `app-root`, so `RecreateAvailabilityPage.handleConfirmationLetterNo()` (`getByRole('alert')`)
  times out even though the booking exists. Use `RoomTypeSelloutPage.bookRooms()`: it reads the conf no via CSS and returns the post-save popups.
- The Guest Management search only filters the rows already loaded. Right after a booking, the new reservation is often missing, so
  `openReservation()` now falls back to toolbar Refresh → clear the chip → search again.
- 100 "+" clicks past N: the counter stays at N with no popup (overbooking is silently blocked). "+" on a 0-room type: swal "Room not available.", counter 0.

## Future-dated booking (verified 2026-10-19)

- New Reservation → Stay Details has ONE "Check In/ Check Out Date" field: `<date-range-control>` wrapping a flatpickr
  `mode: "range"` (hidden input `Y-m-d`, visible alt input `d/m/Y`, `allowInput: true`, `minDate` = business date).
  There is no Nights field. Type `DD/MM/YYYY to DD/MM/YYYY` into `date-range-control input.flatpickr-input[type="text"]`
  and press Enter; the hidden input then holds `YYYY-MM-DD to YYYY-MM-DD`.
- Next → POST `GuestReservation/GetRoomRateAvailability` (`date_From`/`date_To`). The room selection page shows
  `Arrival : …` / `Departure : …` badges and a 10-day table starting at the arrival day; the stay nights are highlighted.
- Departure day is not a night: a stay arriving BD+5 for 3 nights consumes grid columns 5, 6, 7 only.
  Grid header cells (`.dg-header-cell`) read "<day> <weekday>", which can be used to check the column ↔ date mapping.
- **Guest Management hides future arrivals by default**: the chip "Quick Search : Expected Arrival (Today)".
  Its `button.btn-close` removes it (re-runs `FrontDesk/Advance/GetAdvanceSearchData`). `openReservation()` /
  `cancelReservation()` now do this via `ReservationCancelAvailabilityPage.clearQuickSearchFilter()`.
- Reuse `FutureReservationAvailabilityPage`: `buildFutureStay(businessDate, offset, nights)`, `setStayDates()`,
  `bookFutureRooms()`, `captureAvailability()` (adds `headerDays`).
- **Room selection table layout (verified 2026-11-09):** `thead th` = "Room type", one "17 Oct, 2026" per date, "Rooms".
  In a room row the room type name is NOT a `<td>`, so `td` 0 is already the arrival night (cells read
  `WLKRO51 RoomsAED731.92`); the last `td.cgc__actions-cell` is "+ 0 −"; rows alternate with `td.cgc__sep-cell` separators.
  Reading `td` 1 as "first date" gives the second night (this made FUT_AVAIL_002 fail with a one-day shift).
  `getStayNightAvailability(roomType, stay)` now aligns by the header date, and `RecreateAvailabilityPage`'s selection readers take
  the first cell containing "Rooms".
- **Guest details Market Segment / Business Source can come up empty** (2026-11-09), and Confirm & Continue then shows swal
  "Please Enter Market Segment". Fields: `div#MKTS` / `div#BSRC` → `app-smart-dropdown .sdd-control[role=combobox]`
  (`.sdd-placeholder` "Select option..." while empty), options `.cdk-overlay-container [role="option"].sdd-option`.
  `RecreateAvailabilityPage.fillEmptyRequiredGuestDropdowns()` picks the first option, and must run AFTER `closeAvailabilityModal()`
  because the availability floating panel intercepts clicks on these fields.
- Abandoned room selections hold the selected rooms ("Availability release after: N seconds", about 8 min). An aborted run
  lowers the next run's baseline until the hold expires.
- After a grid search, Open on a multi-guest (M) reservation can land on stay #1's `…/DE/<reservation id>` instead of
  `…/SE/<conf no>` (2026-11-09). `openReservation()` accepts both and uses "View all bookings" to reach the summary.

## Single-stay reservation & stay details (verified 2026-10-19)

- A **single-stay** reservation opens straight into the stay details on `…/SE/<conf no>`: no Stay card ⋮ menu,
  and the red Cancel (`.card.hstack button.btn-soft-danger`) is already visible. `cancelReservation()` detects
  this (one "Stay #" heading, no visible `i.mdi-dots-vertical`) and cancels in place.
- Stay Details fields are `readonly-field` elements (`label` + `h6` value): "Arrival/Departure" =
  `DD/MM/YYYY to DD/MM/YYYY`, "Nights", "Rooms and No. of Guest" (`1-Rooms, 1-A, 0-Y, 0-C`), "Expected Arrival Date",
  "Expected Departure Date". The status badge (`span.badge`) is in the "Stay #1 - <name> <12-digit id>" heading row.
  Read them with `MultiNightReservationPage.getStayDetails(confNo)`. (Only verified on single-stay views.)
- Arrival on the business date works with `buildFutureStay(businessDate, 0, nights)` + `bookFutureRooms()`.

## Several room types in one reservation (verified 2026-10-19)

- Room selection: each room type row has its own "+ N −" counter. Clicking + in several rows (`selectRoomsByType` per type)
  keeps every selection, and Next → Guest Details → Confirm creates ONE reservation (green **M** badge, one stay per room).
- Stay cards show the room type as a **code** (`app-checkin-assign-room .room-type`: `BEAC`, `BTRM`, `DLX`), while the grid
  and the room selection page use **names**. For name-level checks, use the Bill Summary "Future Postings:" table (`h6`):
  one `tr` per room type, `<span>Beachsuite</span><small> (1 Room)</small>`. Tax/total rows have no `small`.
  `MultiRoomTypeReservationPage.getFuturePostings()` reads it.
- Booking steps are split for reuse: `FutureReservationAvailabilityPage.openRoomSelectionForStay(stay)` → select rooms →
  `completeBooking(lastName)` (returns the conf no). `bookFutureRooms()` is built from these two.

## Change a reservation's arrival date (verified 2026-10-19)

- Reservation Details (single stay) → pencil (`button:has(i.mdi-pencil)`) in the "Stay #1" heading row → NGB modal
  "Stay Details" (`app-stay-edit`, loads via POST `GuestReservationSectional/Get_GuestStayDetails`).
- Separate flatpickr fields: Arrival `date-control[formcontrolname="startDate"]`, Departure `…="endDate"` (hidden `Y-m-d`,
  visible `d/m/Y`). Type `DD/MM/YYYY` + Enter in the visible Arrival input. **Departure does not follow Arrival**, so nights
  change (later arrival = shorter stay, earlier = longer). Room Type / Rate Code here are `app-smart-dropdown` (not ng-select).
- Update → POST `GuestReservationSectional/Update_GuestStayDetails` → swal `Details created/updated successfully.` (OK), the
  modal closes and the card shows the new dates and Nights. No confirm prompt in either direction; availability updates immediately
  (released nights +1, new nights −1). Reuse `ChangeArrivalDatePage.changeArrivalDate(confNo, 'DD/MM/YYYY')`.
- Departure works the same way (Arrival doesn't follow it; Agreed Rate unchanged): `ExtendDepartureDatePage.extendDepartureDate()`.
  Shortening the departure behaves the same way (no confirm prompt; released nights +1 immediately, charge = rate × remaining
  nights, verified 2026-10-20): `ShortenDepartureDatePage.shortenDepartureDate()`.
- **Room type change** (verified 2026-10-20): Room Type in the same modal is `app-smart-dropdown[formcontrolname="room_Type"]`.
  Click `.sdd-control` → CDK overlay `.cdk-overlay-container [role="option"].sdd-option`, name in `.sdd-option__label`, code in
  `.sdd-option__secondary`; current value `.sdd-single__label` / `.sdd-single__secondary`. The list includes types not in the grid
  ("Manual Room Type" ABC). Selecting fires no API and doesn't change Rate Code / Agreed Rate. Update → the same save + swal. The card's
  `.room-type` code updates at once, but **the Bill Summary still names the old room type until the reservation is reopened**.
  Availability: old type +1, new type −1 per night, Total Available unchanged. `ChangeRoomTypePage.changeRoomType(confNo, name)`.
  Cancelling afterwards (verified 2026-10-20): the cancelled stay card still shows the NEW type's code, only the new type is
  released, and the original type stays on its baseline (it is not released a second time).
  For other stay edits, compose `ChangeArrivalDatePage.openStayEdit()` → `setStayDate('arrival' | 'departure', …)` → `saveStayEdit()`.
- After a save, the Bill Summary is reloaded (`Cashiering/GetBillingSummary`). Its "Future Postings" room row amount = agreed rate ×
  nights (before tax): `ExtendDepartureDatePage.getRoomCharge(roomTypeName)`. `StayDetails.agreedRate` reads the stay card's "Agreed Rate".

## Modify guest details without changing rooms/dates (verified 2026-11-09)

- Reservation Details → pencil in the "Guest Details <conf no>" heading row → NGB modal "Guest Details" (`app-guest-edit-details`,
  loads via `GuestReservationSectional/Get_GuestDetail`). Fields: `col-md-4/3/6` divs with `label` + `input` (Last Name*, First Name,
  Contact Number, External Reference, …) or `textarea` (Comments, Remarks); Title / Market Segment / Guest Class are `app-smart-dropdown`.
- Email Id is a `readonly` anti-autofill input, so `fill()` times out ("element is not editable").
- Changing Last Name here does NOT open the "Advance Search" profile panel.
- Update → POST `Update_GuestDetail` → swal "Details created/updated successfully." → OK. **The dialog stays open**: click its Close.
- On the page, names/contact are readonly inputs, Comments/Remarks are `h6`. The "Stay #1 - <name>" heading switches to
  "<first> <last>" only after the reservation is reopened.
- No availability change at all (every room type, Total Available, Total Booked identical). `ModifyGuestDetailsPage.modifyGuestDetails()`.
- **Cancelling an already cancelled reservation** (single stay): the red Cancel is gone (`.card.hstack` only has View Cashiering).
  Toolbar **More** still lists "Cancel", but clicking it does nothing (no dialog, no swal, no request). Guest Management (status All):
  ticking the CANCELLED row shows only Reservation Details / View Cashiering / Close, no "Cancel Confirm". Availability doesn't move.
  `ModifyGuestDetailsPage.tryCancelAgain()` / `getGridRowActions()`.

## Check in, and cancel an in-house guest (verified 2026-10-20)

- Only arrivals on the business date can be checked in (`buildFutureStay(bd, 0, nights)`). Reservation Details → green
  **Checkin** → `…/DC/<reservation id>`. The first load sometimes shows a swal "Unable to reach the server"; OK + reload fixes it.
  Page 1 → **Next** (`ReservationCheckin/Validate_ChekinMandatoryFields`) → room card **Assign Room** → modal "Choose Room (<code>)"
  listing rooms of the stay's CURRENT type (`button.room-btn`: `.room-number`, `.hk-status` IN/DI…, `.selling_Status` VA/OC). A click
  assigns the room at once (`Assign_CheckinRoom` + success swal). Final **Checkin** → swal "Encoder No. is not set… proceed?" Yes →
  `Checkin_MultiReservations` → "Guest(s) checked in successfully." Badge IN-HOUSE (Reservation Details shows "IH-HOUSE").
- Guest Management's default "Status : Reserved" filter hides in-house guests: click the **In-House** quick button first.
- An in-house stay has no red Cancel. **More → Cancel** opens **"Cancel Checkin"** (reason only, `CXCI`) →
  `ReservationActions/CancelCheckin_Reservation` (no swal) → CONFIRMED, room still assigned. Then cancel normally.
- Availability does not change on check-in or Cancel Checkin. Only the reservation cancel releases the nights. The room went back to
  IN/VA after Cancel Checkin + cancel, so re-runs reuse it. `InHouseCancelAfterRoomTypeChangePage`: `checkInGuest`,
  `openInHouseReservation`, `cancelCheckin`.

## Sharers: several guests in one room (verified 2026-11-10)

Verified on QC2 / WEBMI. `SharerBookingPage` holds the details in its JSDoc.
- **Dialog:** guest view → toolbar Sections → Sharers → NGB modal "Sharer Details" (`app-sharers-list`, `GetSharer`): Agreed Rate
  input, `app-data-grid` (`last_name`, `date_Arrive`, `date_Depart`, `guest_Rate`, `reserve_Status` CF/IH), footer Link / Delink /
  Checkin / Save / Close. Empty ("No sharers found") until the first sharer exists; then it lists the primary guest too.
- **Add:** ⊕ → modal "Sharers" (`app-sharers-input`): Last Name*, Arrival*, Expected arrival*, Time*, Departure*, Expected
  departure*, Time*, Domicile Code*, Pay By* (`app-smart-dropdown`). Two `date-control`s carry `formcontrolname="arrival_date"`,
  so resolve the fields by label. Save → `CreateSharerReservation` → swal → the add modal closes.
- **Dates:** a sharer may arrive later than the primary guest, but the add form rejects a departure after the primary guest's
  (HTTP 400 "…unknown problem… Status = (10)"). To stay longer, edit the sharer's own stay afterwards: his guest view → Stay
  Details pencil → Departure → Update (`changeGuestDeparture()`; `addSharer()` does both steps). The grid's inline edit
  (double-click the Departure cell, click the input, type, Enter, footer Save → `UpdateSharerInfo`) allows only ONE day past the
  expected departure: a second day fails with "Expected Departure Date can only be one day less than Departure (7044)".
- **Availability = one room for the union of nights.** Overlap nights stay −1; a night only a sharer occupies becomes −1 when he
  is saved and is released when he is cancelled.
- **Structure after the first sharer:** `…/SE/<conf no>` becomes the multi-guest summary (green M, one "Stay #n" per guest with
  its own id, "S" badge, ⋮ menu) without Sections / Cancel / Checkin; those are on each guest's `…/DE/<guest id>` (⋮ →
  Reservation Details), where the heading always says "Stay #1". Guest Management lists only the primary guest's row. Cancel a
  sharer with `cancelStays(confNo, stays, [stayNo])`.
- **Rates:** check-in and check-out are refused with "Sum of guest rates is not equal to manual room rate" when the dialog's
  Agreed Rate ≠ sum of the Guest Rate column of the guests listed (the checked-out ones drop off the list). `alignAgreedRate()`
  sets the Agreed Rate to that sum (0 is accepted).
- **Check-in** per guest: guest view → Checkin → `…/DC/<id>` → Next → Checkin. First guest: Assign Room; a sharer's page already
  shows that room. Next before the "Guest 1 of 1" card has loaded → swal "Please Select atleast 1 guest to checkin.", no request.
- **Check-out:** guest view → View Cashiering → "Validate Password" (login password, only the first time per session) →
  `…/FOCN_QFCN37/GC/<id>` → toolbar ⋮ → Process Checkout → `…/DO/<id>`: Reference* → Next → Checkout → Sharer Details dialog with a
  checkbox per in-house guest + its own Checkout → `ReservationCheckout/GuestCheckout`. The guest who carries the rate gets the
  day's room charge posted: swal "Check out Failed. Account not balanced…" → Settlement → Cash → Next → Reference* → Settle
  (`Cashiering/Posting/UpdateOtherCharges`) → Checkout again.
- **QC defect:** `GuestCheckout` answers HTTP 400 "Mobile No cannot be empty (189)" (even with a Contact Number), yet the guest
  IS checked out. Likewise Cancel Checkin answered "Invalid Floor No (210)" and still set the stay back to CONFIRMED. Assert on
  the stay status, not on the response.
- **Availability at check-out:** unchanged while another guest remains; the last check-out releases every held night,
  business date included.
- **Occupancy limit** (2026-11-10): no error message. Once the room is full (4 guests on "Classic Heritage" / BEAC) the Sharer
  Details dialog stops showing ⊕ (only the refresh button is left in `list-header-button`). `tryAddSharer()` then returns
  `added: false` with `ADD_SHARER_NOT_OFFERED`. Cancelling or delinking a guest brings ⊕ back.
- **Delink = move a sharer to his own room** (2026-11-10): tick the sharer's row → footer Delink → POST
  `ReservationActions/DelinkSharer` (`linkDelinkInd: "D"`) → swal "Delinked Successfully". He keeps his "Stay #n" (CONFIRMED) on
  the same reservation, drops off the Sharer Details list and holds a second room: grid −2 on his nights; cancelling his stay
  gives −1 back. `delinkSharer()`.
- **Stay dates of any guest** (2026-11-10): the guest's own Stay Details (pencil) takes a new arrival AND departure in one
  Update, also later than the primary guest's; the grid follows the union of nights. `changeGuestStayDates()`. When the arrival
  moves later, set the departure first.
- **Cancelling the primary guest while sharers remain** is allowed (2026-11-10): the sharers stay CONFIRMED and keep holding the
  room on their own nights. A sharer left alone can be extended / shortened like a normal stay.
- **In-house room** (2026-11-10): Sections → Sharers works on a checked-in guest; the new sharer is CF while the first guest is
  IH, his check-in page already shows the room, and the grid never moves.
- **Year-end dates** (2026-11-11): New Reservation for 29-Dec → 04-Jan stays on "Please wait! We are processing your request"
  and the room list never loads, so nothing can be booked across the year end. Application problem per the user; SH-019 is
  `test.fixme` until it is fixed.
- In-house guests' Guest Details dialog is read-only (Close only). The In-House quick button can show a stale list; use
  `openReservation()` (status All), which finds in-house and checked-out reservations too.

## Group block → rooming list → modify a group stay (verified 2026-11-06)

Verified on QC2 property **BDAR** (user 1 now has only this property; the app auto-selects it). `GroupBlockRoomingListPage`
holds the details in its JSDoc. The old `GroupAvailabilityPage` / `FrontDesk/GroupManagementPage` locators (card list, ng-select,
arrow-key dropdowns) no longer match this build.
- Group Management (`…/FDSK_QWGRP01`, header search "group") is an `app-data-grid` (`[data-col-field]` `group_Id`, `reserve_Status`,
  `total_Blocked`, `total_Pickup`, `yet_To_Pickup`, totals in room-nights). **Coming back from a group, the grid shows the list it loaded
  earlier**: click toolbar Refresh (`GetGroupSearchData`) before reading values. Open → `…/RC/<group id>`.
- New Group dropdowns are `app-smart-dropdown` with a VIRTUAL CDK list (~20 rendered): type into `.sdd-search__input`, then click
  the `.sdd-option` whose `.sdd-option__label` matches. "No-Block" → `UpdateGroupMaster`. Status NB → CF after the first block.
- Group Block "+" → Generate dates gives one row per night (departure day excluded) → Save (`UpdateGroupBlock`). Avoid
  "Save & Add New" (stale table + spurious "Please Enter Room Type" swal). A block removes its rooms from the grid at once.
- Rooming list: panel `.accordion-item` → "+ Rooming List" → "+" → pre-filled entry (Room Type shows the CODE until loaded) → Ok →
  Save → `CreateRoomingList` (`data[].guest_Id` = reservation id) → swal "Guest(s) reservation successfull.". Picking up doesn't change
  the grid. "+" can fail with swal "The service is unavailable." (QC flake): OK and retry.
- All rooming-list reservations share the **group's confirmation number** (header badge). Guest Management shows one row per stay
  (green "G"); Open goes to `…/FDSK_QWGST01/DE/<reservation id>`, not `/SE/<conf no>`, so `openReservation(confNo)` can't be used.
- Stay Details modal (`app-stay-edit`): dates outside the block → HTTP 400 "Group Block not available (7005)". Inside → success; the
  released nights return to the block (Picked Up −1), Total Available unchanged.
- Group dates: header pencil → same form ("Group Details", Save) → `UpdateGroupMaster` → swal; the dialog **stays open** after OK
  (footer Close). Extending the departure adds the new night to every block with 0 rooms; nothing else changes. The Group
  Management row can show the old departure for a few seconds even after Refresh, so re-read until it updates.
- Availability compares stop at the day after the last blocked night: other QC users change later days during a run.

### Groups on WEBMI (verified 2026-11-10)

- **Group Management can open in CARD view** (cards "GR <name> NB-<group id> … n Blocked"), where there is no `app-data-grid`.
  The switch sits next to "Total: n": `radio-button-list` with `input#CRD` / `input#LST`, clicked through `label[for="LST"]`
  (the container is `d-none d-lg-block`, so it needs a wide window). `GroupBlockRoomingListPage.navigateToGroupManagement()` now
  switches to the list view.
- **New Group dropdown values differ per property.** WEBMI has Rate Code `Rack Rate` (default) / `BAR Rate1` / …, Market Segment
  `Celebration` (default) / `FIT` / …, Business Source `Others` / `Direct Booking` / …, Domicile `India`. The values in
  `group-block-rooming-list-modify.spec.ts` (`BARRO`, `CORPORATE GROUPS`, `BRAND WEBSITE`) are BDAR's and fail on WEBMI
  (the option never appears).
- Right after a group is saved (or on coming back from a group) the grid can be in card view again or still hold the list
  loaded before, so a search finds no row. `searchGroup()` now switches to the list view, and refreshes + searches again when
  the row doesn't show within 15 s (2026-11-11).
- After a Delink's "Delinked Successfully" OK the Sharer Details dialog closes by itself; clicking its Close with retries then
  fails on a detached button. `closeSharerDetails()` uses one plain click and waits for the dialog to detach.
- In the list view the Reserve Status cell is a badge and has no `[data-col-field="reserve_Status"]`, so
  `getGroupGridRow()` times out here; use `getGroupHeader()` / `getBlockNights()` / `getRoomingList()` instead.
- A group with ONE rooming-list reservation: Guest Management → Open lands on `…/SE/<group conf no>` (single-stay view with
  Sections), not `…/DE/<reservation id>`, so `openGroupReservation()` times out and `openReservation(<group conf no>)` works.
- **Sharer on a group guest:** added the normal way under the group's confirmation number. Block Picked Up stays 1 per night,
  the rooming list shows both guests, group totals (blocked 6 / picked up 3 for 2 rooms × 3 nights) and the grid don't change.
- The Group Block dialog's per-night "availability" figure is not the grid's number for that room type (75 vs 69 seen);
  compare against the Quick Access grid only.

### Group cancellation (verified 2026-11-11)

`GroupCancellationPage` (WEBMI). A group cannot be deleted, only cancelled.
- Group Details toolbar **More** (`button[aria-label="More"]`): Cancel Group / Checkin Group / Copy Group / View Cashiering.
  Sections: Group Bill Routing, Billing Details, Download Details, Member Bill Routing Details, Movement, Notes, Preferences and
  Deposit Details, Task Details, View/Print Document.
- **Cancel Group** → NGB modal "Cancel Group" (`app-group-cancellation-reason`): Reason* ng-select
  (`drop-down-searchable[formcontrolname="reason"]`, options `****  No Reason Specified`, `R001…`) + Remarks* textarea → Save →
  POST `GroupReservationActions/CancelReservation` `{group_Id, cancelReason, remarks}` → swal "Details created/updated
  successfully." → badge CANCELLED.
- **Refused while a block exists:** HTTP 400, swal "Cannot Cancel Group Because Group Block Exists, (7628)"; the dialog stays
  open. So the order is: cancel member reservations → delete blocks → Cancel Group.
- **Delete a block:** block panel header pencil (`.accordion-header a:has(i.mdi-pencil)`; `button:has(i.mdi-pencil)` matches the
  accordion button itself and just collapses the panel) → modal "Group Block" (Update to all dates, Validate Availability,
  View Availability, Update, **Delete**, Close) → Delete → swal question "Do you want to delete the selected record?" (Yes/No)
  → POST `UpdateGroupBlock` with `delete_Flg: "Y"` → swal "Data Deleted Successfully.". Unpicked rooms are released at once.
  The panel header ⋮ menu has Auto Release / Dummy List / Rate Plan (+ Change Room Type when nothing is picked up).
- **Picked-up rooms survive a block delete:** the panel stays with N = picked-up rooms per night, grid −N. Cancelling the members
  (`cancelReservation(<group conf no>, members)`) puts their rooms back into the block (grid unchanged, Picked Up 0); deleting
  the block again then releases them.
- **Cancelled group:** More shows Copy Group / Link Guest / Re-Checkin Group / View Cashiering (no Cancel Group).
- **Status legend is sticky:** Group Management shows "Status: Reserved" by default. Clicking a legend button
  (`li.legend__item[title="Cancelled"] button.legend__button`; there is no "All") switches the filter and it stays switched,
  so a newly created group is missing from the grid, until the screen is left and reopened. List-view status column is
  `[data-col-field="reserve_Status_Desc"]`.
- **Group date change with a block:** nights outside the new range are released, nights inside keep their rooms, new nights
  are added with 0 rooms. Afterwards `CreateRoomingList` fails with HTTP 400 (the stay would include a 0-room night).

### Group date change (verified 2026-11-11)

`GroupDateChangePage` (WEBMI): `changeGroupDates()`, `setBlockRooms()`, `setBlockRoomsOnNight()`; refusals are returned, not thrown.
- Group Details header pencil → "Group Details" form → Arrival/Departure range → Save → `UpdateGroupMaster` → swal; the dialog
  stays open (footer Close). No confirm prompt in any direction. The arrival may be the business date.
- **Block after a date change:** nights that leave the stay are released at once; nights that stay keep their rooms; nights
  that are NEW get **0 rooms** (not blocked, grid unchanged). A move to a period with no night in common releases everything
  and leaves a block of 0-room nights. The manual sheet expects new nights to be blocked: on this app that needs a block update.
- **Block the new nights:** block pencil → modal "Group Block": top "No of Rooms" (`label-control` + sibling
  `input[type=number]`) → **Update to all dates** (copies it into every night row) → **Update** → `UpdateGroupBlock` → swal
  "Details created/updated successfully.". A single night: edit that row's rooms input (`td` index 2) and Update.
- **Insufficient availability:** asking for more rooms than the night has → HTTP 400, swal "Availability Failed for date ->
  {YYYY-MM-DD}. (866)"; block and grid unchanged. No overbooking is applied.
- **With a pick-up:** extending the group works (member stay unchanged, new night 0 rooms / 0 picked up). A change that would
  cut into a picked-up stay is refused: HTTP 400, generic swal "…unknown problem… Status = (7669)"; nothing changes.
- Changing the dates twice leaves only the latest stay blocked (after the block update), each night once: no leakage.
- The dialog's "Availability" column is not the grid figure (a few rooms higher); compare against the Quick Access grid.

## Travel agent allocation (allotment) (verified 2026-11-11)

`TravelAgentAllocationPage` (WEBMI) holds the details in its JSDoc.
- **Agent Maintenance** (`…/Marketing/MKTG_MKT25A`): header search `agent main` → "Agent Maintenance". Card view; the toolbar
  can render twice (`button[title="New Account"]:visible`). The Id field keeps **8 characters** (a longer code is cut off
  silently). Agent detail `…/MKTG_MKT25A/T/<id>`; Sections → Allotment / Reservation Details / Contact Details / Contracts /
  Call Logs / Language Setup / Discount Mask. From an open agent, the header search does NOT go back to the list (same
  screen): go to another screen first.
- **Allotment list** (`app-allotments-list`): plain `<table>` Date From | Date To | Room Type (CODE) | Blocked; header "+"
  (`i.mdi-plus-circle`); row icons Edit `bx-edit-alt`, Exceptions `bx-block` (rooms per weekday), RangeSplit `bx-cut`, Auto
  Release `bxs-up-arrow-circle`, Usage `bx-shopping-bag`.
- **Add** (`app-allotments-input`): `date-control[formcontrolname="date_From"|"date_To"]` (type DD/MM/YYYY + Enter),
  `drop-down-searchable[formcontrolname="room_Type"]` ng-select (options "CODE  Name"; WEBMI also lists `12  21` and
  `ABC  Manual Room Type`), `webwish-input[formcontrolname="blocked"] input` → Save → POST
  `Marketing/Allotments/CreateAllotments` (`update_Ind: false`) → swal → the form closes. **Date To is inclusive.**
- **Edit** (pencil): dates DISABLED, only Room Type / Blocked; Update (`update_Ind: true`, the form stays open) / Delete
  (swal "Do you want to delete the selected record?" → `DeleteAllotments` → "Data Deleted Successfully.", the form closes).
  The dates of an allotment therefore change only by delete + add, or by RangeSplit (`UpdateRangeSplitAllotments`: one
  row becomes up to three with the same Blocked; the grid doesn't move).
- **Grid:** room type and Total Available − Blocked on every day From…To; Total Booked + Blocked; Total Saleable unchanged.
  An update moves it by the difference, a delete gives everything back.
- **Usage** (`app-allotments-usage-list`, `GetAllotmentsUsage`): Date | days | Blocked | Released | Picked Up | Available.
- **Refusals:** Blocked below picked up → HTTP 400 "Blocked cannot be less than Picked Up (7634)"; delete with pick-up →
  HTTP 400 "Picked-Up exists! (839)".
- **Booking for the agent:** New Reservation → Stay Details → "Booked Thru" (`bookthru-control`, ngbDropdown) → Agent
  `app-smart-dropdown` (search by name; option = name + code) + the unlabeled checkbox beside it. **Only with the checkbox
  ticked** does `CreateReservation` carry `allot_Id` = agent code / `allot_Type: "T"` (rooms picked up from the allotment,
  grid unchanged on the stay nights). Unticked: only `travel_Agent_Id`, rooms from general inventory. The checkboxes of
  Corporate / Agent / Operator all have `id="false"`: click the input inside the Agent `.col-12`. Set the dates before the agent.
- **More rooms than the allotment has left** (ticked): swal "Please Confirm: Room not available from Allotment. Allot from
  General?" (Yes/No). After Yes the booking is saved, Picked Up stays 0 and all rooms come from general inventory.
- **Stay edit of an agent reservation:** Update asks "The new agreed rate is zero. Do you want to Continue..?" (Yes/No)
  before `Update_GuestStayDetails`; `ExtendDepartureDatePage` / `ShortenDepartureDatePage` time out on it, use
  `changeAgentStayDeparture()`. After extending 1 → 2 nights Picked Up was correct ([1,1,0]).
- **Defects on QC2:** (1) at booking, the pick-up is also counted on the departure day (grid + rooms there); (2) cancelling
  the reservation doesn't reduce Picked Up, so the grid ends above "baseline − Blocked" and the row can't be deleted
  (839); (3) shortening the stay doesn't reduce Picked Up either.
- **Releasing a picked-up row:** a RangeSplit resets Picked Up of the split rows to 0, after which they can be deleted.
  Blocked 0 is rejected ("Blocked Count must be greater than zero"), Blocked = Picked Up is accepted.
  `releaseAllotment()` = delete → else split → delete the parts → else lower Blocked to the pick-up.
- An open Allotment dialog blocks the header search: `closeAllotments()` before navigating.
- A 503 from QC during a booking can leave the "Please wait" overlay up although the reservation was created.

## Creation path on BDAR: availability check (verified 2026-11-11)

Manual run through the Playwright MCP on QC2 / **BDAR** (login URL `…/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, business date
06/11/2026, 14 room types: DMK, DMT, DPS, DSK, DST, HDC, OBC, OBP, OBS, PRK, RYS, TBP, TBS, TBC).
- **Grid over the API:** the Quick Access grid is POST `Sidebar/Get_AvailabilitySummary`
  `{numberOfDays, from_Date, room_Type:"", …}` → `availabilitySummaryRoomTypeWise[].dateWiseData[]` (`available`, `booked`,
  `saleable_Units`) + `avlTotalDatewise[]`. Replaying it with `page.request.post` and the captured headers (`authorization`,
  `authcode`, `clientid`, `propertyid`, `propkey`, `userid`) gives a snapshot in ~1 s, any window (also across the year end).
- **When the room is taken:** "+" on the room grid sends nothing. **Next** → `GuestReservation/CreateReservationTemp` takes the
  rooms (temp hold, "Availability release after: ~497 seconds"). `CreateReservation` changes nothing further. Closing the Quick
  Reservation panel calls `CreateReservationTemp` again and releases the hold at once. With the panel open, the timer reaching 0
  closes the panel and releases the hold.
- **DEFECT, leaked hold:** the release is driven by the browser only. If the page is reloaded, or the session is ended (a second
  login of the same user logs the first one out), the temp hold is never released: still held 10–25 min later, room type
  `booked` +1 with no reservation behind it.
- **Waitlist takes inventory:** status Waitlist → "…has been waitlisted successfully", stay WAITLIST, and the room stays deducted
  (`booked` +1) on every night. Confirm with the product owner whether that is intended. **Superseded 2026-11-17:** a waitlist
  no longer takes inventory on BDAR, see [Waitlist availability on BDAR](#waitlist-availability-on-bdar-verified-2026-11-17).
- Status buttons in the panel: `label[for="WL|CF|HO|WI" + "planningResvStatus"]`; the save button is "<Status> & Continue".
  Hold asks for a "Reservation Release Date" (modal, `date-control`, Ok). Walkin needs Room No (Stay pencil → Room Number arrow
  → "Choose Room" → `button.room-btn`, → Update) and a Domicile Code (errors 23464, 300).
- **Stay pencil inside the panel** (before saving) opens the same Stay Details modal; Update → `CreateReservationTemp`, and the
  hold follows the new dates / room type exactly. A sold-out room type is refused with "Room not available. (7629)". The Rooms
  stepper there does not change the count. A date change raises "System Rate has been changed to … modify the agreed rate?".
- Correct on BDAR: 1 room / several nights / several rooms / several room types / business-date arrival / Hold / Walkin /
  day use (arrival = departure takes the room for that day) / pax 2A+1C / month end / year end (29 Dec → 3 Jan loads here).
  Sold-out and negative types: "+" → swal "Room not available.", counter 0; the counter caps at the lowest night of the stay.
  The room grid's "N Rooms" equals the availability grid on every cell (also negative values such as −7).
- A second login of the same user ends the first session (it lands on the login page; `beforeunload` dialog on navigation).
- Booked Thru → Agent A1 (ticked): "Room not available from Allotment. Allot from General?" → Yes, then the save fails with
  "Invalid Market Segment (223)" whatever Market Segment is picked (agent's default `GPLS`). Agent A2 saves fine (prompt "Want to override BookThru Default.?").

### Availability is a running counter (verified 2026-11-11, BDAR)

- Only the hold moves the counter. Payload flag `update_Hold_Reservation_Data`: `N` take / update the hold, `R` release, `S` save.
  Temp ids from the first `N`: `char_Account_Id` (per stay) and `char_Confirmation_No` (`yyyyMMddhhmmss`, 12-hour: two users in
  the same second get the same number; harmless, the server keys on the account id).
- **`S` never changes the counter.** Re-sending the same save creates a second CONFIRMED reservation with no deduction
  (10149021 / 10149022). A save after the hold was released does the same: leave the "send the confirmation letter?" swal open
  until the timer ends (the panel closes, the room is released, the swal stays), answer it → reservation created (10149023), no
  confirmation panel, grid unchanged.
- Hold time = secondary control `RUAWBC` in minutes (`GetSecondaryControl_Values ["RUAWBC"]`); the panel timer starts at
  minutes × 60 − ~103 s (10 → 497 s, 5 → 197 s; someone changed it 10 → 5 during the session). It stops after a save. There is
  no server-side release: a hold orphaned by a reload or a killed session was still there ~2 hours later.
- Do NOT leak: Escape and backdrop click (ignored by the panel), browser Back (the panel stays open over the previous screen),
  Back after a save, a real double-click or Enter twice on Next / the save button (one request; the loader overlay absorbs it).
  A scripted `element.click()` on Next is not guarded: every call makes its own hold and stacks another panel (3 calls = 3 holds).
  Never JS-click Next twice in automation.
- Single deduction verified for: letter prompt Yes (needs Email Id; "Error in Sending Mail" still saves), room pre-assigned in the
  panel, a meal-plan rate (WKBB), an existing profile (Advance Search row: `i.mdi-link` selects, `i.mdi-eye` only views; Guest
  Class is cleared and must be picked again), More → Copy Details (hold via `CreateReservationTemp` with conf "0" → "Copy
  Options" dialog → Ok → `GuestReservation/CopyReservation`), day use on the business date, two users in the same second.
- Choose Room still lists a room another user holds in an unsaved booking; the second save is refused with "Cannot make booking
  on same Room No. Please add as a sharer. (822)" and its hold stays until the panel is closed.
- **Group block:** `GroupReservation/UpdateGroupBlock` sends `block_Current` and `block_Old` per night and the server applies the
  difference without checking the stored block. Re-sending the same save deducts again (TBS 6 Nov −4 with a block of 3); the
  extra room shows in the Detail view as `bookedFit`. Live example: checked-out groups "thkk" 200979261106 and "trrttt"
  200980261106 hold exactly 2 × their block on 6–8 Nov (DMT 14/14/18, HDC 2/2/2, PRK 4/4/4, no reservations) and their block has
  nights after the group departure (the check-out set it to the business date; not in the log). The screen sequence that
  doubled them was not pinned down.
- APIs: `Sidebar/Get_AvailabilityDetail` (same body as the summary, returns 15 days whatever `numberOfDays`; totals equal the
  summary; `bookedFit`, `bookedGrp` = blocked rooms incl. picked up, `waitlisted`, `dayUse`; `allotAvl` always equals
  `departures`, looks like a mapping defect). `GroupReservation/GetGroupBlock` (`block[].block_Details[]` only for nights inside
  the group dates, `summary[]` for every stored night). `FrontDesk/Advance/GetAdvanceSearchData` (`table_Ind` R / I / A,
  `quick_Button_Ind: ""` drops the today filter). `FrontDesk/Advance/GetGroupSearchData` (`table_Ind` A = all but checked out,
  C = checked out). Group toolbar Log → `GuestReservationSectional/LogGuestSectional`.
- **Two users, same instant** (verified 2026-11-12, `sach` + `CR01`, both "Next" JS-clicked from one script):
  - Last room of a type (Al Bahar Suite, 1 room, 30 Nov), hold requests 33 ms apart: BOTH holds accepted, grid 1 → −1, both
    saves succeed (10149031 / 10149032) = overbooked. The availability check and the deduction are not atomic.
  - Control: same last room, second user 3 s later → refused, "Room not available. (7629)", grid stays 0.
  - Requests 1 ms apart: the second user gets a raw SQL error swal, "Violation of PRIMARY KEY constraint
    'pk_intermediate_guests' … duplicate key (BDAR, <account id>) (500)": the temp account id is built from the timestamp.
  - Plenty of rooms, 51 ms apart: correct, −2.
  - Repeated on Premium Two Bedroom (1 room): 2 Dec, 33 ms apart → overbooked again, grid −1, 10149039 (CR01) / 10149040
    (sach), left on QC for the dev. 1 Dec, 17 ms apart → PK error for one user, the other saved 10149038, grid 0 (correct).
    So the PK collision is not limited to 1 ms gaps (also seen at 53 ms); which of the two outcomes you get varies per run.
  - Pitfall: on a freshly logged-in page the first stay-date entry may not take and the booking lands on the business date;
    read the "Arrival :" badge on the room grid before trusting a two-session comparison.
- Group members check in only after More → Checkin Group (`GroupReservationActions/GroupCheckIn`, "Group Checked In."); before
  that: "Group is not In-house (285)". A rooming-list member has no Domicile Code and its check-in fails with 300 until it is
  set in Guest Details. None of these steps moves the grid.

### One room booked, two deducted: reproduced (verified 2026-11-12, BDAR, Guest Management only)

Test window March 2027, Deluxe Sea King (DSK), one date per scenario, grid read through `Get_AvailabilitySummary`.
Every case is the same defect: a hold (`CreateReservationTemp` flag `N`) that the browser no longer knows about is never
released, because the server has no expiry, and the user's next attempt takes a second room.

- **Hold response lost (connection reset / timeout after the server processed it):** the Quick Reservation panel opens anyway,
  WITHOUT the "Availability release after" line and with no temp ids. Confirm & Continue sends `CreateReservation` with an
  empty `confirmation_Number` / `account_Id`; the server creates the reservation and deducts a room of its own, and the first
  hold stays: 1 reservation, −2 (10149050, 9 Mar). Closing that panel sends `R` with empty ids (releases nothing); booking
  again → −2 (10149057, 14 Mar). So `S` does deduct when it carries no temp account id.
- **Hold answered with an HTTP error (504 from a proxy) after the server processed it:** swal "Error 504 Gateway Time-out",
  no panel, the room stays selected. Next again → second hold → save → −2 (10149053, 13 Mar).
- **Hold request never reached the server:** the panel opens the same way (no timer); the save deducts once → −1, correct.
- **Save response lost:** swal "Unable to reach the server. Please try after some time.", the panel stays open, the
  reservation exists (10149055). Confirm & Continue again creates a second reservation (10149056): both are behind the −2.
- **Reload (F5) or tab close with the panel open:** no release is sent. Booking again → −2 (10149060, 25 Mar). Opening the
  app URL in a second tab lands on the login page and logs the first tab out too; its hold stays (28 Mar, −1, no reservation).
- **Release request fails** (network down on Close or when the timer ends): no message, the panel stays open (timer shows
  0 after expiry) and the hold stays. Saving from that panel still works and gives −1.
- Correct (−1): Close → Next again; select 2 then reduce to 1; a refused save (missing Last Name / Market Segment) then save,
  or then Close; a slow hold response (20 s); stay edit in the panel with a lost Update response (hold follows the new
  dates); Rooms stepper in the stay dialog (it does not go above 1); Back after a save.
- With the panel open the header search and the home icon cannot be clicked (the panel intercepts), so the screen cannot
  be left that way.
- **Dead Next button:** after Close on the panel, changing the cart (other room type, or new dates through the toolbar
  Filter → "Guest Preference" → Apply) leaves Next doing nothing (no request, no message). After a date change the cart
  chip of the old dates stays although the counter shows 0. Close the room grid and start again.
- BDAR has no component room types (`is_Component_Room` N on all 14).
- On BDAR `ReservationCancelAvailabilityPage.cancelReservation()` times out on single-stay reservations: Open lands on
  `…/DE/<reservation id>` and the "View all bookings" step never finishes. Cancelling straight on that `/DE/` page works
  (red Cancel → reason → remarks → Ok).
- Left on QC2 as evidence (DSK, March 2027): 10149050 (9th), 10149053 (13th), 10149057 (14th), 10149055 + 10149056 (16th),
  10149060 (25th), each date at −2; orphan holds with no reservation on the 10th and 28th (−1 each).
- Probe note: `page.request` needs the `propkey` header as well; a re-login changes `authorization` and gives 401
  "Unauthorized Access..." until the headers are captured again.

### Modify / cancel / recreate / waitlist on BDAR (verified 2026-11-12, Guest Management, April 2027)

Every step validated as before → expected → actual through `Get_AvailabilitySummary`.
- **Correct:** extend / shorten departure, earlier arrival, move the whole stay, room type change (old type +1, new −1),
  no-op Update, cancel Confirmed / Hold (+1 per night). Refused with 7629 and no delta: change room type into a sold-out night
  (refused already on pick by `GuestReservation/ValidateRateAvailability`; the modal still shows the refused type, Update
  is refused again by the server), extend into a sold-out night, Recreate into a sold-out night.
- **Recreate** (More, on a cancelled stay) = copy: hold via `CreateReservationTemp` conf "0" (−1), "Copy Options" dialog → Ok,
  save → `GuestReservation/CopyReservation` → a NEW confirmation number; the old one stays cancelled. Single deduction.
- More → Cancel on an already-cancelled stay does nothing (no request). A Hold stay has no Confirm action.
- Every stay edit on BDAR asks "The new agreed rate is zero. Do you want to Continue..?" (rate WKRO is 0 in 2027); a room type
  pick asks "System Rate has been changed to 0 … modify the agreed rate?" (blocks the Update click until answered).
- Hold release-date modal appears on "Hold & Continue" (not on the status click). The hold timer was ~95 s this session.
- **DEFECT, WL → CF double deduction:** Confirm on a WAIT-LISTED stay (`ReservationActions/WLToCF_Reservation`) deducts
  again: −2 per night for one room (10149086, 10149088). Cancelling then returns +2.
- **DEFECT, permanent leak:** WL → Confirm → shorten → cancel leaves a night at −1 with no reservation (DST 16 Apr 2027,
  10149088): the shorten releases only 1 of the 2 units. Reproduced 2026-11-13 with 10149102 (WL 6→8 Apr, extend to 9,
  Confirm, shorten to 7, cancel): DST 8 Apr 2027 stuck at −1. The leaked night is the one added by the extension; the
  dropped original night (7 Apr) is restored on cancel.
- **DEFECT, waitlist cannot be cancelled:** no red Cancel, More → Cancel does nothing (no request), the grid bar offers only
  Reservation Details / View Cashiering / Confirm. The waitlist keeps its rooms.
- **DEFECT (display):** a cancelled Hold still shows the badge "Hold till <date>" on Reservation Details (grid says CX).
- Two users editing stays into the same last room (`Update_GuestStayDetails` vs `Update_GuestStayDetails`, and vs a new
  booking's `CreateReservationTemp`), clicks fired together or 30 ms apart: always one success + one 7629 (5/5 runs).
- Probe helpers: a waitlisted stay is cancelled only via More (if it worked); for Confirmed, the red `.card.hstack` Cancel.
- **2026-11-17 retest:** the WL → CF double deduction and the WL → Confirm → shorten → cancel leak no longer reproduce; the
  waitlist still cannot be cancelled (More no longer even lists Cancel). See the next section.

### Waitlist availability on BDAR (verified 2026-11-17)

User `SACH` (users.xlsx row 0; row 1 `ABC` gets "Invalid User Id. (606)" on BDAR), business date 08/11/2026, window May 2027.
Each step measured as a delta of `Get_AvailabilitySummary` (`avl_With_Booking`) plus `Get_AvailabilityDetail` (per-day totals:
`waitlisted`, `totalBooked`). At the end, May 2027 was back to its pre-test values.

| Scenario | Result |
|---|---|
| WL 1 room × 2 nights (10149148) | hold −1 then released on save → **no change**; `waitlisted` +1 per night |
| WL 2 × DSK + 1 × DMK, 3 nights (10149149) | no change; `waitlisted` 3 per night |
| WL arriving on the business date (10149159) | no change |
| Extend / move whole stay / shorten a WL | no change; `waitlisted` follows the nights exactly |
| Room type change of a WL (DSK → DMK, free) | no change |
| Confirm WL, rooms free (`WLToCF_Reservation`) | −1 per night, `waitlisted` −1 (the 2026-11-12 double deduction is fixed) |
| Confirm one stay of a multi-room WL (stay view) | confirms only that stay: −1, other stays stay WL |
| WL → extend → Confirm → shorten → cancel | −3, +2, +1 → baseline (the 2026-11-13 leak is fixed) |
| Confirm WL when its room type is sold out | refused "Room not available. (7629)" (HTTP 400), no change |
| Cancel the blocking CF, then Confirm the WL | +1, then −1 per night: correct promotion |
| WL on a sold-out night (RYS, 1 room) | **cannot be created**: "+" → swal "Room not available.", counter 0 |
| WL room type change into a sold-out type | refused at pick (`ValidateRateAvailability`) → "Room not available. (7629)" |
| Extend WL into a newly sold-out night | refused, `Update_GuestStayDetails` 400 7629. Nights it already has are not re-checked (extending a WL that sits on a sold-out night into a free night is accepted) |
| Copy Details of a WL, saved as Waitlist | **DEFECT**: see below |

Defects:
- **Copy Details → Waitlist creates a CONFIRMED reservation.** More → Copy Details opens Quick Reservation with Confirm
  preselected and a temp hold (−1). Pick Waitlist → "Waitlist & Continue" → "Copy Options" dialog → Ok →
  `GuestReservation/CopyReservation` with `booking_Status: "WL"`, alert "…has been waitlisted successfully", yet the new
  reservation is CF (grid status CF, badge CONFIRMED, not under the Waitlisted legend), the room stays deducted (−1) and
  `waitlisted` doesn't rise. Reproduced twice (10149161, 10149162; both cancelled → +1 back).
- **A waitlist cannot be cancelled.** The stay view has no red Cancel, More lists only Copy Details / Link Group / View
  Cashiering, the Guest Management row bar offers only Reservation Details / View Cashiering / Confirm. Old waitlists pile up
  in `waitlisted` (08/11/2026 showed 4). Left on QC2: 10149149 stays 2–3, 10149155, 10149159.
- **A waitlist is subject to availability** (creation, room type change, new nights), so a guest can't be waitlisted for a
  sold-out room type, the main use of a waitlist. Confirm with the product owner.
- Minor: every New Reservation → Next first sends `GuestReservation/TempReservation_Release`, which answers
  `is_success: true` with the message "Code Already Exists".

#### Waitlist room type changes (verified 2026-11-17, BDAR, June 2027)

| Scenario | Result |
|---|---|
| WL type changed 3 times in a row (DSK → DMK → DST → DSK) | no change each time; `waitlisted` stays 1 per night |
| WL changed to DMK, then Confirm | DMK −1 only (the original DSK untouched) |
| After Confirm: DMK → DST → DSK | each change: old type +1, new type −1 per night; cancel → baseline |
| WL type + dates in ONE Update (DSK 6–8 → DMK 7–10) | no change; `waitlisted` moves to 7–9; Confirm → DMK −1 on 7–9 |
| After Confirm, type + dates in one Update (DMK 7–10 → DST 6–8) | DMK +1 on 7–9, DST −1 on 6–7: exact |
| WL into the LAST free room of a type (RYS, 1 room) | allowed, no change (a WL doesn't hold the room) |
| WL into a sold-out type | refused at pick (`ValidateRateAvailability` 400 7629) and again on Update (the dropdown keeps the refused type) |
| Confirm a WL whose type sold out after the change | refused 7629, no change |
| WL switched back to a free type while its old type is sold out | allowed; Confirm → new type −1 only |
| CF (ex-WL) changed into a sold-out type | refused 7629, no change |
| Multi-room WL: change one room's type, confirm each room | only that room changes; each Confirm takes its own type; after-confirm change of one room exact |
| Assign Room on a WL (`ReservationCheckin/Assign_CheckinRoom`) | no inventory change |
| Room type change on a WL with an assigned room | room number is cleared (N/A, "Assign Room"); Confirm → new type −1 |

Findings:
- **A waitlist with an assigned room blocks that physical room:** WL 10149180 got room 207 on 29 Jun 2027; a CF booking on the
  same night was offered 101 rooms instead of 102, without 207. The WL takes no inventory, yet withholds a real room. Confirm with
  the product owner (if every free room were assigned to waitlists, inventory would show rooms that can't be assigned).
- **A waitlist vanished:** 10149172 (2 × DSK, 15–17 Jun 2027, created 2026-11-17 ~13:45, "waitlisted successfully", conf shown)
  later did not exist at all: `GetAdvanceSearchData` 0 rows for every `table_Ind`, by conf no and by its expected stay ids, and
  `waitlisted` 0 on its nights. Same as WEBMI 100000573 (2026-11-16). Not reproduced (10149178, 10149179, 10149180 created the
  same way survived, also after a later `TempReservation_Release`). Cause not found; the session had a DNS outage in between.
- An unexplained phantom room: after a CF booking of the last RYS (10149174, 19 Jun) `booked` was 2 with one reservation. It
  disappeared when the next New Reservation sent `TempReservation_Release`, so that call releases the user's orphaned temp holds.
  Not reproduced with full logging (10149175, 10149176 correct); probably a hold left by a booking broken by the DNS outage.
- The rate prompt "System Rate has been changed to 0 …" shows twice per room type pick on BDAR.
- Guest Management's client-side grid search can miss existing rows (G 10149168 was not listed while `GetAdvanceSearchData`
  returned it) and can show a stale status (WL after a successful Confirm) until toolbar Refresh. Verify through the API.
- Night Audit can run during a session (business date moved 08 → 09/11/2026 mid-run).

Probe kit (scratchpad, not in the repo): `book.ts` (WL/CF booking over CDP with API log), `open.ts <conf> <legend>` (ROW=n for
the n-th stay row), `stay.js` (Stay #n pencil → room type and/or dates → Update, answers the rate prompts), `confirm.js`,
`cancel.js`, `assign.js [roomNo]`, `adv.js` (server search by conf no), `snapcmd.js` / `wl.js` (availability deltas).
Strip `authorization`/`authcode`/`propkey` lines from failed-request output: Playwright prints request headers in errors.

Notes: Confirm on the stay view → swal "Are u want to Confirm these Guests.?" → Yes. Every WL stay edit on BDAR asks "The
new agreed rate is zero. Do you want to Continue..?" (WLKRO / WKRO rate 0); `SharerBookingPage.changeStayDatesOnOpenGuestView()`
reports that prompt as a refusal although `Update_GuestStayDetails` succeeded, so check the response. After a booking, the
confirmation floating panel stays open and blocks the header search: click its Back first. `setStayDates()` rejects a day-use
range (the hidden input holds a single date).

## Group Management availability scenarios on BDAR (verified 2026-11-18, Playwright MCP)

User `sach`, business date 09/11/2026, window 1–21 Jul 2027 (clean at start, restored exactly at the end). Groups
201028270705 (conf 10149205), 201030…201033 all CANCELLED afterwards. Deltas via `Get_AvailabilitySummary`
(`avl_With_Booking`) + `Get_AvailabilityDetail` (`bookedGrp` / `bookedFit`) + `GroupReservation/GetGroupBlock`.

| Scenario | Result |
|---|---|
| No-Block group, block 3 × 3 nights, raise/lower, per-night values (5/4/2), last free room (RYS) | exact; departure night untouched |
| Block > availability / −2 / 1.5 | 866 / generic 7092 / raw .NET "One or more validation errors occurred." (no client validation) |
| Double-click Update; identical request replayed; stale `block_Old` (other user changed it meanwhile) | one request; idempotent; server uses the stored block (the 2026-11-11 re-send double deduction is fixed) |
| Two groups racing for the last RYS room (parallel `UpdateGroupBlock`) | one 200, one 866: no overbooking |
| Rooming list pick-up / over-pick-up (whole batch) / partial stay | grid unchanged / atomic 7005 / exact Picked Up |
| Block below picked up | refused, generic "Group Block update Failed (7092)" |
| Group dates: extend, earlier arrival / shorten into pick-ups | new nights 0 rooms / 7668 (misleading text) and 7669 (generic text) |
| Delete block with pick-ups; cancel member; cancel group with block | releases only unpicked; room back to block; 7628 |

Defects / findings:
- **Copy Group duplicates the SOURCE group.** The Copy Group grid lists the source row, and Save sends it with the new rows
  (`GroupReservationActions/CopyGroupDetails` array). The server creates a second group with the source name, dates and a
  block (−2 per night on 15–16 Jul for a 2-room block), and the intended copy gets NO block (NB). When the source has a
  sold-out type (RYS), the call answers 866 "…date -> {0}" but the duplicate (201030270704, DST 1/night) is already committed.
- **Silent block growth from member edits:** extending a member into a 0-room block night raises that night's block (0 → 1) from
  general inventory; shortening back leaves the block at 1 (room still held). A member room-type change into an unblocked type
  auto-creates a block line for that type. The rooming list refuses the same over-pick-up (7005): inconsistent.
- **Blocks the server auto-creates can't be deleted:** Delete → "Group Block Deletion Failed (714)", so Cancel Group stays
  refused (7628). Their 0-room nights carry Adult 0 (dialog-made rows carry 1). Workaround: Update all nights to 0, then Delete.
- A member can now stay past the group departure (counted as `bookedFit`); on 2026-11-06 this was refused with 7005.
- Accepted with no effect: a 0-room block (group turns CONFIRMED with nothing held). Release Block On* is not validated on the
  client (server 754); the picker allows past dates (server 753). The block dialog doesn't re-fetch on open (stale numbers);
  rate code BARRO has no 2027 rates, so its rooming list fails with 615 after the group and block were accepted.
- Rooming-list entry: Rooms stepper "+" does nothing (max says 10); unsaved rows can't be removed. Block-dialog room list offers
  Executive King / Executive Twin (not in the grid, availability 0 → 866).

### Day use / future / business-date groups (verified 2026-11-18 evening, BDAR, new build)

A build was deployed during a ~15 min QC2 outage: New Group label "Domicile Code" → **"Domicile"**, block dialog "No of Rooms" →
**"No of rooms"** / "Adults" (+ View Availability in the add dialog), swal OK buttons are briefly disabled (wait before clicking).
- **Day use group** (arrival = departure): accepted; Generate dates gives ONE row (that day); block −N on that day; rooming list
  works; day use ↔ overnight changes of the group or member move nothing (both occupy that night). Moving it with a pick-up → 7669.
- **Inventory horizon**: `Get_AvailabilitySummary` has data up to business date + 2 years − 2 days (07/11/2028 on BD 09/11/2026);
  later → 400 "Invalid Selection because Availability is 0 in that range. (23208)". A group beyond it is created without warning;
  its block is refused 866. A group straddling the edge is refused as a whole (no partial deduction).
- Year end (30/12 → 02/01) and month end blocks: exact per night. Rates WKRO/BRRO have no 2028 data: rooming-list "+" fails
  with 856 / 615 and the entry form never opens.
- A block taking a whole room type (PRK 4 of 4): FIT `ValidateRateAvailability` → 7629, another group → 866.
- Business-date group: release date = business date accepted; More → Checkin Group → "Group Checked In." (status IN-HOUSE, the
  list needs the Inhouse legend); no grid change. In-house More = Copy Group / Process Checkout / View Cashiering. Process
  Checkout is refused while a member is CF ("…some of the guests are already confirmed."); with no member it releases the
  remaining block nights (grid correct) but the stored block / panel still show the rooms, departure becomes the business date,
  and the pro-forma lists ROOM CHARGES 2624.41 (+ fee) for 2 rooms at rate 0.00.
- **API accepts a block night outside the group's stay** (`UpdateGroupBlock` with a date after the departure): inventory taken,
  invisible on the group screen (only in `GetGroupBlock.summary`), counted in the list's Total Blocked, and it makes Cancel
  Group fail with 7628 until removed by API (`delete_Flg: "Y"`).
- Re-verified on the new build: Copy Group duplicate (also across the year end); failed copy leaving a duplicate; the copy puts
  one line's room count on another line's room type (DSK 4/4 from PRK 4 + DSK 1); auto-created block with a 0-room night
  (Adult 0) → Delete 714.

## Guest Management availability scenarios on WEBMI (verified 2026-11-16, Playwright MCP)

Manual run on WEBMI, business date 01 → 02/11/2026 (Night Audit rolled it mid-run). Each step was checked as a
delta of `Sidebar/Get_AvailabilitySummary` (all room types + totals). Reservations 100000570…100000577; all were
cancelled at the end and the window 18 Nov – 1 Dec was back on its pre-test values.

| Scenario | Result |
|---|---|
| "+" on the room grid | no change (nothing is held until Next) |
| Next → temp hold, then Close on the panel | −1 on the stay nights, then `R` release → baseline |
| Hold timer expires (~194 s, `RUAWBC` = 5 min) | panel closes, room released |
| Confirm 1 room × 1 night | −1 on the arrival night only (departure day untouched), save adds nothing |
| 2 rooms × 3 nights | −2 on the 3 nights |
| 3 room types in one reservation | each type −1, Total −3 |
| Hold (release-date modal → Ok) | room stays deducted |
| Day use (arrival = departure) | −1 on that day |
| Arrival on the business date | −1 |
| Past arrival typed (31/10 → 03/11) | flatpickr drops the past date silently, room grid opens on the business date |
| "+" past the free count | counter stops at the free count (incl. the Under-Booking revision), no message |
| Extend / shorten departure, later / earlier arrival, move whole stay | exact per-night deltas |
| Room type change (prompt "System Rate has been changed to 3000…") | old type +1, new −1 per night |
| Room type change to Manual Room Type (ABC, not in the grid) | refused "Room not available. (7629)", no delta |
| Cancel single stay / one stay of 2 / every stay of a 3-type reservation | +1 per cancelled stay, only that type |
| Grid row checkbox → Cancel Confirm | +1 |
| Assign room + check-in, Cancel Checkin | no change; cancel afterwards +1 |
| Recreate a cancelled stay | hold −1, save via Copy Options, new conf (100000577), single deduction |

Findings:
- **Waitlist on WEBMI does NOT take inventory** (hold −1, the WL save releases it → net 0), unlike BDAR (2026-11-12).
  But **the waitlisted reservation 100000573 cannot be found anywhere**: the save sent `CreateReservation` with
  `booking_Status: "WL"` and the panel showed `Guest Details 100000573`, yet the Waitlisted legend lists 0 rows and
  `GetAdvanceSearchData` with that conf no returns nothing for every `table_Ind` (A/W/C/R). Every other conf no is found.
  So a waitlist can't be confirmed or cancelled from Guest Management. Report to the dev team.
- A cancelled Hold still shows the badge "Hold till <date>" (same display defect as BDAR).
- An in-house stay's badge reads **"IH-HOUSE"** (typo). The More menu item is "Cancel Checkin" (not "Cancel").
- Room-type cards on the room grid say "Upto <N> person(s) per room" where N is the free-room count of the arrival
  night (79, 70, 95…), not an occupancy. Label defect.
- The room grid and the Quick Access grid both show `avl_With_Booking` (available + `booking_Level`, e.g. Classic
  Heritage −5 Under Booking on 1–5 Nov: 75 → 70). The summary API's `available` field ignores the revision; use
  `avl_With_Booking` / `totalAvailableWithBooking` when comparing with the screen.
- A Hold stay offers Cancel / Checkin / Copy Details / Link Group, no Confirm.
- Stay Details modal: changing Departure first can clear Arrival; Update then does nothing. Set Arrival after Departure.
- The stay pencil is `h5 "Stay #1"` → `following::button[.//i[contains(@class,"mdi-pencil")]][1]`. A `div.row` filter
  also catches the Guest Details pencil. Room Type in that modal is `app-smart-dropdown[formcontrolname="room_Type"]`.
- After a save, the panel's Back returns to the room grid (refreshed counts), not to the Guest Management list.
- The letter prompt is a swal with `swal2-confirm:Yes`, `swal2-deny:No`, `swal2-cancel:Cancel`. Click `.swal2-deny` for No.
  Yes needs an e-mail ("Please enter email id.!").
- The post-save confirmation panel can stay open with `aria-hidden="true"`: role locators miss its Back, use
  `ngb-modal-window.wish-floating-panel button:visible` filtered by text.
- A stray "Advance Search" panel (Set Default Filter / Search / Close) sometimes opens over a reservation after
  grid navigation and intercepts clicks; close it before acting.
- In-app routing by `history.pushState` to `…/SE/<conf>` is redirected back to the list; open reservations from the grid.

## Business date

Footer text: `Property Id: WEBMI,  User Id: …,  Shift: 1,  Business Date: 02/10/2026`
(`h6/h5/h4` containing "Business Date:"). Use `textContent` because a modal overlay may cover
it. QC business dates are not today's date. Always read them, never use `new Date()`.

## Availability Management (Manager Functions, FOMF_QMFN01)

Header search `ava` → "Availability Management". The filter panel opens automatically
(Year / Room Type / Rate Code). The year calendar is `.yp-ygrid`, drag-select a range →
"select more days?" → Set Restrictions dialog (Remove Restriction, Revise Availability,
Length of Stay, Booking Days, Apply to all room types). Full details and quirks are in
[revise-availability.md](revise-availability.md).

## Writing a new availability test

1. Shared live session + `test.describe.serial` when steps depend on each other
   (copy `getSharedSession()` from `revise-availability.spec.ts` / `agent-allotment.spec.ts`).
2. Capture "before" from the grid. Choose a room type with enough headroom on every
   compared day.
3. Compute the expected value per day. Account for any state a previous run left behind
   (read it from the UI) so the test is re-runnable.
4. Log a per-day table (base → expected → actual), then `expect(actualArray).toEqual(expectedArray)`.
5. End with a cleanup/reset step so shared QC data returns to its original state.
