---
name: webwish
description: Central knowledge base for the WebWish hotel PMS Playwright + TypeScript automation framework (Prologic First, QC2 instance). Use for ANY work in this repo — writing, extending, debugging or running specs and page objects in any module (Login, FrontDesk, FrontOfficeSetup, ManagerFunction, Marketing, Availability, Cashiering, NightAudit, Regression, Reports, SystemConfig, database), finding locators on the live Angular UI, handling ng-select / SweetAlert / NGB modals, availability capture and verification, Availability Management restrictions (Over/Under Booking, Revise Availability), creating and cancelling reservations (multi-guest stay-by-stay cancel), sharer bookings (several guests in one room), guest check-in, check-out and settlement, and running tests headed or headless.
---

# WebWish automation — central skill

Playwright + TypeScript UI automation for **WebWish**, an Angular hotel Property Management
System. The tests target QC2: `https://qc2.prologicfirst.in/Webwish_APP/...` (`BASE_URL` in
`config/.env.dev`). The old host `qc2webwish.prologicfirst.in` no longer shows the login form
(verified 2026-11-10), but it is still the fallback in `BasePage`, the root `.env` and
`playwright.config.ts`, so anything run outside Playwright must set `BASE_URL` itself. The repo
contains only test code, no application source.

**Keep this skill current.** Whenever you learn something new about WebWish (a screen, a locator,
a popup text, an API call, a validation rule, a defect, a host or data change), write it into the
matching reference in the same session, with the date verified. This is a standing instruction
from the repo owner (2026-11-10); don't wait to be asked.

**Load the reference that matches the task:**

