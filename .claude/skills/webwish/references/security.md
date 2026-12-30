# WebWish — security findings (QC2)

Authorized security testing of the company's own QC2 instance. **Never print real secret values
in commits, specs, logs or reports** — reference findings by field name and location, mask values.

## Confirmed findings

### 1. DB credentials leaked in Save/Update API responses (`sharedSettings`) — user-reported
- **Where:** Manager Functions → Availability Management → Set Restrictions → Save.
- **APIs:** `MgrFunctions/Availability/Update_RoomTypeAvailability`, `Update_RateCodeAvailability`,
  `Update_MultipleRoomTypeRateCodeAvailability`.
- Response `data.sharedSettings` carries DB server, DB name, SQL user, **password (plain text)**,
  authcode, userId, appServer, adminDBServer. Any logged-in user who can save a restriction reads them.
- **Status (re-verified 2026-12-26, BDAR current build):** `Update_RoomTypeAvailability`'s save
  response **no longer carries `sharedSettings`** (`sharedSettings=false`, no connection string) —
  the credential leak is **FIXED** for this endpoint, matching the 2026-12-24 CR03 note. Method:
  logged in as SACH → Availability Management → Ambassador Suite → Advance/drag select 02–04 Dec 2026
  (clean) → Over Booking 1 → Save (captured response) → reset to 0 → verified restore. The user's
  2026-12 report that showed the leak **predates this fix**. Not re-triggered this run:
  `Update_RateCodeAvailability` and `Update_MultipleRoomTypeRateCodeAvailability` (the 2026-12-24
  note records those fixed too) — trigger a rate-code save and an apply-all save to confirm.
- **Reset gotcha:** a reset-to-0 immediately after the +1 save can time out waiting for the success
  swal (aria-hidden/modal timing after the first swal); a second, standalone reset attempt succeeds.
  Always re-check `getRevisionByDate()` and retry the reset until the target dates read NONE.
- **Scope (verified 2026-12-26):** the leak is **Save/Update-specific, not a global response wrapper**.
  A 61-message capture across Login, SelectProperty, dashboard and the load (GET) calls of Availability
  Management, Guest Management, Rate Management, Cashiering, User Setup, Agent Maintenance and Night Audit
  showed **zero** `sharedSettings` / connection-string leakage. Only the Update/Save action methods attach it.
  → To test breadth, trigger a Save on each module and inspect its response (not the reads).

### 2. Hardcoded `encKey` + `authCode` exposed in an unauthenticated static file (verified 2026-12-26)
- **URL:** `https://qc2.prologicfirst.in/Webwish_APP/assets/res/settings.json` — HTTP 200 with
  **no session/cookie/auth** (plain `curl` retrieves it). Content-Length 256.
- Exposes `appSettings.encKey` (16-char static AES key) and `appSettings.authCode` (shared secret),
  plus `apiBaseUrl` and `reportBaseUrl`.
- The Login request (`security/Login`) sends the password as a 16-byte AES block
  (`password: "…=="`, client-side encrypted), i.e. client-side encryption keyed by material that
  lives in this public file. A static, publicly-retrievable key gives the encryption no real value.
  (Exact cipher/derivation not reversed: raw-UTF8 AES-128 ECB/CBC did not decrypt the sample, so it is
  a CryptoJS passphrase/derivation variant — do not claim a working decrypt without proving it.)
- The same file almost certainly exists on **stage/prod** with that environment's keys — do not fetch
  prod without explicit authorization.
- Correctly protected (404 / SPA fallback only): `web.config`, `appsettings*.json`, `.env`, `*.js.map`.

## How session auth works (observed 2026-12-26)
- `security/Login` response returns `token` (GUID-like, ~36 chars) and `key` (~56 chars) alongside
  `propertyList` (SACH: WBR00, WDUBI, WEBIN, WEBMI, WEBSU, WEBWE — **no property literally named
  "DEMO HOTEL"**; "Webwish Hotel" = WEBWE is the closest sample/demo).
- Password policy in the login response is lax: `lock_After_N_Attempts: 100` (weak brute-force cap).

## Reusable sweep harness
`scratchpad/sec-sweep2.js`: launches an isolated Chromium (the MCP-managed profile can be locked),
logs in from `SEC_USER`/`SEC_PASS` env vars, selects a property, and writes every `/Webwish_API/api/`
request + response body to a folder, flagging `sharedSettings`, connection strings, DB fields and JWTs.
Point `NODE_PATH` at the repo `node_modules`. Keep creds in env vars, never in the script.
