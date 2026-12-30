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

> **Missing from the repo (checked 2026-12-15):** `src/pages/AVAIL/` and `tests/AVAIL/` don't exist in the working
> tree or in git history, and `npm run test:avail` has no files to run. The design notes below describe a suite that
> was never committed. For AV-00x, reuse `src/pages/Availability/RecreateAvailabilityPage.ts` (grid capture, Recreate)
> and see [the WEBMI AV-001…004 run](#basic-availability-av-001004-on-webmi-verified-2026-12-15-cdp-probes-cr01).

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
  row dates are per row (td 6/7; header Apply copies only Remarks); From must be > business date (error 774; on BDAR 2026-12-02 From = business date is accepted), To > From;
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

### Travel agent allocation on BDAR, TA-001…012 (verified 2026-12-02, Playwright MCP, user CR03)

Business date 16/11/2026, agent created for the run: `TAQ1202` "TA Alloc Test 1202" (id 455556, Main Head TRAVEL AGENT,
Market Segment FIT). Room type OBC (One Bedroom City, ~30 free), 5–10 Dec 2026. Availability read from the eye/watch widget,
cross-checked with `Sidebar/Get_AvailabilityDetail` (`room_Type: "OBC"`). All allotment rows were deleted and the test
reservation 10149440 cancelled at the end; OBC back on its baseline. The agent itself is left on QC.

**BDAR behaves differently from WEBMI (2026-11-11): the allotment does NOT deduct house availability.** Add / update / delete
never moves the grid, `totalBooked` or `avlWithBooking`; the blocked rooms appear only in `Get_AvailabilityDetail.avlWithTE`
(TE = allotment pool, e.g. 10 on each allotted night, 0 after delete). Specs written for WEBMI ("grid − Blocked") fail here.

| TC | Result on BDAR |
|---|---|
| TA-001 allocate 10 (06/12–08/12) | saved, Usage 10/0/0/10 per night; grid unchanged, TE = 10 |
| TA-002 10 → 15 / TA-003 15 → 10 | saved (`update_Ind: true`); grid unchanged |
| TA-004 agent books within allotment (checkbox ticked) | **FAILS**: `CreateReservation` (`allot_Id` TAQ1202, `allot_Type` T) → HTTP 400 "Room Availability Failed. Status = \|1 (254)", for 1 or 2 rooms, 2 nights or the single allotted night. Nothing booked, hold released, grid unchanged |
| TA-005 booking exceeds allotment (11 > 10, ticked) | **FAILS**: no "Allot from General?" prompt, same 254 |
| Same booking with the checkbox unticked | saved (10149440, 2 stays), −2 on the stay nights only, `travel_Agent_Id` only |
| TA-007 extend / TA-008 shorten the agent stay | exact (−1 / +1 per night); "The new agreed rate is zero…" prompt on BOTH extend and shorten |
| TA-006 cancel the agent reservation (stay by stay) | back to baseline |
| TA-009 delete allotment | "Data Deleted Successfully."; TE → 0, grid unchanged |
| TA-010 one date only (07/12–07/12, 5) | TE = 5 on 7 Dec only |
| TA-011 change dates (delete + add 09–10/12) | old night TE 0, new nights TE 5; dates are disabled on edit |
| TA-012 below picked up | not reachable (no pick-up possible, see TA-004). Blocked 0 → client swal "Blocked Count must be greater than zero" (no request); Blocked 50 > 30 free → HTTP 400 "Allot block can only be the available value (633)"; second row on overlapping dates → client swal "Date Range is overlapping.!" |

Open question: since the allotment checks house availability (633) but does not deduct it, two agents may each block the
same free rooms. Not tested (would need a second agent).

UI notes (this build, BDAR): New Account dialog fields are `label-control` + sibling input; Country is a plain text input;
Main Head / Market Segment are ng-select. After the save swal `app-root` stays aria-hidden (use CSS). Agent card ⋮ → "Open".
Booked Thru → Agent is an `app-smart-dropdown` (`.sdd-search__input`, options `[role=option]` "name\ncode"); the agent
checkbox is the `input[type=checkbox]` in the Agent `.col-12` of the bookthru menu. Booking Market Segment options on BDAR are
names only (e.g. "DIRECT FIT"). Reloading on Guest Management raises a `beforeunload` dialog and lands on New Reservation →
Stay Details (dates kept). The Quick Access Availability modal has its own Close button: when reading the grid with another
NGB modal open (e.g. Allotment), close only the modal that contains `.dg-row`, or the other modal is closed instead.
Scratch MCP scripts used (not committed): `.playwright-mcp/ta-*.js`.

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

### Group Management retest, two users (verified 2026-12-01, BDAR, CR03 + CR04, CDP probes)

Business date 16/11/2026, window 4–25 Oct 2027 (back on its baseline at the end; Sep 2027 was busy with another tester's
bookings, e.g. "AVHold1"). Groups AVG1 201075270905, AVG2 201076271006, AVG3 201077271006 (+ duplicate 201078271006),
AVG3C 201079271013, AVGD 201080271020 all CANCELLED; AVGB 201081261116 checked out. Deltas via `Get_AvailabilitySummary`
+ `Get_AvailabilityDetail.bookedGrp` + `GetGroupBlock` (`{group_Id, room_Type: ''}`; top-level `block[]`/`summary[]`).

| Scenario | Result |
|---|---|
| Block add / raise / one night lowered / pick-up / over-pick-up (7005) / member cancel | exact; pick-up and cancel don't move the grid |
| Block 200 / −2 / 1.5 / 0 (below picked up) | 866 / 7092 / raw "One or more validation errors occurred." / 7092: no client validation |
| CR03 + CR04 race for the last RYS (Save clicked in the same ms) | one 200, one 866: no overbooking |
| Group date extend / earlier arrival / cut into pick-up | new nights 0 rooms / 7669 generic text / 7668 misleading text |
| Delete block (auto-created DST with 1 room deleted fine) / with pick-up / Cancel Group with block | releases unpicked / panel stays with pick-up / 7628 |
| Day use group, business-date group, Checkin Group, Process Checkout (refused while a member is CF) | correct; status badge now "IN-HOUSE" |
| Block → Auto Release (panel ⋮) | swal "Do you want to release alloted group block details?" → Yes → every night 0, rooms back; group stays CONFIRMED |
| FIT panel open (no hold since 2026-11-30) while CR04 blocks the last RYS | block 200; FIT save "Room not available. (7629)": no overbooking, but the panel's timer implied a hold |

Defects (new or re-confirmed):
- **Extending a member past the group departure creates a hidden block night** (block 0 → 1 on 9 Oct, `bookedGrp` +1);
  shortening the member back does NOT release it. The night is outside the group dates, so the group screen doesn't show it
  (only `GetGroupBlock.summary`). It was released only by moving the group dates.
- **Member room type change DSK → DST auto-creates a DST block line** (1 room/night from general inventory); changing the member
  back to DSK leaves the DST block holding 1 room/night with nobody in it.
- **Lost update between two users on one block:** CR04 set all nights to 4; CR03's dialog (opened before) changed only one night,
  but `UpdateGroupBlock` sends every row with its stale `block_Current`, so CR04's values were overwritten with no warning.
  Grid stayed equal to the stored block (no leak).
- **Copy Group still duplicates the source** (`CopyGroupDetails` array includes the source row): duplicate AVG3 201078271006
  with the source block (−2/night on 6–8 Oct) and Release Block On reset to the arrival; the copy AVG3C has NO block.
- **Block panel ⋮ → Change Room Type is unusable:** the dialog has only "Room Type From*" (no target field); the button answers
  "Room types are not unique.!" and sends nothing.
- Group checkout releases the grid but `GetGroupBlock.summary` / the list's Total Blocked still show the rooms (AVGB blk4).
- Rate code BARBB (BRBB) has no Oct 2027 rates: the group and block are accepted, the rooming list fails with 615. WLKRO (WKRO,
  rate 0) works for 2027 rooming lists.

Probe notes: the old Playwright MCP profile can be locked by another session ("Browser is already in use"); a CDP session with
two contexts works, but over `connectOverCDP` both pages appear in ONE context and their order changes between connections:
map pages to users by `localStorage['1'].userId`. Header capture: click toolbar Refresh to trigger an authorized request.
After an Inhouse legend click, leave Group Management (Dashboard) before searching other groups.

### Group Management full retest incl. room transfer (verified 2026-12-07, BDAR, CR03 + CR04, CDP probes)

Business date 16/11/2026. Windows 1–22 Nov 2027 (flat baseline, restored exactly) and 16–18 Nov 2026 (business-date group).
Groups GMA1 201127271108, its Copy-Group duplicate 201130271108, GMA1C 201131271115: CANCELLED. GMB1 201129261116: checked out.

| Scenario | Result |
|---|---|
| Block add DSK 3 / DST 2, all nights → 5, one night → 2; pick-ups; member DSK→DST→DSK inside existing blocks | exact; pick-ups only move `picked_Up` |
| Member shorten / extend inside group dates; DeLink Group / Link Group (More menu) | correct; delink shrinks the block by 1 and the guest keeps the room, link grows it back (grid unchanged) |
| Over-block 866, −2 / below pick-up 7092, 1.5 raw .NET text, rooming over-pick-up 7005 | as before (no client validation) |
| CR03 + CR04 `CreateRoomingList` in parallel for the last block room | one 200, one 7005 |
| Group dates extend / earlier / back; shorten into pick-ups (7668) / later arrival (7669) | correct; moving the group dates also released the hidden member nights |
| Auto Release (panel ⋮ → swal Yes) | every night 0, rooms back; Cancel Group still 7628 until each 0-room line is deleted |
| Delete block with pick-ups / auto-created DMK line / Cancel Group with blocks / member cancel | releases unpicked / deleted fine / 7628 / room back to block |
| Room Move (same type) of an in-house member | correct, grid unchanged |

Defects (2026-12-07):
- **Member room type change into a type that is full on ONE night grows that type's block on EVERY night**: GMTA DST→DSK with
  DSK 5/2, 2/2, 5/2 → DSK block 6/3, 3/3, 6/3 and −1 DSK on 8 and 10 Nov although those nights had 3 unpicked rooms. Rooming list
  refuses the same over-pick-up (7005).
- Re-confirmed: change into an unblocked type (DSK→DMK→DSK) leaves an auto DMK block 1/night; extending a member past departure
  (11 Nov) AND moving a member's arrival before the group arrival (7 Nov) each leave a hidden block night, not released when the
  member goes back (only `GetGroupBlock.summary` shows it, merged as "DSK 07..11 = 1"); lost update between two users
  (CR04 sets 5, CR03's stale dialog writes 4/1/4); panel ⋮ → Change Room Type ("Room types are not unique.!", nothing sent; the
  From list also offers Executive King/Twin); group checkout leaves `GetGroupBlock` / list Total Blocked (blk6) with the rooms.
- **Copy Group got worse**: the duplicate of the source now carries the LAST block line's per-night values on EVERY room type
  (source DMK 1 / DSK 6,3,6 / DST 4,2,4 → duplicate 4,2,4 on DMK, DSK and DST = −12/−6/−12 rooms); the copy has no block.
- **Room Transfer of a group member doesn't move the block**: Free Upgrade DSK→DMK auto-creates DMK block 1/1 (−1 DMK) while the
  DSK block keeps 2 with 1 picked (group holds 3 rooms for 2 guests); transferring back (Paid Upgrade DMK→DSK) leaves DMK 1/0.
- **Free Upgrade DMK→DSK answered "Room Transfer Successful." but moved nothing**: guest stayed in DMK 318, the page shows
  "Upgraded from DMK", target room 207 is left OC with no guest (still OC after the group checkout).
- Room Transfer grid shows rooms with assigned CF arrivals as empty (416 → sharer screen with two other guests; 102 had an
  in-house guest); only the rate check "Sum of guest rates is not equal to manual room rate" stopped the move.
- Rooming-list members don't inherit the group's Domicile: member check-in → "Please Enter a Domicile Code"; and member check-in
  before More → Checkin Group → "Group is not In-house". Member Domicile is set via the Guest Details pencil (`app-guest-edit-details`).

Probe notes: member More menu = Cancel / Checkin / Copy Details / DeLink Group (Link Group after delink) / View Cashiering; in-house
adds Cancel Checkin / Room Transfer. Link Group opens "Advance Search" (radio `label[for="all"]` → Search → `input.search` filter →
row `i.mdi-arrow-right-bold`). Room Transfer radios are `label[for="R|P|FrmtrnsferRadio"]`. `GetRoomTransferGridData` shows in-house
occupancy only (assigned CF arrivals look vacant). `page.reload()` over CDP raised a beforeunload dialog that crashed the server
when two handlers accepted it: avoid reloads, or guard the server with `process.on('unhandledRejection')`.

### Rooming list path retest (verified 2026-12-09, BDAR, CR01, Playwright MCP)

Business date 18/11/2026, window 17–20 May 2027 (flat; back on its exact baseline at the end). Group RLTEST398562
201144270517 (conf 10149570), DSK 3 + DST 3 blocks, members 107328…107337270517: all cancelled, blocks deleted, group CANCELLED.

| Scenario | Result |
|---|---|
| "+" entry 1 room / Rooms stepper 2 (now works, max = unpicked rooms) / Save double-click | exact pick-up, grid unchanged, one request |
| Block full | the dialog hides "+" (no UI over-pick-up) |
| Inline row Arrival shortened (17→18) | night released to the block, grid unchanged |
| Inline row arrival = departure = group departure day (0-room night) | 7005 |
| Entry Room Type | read-only (always the panel's type), also in the row pencil (Edit) dialog |
| Group dates extended (new night 0 rooms) → "+" | entry pre-filled with the FULL group range → Save 7005 every time until the departure is edited |
| Stale dialog (other user changed members meanwhile) → Save | 7005 for an unrelated edit (Save re-sends every row with its stale dates); no overbooking |
| Sharer from row icon (`i.mdi-account-plus-outline` → "Sharers" dialog, `CreateSharerReservation`) with a free block room | saved, Picked Up unchanged (correct) |
| Import Excel ("Download Template" → `ReservationTemplate.xlsx`, sheet "Group RoomingList"; `ReservationActions/Upload_ReservationTemplate`) | new row in unblocked type / full block → per-row 877 "Booking exceding block limit." |

Defects (2026-12-09):
- **Add Sharer on a fully picked-up block → "Group Block not available (7005)"**, although a sharer takes no room (with one
  free room the same sharer saves and Picked Up does not move).
- **Inline Departure/Arrival cells:** typing a date outside the picker range (17–20 only) or choosing departure < arrival
  ("Arrival date cannot be greater than the Departure date") leaves the cell EMPTY, Save is still allowed and the server answers
  raw "One or more validation errors occurred." (400, `$[n].date_Depart` conversion). The picker also offers departure dates before
  the row's arrival and arrival = group departure day.
- **Import of existing members (Guest_Id filled) ignores every change** (room type DST→DMK, dates shortened) yet each row reports
  "Guest(s) reservation successfull.".
- Import row departing after the group departure → misleading 742 "Additional Service Dates should be between Arrival and Departure
  Dates". A file whose date cells lack a date number format → raw SQL "conversion of a date data type … out-of-range value. (500)".
  After a failed upload the dialog keeps the old file in its list, and a new file added next to it still fails: close and reopen.
- Rooming-list entry Domicile Code stays empty though the group has one (re-confirmed). Group Bill Summary still lists
  "ROOM CHARGES (3 Room)" future postings after every block was deleted (stale pro-forma).

API notes: `CancelationReservation` for one member = `{account_Id: <guest id>, confirmation_No: "", get_By_Confirmation_No: "N",
reserve_Status: "CF", reason_Code: "CHPL", remarks, retention_Amount: 0}` (BDAR reason codes CHPL / DPRS / FCMJ / FLCL / MDHL;
"****"/"R001" → 758). `GetGroupBlock.block[].roomingListData[]` lists members incl. sharers; `picked_Up` counts rooms only.

## Guest creation after the SP change, BDAR (verified 2026-11-30, Playwright MCP, CR01 + CR02)

Users `CR01` / `CR02` (same password, both land on BDAR), business date 16/11/2026, window Aug 2027 (+ 16 Nov 2026 and
30 Dec 2026 → 2 Jan 2027). Every step was a before/after delta of `Get_AvailabilitySummary` (`avl_With_Booking`) +
`Get_AvailabilityDetail`. All test reservations (10149328…10149351, ours only) were cancelled; the windows were back to their
baseline. Other testers book on BDAR at the same time (conf-number gaps), so diff right around each action.

**Behaviour change:** the temp hold no longer takes inventory. Next → `CreateReservationTemp` flag `N` succeeds (temp ids,
timer "Availability release after: ~197 s") but the grid and `totalBooked` don't move; the deduction happens at save
(`CreateReservation` flag `S`). Consequences:
- Reload / tab close with the panel open leaks nothing any more (2026-11-12 leaked-hold defect gone).
- Timer expiry now closes the open "send the confirmation letter?" swal too, so the old save-after-release path is closed.
- Two users can both reach the panel for the LAST room; the second save is refused "Room not available. (7629)" (HTTP 400)
  after the whole form is filled, while the panel's timer suggests the room is held.

| Scenario | Result |
|---|---|
| 1 room × 1 night; 2 DSK + DMT + DST × 3 nights; day use; business-date arrival; Hold; Walk-in (room 207); year end; existing profile (Advance Search link) | exact −1 per room per night, save only |
| Waitlist | no change, `waitlisted` +1 |
| Stay pencil in the panel (DSK → DMT, extend 1 → 2 nights) before save | save takes only the edited stay |
| Copy Details (`CopyReservation`) / Copy Details saved as Waitlist | −1 / stays WAIT-LISTED, no change (2026-11-17 defect fixed) |
| WL → Confirm (`WLToCF_Reservation`); cancel CF / Hold / multi-room | −1; +1 per stay |
| Last room (RYS / TBP), two users, saves in sequence or 3 ms apart | one success, one 7629, no overbooking (2026-11-12 race fixed) |
| Sold-out type "+" on the room grid | swal "Room not available.", counter stays 0 |
| Double-click "Confirm & Continue" | opens and closes the letter swal, no request; single click then saves once |

**Booking Calendar** (header search `calen` → "Booking Calendar", `FDSK_QWTPC00`): tape chart from `TapeChart/GetPlanningRackAvailability`
(`room_All_View` A = only rooms with bookings, R after the **All Rooms** button). Toolbar Filter → Date (flatpickr) → Search.
Rows are `.chart-row` (`is-header` = room type with per-night counts, `is-sub-header` = Unassigned, then one row per room with
the number in `.room-label`), cells `.bg-cell`, one per day, inside a `cdk-virtual-scroll-viewport` (rows render lazily: scroll
it). Drag across empty cells of a room row (mouse down → move → up) → `ValidateRateAvailability` with that `room_No` → cart chip
"1 DSK dd/mm–dd/mm" → Next → the same Quick Reservation panel. Counts matched the API on every night. Results:
- Calendar booking with a room: −1 at save only (10149337).
- Sold-out night: swal "Rooms are not available for selected dates. Availability Failed." on drag, nothing sent.
- Same physical room, two users (sequential or saves 2 ms apart): second save "Cannot make booking on same Room No. Please add
  as a sharer. (822)", −1 only.

Defects / findings:
- **A waitlist still cannot be cancelled in the UI** (More = Copy Details / Link Group / View Cashiering; no red Cancel). The API
  `ReservationActions/CancelationReservation` `{confirmation_No, get_By_Confirmation_No:"Y", reserve_Status:"WL", reason_Code,
  remarks}` cancels it fine.
- **Stale state after Copy Details:** on the reservation opened from that confirmation panel, every action (Confirm WL, Cancel)
  succeeds and is then followed by swal "Please Enter Rate Code (236)" from `Cashiering/GetBillingSummary` sent with
  `confirmation_No:"0"`, `get_From_Intermediate:"Y"` and the copy panel's temp account id; after Confirm the page also kept
  WAIT-LISTED + Confirm until the toolbar Refresh. That page's More even listed Cancel for the WL copy.
- **`CancelationReservation` trusts the client's `reserve_Status`:** sent "CF" for an IN-HOUSE walk-in → 200, guest CANCELLED
  without Cancel Checkin (UI offers only Cancel Checkin); sent "HO" for a Hold → 400 "Guest is not the Confirmed/Cancelled/
  Waitlisted/No Show Guest". Hold cancels fine from the UI.
- Next silently does nothing (no request, no message) when the stay runs into nights without rates (WKRO in 2028).
- Linking an existing profile still clears Guest Class.

UI notes (this build): Quick Reservation and Stay Details dropdowns are a custom **smart dropdown**: `app-smart-dropdown` →
`.sdd-control[role=combobox]`, options in `#<aria-controls> [role=option]` (not ng-select). Typing a Last Name and leaving
the field opens an "Advance Search" panel over the Quick Reservation (Close it). Stay modal Room Number = `--Select--` box →
"Choose Room (DSK)" popup with floor sections and room tiles. Cancel dialog = "Cancel Reservation" (Cancellation Reason
`<select>`, Remarks textarea, Ok). Reusable MCP helper (scratch, not committed): `.playwright-mcp/avt-install.js`.

## Guest Management lifecycle on BDAR: check-in, room transfer, check-out (verified 2026-12-01, Playwright MCP, CR01 + CR02)

Business date 16/11/2026, windows 16–18 Nov 2026 and Sep 2027. Test reservations 10149363…10149385 (all CX/CO at the end;
Sep 2027 back to its baseline). Deltas via `Get_AvailabilitySummary`; room state via `ReservationActions/GetRoomTransferGridData`
`{room_Type, date_From, date_To}` (per room: `fd_Status` VA/OC/PO, `hk_Status`, `day1..day15` = `NAME (guestId)|status|…`).

| Scenario | Result |
|---|---|
| Future CF / Hold / day use / multi-room create; cancel each; cancel one stay of a multi-room; Recreate (`CopyReservation`) | exact |
| Hold "Reservation Release Date" picker | bounded business date … arrival (flatpickr `minDate`/`maxDate`); payload `reservation_Release_Date` |
| Check-in on business date, Cancel Checkin (`CancelCheckin_Reservation`, reason ng-select) | no change; back to CF, room kept |
| Room Move (same type) / Free Upgrade DSK→DMK | no change / old type +1, new −1 per remaining night |
| Extend / shorten in-house stay | exact (shorten needs Expected departure changed too, else 7044) |
| Early check-out (Process Checkout on arrival day) | departure → business date, +1 on the released nights; late-checkout posting of the day's rate |
| Sharer check-out (first of two) / last sharer | no change / +1 per remaining night |
| Walk-in → same-day check-out; day use check-in → check-out | −1 / +1 |
| Early check-in (arrival tomorrow) | arrival moves to business date, −1 on it |
| Two users assign the same room (0 ms / 22 ms) | one 200 + raw SQL deadlock text / one 200 + 202 |

UI notes: Checkin = More → Checkin (`…/DC/<guestId>`) → Next → Assign Room / Change Room → `button.room-btn` → Checkin →
"Encoder No. is not set" Yes. Check-in needs a Domicile Code (300) and a clean room (823). Room Transfer = More → Room Transfer:
radios `label[for="R|P|FrmtrnsferRadio"]` (Room Move / Paid / Free Upgrade), New Room Type ng-select, Next → grid (search
`input[placeholder*="Room"]`, click `td.roomnohdr`) → Next → reason (textarea for Room Move, ng-select DRMU/OTHR for upgrades) →
Transfer Room → "make the room Dirty?" → `RoomTransfer_Update`. Check-out = View Cashiering (Validate Password once) → ⋮ →
Process Checkout (`…/DO/<id>`) → Reference textarea → Next (`LateCheckout_Postings`) → Settlement (CASH → Next → Reference →
Settle) → Checkout; with sharers a Sharer Details dialog opens: tick the leaving guest → Checkout. Swal OK buttons are briefly
disabled on this build: retry the click.

Defects found:
- **Room Transfer carries a previewed room's sharers:** pick an occupied room → Next (sharer list) → Back → pick a vacant room →
  Transfer: the payload keeps `sharer_Id_1`/`to_Guest_Id_1` of the previewed room and the server moves THAT guest too (both end
  in the new room as sharers). Reproduced with 10149377/10149378 (703 + preview 705 → 801). First hit moved another tester's
  in-house guest MARIO MARKOVIC (10148910, room 101 → 621, manual rate 365 → 777.66, our guest got his Market Segment / Business
  Source / Booked Thru). Moving him back fails "Please Enter Date (275)" (due out today); rate restored via Sharer Details.
- **Room Transfer doesn't update room status / rack:** old room keeps the guest in `dayN` (and VA), new room shows empty and
  VA/OC wrong; phantom OC rooms with nobody (101, 705, 812). Check-in room picker shows occupied 621 as "IN VA" and hides vacant
  703. Server still refuses check-in into an occupied room ("Room is not Vacant. (2744)"). A CF arrival could be assigned to the
  occupied 514, which then blocked the occupant's extension with 202.
- **Cancel vs check-in race:** CR01 Cancel + CR02 Checkin 1 ms apart → both 200; reservation CX, availability +1, room 812 left OC.
- **Checkin offered on any future arrival** (2027): only a confirm "arrival is not today"; refusal comes late as 7629.
- Sharer check-out lets the first guest leave while the remaining guest's rate is 0 → the last guest's check-out is then blocked
  "Sum of guest rates is not equal to manual room rate" until fixed in Sharers. Sharer Save rewrites every sharer's rate code.
- Room Transfer dialog shows the old room until page Refresh; "arrival is not today" confirm shown twice; "make the room Dirty?"
  twice; Expected departure not synced with Departure; cancelled Hold still shows only "Hold till …" (no CANCELLED); Cancel
  Checkin after an early check-in keeps the new arrival date; check-in room assignment of an OC room accepted without warning.

## Guest Management lifecycle retest on BDAR (verified 2026-12-02, CDP probes, CR01 + CR02)

Business date 16/11/2026, windows 16–20 Nov and 9–16 Dec 2026. Reservations 10149414…10149430 (all CO/CX at the end except
waitlist 10149428, which the UI can't cancel). **Availability was read from the eye/watch widget** (right edge → Quick Links →
Availability; the repo owner wants it checked there): `.side-button.shadow-lg` JS-click → `.offcanvas.show button.action-btn`
with `.btn-label` "Availability" (JS-click: the offcanvas animates and a normal click times out) → grid rows `.dg-row` /
`.dg-cell`, column 0 = business date, ~31 days. Values matched `Get_AvailabilitySummary.avl_With_Booking` exactly.

| Scenario | Result |
|---|---|
| Book CF / multi-room / Hold (release date) / Waitlist / day use; cancel CF, Hold, one stay of a multi-room | exact |
| Future stay: extend, shorten, earlier, later arrival, room type change (single and multi-room) | exact |
| Check-in, Cancel Checkin (also after a transfer), early check-in into a vacant room (arrival → BD) | exact / no change / −1 on new nights |
| Room Move ×3, Free Upgrade, Paid Upgrade (single guest, page refreshed between moves) | exact; old room VA + Dirty prompt honoured |
| In-house extend / shorten | exact; Expected departure now follows Departure (old 7044 gone) |
| Extend in-house into a night where its room is pre-assigned to a future arrival | refused 202 "Selected Room/Parent Room Already Blocked." |
| Room move into a room pre-assigned from a later night / early check-in into an occupied room | refused 822 / 2744 |
| Two users move two guests into one vacant room, same ms | one 200, one 822: safe |
| Day use check-in → check-out; early check-out | exact |

Defects (2026-12-02):
- **Stale "Current Room No" in the Room Transfer dialog → phantom OC room.** Two transfers in a row without a page Refresh:
  the dialog still shows the first room and sends it as `from_Room_No`; the server accepts, moves the guest, leaves the room
  he was really in OC with nobody, and applies "make Dirty" to the stale room. Reproduced twice (10149414 509→703→301:
  703 OC; 10149419 801→807→301: 807 OC).
- **Server doesn't check `from_Room_No`**: CR01 + CR02 moving the SAME guest (528) to 829 and 911 in the same ms → both 200;
  guest in 911, 829 left OC with nobody.
- **Room Move zeroes the Guest Rate** (`guest_Rate: 0` in `RoomTransfer_Update`): 777.66 → 0.00 after one move (10149421,
  10149419, 10149422). A sharer added later can't check in: 344 "Sum of guest rates is not equal to manual room rate".
- **Room Move of a guest with a sharer splits the room silently**: only the moved guest goes; the sharer stays in the old
  room (no option, no warning; only "Please adjust your Guest Rates Manually."). Availability then counts 2 rooms, the rack
  labels the OLD room with the moved guest and the new one empty. With a CF sharer, his check-in then fails 822 ("…add as a
  sharer") and Change Room into the guest's room fails 2744; after the primary's check-out, the old room (411) stays OC with
  nobody. The split sharer (rate 0) is billed a full room charge in his Bill Summary.
- Rack (`GetRoomTransferGridData`) shows occupied rooms as VA (924 with 2 in-house guests, 621), so the transfer grid
  offers them; the Free Upgrade dialog then finds "guests already staying in new room# 924".
- TOO (out-of-order) room 328 is offered by the transfer grid and listed "IN VA" in the check-in picker; the server refuses
  with "Room is TOO. (2742)".
- Check-in / transfer pickers offer phantom OC rooms (101, 207, 703, 705). Transfer into a Dirty room is accepted without a
  warning (check-in refuses dirty rooms).
- Final folio (`BDAR_FolioSmry`): "Total of Transactions" 0.00 / 0.00 while the lines are 777.66 debit / credit; Arrival /
  Departure times 12:44 / 13:21 vs Check-In/Out 08:44 / 09:21 (4 h apart). Late-checkout box shows the room charge rounded
  (778.00 for 777.66; 777.66 is posted). Sharer Details shows check-in time 04:44 vs 08:44 in the grid.
- Still open: waitlist has no Cancel in the UI; a cancelled Hold still shows "Hold till <date>"; Domicile Code (300) is
  checked only at the final Checkin click, after the room was assigned.

Probe notes: the Playwright MCP profile was locked by another session, so a private headed Chromium with
`--remote-debugging-port` was driven over CDP (two browsers for two users: one context shares the login, a second login in
the same context replaces the first user). `getByRole` misses buttons while `app-root` is aria-hidden after a swal: use CSS
`button:visible` + text. Checkout opens the folio PDF as a `blob:` tab. Future arrivals have Checkin only under More.

## Permanent Out of Order (P-OOO) on BDAR, OOO-001…008 (verified 2026-12-02, CDP probes, CR01, eye/watch grid)

BDAR baseline: 377 rooms, 32 already P-OOO (DMK 17, DSK 13, OBC 236, TBC 944 31/10–30/11) → Total Saleable 345.
APIs: `HouseKeepingOperations/GetHouseKeepingData` (full list, 377 rows; the UI grid is a virtual scroll showing ~21),
`HouseKeepingPOOUpdate` (array of `{Room_No, FD_Status:"PO", Old_FD_Status, Room_Type_Code, Date_From, Date_To, Remarks, isChecked}`),
`HouseKeepingPOORelease` (array of `{Room_No, Date_From, Date_To, Fd_Status:"VA", Old_FD_Status}`).
HK grid search `input.search` filters client-side; **ticks survive a search and a closed dialog**, so a later Set P-OOO
dialog lists earlier-ticked rooms too: only tick/fill the rows you mean (the dialog sends every ticked row).

| Case | Result |
|---|---|
| OOO-001/002/007 set 1 / 5 / mixed-type rooms From→To | exact: room type, Total Saleable, Total Available −n on nights From…To−1 |
| OOO-003/008 release (single, partial period of a room that keeps an older P-OOO, bulk 13 rooms mixed types) | exact restore; a room keeps its other P-OOO periods and stays PO |
| OOO-004 room assigned to a future/confirmed or in-house stay overlapping the range | refused 202 "Selected Room/Parent Room Already Blocked." (no booking named), no change |
| P-OOO starting on the assigned stay's departure day | allowed |
| Extend that stay (confirmed or in-house) into the P-OOO night | refused 775 "Room is POOO" |
| Check-in picker / Room Transfer grid for a stay overlapping a future P-OOO | the room is not offered (correct) |
| OOO-006 type already fully booked on a night (avail 0) | refused 885 "Cannot Make New Room Block." (message gives no room/date/reason) |
| Booking after P-OOO reduced a type to 2 | room grid cell shows 2, "+" stops at 2 silently (no swal) |
| From = business date | **now accepted** (old 774 rule gone): room PO today, −1 from today; release leaves HK status DI |
| From = To, To < From | client swal "End date should be greater than Start date", no request |
| OOO-005 component rooms | not testable: no room on BDAR has `component_YN`/`parent_Room` (`GetRoomMaster`, 377 rows) |

**DEFECT — partial save with an error:** one Save with several rooms where one fails 885 returns HTTP 400 + error swal,
the dialog stays open, yet the other rooms ARE saved (126/232/233 saved with 408 failing; 130 saved with 217 failing,
failing room first or last). The user sees only the error and doesn't know which rooms were blocked.

Probe note: a second Playwright Chromium listened on `[::1]:9333` while mine was on `127.0.0.1:9333`;
`connectOverCDP('http://localhost:9333')` silently attached to the other browser. Always connect to `127.0.0.1`.

## Corporate & Channel allocation on WEBMI, CO-001…012 / CH-001…011 (verified 2026-12-02, CDP probes, CR01)

Business date 06/11/2026. WEBMI has room rates only for 7–30 Nov and 5–6 Dec 2026 (`GetRoomRateAvailability` returns
`list: []` for 1–4 Dec and from 7 Dec), so bookable test stays must fall in those windows.
- **Corporate allotment** = Corporate Maintenance (`…/Marketing/MKTG_MKT25B`, card ⋮ `button[aria-label="Card actions"]` → Open →
  `…/MKTG_MKT25B/C/<id>`) → Sections → Allotment. Same `app-allotments-list` / `app-allotments-input` as agents; POST
  `Marketing/Allotments/CreateAllotments` with `allot_Type: "C"`. Form has "Save" and "Save & Add New" (use exact name).
  Add / edit Blocked / delete move the grid exactly (booked = Blocked − Picked Up, only on From…To). Dates are read-only on edit.
- **Booking against it:** New Reservation is now a full page (`…/FDSK_QWGST01`). Booked Thru menu = `isChannel` checkbox
  (`#isChannelfalse`) + Corporate / Agent / Operator smart dropdowns, each with an allotment checkbox. Typing the Last Name
  opens an "Advance Search" side panel a few seconds later: close it, then "Confirm & Continue". `GetRoomRateAvailability` is
  sent with `ta_Corp_Id: ""`, `check_Allotment: false` whatever is picked; the hold (`CreateReservationTemp` N) carries
  `allot_Id`/`allot_Type: "C"`. The hold no longer changes `Get_AvailabilitySummary` until the save.
- **DEFECTS (corporate):** (1) `CreateReservation` (S) with `allot_Type: "C"` always fails: HTTP 400 "Room Availability Failed.
  Status = |1 (254)", for 1 or 2 rooms inside a 10-room allotment. (2) The release (`CreateReservationTemp` R) of an allotment
  hold, after that failure or after simply closing the reservation, sets Picked Up −1 per room on every night **including the
  departure day**, so booked rises by 1 there (−4 after four attempts). Deleting the allotment clears it. Without the allotment
  checkbox the same corporate booking saves fine and cancel restores it.
- **Channel Allocation** (`…/ManagerFunctions/FOMF_QMFN19`, header search "channel"): Filter = Show Allocation For (interfaces
  MAXM Maximojo / STAH Staah) + Room Type + Year + optional Channel (lists TA/corp masters, e.g. AGENt, ABDUl). Year grid; drag
  across cells → swal "Do you want to select more days to update?" (No) → "Channel room allocation" panel: Open/Close radios
  (`#oftsd`/`#cftsd`) + "Rooms to block" (`numeric-input`) → Save → POST `ChannelAllocation/Update_ChannelAllocations` (one row
  per day). Load = `ChannelAllocation/Load_ChannelAllocations`. A failed save keeps the selection; Refresh clears it.
- **DEFECTS (channel):** (1) dates after the business date but before the system date (7 Nov–1 Dec) are greyed "Before business
  date"; (2) no channel → `channel_Id: ""` → raw SQL FK error "fk_prm_if_channel_avail_channel_id … prm_ta_corp_master (500)";
  (3) "Rooms to block" is hidden whenever a channel is chosen (and on MAXM, and after clearing the channel chip), so the save sends
  `no_Of_Rooms: 0`, `rooms_Allocated: "N"`; a room count needs a channel (`prm_ta_corp_availability_link.channel_id` NOT NULL), so
  a channel room count can't be entered from the UI at all; (4) STAH + any channel returns every future date in `disabled_dates`;
  (5) clearing the channel then saving → raw SQL "Violation of PRIMARY KEY constraint 'pk_prm_if_channel_avail' (500)";
  (6) a channel-level save makes the interface-level grid show its 0 instead of the interface's 100 on those dates; (7) "leave
  blank and save to remove" returns success but removes nothing; (8) a channel allocation (100 on STD, or 10 set via API on DLX)
  never reduces `Get_AvailabilitySummary`. Leftover on QC: MAXM / DLX / AGENt row with 0 rooms on 10–14 Dec 2026.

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

## Basic availability AV-001…004 on WEBMI (verified 2026-12-15, CDP probes, CR01)

Sheet rows from `Availablity.xlsx` (No bookings / 20 / 50 / all rooms booked). Run on room type STD (Superior Heritage
Rooms, 100 saleable), night 20/12/2026 (business date 02/12/2026), one-night bookings 20/12 → 21/12, after Recreate
Availability. Read the eye/watch grid after each step and cross-checked it with `Sidebar/Get_AvailabilitySummary`.

| ID | STD booked on 20/12 | Grid STD | API `avl_With_Booking` | Total Booked / Available | Result |
|---|---|---|---|---|---|
| AV-001 | 0 | 100 | 100 | 10 / 490 | Pass |
| AV-002 | 20 | 80 | 80 | 30 / 470 | Pass |
| AV-003 | 50 | 50 | 50 | 60 / 440 | Pass |
| AV-004 | 100 | 0 | 0 | 110 / 390 (22%) | Pass; one more "+" → swal "Room not available." |

19/12 and 21/12 stayed 100 throughout (departure night not deducted).

**How to drive it:**
- `Get_AvailabilitySummary` shape: `{ datesInfo[31], availabilitySummaryRoomTypeWise[{ room_Type, roomTypeDesc,
  dateWiseData[{ day, saleable_Units, booked, available, avl_With_Booking, total_Booked, total_Saleable, occPercent }] }],
  avlTotalDatewise[] }`. **`room_Type` is space-padded** (`'STD '`, `'DLX '`): trim before comparing.
- Eye-grid row labels are the descriptions only (`Superior Heritage Rooms`), with no code; grid header cells read `20 Sun`.
- Recreate Availability: the header search doesn't find it ("recreate" lists nothing). Use the sidebar → System
  Utilities (`…/system-admin/SACG_SCN09`) → left search `.chat-leftsidebar input[placeholder="Search..."]` →
  "Recreate Availability" link → Play = `app-system-utility-main button:has(i.mdi-play)`. That button is in a sibling
  `col-4`, more than 4 levels from the `h5`, so the h5-walk in `RecreateAvailabilityPage.clickPlayButton()` misses it
  and falls back to `nth(1)`. POST `SystemUtilities/RecreateAvailability` took 35 s → swal "Availability has been Recreated."
- New Reservation room-selection row text: `<Type> 100 Rooms Upto N person(s) per room Rack Rate N Rooms …`. N there is the
  **current availability** for the first night, a handy cross-check (see defect AVB-2).

**Defects (2026-12-15):**
- **AVB-1 (High): multi-room booking fails at Next with a PK violation.** New Reservation → dates → Next → "+" ×N on a room
  type → Next → POST `GuestReservation/CreateReservationTemp` returns 400 with swal "Violation of PRIMARY KEY
  constraint 'pk_intermediate_guests'. Cannot insert duplicate key in object 'WISH.intermediate_guests'. The duplicate
  key value is (WEBMI, 2026121521191705**0**). (500)". The key is a millisecond timestamp plus `0`, so rows made in
  the same ms collide. Isolated runs: 30 ×2 failed, 25 failed, 20 one pass / one fail, 21 passed, 13 failed 6/6
  in-place retries, 10 failed, 3–4 rooms passed after 0–3 retries, 1 room always passed. Workaround in probes and specs:
  dismiss the swal and click Next again (the row keeps its count), and book in chunks of ≤4 rooms. Probe:
  scratchpad `p308.js`.
- **AVB-2 (Low):** the room-selection label "Upto N person(s) per room" shows the available room count (70 → 63 → 0), not
  the max occupancy.
- Every Guest Management load: `Settings/Get_GridSettings` → 400 "Invalid object name 'prm_grid_settings'" (missing
  table on QC; no visible effect).
- **Don't run two probe drivers at once.** A stopped background `bash` loop (TaskStop on a `| tee` pipeline) kept running
  and booked on the same page as new probes. Kill leftover `book*.sh` / `probe.js` processes by command line before
  starting another.

## Guest + Group Management full availability run on BDAR (verified 2026-12-15/16, CDP probes, CR01)

Business date 23/11/2026, window May 2027 (flat baseline, restored exactly) + 23-26 Nov 2026. Full bug list with steps:
`testcases/BDAR_Availability_Bug-List_2026-12-16.md`. Grid = `Get_AvailabilitySummary.avl_With_Booking` = Booking Calendar counts.

**New findings:**
- **Moving a whole stay is refused (7629) when a night BETWEEN the old and new dates is sold out**, although the new nights are
  free (RYS, 15-16 May sold out: 10-12 -> 22-24 and -> 17-18 refused, 5 -> 10-12 OK; 3/3). `Update_GuestStayDetails` seems to check
  old arrival .. new departure.
- **Link Group then Cancel** on an individual guest: link grows the block by 1, cancel leaves that room in the block (grid unchanged).
  Link outside the group dates -> 23084 "Arrival date is not within group date range."
- DSK 01-09/01/2027 carries leftover overbooking levels (`booking_Level` 999 / 12345) -> 12,441 rooms shown. Avoid these dates.
- Moving a stay later: set Departure first; a typed Arrival beyond the current Departure is cleared silently.

**Re-confirmed open:** Copy Group duplicates the source with one line's numbers on every type; hidden night after a member leaves the
group dates (CF and in-house; panel hides it, Block Summary lists it; released by moving the group dates or group checkout); auto block
after member type change; type change into a block full on one night grows every night; in-house member upgrade doesn't move the block;
sharer on a full block 7005; waitlist has no Cancel; cancelled Hold badge; group checkout keeps stored block + future postings.
**No longer seen:** the pk_intermediate_guests error (8 rooms in one booking saved first time on BDAR); block lines with 0 rooms
(after Auto Release) and auto-created lines both delete fine (old 714).

**Driving notes:** after a swal `app-root` is aria-hidden, so `getByRole('Next')` fails: use CSS + text. "All Rooms" on the Booking
Calendar is not a `<button>`. Calendar drag over cells N and N+1 = one night. Domicile must be set (guest pencil,
`app-guest-edit-details`) before check-in (300). BDAR Settlement tiles read "CASH / CASH" (the `SharerBookingPage.settleDueAmount`
locator misses them); "CASH" also matches Payment Details behind the panel, so scope to the panel. Room Transfer grid: `td.roomnohdr`
"116 [IN]", "BL" = blocked; cross-check `GetRoomTransferGridData` `fd_Status` VA and empty `day1` first.
`CancelationReservation` with `confirmation_No` + `get_By_Confirmation_No:"Y"` cancels every stay of a booking at once. A network drop
ends the session (API 401): log in again. users.xlsx has a second credential block in shifted columns: redact by value, not header.

## Allotment (agent + corporate), restrictions and OOO run on BDAR (verified 2026-12-16, CDP probes, CR01)

Bug list with steps: `testcases/BDAR_Allotment-Restrictions-OOO_2026-12-16.md`. Test accounts: agent **TA Alloc Test 1202**
(TAQ1202) and corporate **QA Corp Alloc 1216** (QAC1216, created this run via Corporate Maintenance → New Account: Id, Name,
Legal Name, Main Head, Address 1, Country → Save → `Marketing/TaCorp/UpdateTaCorps`). Both have no allotment lines left.
OBC (40 rooms) has 33 free in May 2027, 38 in June 2027.

**Allotment (both types):**
- Add/Update both POST `Marketing/Allotments/CreateAllotments`; Delete → `DeleteAllotments`; Exceptions → `UpdateAllotmentsExceptions`
  (`blocked_Monday`… note `blocked_Thrusday`); Auto Release → `UpdateAllotmentsAutoRelease` (`release_Days_1..3`, `release_Rooms_1..3`);
  Range Split (scissors, Date From/To) → `UpdateRangeSplitAllotments` (splits 05–08 into 05, 06–07, 08). Usage = shopping-bag icon,
  `app-allotments-usage-list`. The allotment list is itself an NGB modal: `S.closeModals()` closes it.
- **DEFECT Update bypasses the 633 limit**: Update allows `free + current Blocked`, so repeated edits ratchet up (3→36→70→103→104 on 33
  free; corporate 33→66). Add correctly refuses 34 (633). Agent and corporate can BOTH block all 33 free rooms on the same dates.
- **DEFECT unticked Booked Thru booking**: agent/corporate chosen in Booked Thru with the allotment box unticked → booking OK, but the
  allotment Usage shows Picked Up −1 on arrival AND departure day (Available > Blocked) and keeps it after cancellation. Two such
  bookings still show −1. A booking without Booked Thru doesn't touch the allotment. Ticked → 254 for agent AND corporate.
- Allotment still doesn't reduce the grid (only `Get_AvailabilityDetail.avlWithTE`). The Blocked input strips "." and "-"
  (1.5 → 15, −3 → 3). Reversed dates → "Date Range is overlapping.!". Past date → field cleared → "Please Fill All *Mandatory Fields..!".
  After Range Split the Usage table is empty for every line until the agent is reopened. The confirmation panel shows "Booked Thru ,".
- Deleting a line with Picked Up −1 works ("Data Deleted Successfully.") and resets `avlWithTE`.

**Restrictions** (details in [revise-availability.md](revise-availability.md#retest-on-bdar-verified-2026-12-16-cdp-probes-cr01)):
group creation + group block on a Close-for-Arrival date succeed (rooms deducted) but the rooming-list pick-up fails 7133. Waitlist
arriving on a closed day is refused at "+". Extending a stay through Only Stay Thru days is allowed, the same stay as a new booking is
refused ("Only stay thru.").

**OOO:** Permanent OOO exact (To exclusive); overlap → "Room 636 has overlapping dates: 2027-06-01 - 2027-06-04 overlaps with …";
To < From → "End date should be greater than Start date"; past dates are dropped by the picker → "Please fill the Date To for marked
rooms". Partial save on 885 still happens (638 saved, 642 refused, only the error shown). **Temporary OOO doesn't change availability**
(`Get_AvailabilityDetail.tempOOOcount` 1 up to the Till Date, `avlWithBooking` unchanged); its release sets HK DI. T-OOO dialog: header
Till Date / Till Time / Remarks / Overrride Text + Apply; row: 2 checkboxes, date (default business date), `input[type=time]` 00:00:00,
remarks; Save Selected Rooms → `HouseKeepingTOOUpdate`, Release Selected Rooms → `HouseKeepingTOORelease`.

**Driving notes:** `HousekeepingOperationsPage.navigateToHousekeepingOperations()` (sidebar hover) often times out: use header search
"housekeeping op". The HK grid is virtual, so un-ticking only visible checked rows misses earlier ticks: search each previously ticked
room and untick it. New Reservation / rooming list sometimes hang on "Please wait": **reload the page** (repo owner tip, 2026-12-16),
then start the booking again; a booking may already have been saved before the hang (check by guest name before retrying). QC2 went
down twice (DNS failure, then connection timeout and Login 500 for ~1 h); CR01 signing in elsewhere ends the probe session (401).
After a re-login the saved API headers can be stale (400 with empty body): capture fresh headers from an app request.

## Guest Management run on BDAR with CR03 (verified 2026-12-21/22, Playwright MCP)

Bug list with steps: `testcases/BDAR_GM_CR03_Availability_Bug-List_2026-12-22.md`. CR03 shows as "Sachin KUMAR"; its password is the
CR01 one (repo owner, 2026-12-22); log in via the cred-tmp.json trick and delete the file right after. Business date 24/11/2026.

**Build changes seen:** after Confirm & Continue the Quick Reservation panel shows a success card (Open Booking / Print
Registration / **Back**) instead of `app-guest-confirmation`; press Back before using the header search. Opening a single-stay
booking lands on `/DE/<stay id>`; a multi-room booking also lands on DE of stay 1 and needs `button[title="View all bookings"]`
→ `/SE/<conf>` → stay ⋮ → Reservation Details (`ReservationCancelAvailabilityPage.openReservation` waits 90 s for the old layout and
fails). Stay edit pencil = `button.n-mt-2`; room type in the stay edit is `app-smart-dropdown[formcontrolname=room_Type]`
(`ChangeRoomTypePage` ng-select locators are stale). Status radios on Quick Reservation: `label[for=WL|CF|HO|WIplanningResvStatus]`,
buttons "Waitlist / Confirm / Hold / Walkin & Continue"; Hold asks "Reservation Release Date" (modal, flatpickr + Ok). Walk-in
needs a Room Number (stay pencil → Room Number → Choose Room `button.room-btn`) and the Quick Reservation **Domicile** (label now
"Domicile", not "Domicile Code"). Sharer form labels changed: use formcontrolnames `departure_date`, `departure_expected`,
`arrival_date` (twice: arrival + expected arrival), `domicile`, `pay_by`. More on a cancelled booking: Copy Details / Link Group /
**Recreate** / View Cashiering; Recreate = a copy ("Being Copied From …") → Copy Options → Ok → `CopyReservation`, new conf; refused
7629 when the room was resold. Free Upgrade / Paid Upgrade ask an "Upgrade Reason" ng-select; Room Move a free-text textarea. The
Settlement panel tiles are plain text "CASH" (getByText exact inside the panel), Reference is the last text input. Checkout
Reference on `/DO/` is a textarea. "No" on the confirmation-letter swal is briefly disabled: wait ~700 ms or JS-click.

**Findings:** the room-selection header "N Rooms" is the type's total inventory (not a defect). Move across a sold-out night still
7629 (also for day use). Second transfer without refresh: dialog shows the pre-upgrade room, request sends stale `from_Room_No`, and
after an upgrade the server returns a raw SQL truncation error naming `pmsdb.WISH.guests.room_upgrade_reason_code`. Waitlist More →
Cancel is listed but dead. Copy as Waitlist now creates a real WL (fixed since 2026-11-17). Other testers work on the business
date: cross-check in-house deltas with `GetRoomTransferGridData` occupants (guest id in `dayN.split('|')[2]`).

## Group availability run on BDAR with CR01 + CR02 (verified 2026-12-22, CDP probes, two contexts)

Bug list with steps: `testcases/BDAR_GRP_CR01-CR02_Group-Availability_Bug-List_2026-12-22.md` (evidence folder next to it).
**Combined list of all four CR01 + CR02 runs** (group 22/12, block / rooming list 23/12, Guest Management 24/12; duplicates merged,
39 bugs with from-scratch steps, current room-type names, last-checked before/after the 23/12 patch):
`testcases/BDAR_GRP_CR01-CR02_All-Bugs_Steps-to-Reproduce_2026-12-24.md`. Correction made there: BUG-12 of 22/12 (block dialog
"Availability" column ≠ grid) is not a separate defect. It was the stale BUG-01 dialog, whose column keeps the numbers from when it loaded.
Business date 24/11/2026, window 1-14 Aug 2027 + 24-28 Nov 2026, both back on their exact baseline. CR01 = "Cristina Mishra",
CR02 = "CRISTAL YADAV"; both credentials are in the SECOND block of `users.xlsx` (columns 11-17, rows with username CR01; CR02 uses
the CR01 password). One browser, two contexts, CDP port 9336; map pages to users by `JSON.parse(sessionStorage['1']).userId`
(localStorage is empty on this build).

**New defects:** (1) a block edit dialog opened before another user shortens the group saves rooms on the dropped night (hidden,
Delete then 714, Cancel Group 7628; fix by extending the group back over that night, then Delete); (2) Group Details form has no lock
and no version check: a stale form Save silently reverts the other user's date change (the stay editor does lock: "Details Locked -
Please Try Again (105)", `Commons/PmsLocking/LockRecord`); (3) a FAILED Copy Group (866 "{0}") still creates the source duplicate,
with the copying user's stale source dates; the duplicate's extra 0-room night has Adult 0, so Auto Release fails 352 and Delete 714
(workaround: pencil, 0 on all dates, Update); (4) block Adults not checked against the room max (PRK Adults 9 saved); (5) API accepts a
group with departure < arrival and blocks on it.
**Re-confirmed:** member extension past departure leaves a hidden block night; member type change into a full block grows it; group
checkout leaves the stored block; parallel new block line = last writer wins with both "success".
**Correct:** last-room races between groups (866), last block room via rooming list (7005), cancel vs block-lower and delete vs pick-up
races, forged `availability` / `block_Old` / `check_Only_Avl` in `UpdateGroupBlock`, day-use group, Checkin Group, checkout refusal.

**Driving notes:** block edit dialog label is now "No of rooms" (lower case): `GroupDateChangePage.blockRoomsInput` /
`GroupBlockRoomingListPage` "No of Rooms" locators time out (the add dialog still matches). The API JWT rotates every few minutes:
re-capture headers from a live request on 401 (the stored `token` in sessionStorage is not the Bearer value). Re-capturing by
opening the eye/watch Availability modal leaves it stacked over open dialogs unless you wait for `app-availability-enquiry` before
Close; the Quick Access offcanvas closes with its `mdi-close` button. Copy Group "Add Group" dates: set through
`date-control input[type=hidden]._flatpickr.setDate(v, true)`. Member stay edit with rate WKRO asks "System Rate has been changed to
0…" and "The new agreed rate is zero…": answer Yes to both. `CreateRoomingList` takes an array of rows (`no_Of_Rooms`, `adult`,
`domicile_Code`); `GroupReservationActions/CancelReservation` = `{group_Id, cancelReason, remarks}`; `GroupCheckIn` via More.
`openGroup()` returns early when the page is already on that group, so a "reopened" group can show stale dates (useful for
two-user stale tests, misleading otherwise).

### Group Block path run (verified 2026-12-23, CDP probes, CR01 + CR02)

Bug list: `testcases/BDAR_GRP_CR01-CR02_Group-Block-Path_Bug-List_2026-12-23.md`. Window 16-31 Aug 2027 (+ year end, horizon), all restored.
- **Add dialog** (`app-group-block-input`): Room Type smart dropdown (already-blocked types are removed; EXK/EXT offered with 0 rooms),
  "No of Rooms" + "Adult" (`numeric-input` max 999), Generate dates, Save, Save & Add New (works now, resets type and rooms), Close.
  Row cells: date, dialog availability, rooms `input[type=number]`, picked up, adults input. Type values with `pressSequentially`
  (`fill('e')` throws on number inputs).
- **DEFECTS:** a new line accepts a negative night (-3 adds 3 phantom rooms and makes `GetGroupProforma` fail with a raw tinyint
  overflow 500 for every user); the header No of Rooms strips characters (1.5 -> 15 rooms!, -1 -> 1, e5 -> 5, 1000 -> 100); the
  pencil dialog sends no request on open, so after another user moves the group it writes the old nights (hidden night); a stale
  dialog silently re-creates a block another user deleted; Delete on a fully picked-up block says "Data Deleted Successfully.".
- **Correct:** multi-night edit is atomic (one night over -> 866, nothing saved), Validate Availability (`check_Only_Avl: Y`) never
  commits, View Availability = grid, Auto Release keeps picked-up rooms, horizon edge refused whole, a block can use Over Booking and
  then the overbooking can't be lowered below it (2761).
- **Availability Management:** the Revise reset ("To reset save as 0") is now blocked by the client ("Booking Level Cannot be 0").
  Remove an overbooking with `MgrFunctions/Availability/Update_RoomTypeAvailability` `{roomType_Restrictions:{room_Type, rate_Code:"",
  date, booking_Level:0, min_Los:0, max_Los:0, close_Indicator:"N", can_Set_Los:false, reviseBookingLevel:true, min_Booking_Days:"0",
  max_Booking_Days:"0", Apply_On_All:""}, dates:["YYYY-MM-DD"]}`. When a revision exists the Revise checkbox opens already ticked
  (click only if unchecked). `openAvailabilityManagement()` doesn't reopen the filter on the same screen: use toolbar Filter.
- Eye/watch grid date: filter icon → "Filter" modal (`app-availability-enquiry-filter`, Date From = `date-control[formcontrolname=fromDate]`;
  type DD/MM/YYYY into the visible input + Enter, flatpickr `setDate` doesn't update the form) → Apply; the grid takes ~10 s to reload.
- Probe pitfall: header re-capture through the Quick Access panel can stack offcanvas panels over the page; close them with
  `.offcanvas.show button.btn-close` (last) before any UI action.

### Rooming List path run (verified 2026-12-23, before and after the QC patch, CDP probes, CR01 + CR02)

Bug list: `testcases/BDAR_GRP_CR01-CR02_Rooming-List-Path_Bug-List_2026-12-23.md`. Window 16-31 Aug 2027, restored.
- **Entry form** (`app-roominglist-input`): Last/First Name, Title, Arrival/Departure (`date-range-control`, prefilled with the whole
  group stay), Room Type (read-only), Room No picker, Pax `room-and-pax-selection-dropdown` (Rooms/Adults/Youth/Children steppers;
  Rooms is silently capped at the free block rooms), Pay By, Domicile Code, Rate Code (read-only), Manual Rate, Keep Rate; buttons
  **Ok** (new entry) or **Update** (row pencil = Edit). Rows: name inputs, two `date-control` cells, pencil, sharer icon
  (`i.mdi-account-plus-outline` → "Sharers", `app-sharers-input`: needs `domicile` + `pay_by` smart dropdowns and the two time
  inputs; `GuestReservationSectional/CreateSharerReservation`), Leader switch. Save re-sends every CF row.
- **Fixed after the 23/12 patch:** a sharer on a fully picked-up block saves (no 7005).
- **Defects:** Import Excel of an existing member (Guest_Id filled) → raw 500 "Index was out of range" with a .NET stack trace and
  the server source path; in a mixed file the row is silently dropped. Inline dates outside the group / dep < arr are cleared
  silently, Save → raw "One or more validation errors occurred." (still after the patch). "Show CX/NS also" needs the refresh icon.
  Sharer past the group → misleading 742. One row with more rooms than free (API) → generic 207.
- **Correct:** 0-room night refusal (7005), room-number checks 822 / 614 / 215, batch all-or-nothing, rooming-list member extension
  into a 0-room night refused (Guest Management path grows the block instead), cancelled rows not reinstated by a stale Save,
  Dummy List = normal CF member.
- Import file: sheet "Group RoomingList" (Guest_Id, Last_Name, First_Name, Title, Room_Type, Arrival, Departure, Adult, Youth, Child,
  Pay_By, Rate_Code, Domicile, Status); write date cells as numbers with `z: 'dd/mm/yyyy'` (Excel serial 46616 = 17/08/2027).
  Dialog `app-import-template`: `input#fileDropRef` → Upload → `ReservationActions/Upload_ReservationTemplate`, result grid in the dialog.
- After a QC patch both sessions get 401: log in again (restart the CDP session); group data survives.

### Guest Management path run (verified 2026-12-23/24, CDP probes, CR01 + CR02)

Bug list: `testcases/BDAR_GRP_CR01-CR02_Guest-Management-Path_Bug-List_2026-12-24.md` (sheet IDs CR/MR/CN/SH of `Availablity.xlsx`).
Window Oct 2027 + 27/12/2027-05/01/2028 + BD week, all restored.
- **REGRESSION, critical:** the save (`CreateReservation`) no longer re-checks availability. A user who passed Next while the last room was
  free can save after another user sold it (TBP: CR02 saved, CR01 saved 15 s later -> -1). On 2026-11-30 the late save got 7629.
  Test it with a barrier: both users wait at "Confirm & Continue" (file flag) and click together, or hold one user at that step.
- **Fixed:** move across sold-out nights (CR03 BUG-01); 10-room booking (no PK error).
- **Open:** sharer outside the main guest's dates -> generic "Status = (10)" (but adding inside + extending works); no occupancy check
  for sharers (4 adults in a 3-adult room); Hold has no Confirm; 2028 stay -> Next silent; waitlist / cancelled More -> Cancel dead;
  member extension / type change from Guest Management still grow the group block (BUG-04/05 of 22/12).
- **Flows (this build):**
  - Day use: the New Reservation range field stores a single date (`2027-10-23`), so `FutureReservationAvailabilityPage.setStayDates`
    throws for arrival = departure. Override it in the scenario.
  - Hold: "Reservation Release Date" modal → flatpickr → Ok.
  - Waitlist: Confirm button → swal "Are u want to Confirm these Guests.?" → `ReservationActions/WLToCF_Reservation`.
  - Copy Details / Recreate: Quick Reservation "Being copy From <id>" → Confirm & Continue → letter No → "Copy Options" → Ok →
    `GuestReservation/CopyReservation`. Recreate into a sold-out room is refused at `CreateReservationTemp` (7629).
  - Cancel: stay page red Cancel → "Cancel Reservation" (reason `<select>` + Remarks) → Ok.
  - API cancel of a whole booking: `{account_Id:"0", confirmation_No, get_By_Confirmation_No:"Y", reserve_Status, reason_Code, remarks,
    retention_Amount:0}`. `account_Id` must be a STRING, or the call fails with 400 "The Account_Id field is required".
  - Sharers: stay page → Sections → Sharers → "Sharer Details" (`app-data-grid`, select = `[data-col-field="__dg_select__"]
    [data-row-index=n] input`) → ⊕ → `app-sharers-input` (lastname, arrival_date ×2, departure_date, departure_expected, times,
    domicile, pay_by) → Save → `GuestReservationSectional/CreateSharerReservation`. Delink → `ReservationActions/DelinkSharer`.
  - Link Group: More → Link Group → "Advance Search" (`label[for=all]` → Search → `input.search` → `i.mdi-arrow-right-bold`) →
    `ReservationActions/LinkDelinkGroup`; refusals 23084 (arrival) / 23085 (departure).
  - Check-in: stay page Checkin → `/DC/` → Next → Assign Room (`button.room-btn`, statuses like "111 IN VA") → Checkin → swal
    "Encoder No. is not set…" → `ReservationCheckin/Checkin_MultiReservations`. Domicile is required (300). A future arrival asks
    "…arrival is not today. Do you want to Continue?" (early check-in moves the arrival to today).
  - In-house stay edit: the arrival inputs are disabled, so change only the departure.
  - Room Transfer: radios `label[for="R|P|FrmtrnsferRadio"]` → New Room Type ng-select → Next → room row `td.roomnohdr` ("234 [IN]")
    → Next → Transfer Reason ng-select → Transfer Room → "Do you want to make the room Dirty?" → `ReservationActions/RoomTransfer_Update`.
  - Cancel Checkin: dialog `app-cancelation-reason` with ng-select (option "CXCI No Reason Specified") → Ok →
    `ReservationActions/CancelCheckin_Reservation`.
  - Checkout: More → View Cashiering (Validate Password the first time) → Cashiering ⋮ → Process Checkout → `/DO/` → "Account not
    balanced" → Settlement → tile CASH → **Next** → Reference → Settle → Checkout.
- **Reservation lookup API:** `FrontDesk/Advance/GetAdvanceSearchData` with `confirmation_No`, `quick_Button_Ind: ""`, `table_Ind: "A"`
  lists every stay with its status (CF/HO/WL/IH/CX/CO) and `sharer_Seq_No`.
- **Environment events:** sessions were dropped once (re-login over CDP); QC2 returned 500/timeouts for ~10 min at midnight, after which
  the old tokens gave 401 (capture fresh headers from a UI request); `app-root` stays aria-hidden after swals: remove the attribute
  before `getByRole` lookups.

### Guest Management run, user CR01 alone (verified 2026-12-24, CDP probes, two tabs of one CR01 login)

Bug list: `testcases/BDAR_GM_CR01_Guest-Management-Availability_Bug-List_2026-12-24.md` (evidence folder next to it). Window Nov 2027
(flat, rate WLKRO 0.00), restored exactly. CR01 allows a second tab via `window.open(location.href)` as the second clerk.
- **Still open:** last room sold twice for Confirm AND Hold (save never re-checks); the same race on a stay-editor Update is refused 7629.
- **NEW: sharer room type split.** Stay pencil → Room Type on a sharer (or on the main guest) saves, both stays keep the same
  `sharer_Seq_No`, and availability deducts two rooms (one per type). Link refuses a different type with 7957 "Room Type does not
  match with the Joiner", so the editor bypasses that rule.
- **NEW:** `CancelationReservation` can answer 400 with a raw SQL deadlock text ("…chosen as the deadlock victim. Rerun the transaction.
  (500)"); a retry works. Copy Details of a CF booking also says "has been hold successfully". Sharer Link → Guest Search opens with the
  "Expected Arrival (Today)" quick search applied (click it to toggle off).
- **Fixed now:** second room transfer without refresh sends the right `from_Room_No`; move across a sold-out night saves.
- **Correct:** Assign Room lists due-out rooms ("231 IN OC") and saves them, but check-in is refused 2744 "Room is not Vacant.";
  in-house stay editor disables Room Type / Rate Code; 10 adults → only types that hold 10 are listed.
- **Flows on this build (2026-12-24):** Guest Management and New Reservation share the route `…/FDSK_QWGST01`; the Quick Reservation
  panel is `ngb-modal-window.wish-floating-panel` (NOT `.offcanvas`). Typing the Last Name opens a second floating panel "Advance
  Search" a moment later: close it (its Close button) before touching the dropdowns. Market Segment / Business Source / Payment Method are
  smart dropdowns inside `#MKTS` / `#BSRC` / `#PYMD`; options are `[id^="<sdd-control id>-listbox-opt-"]` and are virtual (type into the
  `Search...` input for options further down, e.g. Domicile "India"). Room grid: `tr` with `th h5` = type name, `button[aria-label="Add
  room"]`. Success panel has a Back button whose text needs a regex (`/^\s*Back\s*$/`). Stay editor dates: click the input, Ctrl+A, type
  `dd/mm/yyyy`, Enter (setting `_flatpickr.setDate` leaves Expected Arrival stale → 7043). The flatpickr calendar covers the Room Type
  dropdown: click the modal title first. Room Transfer radios are `label[for="R|P|FrmtrnsferRadio"]`; New Room Type is an ng-select.
  Guest search API: `FrontDesk/Advance/GetAdvanceSearchData` with `room_No` finds the occupants of a room.
- **Driving notes:** another session's cleanup closed the browser once; this run used port 9447 and a script name without `session.ts`.
  On this machine 127.0.0.1:9341 belonged to another session's Chrome while ours listened on [::1]:9341: check `/json` on both.

### Group Management path run, user CR03 (verified 2026-12-26, CDP probes, two tabs of one CR03 login)

Bug list: `testcases/BDAR_GRP_CR03_Group-Management-Availability_Bug-List_2026-12-26.md` (28 bugs, evidence folder next to it).
Business date **26/11/2026**. Window 01-21/12/2027 (flat: DMK 90, DMT 17, DPS 16, DSK 102, DST 34, HDC 2, OBC 39, PRK 4, RYS 1...)
+ 26-28/11/2026, both restored exactly. CR03 password = CR01's (users.xlsx second block, column after the username cell).
- **Fixed:** negative night on a new line → 895 "Block Count cannot be less than 0."; panel ⋮ → Change Room Type now works
  (`GroupReservation/ShiftRoomType`, "Room Type changed successfully."), but its only field "Room Type From*" is actually the TARGET.
- **NEW defects:** (1) Save & Add New → success + false "Please Enter Room Type" swal, the table keeps the old rows, and Save after
  picking another type (no Generate) creates that type's block from the old rows (request still has the old `room_Type_Desc`);
  (2) hidden block nights (outside the group dates) survive Auto Release and Delete ("Data Deleted Successfully."): extend the group over
  them to clean up; (3) Release Block On after the arrival is cleared silently and the form posts `release_Block_On: ""` → raw 400;
  (4) Import Excel members get their OWN confirmation number and 00:00 times ("+" members share the group conf and 12:00);
  (5) day-use group: a single date in the range field → "Please Fill All *Mandatory Fields..!" (type `d to d`); (6) Link Group search
  lists cancelled groups (440 on pick). Delete 714 seen on lines with Adult-0 nights and once after extend/shorten/extend history
  (not on a single extension): workaround No of Rooms 0 → Update to all dates → Update → Delete.
- **Re-confirmed open:** Copy Group duplicates the source (failed 866 "{0}" copy → duplicate with 1 room on EVERY type incl. the source's
  hidden nights; successful copy → duplicate + copy without block); stale dialog writes a dropped night; stale dialog re-creates a deleted
  block; Group Details stale Save reverts dates; member extension past departure → hidden nights never released; member type change →
  auto block line left behind; same new line in two tabs → both success; "No of Rooms" 1.5→15 / −1→1 / e5→5 / 1000→100; decimal/empty
  night raw 400; PRK Adults 9 saved; rooming-list stepper over a full night → 207; inline date cleared → raw 400; import of an existing
  member → raw 500 with stack trace; Show CX/NS needs refresh; delete on a fully picked block "success"; group checkout leaves the stored block.
- **Driving notes (this build):** New Group form = `ngb-modal-window` with `app-smart-dropdown[formcontrolname=...]` (`rate_grp_master`,
  `market_segment`, `business_source`, `member_domicile`); options are `[role=option]`, and typing "India" lists "British Indian Ocean
  Territory" FIRST (pick `/^\s*India\s*IN\s*$/`). Range input `input[placeholder="Select Date Range"]:visible` (type `dd/mm/yyyy to dd/mm/yyyy`
  + Enter). Group Block ⊕ = `card-control` with h5 "Group Block" → `.card-header-button button`. Block panel pencil
  `.accordion-header a:has(i.mdi-pencil)`, ⋮ = `i.mdi-dots-vertical` (Auto Release / Change Room Type / Dummy List / Rate Plan). Edit dialog label
  is "No of Rooms" again (capital R). Rooming list: panel "+ Rooming List" → dialog `button:has(i.mdi-plus-circle)` → entry (first visible input =
  Last Name, prefilled with the group name) → Ok → Save; pax steppers `room-and-pax-selection-dropdown .input-step button.plus`. Member stay
  room-type pick fires "System Rate has been changed…" immediately (answer Yes before Update). Confirm swal texts without "?" (Delink "Do you
  want to delink the guest from the group.", Checkin Group "Are you Sure You Want To Checkin") still need Yes.
- **Probe technique:** the JWT rotates every few minutes; instead of re-capturing via the eye/watch panel (blocked by open modals), patch
  `XMLHttpRequest.prototype.setRequestHeader` in the page once (store the latest Authorization/authcode/propkey/... in `window.__hdr`) and use
  those in `page.evaluate(fetch)`. Second clerk = `window.open(location.href)`; tag tabs with `window.__tab` because CDP page order changes.
  `GetGroupBlock` `block[]` = panel nights, `summary[]` = Block Summary card (shows hidden nights). `GetAdvanceSearchData` needs `property_Id: 'BDAR'`.

### Group Management path run, user CR01 (verified 2026-12-28, CDP probes, four tabs of one CR01 login)

Bug list: `testcases/BDAR_GRP_CR01_Group-Management-Availability_Bug-List_2026-12-28.md` (31 open, 4 new). Business date still 26/11/2026,
window Dec 2027 + 26-30/11/2026 restored exactly.
- **NEW:** (1) cancelled group → More → **Re-Checkin Group** has no arrival check: a Dec 2027 group becomes IN-HOUSE, takes blocks, and Process
  Checkout then stores departure = business date < arrival (normal Checkin Group is refused with 342); (2) cutting group dates into a pick-up
  now answers raw SQL "Transaction count after EXECUTE…(500)" instead of 7668/7669 (nothing saved); (3) `Get_AvailabilitySummary` deadlock,
  once; (4) the last panel's ⋮ menu opens below the visible page.
- **Still open:** all of the 26/12 list except G-19 (stepper stopped at the free count: not reproduced).
- **Change Room Type (`ShiftRoomType`) rules:** merges into an already blocked type, 866 when the target is short (atomic), menu item hidden
  once the line has pick-ups, and 749 from a stale dialog.
- Moving a group to other dates drops the whole block to 0 rooms. DeLink works on day-use groups. Cancelled / checked-out groups have no block ⊕.
- **Driving notes:** the Group Details form stays open after Save (Close it before the next step); after an Inhouse / Checked-out legend go through
  Dashboard before searching other groups; the Rooming List "Refresh" tooltip can cover "+" (JS-click it). Several tabs of one login can run
  probes in parallel when each has its own group and dates.

### Group modify path run, user CR01 (verified 2026-12-30, CDP probes, four windows of one CR01 login)

Bug list: `testcases/BDAR_GRP_CR01_Group-Modify-Path_Bug-List_2026-12-30.md`. Business date still 26/11/2026. Windows 01-28/12/2027,
10-24/01/2028, 01-14/02/2028 restored exactly.
- **NEW:** (1) HIGH: shortening only the SHARER (leaves earlier or arrives later) in the rooming list drops `picked_Up` to 0 on the nights the
  main guest still has, and books the room again as `bookedFit` (single RYS went to -1). Over-pick-up stays refused (7005). Saving the
  rooming list again without changes repairs it. Shortening the main guest or cancelling him is fine. (2) First row of each
  `CreateRoomingList` save gets a rounded agreed rate (462.53 -> 463.00, billed). (3) Keep Rate off is sent (`keep_Rate:false`) but not stored;
  Manual Rate / Agreed Rate are disabled for CR01. (4) Opening Group Management in 4 tabs at once -> raw PK error `pk_prm_user_activity_logs`.
- **Fixed:** a day-use group accepts a single date (was G-27). **Still open:** raw 500 on cutting into a pick-up (day use: 7669), hidden nights
  after a member extension (cleanup: extend the group over them, then shorten), inline date cleared, sharer past the stay 742.
- **Rates with a price on BDAR:** CBIF 462.53 and CBSH 277.18 (same single and double) on DMK / DMT only, Dec 2027 to Feb 2028. RYS + CBIF -> 615. A group rate
  change moves the block's Rate Plan and postings, not existing members. Read the Bill Summary a few seconds after a save: it shows 0.00 while loading.
- **Driving notes:** open extra tabs with `window.open(url, name, 'popup,width=1600,height=900')`. Background tabs of one window render at ~2 fps
  and make every click slow or time out. Four parallel windows work, but stagger navigation. `RateList_Get` takes 2-25 s: don't scan all 135 codes.
  FIT vs group split: `Sidebar/Get_AvailabilityDetail {numberOfDays, from_Date, room_Type}` -> `bookedFit` / `bookedGrp`.
- **Modify Group Members dialog** (verified 2026-12-30): open the block panel, tick rows (`tbody input.col-chkbox`) -> bottom bar **Modify** ->
  `app-group-block-modify`: Room Type ng-select + radios `#chrd1` Shift Dates By / `#chrd2` Make Arrival and Departure Dates As / `#chrd3`
  Manual Rate -> `GroupReservation/Update_GroupMembers` (`mode_Ind` S|M|R, `shift_Days`, `date_arrive`, `manual_Rate`, `change_Rate`).
  Defects (M-05..M-12): after a room type change the future postings are frozen (1 night still charged 3); S / M saves (even shift 0) and a
  type change answered No reset the manual rate to 0; a type change also blocks the group's DEPARTURE night (hidden, in Block Summary only; 866 if
  that night is sold); main-only or sharer-only change splits the shared room; two guests + Room Type, or main + sharer + dates -> 7092;
  expected dates stay old -> 7043 / 7044 in Stay Details; minus sign dropped. Works: single-guest dates in the group, 886 outside it (atomic).
  Cleanup: cancel members, extend the group by 1 day, delete the lines (714 -> set 0 first), cancel the group.
- **Session script:** run the ts-node login script with `TS_NODE_COMPILER_OPTIONS='{"module":"commonjs","moduleResolution":"node"}'` (else error 5109).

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

### New Reservation screen without timer, user SACH (verified 2026-12-23/24, CDP probes, two tabs of one login)

Bug list: `testcases/BDAR_GM_SACH_NewReservation_Availability_Bug-List_2026-12-24.md`. Window Sep 2027 (flat), restored.
- **Build:** New Reservation is a full page `…/SystemSetup/FDSK_QWGST01` (Stay Details + Guest Preferences → Next → room-type grid with
  Filter/Refresh → + → Next → Quick Reservation panel, **no "Availability release" timer**). Next calls `TempReservation_Release`
  (answers "Code Already Exists" even on success) and `CreateReservationTemp`, which only validates (7629 on a stale grid) and takes nothing.
- **Room-type names changed on BDAR:** DMK = Classic Pool King, DMT = Classic Pool Twin, DPS = Ambassador Suite, DSK = Superior Park King,
  DST = Superior Park Twin, HDC = Accessible Room (2), RYS = **Presidential Suite** (1, was "Al Bahar Suite"), TBP = Two Bed Residence
  Signature (1). `S.plus()` matches the name, so old scripts with "Al Bahar Suite" fail "no row".
- **Same regression as the CR01/CR02 run above, wider:** save doesn't re-check the type count, also for a multi-room booking (2 HDC saved
  onto 1 free → −1), a **Hold**, and **Recreate** (`CopyReservation`). Checked correctly: Next (7629), the stay-pencil type pick
  (`ValidateRateAvailability` 7629), saved-stay date change (7629), WL → Confirm (7629), same room number at save (822).
- Other: Recreate success text always says "has been hold successfully"; More on a just-cancelled booking still lists Cancel until reopened;
  panel left open 10 min still saves; Close + Next again leaks nothing; double-click Confirm & Continue saves nothing (single click saves once).
- **Driving notes:** SACH allows ONE login (a second browser login logs out the first): for a second clerk, open a tab from the logged-in
  page with `window.open(location.href)` (sessionStorage is copied). A swal in a background tab keeps its "No" button disabled: call
  `page.bringToFront()` before saving in that tab. The API token renews silently, so saved headers go 401 after a while: wait for the next
  `Notifications/Load_Notifications` poll (~20 s) and take its headers. Eye/watch widget: Filter → Date From (flatpickr) → Apply reads any
  month. `CancelationReservation` per stay `{account_Id:"<guest id>", confirmation_No:"", get_By_Confirmation_No:"N", reserve_Status,
  reason_Code:"CHPL", remarks, retention_Amount:0}`; Holds still need the UI (API 400 "Guest is not the Confirmed/…").

#### Retest the same afternoon (verified 2026-12-24 ~13:00–15:30, SACH, Oct 2027, restored)
Bug list: `testcases/BDAR_GM_SACH_NewReservation_Retest_Bug-List_2026-12-24.md`.
- Save-time overbooking still open; **Copy Details** (`CopyReservation`) overbooks too (opened while 1 HDC left, other clerk took it, copy saved → −1).
  Copy/Recreate success text says "hold" for a CR booking. Copy Details of an already sold-out type → 7629 at open.
- **Checked correctly, even under a race:** `WLToCF_Reservation` (two tabs 72 ms apart → second 7629), saved-stay
  `Update_GuestStayDetails` (stale dialog after the other clerk sold the room → 7629). Saved-stay edits take a `Commons/PmsLocking/LockRecord`.
- Waitlist now has NO Cancel at all (only Confirm button; More = Copy Details / Link Group / View Cashiering). API cancel with
  `reserve_Status:"WL"` works. The UI cancel of a Hold sends `reserve_Status:"CF"` and succeeds.
- Panel (Quick Reservation) stay pencil: a date change onto a sold-out night → `ValidateRateAvailability` 7629, then Update is hidden
  and the ↻ button only resets the dates. A valid departure change saves the new dates but leaves Expected Departure Date and the cart
  on the old date and fires `GetBillingSummary` 400 "Please Enter Rate Code (236)".
- Saved stay pencil → Rooms & No. of Guest: Adults **+** has no max (6 adults saved in DMK, `max_Pax_Count` 3); each + raises the
  "System Rate has been changed" swal. `Update_GuestStayDetails` intermittently 400 with a raw SQL deadlock message.
- First page: 6 adults filters the grid to types with `max_Pax_Count` ≥ 6 (RYS, TBC). Past dates are emptied silently and the grid
  opens on business date + 1; `31/02/2027` rolls to 02/03; a reversed range is swapped.
- Hold release-date flatpickr accepts only business date … arrival; anything else is emptied → "Please Fill All *Mandatory Fields..!".
- Day use (arrival = departure) on day D blocks an overnight D→D+1 of the same last room, not D−1→D.
- Driving: snippets from the morning run (lib.js / prep.js / save.js / openres.js / cancel.js) still work; after Last Name the
  "Advance Search" side panel can open late and block Confirm & Continue: call `S.closeAdv()` again right before saving.