| Task | Read |
|---|---|
| Availability tests (grid capture, allotment, OOO, recreate, groups, booking → cancel → availability restored), incl. the AVAIL suite for Availablity.xlsx (`src/pages/AVAIL`, `tests/AVAIL`) | [references/availability.md](references/availability.md) |
| Availability Management → Revise Availability / Over-Under Booking / calendar drag | [references/revise-availability.md](references/revise-availability.md) |
| GST Invoice: guest Billing Details (GST No), View Cashiering, Add Charge, e-invoice, credit voucher (`src/pages/GSTInvoice`, `tests/GSTInvoice`) | [references/gst-invoice.md](references/gst-invoice.md) |
| Rate Management screen (FOMF_QMFN02: create/edit rate, rate grid + calendar, Copy Rates, Derived, Stop Sell, Log). Not the same as Rate Manager | [references/rate-management.md](references/rate-management.md) |
| Rate Manager screen (FOMF_QMFN28: card/list grid, Rate Details panel, inline edit/paste, filter, default filter) and its 2026-12-23 defects | [references/rate-management.md](references/rate-management.md#rate-manager-screen-fomf_qmfn28--verified-2026-12-23-bdar-cr03-playwright-mcp) |
| Full bug run of Rate Management + Rate Manager with CR02 (2026-12-24): cross-currency panel copy, sticky calendar selection, stale-panel overwrite, Rate Category filter ignored | [references/rate-management.md](references/rate-management.md#full-run-of-both-screens-2026-12-24-bdar-cr02-cdp-probes-port-9555) |
| Bulk-creating charge codes from an Excel export (Charge Code Setup + Department / Account Code / Revenue Type masters) | [references/charge-code-setup.md](references/charge-code-setup.md) |
| Creating Room Types and Rooms on a property (Room Type / Room setup screens) | [references/room-setup.md](references/room-setup.md) |
| FIT / in-house / cashiering 60-item retest on BDAR (2026-12-22, 2nd run 2026-12-26): `testcases/BDAR_FIT-Inhouse-Cashiering_STR_2026-12-22.md`, `…_2026-12-26.md` |  [references/fit-reservation.md](references/fit-reservation.md#bdar-retest-of-all-60-items-verified-2026-12-2122-cdp-probes-user-cr01-business-date-24112026) |
| FIT reservation functions (quick reservation, expected dates, bill routing, task, pax, rate blend, services, notes, documents, copy/recreate, waitlist, sharers, check-in) and their 2026-12-07 (BDAR) / 2026-12-15 (WEBMI) defects | [references/fit-reservation.md](references/fit-reservation.md) |
| In-house guest functions (walk-in, modify in-house, room move / paid / free upgrade, re-checkin, cancelled guest, sharer check-in / rates / transfer, post charge to sharer) and their 2026-12-08 (BDAR) / 2026-12-15 (WEBMI) defects | [references/inhouse-guest.md](references/inhouse-guest.md) |
| Cashiering: advances (post / void / refund / retention / transfer / applied), void / split / transfer charges, settle, checkout, sharer checkout, hold / release / transfer bill (2026-12-15, WEBMI) | [references/cashiering.md](references/cashiering.md) |
| Housekeeping (HK status, T-OOO / P-OOO + release, maid, room cleaning, discrepancy), Task Management (task + assignment), Group functions (master, block, rooming list, pax, sharer, proforma, bill masks, movement, download, documents, copy, cancel) and their 2026-12-15 (WEBMI), 2026-12-21/22 and 2026-12-26 (BDAR, CR02) defects (Assign Maid and task status fixed 2026-12-26) ; day use groups (2026-12-26: documents depart +1 day, no Movement, raw SQL on shortening, member check-in needs Domicile); full Housekeeping module run with CR01 (2026-12-26 evening: P-OOO on occupied room saves, Assign Maid regressed, cleaning filter 400 lock, Lost & Found / Maid List / HK Status) | [references/housekeeping-tasks-groups.md](references/housekeeping-tasks-groups.md) |
| Inspecting the live UI to find locators (logged-in browser + CDP probes) | [references/exploring-live-ui.md](references/exploring-live-ui.md) |
| Security findings & sweeps (credential leaks in Save responses, exposed `settings.json` encKey/authCode, auth/session, sweep harness) | [references/security.md](references/security.md) |

When you verify something new against the live app, add it to the matching reference, or
create a new `references/<module>.md` and link it in the table above. Keep this file as the
index plus the rules that apply everywhere.

---

## Commands

```bash
npm install && npx playwright install
npx playwright test tests/Availability/revise-availability.spec.ts --project=chromium   # one file
npx playwright test -g "REV_AVAIL_001" --project=chromium                              # one test by ID
npm run test:login:chrome:serial | test:frontoffice:chrome:serial | test:cashiering:chrome:serial | test:db
npm run lint            # ESLint (*.spec.ts files are ignored)
npx tsc --noEmit        # typecheck
npm run report:allure:serve
```

- **Always pass `--project=chromium`.** Otherwise each test runs in Login, chromium, firefox, webkit and msedge.
- **Headless / CI:** `HEADED=false KEEP_BROWSER_OPEN=false` (PowerShell: `$env:HEADED='false'; $env:KEEP_BROWSER_OPEN='false'`).
  Both default to `'true'`, and `KEEP_BROWSER_OPEN` makes specs call `page.pause()`, so the run hangs without it.
- Environment: `ENV=dev|stage|prod` loads `config/.env.<ENV>` and then `.env`. The `--env=` flag in npm scripts is not a real option.
- `npm test` runs lint first (`pretest`).

## Runtime defaults (playwright.config.ts)

- `workers: 1`, test timeout 30 s, action 10 s, navigation 100 s, expect 5 s. Long flows use `test.setTimeout(10–20 min)`.
- `MAXIMIZE_BROWSER=true` → `--start-maximized` + `viewport: null`. **Headless ignores maximize** and
  renders at 800×600, which switches some screens to a narrow layout (e.g. the Availability
  Management year grid becomes month cards). In custom contexts, set
  `viewport: headed ? null : { width: 1920, height: 1080 }`.
- `globalSetup` is disabled (commented out in `playwright.config.ts`; `global-setup.ts` hardcodes the old
  `qc2webwish` host and would fail if re-enabled as-is). The app rejects deep links ("Invalid Login Url!"),
  so **specs log in themselves**. Multi-test flows share one live page (see below).
- Reporters: list, HTML (`reports/html-report`), JSON/JUnit (`test-results/`), Allure, and
  `src/listeners/CustomReporter.ts` → `reports/run-summary.{json,md}` (these change on every run, so don't commit them).

## Architecture

```
src/core/        BasePage (page, context; navigate, takeScreenshot, waits), Logger (winston → logs/), PageFactory
src/pages/<Mod>/ Page objects, one per screen/flow, all `extends BasePage`
src/helpers/     AssertionHelper, DatabaseAssertionHelper, ParameterReportValidationHelper, BrowserContextManager
src/utils/       ElementActions, WaitUtils, UserDataProvider, PropertyDataProvider, TestDataManager, ExcelHelper,
                 DatabaseClient, GlobalDataStore, VisualRegressionUtil
tests/<Mod>/     Specs that mirror src/pages (FrontDesk specs are in lowercase tests/frontdesk)
test-data/       users.xlsx, properties.xlsx, test-data.json, TestData.xlsx
testcases/       Manual test-case workbooks (reference only)
```

## Writing a spec

1. **Login + property:**
   ```ts
   const loginPage = new LoginPage(page, context);              // src/pages/LoginPage (most specs use this one)
   const user = getUserByIndexFromExcel(1);                     // test-data/users.xlsx
   const property = getPropertyByIndexFromExcel(3);             // test-data/properties.xlsx (3 = WEBWISHQCMI / WEBMI)
   await loginPage.loginWithPropertySelection(user!.username, user!.password, property!.index);
   ```
   **The property comes from the env file (added 2026-11-20):** `PROPERTY_CODE` (wins) or `PROPERTY_INDEX`
   (0-based icon position on "Select a property") in `config/.env.<ENV>`. When set, it overrides the third
   argument of every `loginWithPropertySelection` call (resolved in `SelectProperty.selectPropertyIfRequired`
   via `src/utils/PropertyConfig.ts`); when both are empty, the spec's value is used. Specs that test selection
   itself pass `{ ignoreEnvProperty: true }` as a 4th argument (see `tests/property-selection.spec.ts`).
   The "Select a property" page is a table, one `<tr>` per property: `<td>CODE</td><td>Name</td><td><a><i.mdi-login/></a></td>`;
   codes are read from the row cells (the `<a>` has no text). User row 1 sees INDIA, WDUBI, WEBIN, WEBMI, WEBMY,
   WEBWE at positions 0–5 (verified 2026-11-20).
   **BDAR** (login URL `…/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`): use user row 0 (`SACH`), which auto-selects BDAR; row 1
   gets "Invalid User Id. (606)" there (verified 2026-11-17).
   Alternatives: `testDataManager.getUserCredentials('all')` (older specs), the `authenticatedPage` fixture
   in `tests/fixtuers/auth.fixtuers.ts` (the folder name is misspelled, keep it), and `createLoggedInReportPage()`
   in `tests/Reports/report-session.ts`.
2. **Test titles start with a test-case ID**: `'REV_AVAIL_001: …'`, `'AGENT_ALLLOT_001 …'`, `'SU_AVAIL_002: …'`.
3. **Dependent steps** use `test.describe.serial` with ONE shared live session in module-level variables:
   ```ts
   let sharedContext: BrowserContext | null = null; let sharedPage: Page | null = null;
   async function getSharedSession(browser: Browser) { /* newContext once, reuse after */ }
   test('…', async ({ browser }) => { const { context, page } = await getSharedSession(browser); … });
   test.afterAll(async () => { if (KEEP_BROWSER_OPEN) await sharedPage?.pause(); await sharedContext?.close(); });
   ```
   Logging in again between tests is not an option. Hand state from test to test in module variables.
4. Wrap steps in `test.step('Step N: …')`. Log with `logger` (`src/core/Logger`), never `console.log`.
5. **Unique data** (timestamp codes/names) for anything you create. CRUD specs create, then delete.
   Specs that mutate shared QC config (restrictions, allotments, OOO) must **restore** it at the end.
6. **Assert exact deltas**: capture before, compute expected per item, log a before/expected/actual table,
   then `expect(actual).toEqual(expected)`.
7. Optional final `page.screenshot({ path: 'screenshots/<ID>.png', fullPage: true })`.

## Page-object conventions

- `private readonly` locator fields grouped by `/* ── Section ── */` comments, built in the constructor.
  Section dividers inside the class look like `// ───…  Title  ───…`.
- Actions go through `ElementActions` (`this.elementActions = new ElementActions(page)`):
  `click` (3 retries + JS-click fallback + failure screenshot), `sendKeys` (clear + type),
  `hover`, `scrollToElement`, `waitForElement(loc, timeout, desc)`, `waitForElementHidden`,
  `getText`, `isElementVisible`, `pressKey`.
- Prefer label- and role-based resolution. Form fields are `col-md-4`/`col-md-6`/`col-6` divs holding a
  `label-control > label` plus a sibling `<input>` or `<drop-down-searchable>` (ng-select). Resolve them as
  `container.locator('.col-md-6').filter({ has: page.locator('label', { hasText: /^Room Type$/ }) })`. Avoid `nth()`.
- Class JSDoc describes the UI flow and the **verified quirks** with the date verified. Export shared
  types and helpers from the page file.
- Duplicate/legacy files exist: `src/pages/LoginPage.ts` vs `src/pages/Login/LoginPage.ts`, `LoginPage1.ts`,
  `BaseCrudPage1.ts`, `FrontDesk/SpecialAccountPage.ts` vs `SpecialAccountsPage.ts`. Check which one nearby specs import.
- The tsconfig has **no DOM lib**: `document` inside `page.evaluate` fails `tsc`/eslint in new page objects.
  Prefer locators (`textContent`, `evaluateAll`) or cast carefully. (Some older files do it anyway.)

## App-wide UI patterns & quirks (verified)

| Element | How to handle |
|---|---|
| **Collapsed left sidebar** | `page.mouse.move(10, 400)` to expand it, then `.simplebar-content a` / `li a` filtered by text |
| **Header global search** | `#search-options` → type a fragment (`ava`, `guest mana`) → `#page-topbar` getByText `<Screen name>`. Re-selecting the screen you're already on does **not** reload it. Type with `pressSequentially`: `fill()` shows no results |
| **ng-select** (`drop-down-searchable`) | Click the `ng-select` → options are `ng-dropdown-panel .ng-option`. Many read `"CODE  Name"` (e.g. `BEAC  Beachsuite`, `O  Over Booking`), so match the name at the end: `/\sName\s*$/`. Clear with `.ng-clear-wrapper` |
| **Smart dropdown** (`app-smart-dropdown`, 2026-11-30 build) | Quick Reservation / Stay Details use `.sdd-control[role=combobox]`; click it, then `#<aria-controls> [role=option]`. ng-select helpers don't match it |
| **Booking Calendar** (`calen`) | Tape chart: drag across empty `.bg-cell`s of a room `.chart-row` to start a booking; rows are lazy (`cdk-virtual-scroll-viewport`). Details: [availability.md](references/availability.md#guest-creation-after-the-sp-change-bdar-verified-2026-11-30-playwright-mcp-cr01--cr02) |
| **SweetAlert2 popups** | `.swal2-popup`, message in `.swal2-html-container`, OK = `.swal2-confirm`; confirms have Yes/No/Cancel buttons. Success text is usually `Details created/updated successfully.` |
| **aria-hidden after SweetAlert** | After a swal closes, `app-root` can stay `aria-hidden="true"`, so `getByRole`/`getByLabel` stop finding page content (header search, grids). Use CSS ids/attributes for page content. Modal content is unaffected |
| **NGB modals / side panels** | `ngb-modal-window` (side floating panels too, e.g. filters). They fade out, so wait for `state: 'detached'` before mouse interactions (drags right after a close misbehave) |
| **Page toolbars** | `button.app-toolbar__btn[title="Filter"\|"Refresh"\|"Log"\|"Save"]`. Some toolbars render twice, so use `:visible` + `.first()` |
| **Strict-mode traps** | Several inputs have `placeholder="Search"` (the grid search is `input.search`). Duplicate toolbars. Stacked offcanvas panels |
| **Async data** | Widgets often render before their data arrives. Wait on the specific API response (`page.waitForResponse(r => r.url().includes('/<Endpoint>') && r.ok())`, API base `/Webwish_API/api/...`). `waitForLoadState('networkidle')` is useless after the SPA has loaded |
| **Header bar intercepting clicks** | Use a JS click (`locator.evaluate(el => el.click())`) or rely on the `ElementActions.click` fallback |
| **Reservations: book → conf no** | Booking flow: `RecreateAvailabilityPage.runBookingFlow(roomType, lastName, n)`. Read the confirmation number from `app-guest-confirmation h5` `Guest Details <conf no>` (buttons there: Open Booking / Print Registration / Back) |
| **Reservations: future dates** | Stay range = flatpickr `date-range-control` input, type `DD/MM/YYYY to DD/MM/YYYY` + Enter. Use `FutureReservationAvailabilityPage.bookFutureRooms()`. Details: [availability.md](references/availability.md#future-dated-booking-verified-2026-10-19) |
| **Reservations: find & open** | Remove the default "Quick Search : Expected Arrival (Today)" chip first (`clearQuickSearchFilter()`), or non-today arrivals don't show. Guest Management grid: `input.search` (type + Enter) → `app-data-grid .dg-row` filtered by conf no → JS-click `[title="Open"]` → `…/SE/<conf no>`. Right-click opens only the layout menu, not row actions. On the 2026-11-16 build the chip remove button is `button.fc-chip-remove[aria-label^="Remove filter Quick Search"]`; the "Status: …" chip can't be removed, so switch status with the legend texts (Waitlisted / Confirmed / Hold / Inhouse / Cancelled / All). The grid search is client-side only (no request), so pick the legend that loads the row first |
| **Reservations: cancel** | A single-stay booking opens directly in its stay view on SE with the red Cancel visible, and `cancelReservation()` cancels it in place (verified 2026-10-19). A **multi-guest booking (green "M" badge, one stay per room) must be cancelled stay by stay**: Stay card ⋮ → Reservation Details (`…/DE/<res id>`) → `.card.hstack button.btn-soft-danger` "Cancel" → dialog with reason ng-select + Remarks (both required) → Ok → POST `ReservationActions/CancelationReservation` → swal `Details created/updated successfully.` → `button[title="View all bookings"]` back to SE. Reuse `ReservationCancelAvailabilityPage.cancelReservation(confNo, stays)`. Details: [availability.md](references/availability.md#cancel-a-reservation-verified-2026-10-19) |
| **Reservations: sharers** | Several guests in one room: guest view → Sections → Sharers → ⊕. Availability counts the room once (union of nights). After the first sharer the reservation is a multi-guest (M) summary and each guest has his own `…/DE/<guest id>` view. Reuse `SharerBookingPage` (`addSharer`, `tryAddSharer`, `changeGuestStayDates`, `delinkSharer`, `alignAgreedRate`, `checkInGuest`, `checkOutGuest`). Details: [availability.md](references/availability.md#sharers-several-guests-in-one-room-verified-2026-11-10) |
| **Room transfer defects (2026-12-02)** | Two transfers without a page Refresh send a stale `from_Room_No` → phantom OC room; a Room Move zeroes the Guest Rate; moving a guest with a sharer splits the room silently. Refresh the reservation before every transfer in specs. Details: [availability.md](references/availability.md#guest-management-lifecycle-retest-on-bdar-verified-2026-12-02-cdp-probes-cr01--cr02) |
| **Permanent Out of Order (2026-12-02)** | HK Operations → tick rooms (ticks persist across search) → Set Permanent Out of Order → per-row dates → Save Selected Rooms. Availability is exact; refusals 202 (room assigned), 885 (type full), 775 (extend into P-OOO). From = business date is now accepted. A multi-room save that fails 885 still saves the other rooms (defect). Details: [availability.md](references/availability.md#permanent-out-of-order-p-ooo-on-bdar-ooo-001008-verified-2026-12-02-cdp-probes-cr01-eyewatch-grid) |
| **Availability Management retest (2026-12-07, 2026-12-16)** | Save responses leak DB credentials (`sharedSettings`), never log them; "Only Stay Thru" blocks real stay-throughs; Over Booking accepts 5 digits; Apply-all ~95–110 s. LOS is now sent and enforced (fixed 2026-12-16), Booking Days Min > Max still saves. Advance Selection → Apply only selects; toolbar Save opens the dialog. Details: [revise-availability.md](references/revise-availability.md#retest-on-bdar-verified-2026-12-16-cdp-probes-cr01) |
| **Allotment / OOO retest (2026-12-16, BDAR)** | Allotment Update bypasses 633 (ratchets past free rooms); agent + corporate can block the same rooms; unticked Booked Thru booking leaves Picked Up −1 on the allotment; ticked → 254. Group block on a Close-for-Arrival date is allowed but pick-up fails 7133. T-OOO doesn't change availability. New Reservation stuck on "Please wait" → reload the page. Details: [availability.md](references/availability.md#allotment-agent--corporate-restrictions-and-ooo-run-on-bdar-verified-2026-12-16-cdp-probes-cr01) |
| **Multi-room booking PK error (2026-12-15)** | New Reservation with ~5+ rooms of one type often fails at Next: CreateReservationTemp 400 "Violation of PRIMARY KEY constraint 'pk_intermediate_guests'". Dismiss and click Next again, or book in chunks of ≤4. The AVAIL suite (tests/AVAIL) was never committed. Details: [availability.md](references/availability.md#basic-availability-av-001004-on-webmi-verified-2026-12-15-cdp-probes-cr01) |
| **Availability full run on BDAR (2026-12-16)** | New: moving a stay to free dates fails 7629 when a night in between is sold out; Link Group + Cancel leaves the room in the block; DSK 1-9 Jan 2027 has leftover overbooking 999/12345. Details: [availability.md](references/availability.md#guest--group-management-full-availability-run-on-bdar-verified-2026-12-1516-cdp-probes-cr01) |
| **Guest Management run, CR03 (2026-12-22)** | New build: success panel with Back after booking, single bookings open on `/DE/`, stay pencil `button.n-mt-2`, Recreate = copy. Open: move across sold-out night 7629, stale second transfer (raw SQL error), dead waitlist Cancel. Details: [availability.md](references/availability.md#guest-management-run-on-bdar-with-cr03-verified-2026-122122-playwright-mcp) |
| **Groups: two-user run, CR01 + CR02 (2026-12-22)** | Stale block dialog after another user shortens the group creates a hidden night (714/7628 trap); Group Details has no lock (stale Save reverts the other user's dates); failed Copy Group (866 "{0}") still duplicates the source, and that duplicate fails Auto Release 352; block Adults unchecked. Block edit label is now "No of rooms". Details: [availability.md](references/availability.md#group-availability-run-on-bdar-with-cr01--cr02-verified-2026-12-22-cdp-probes-two-contexts) |
| **Groups: block path (2026-12-23)** | Negative night on a NEW block line is accepted (phantom rooms + proforma tinyint 500); No of Rooms strips characters (1.5 → 15 rooms); pencil dialog never re-reads the group (writes dropped nights); stale dialog re-creates a deleted block; AM overbooking reset blocked in UI. Details: [availability.md](references/availability.md#group-block-path-run-verified-2026-12-23-cdp-probes-cr01--cr02) |
| **Groups: full Group Management path, CR03 (2026-12-26)** | 28 bugs. Fixed: negative night (895), Change Room Type works (label "From" = target). NEW: Save & Add New false "Please Enter Room Type" + next Save blocks another type from stale rows; hidden nights survive Auto Release/Delete; Release Block On after arrival → raw 400; imported members get their own conf no. Copy Group duplicate now copies hidden nights onto every type. Use an XHR header hook for API probes. Details: [availability.md](references/availability.md#group-management-path-run-user-cr03-verified-2026-12-26-cdp-probes-two-tabs-of-one-cr03-login) |
| **Groups: Group Management path, CR01 (2026-12-28)** | 31 open. NEW: Re-Checkin on a cancelled future group → IN-HOUSE, checkout then stores departure < arrival; cutting dates into a pick-up → raw SQL "Transaction count…" (was 7668/7669). Change Room Type merges into a blocked type, 866 / 749 refusals correct. Details: [availability.md](references/availability.md#group-management-path-run-user-cr01-verified-2026-12-28-cdp-probes-four-tabs-of-one-cr01-login) |
| **Groups: modify path, CR01 (2026-12-30)** | NEW HIGH: shortening only a sharer in the rooming list counts the shared room twice (Picked Up 0, FIT +1, suite at -1); re-saving the list repairs it. First row of a rooming-list save gets a rounded rate (462.53 -> 463.00). Keep Rate off is not stored. Single-date day use FIXED. Priced rates: CBIF / CBSH on DMK, DMT. **Modify Group Members** dialog (tick guests -> Modify): room type change freezes the charges and blocks the departure night, date changes reset the manual rate to 0, two guests + room type -> 7092. Details: [availability.md](references/availability.md#group-modify-path-run-user-cr01-verified-2026-12-30-cdp-probes-four-windows-of-one-cr01-login) |
| **Groups: rooming list path (2026-12-23)** | Sharer on a full block FIXED; import of an existing member → raw 500 with .NET stack trace + server path (silently dropped in mixed files); inline out-of-range dates cleared → raw 400; "Show CX/NS" needs the refresh icon; entry Ok vs edit Update buttons. Details: [availability.md](references/availability.md#rooming-list-path-run-verified-2026-12-23-before-and-after-the-qc-patch-cdp-probes-cr01--cr02) |
| **BDAR room types RENAMED (2026-12-23)** | All 14 BDAR room type names changed mid-run (codes unchanged): DSK Superior Park King, DST Superior Park Twin, DMK Classic Pool King, DMT Classic Pool Twin, DPS Ambassador Suite, HDC Accessible Room, OBC/OBP/OBS One Bed Residence Skyline/Signature/Park, PRK Signature King, RYS Presidential Suite, TBC/TBP/TBS Two Bed Residence Skyline/Signature/Park. Specs and page-object calls that pass the old names ("Deluxe Sea King"…) no longer find the row: read names from `Get_AvailabilitySummary` (`room_Type_Desc`) or match by code |
| **Guest Management, CR01 alone (2026-12-24)** | Last-room double sale re-confirmed for Confirm and Hold; NEW: stay-editor type change on a sharer or its main guest splits one shared room over two types (2 rooms deducted, 7957 bypassed); raw SQL deadlock on cancel. Quick Reservation is `ngb-modal-window.wish-floating-panel`; Last Name opens an "Advance Search" panel to close. Details: [availability.md](references/availability.md#guest-management-run-user-cr01-alone-verified-2026-12-24-cdp-probes-two-tabs-of-one-cr01-login) |
| **Guest Management path (2026-12-24)** | CRITICAL regression: the last room can be sold twice (save no longer re-checks after Next). Sharer outside the main guest's dates → "Status = (10)"; no sharer occupancy check; Hold can't be confirmed. Flows for Hold/WL→CF/Copy/Recreate/sharers/Link Group/check-in/transfer/checkout: [availability.md](references/availability.md#guest-management-path-run-verified-2026-122324-cdp-probes-cr01--cr02) |
| **New Reservation without timer (2026-12-24, SACH)** | Full page `FDSK_QWGST01`, no hold timer; save never re-checks availability → two clerks overbook the last room (CF, multi-room, Hold, Recreate). Room-type names changed (RYS = Presidential Suite). SACH allows one login: use a `window.open` tab as the second clerk. Details: [availability.md](references/availability.md#new-reservation-screen-without-timer-user-sach-verified-2026-122324-cdp-probes-two-tabs-of-one-login) |
| **Availability Management full retest, CR03 (2026-12-24)** | Credential leak FIXED. Apply-all that fails 2761 has already saved the earlier room types (no rollback): check every type. Booking Days Min > Max saves again; no Type + value = Under Booking; "2.5" → 25; 31/02 → 03/03. Details: [revise-availability.md](references/revise-availability.md#full-retest-on-bdar-with-cr03-verified-2026-12-24-cdp-probes) |
| **New Reservation retest (2026-12-24 pm, SACH)** | Save-time overbooking still open, and Copy Details overbooks too; WL→CF and saved-stay edits re-check (safe under a race). Waitlist has no Cancel at all; panel date edit leaves Expected Departure stale (+ error 236); saved stay accepts 6 adults in a 3-pax room; intermittent raw SQL deadlock on stay Update. Details: [availability.md](references/availability.md#retest-the-same-afternoon-verified-2026-12-24-1300-1530-sach-oct-2027-restored) |
| **Availability check: use the eye/watch widget** | Repo owner's rule (2026-12-02): read availability from the right-edge eye/watch button → Availability, not the dashboard. Its values equal `Get_AvailabilitySummary.avl_With_Booking` |
| **Reservations: check-in / check-out** | Check-in: guest view → Checkin → `…/DC/<id>` → Next → (Assign Room) → Checkin. Check-out: guest view → View Cashiering → Cashiering ⋮ → Process Checkout → `…/DO/<id>` → Reference → Next → Checkout; settle first when the app says "Account not balanced" (Settlement → Cash → Reference → Settle). A check-out cannot be undone |
| **"Validate Password" before Cashiering** | Asked only the first time per session (login password): `PostAdvancePage.validatePassword()` fails when the dialog doesn't come, so race the dialog against the `…/GC/<id>` URL |
| **Clicking Next too early** | On the check-in and check-out pages, Next before the guest card has loaded shows swal "Please Select atleast 1 guest to checkin/checkout." and sends no request. Wait for the guest data, and retry Next after dismissing the swal |
| **Error response, action committed** | QC2 sometimes answers HTTP 400 with an error swal although the action went through: `GuestCheckout` → "Mobile No cannot be empty (189)" (guest IS checked out), Cancel Checkin → "Invalid Floor No (210)" (stay IS back to CONFIRMED). Re-read the status before treating such a response as a failure (verified 2026-11-10) |
| **Rate rule on shared rooms** | "Sum of guest rates is not equal to manual room rate" blocks check-in and check-out until the Sharer Details Agreed Rate equals the sum of the listed guests' Guest Rate |
| **Guest Management quick buttons** | Arrivals / In-House / Departures can show a stale list when the button is already active (a re-click doesn't reload). Status **All** + grid search finds confirmed, in-house, checked-out and cancelled reservations: `ReservationCancelAvailabilityPage.openReservation()` |
| **Card view vs list view** | Group Management (and other grids with the two view buttons next to "Total: n") can open in CARD view, where `app-data-grid` / `[data-col-field]` don't exist. Switch with `radio-button-list label[for="LST"]` (`input#LST` checked = list). Verified 2026-11-10 |
| **Dropdown values are per property** | Rate codes, market segments, business sources etc. differ between properties (WEBMI vs BDAR). A hardcoded option that doesn't exist just never appears (30 s click timeouts), so read the options on the target property first |
| **Silent limits** | Some limits show no message: the control simply disappears (e.g. the add-sharer ⊕ once a room is full). Check that the control is offered before clicking it |
| **After a server blip** | A 500 / network drop can leave a page half-loaded (e.g. Guest Management without its New Reservation button, error swal "Http failure response … 500"). Log in again rather than retrying on that page |
| **Groups: cancel** | Group Details → More → Cancel Group (reason + remarks). Refused with "Cannot Cancel Group Because Group Block Exists (7628)" until every block is deleted (block pencil → Delete → Yes); picked-up rooms need their member reservations cancelled first. Reuse `GroupCancellationPage` (`cancelGroup`, `deleteGroupBlock`, `cancelGroupMembers`, `releaseAndCancelGroup`). Details: [availability.md](references/availability.md#group-cancellation-verified-2026-11-11) |
| **Groups: copy (DEFECT)** | More → Copy Group sends the source row too, and the server duplicates the source group on its own dates with its block; the new copy has no block. A copy that fails with 866 still leaves the duplicate. Auto-created block lines (member room-type change / extension) fail Delete with 714: update them to 0 first. Details: [availability.md](references/availability.md#group-management-availability-scenarios-on-bdar-verified-2026-11-18-playwright-mcp) |
| **Groups: two users / member edits (2026-12-01)** | Last-room races are safe (866), but block edits are last-writer-wins with stale rows; member extension past departure or room-type change silently grows the block and never shrinks it; panel ⋮ → Change Room Type has no target field. Use rate WLKRO for 2027 rooming lists (BARBB → 615). Details: [availability.md](references/availability.md#group-management-retest-two-users-verified-2026-12-01-bdar-cr03--cr04-cdp-probes) |
| **Groups: full retest + room transfer (2026-12-07)** | Member room transfer / upgrade doesn't move the block (auto block lines leak); Free Upgrade to a lower type can "succeed" without moving the guest; Copy Group duplicate now copies one line's numbers onto every type; members don't inherit the group Domicile; member check-in needs Checkin Group first. Details: [availability.md](references/availability.md#group-management-full-retest-incl-room-transfer-verified-2026-12-07-bdar-cr03--cr04-cdp-probes) |
| **Groups: rooming list retest (2026-12-09)** | Pick-ups / shorten / full-block "+" hiding / import refusals are correct. Defects: Add Sharer on a full block → 7005; inline date cells left empty after an invalid date still Save (raw .NET 400); Import ignores changes to existing members but says success; after a group extension "+" pre-fills a 0-room night (7005); stale dialog Save re-sends all rows. Details: [availability.md](references/availability.md#rooming-list-path-retest-verified-2026-12-09-bdar-cr01-playwright-mcp) |
| **Groups: change dates** | Header pencil → Arrival/Departure → Save. Dropped nights are released, kept nights keep their rooms, NEW nights join the block with 0 rooms until Group Block → Update to all dates → Update. Too many rooms → "Availability Failed for date -> {date}. (866)"; cutting into a picked-up stay → "Status = (7669)". Reuse `GroupDateChangePage`. Details: [availability.md](references/availability.md#group-date-change-verified-2026-11-11) |
| **Travel agent allotment** | Agent Maintenance → agent → Sections → Allotment (add / Blocked update / delete; dates are read-only on edit). A reservation uses it only when Booked Thru → Agent has its checkbox ticked. Refusals: 7634 (Blocked below picked up), 839 (delete with pick-up). Reuse `TravelAgentAllocationPage`. Details: [availability.md](references/availability.md#travel-agent-allocation-allotment-verified-2026-11-11). **On BDAR (2026-12-02) the allotment doesn't deduct the grid (only `avlWithTE`) and every pick-up booking fails 254**: [BDAR run](references/availability.md#travel-agent-allocation-on-bdar-ta-001012-verified-2026-12-02-playwright-mcp-user-cr03) |
| **Users CR03 / CR04** | Land on BDAR like CR01 / CR02 (verified 2026-12-02). CR03 uses the same password as CR01 (repo owner, 2026-12-22); CR02 too (2026-12-24). Never write it into files: pass it to the session script in an env var |
| **Same-screen navigation** | The header search doesn't reload the screen you are on, including its detail pages (an open agent stays open when "Agent Maintenance" is picked again). Go to another screen first |
| **Sticky status legends** | On Group Management a legend click (Confirmed / Cancelled / …) replaces the default "Status: Reserved" filter and stays until the screen is left and reopened, hiding newly created records. Don't click it in shared flows |
| **Native JS dialogs during CDP probes** | If two Playwright clients are attached to one page, both auto-dismiss native dialogs and one crashes with `No dialog is showing`. Register `page.on('dialog', …)` in the probe client |
| **Search pickers select with the → arrow (2026-12-22)** | Guest / Non Room Account / special-account result rows are chosen with the arrow icon in the last column; checkbox or double-click does nothing |
| **Parallel Claude sessions (2026-12-21)** | Another session's cleanup (`Stop-Process` on every `session.ts`) killed this session's browser twice. Use a distinct CDP port per session (e.g. 9334) and kill only your own PIDs |
| **flatpickr date inputs** | `input.flatpickr-input`. See `AgentAllotmentPage` for date entry |

## Database validation

`databaseClient` (`src/utils/DatabaseClient.ts`) supports postgres/mysql/mssql via `DB_TYPE, DB_HOST, DB_PORT,
DB_USER, DB_PASSWORD, DB_NAME, DB_SSL` in `config/.env.*`. Pattern: `connect()` in `beforeAll`, `close()` in
`afterAll`, `test.skip(!databaseClient.isConfigured(), …)`. Report specs compare PDF output against the DB with
`ParameterReportValidationHelper`.

## Repo hygiene & safety

- Edit `.ts` sources only. `dist/` is stale build output.
- `config/.env.*`, `.env` and `test-data/*.xlsx` hold real credentials. **Never print, log or commit secrets.**
- Don't modify or commit unrelated root files: resumes, `generate_resume.py`, `create_ppt.py`, `compare_pdfs.py`,
  `.docx`, `*.png`, `*-snapshot.yml`, `.playwright-mcp/`, `agent-allotment-state.json`, `reports/run-summary.*`, `storageState.json`.
- Root-level `.md` docs are partly AI-generated and may be stale. Trust the code, then this skill.
- Mutating tests change shared QC data that other people use. Clean up, and tell the user what changed.
- CI: `.github/workflows/playwright.yml` (browsers × dev/stage) and the Windows `Jenkinsfile`.

## Workflow for a new test

1. Read the nearest existing spec and page object in that module, and the matching reference here.
2. Explore the live screen ([exploring-live-ui.md](references/exploring-live-ui.md)). Record exact
   DOM, labels, option texts, popup texts and API calls. Try the mutation once by hand, observe the
   semantics (absolute vs. cumulative, validation messages, pre-filled values), then undo it.
3. Write a new page object in `src/pages/<Module>/` and a spec in `tests/<Module>/` following the
   conventions above. Reuse existing page objects for shared widgets (e.g. the availability grid).
4. Run `npx tsc --noEmit` and `npx eslint <page file>`, then the spec headless at least twice: once from
   a dirty state and once from a clean state, to prove it can be re-run.
5. Add any newly verified quirks to the references.
