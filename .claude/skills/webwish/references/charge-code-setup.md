# Charge Code Setup (bulk data creation)

Verified 2026-11-02 (WBR00 WESTRN BEACH RESORT, 170 codes) and 2026-11-27 (WEBSU WEBWISHSAUDI,
69 codes), both via Playwright MCP, UI only. Source workbooks: `chargecode for webwish.xlsx`,
`RGHM-charge list.xlsx` (DB export of `charge_code` table: charge_code, description, dr_cr_flg,
reference_flg, revenue_type, gl_acct_code, tax_srv_flg, ..., charge_code_db_cr, hsn_code, gst_type).
`RGHM-charge list.xlsx` also has a `taxlink` sheet (charge_code → tax_code per seq, e.g. RMCH →
MTM7, VTV5); that is a separate setup step, not done yet.

## Screens (header search `#search-options`, type with `pressSequentially`)

| Screen | Search | URL suffix | API (POST `/Webwish_API/api/...`) |
|---|---|---|---|
| Charge Code Setup | `charge code` | `SystemSetup/SSNC04_CPCHRGCODE` | `Master/ChargeCode/GetChargeCode` (list), `GetDropDownListData` (DEPT, ACCT, RVTY, ALLW, GLAC, HSN, TEMS, GSTY), `GetAllowanceDropdown`, `CreateChargeCode` |
| Department | `depart` → "Department" | `SSNC04_CPDEPT` | `Master/DeprtmentCode/CreateDepartmentCode` (sic) |
| Account Code | `account` → "Account Code" | `SSNC04_CPACTCODE` | — |
| Revenue Type | `revenue` → "Revenue Type" | `SSNC04_CPREVTYPE` | `Master/RevenueType/CreateRevenueType` |

All four: toolbar Add = first `.btn.btn-sm.waves-effect:visible`, Refresh = 3rd; form in
`ngb-modal-window`; Save → swal `Details created/updated successfully.`; grid search `input.search`;
row edit icon `.bx-edit-alt`, then **Update** button.

## Key rules

- **A charge code is never typed.** It is Department Code (2 chars) + Account Code (2 chars),
  e.g. RM + CH = RMCH. So every prefix/suffix in the Excel needs a Department and an Account Code
  master first. A fresh property only has ~35 departments and 20 account codes, plus 42 base charge
  codes (ADCR/ADDR/.../RMCH/RMAL/TRCR/TRDR).
- Order: Revenue Type → Department (needs Revenue Type) → Account Code → Charge Code → second pass
  for allowance codes (the counterpart must exist before it can be picked).
- Department and Account Code **Print Seq/Line No must be unique**: swal `Duplicate Print Seq. No.!`.
  Retry with +1.
- Revenue Type form: code, description, Type radio (Room/Food/Minor/Payment/Other).
- Department form: code, Revenue Type ng-select, description, Print Line No, `#fxalwd`, `#synwpos`.
- Account Code form: code, description, print seq.

## Charge Code form → Excel mapping

- `This is a`: `label[for=chrg]` Charge / `label[for=tax]` Tax/Service (tax_srv_flg = T).
  Posted as `dbt` / `crdt` (dr_cr_flg).
- `Categorized as`: `rvnu` / `pymnt` / `neitr`. charge_code_type P* → Payment, anything else
  (incl. blank) → Revenue. The existing base codes with blank type show Revenue.
- **Tax/Service mode changes the form**: the Categorized-as radios and most checkboxes disappear,
  and `taxsrv` (Tax) / `servicessrv` (Services) plus `Applied as` (fixed / % of charge) appear.
- ng-selects by label: Department Code, Account Code, Revenue Type, Allowance Code (=
  charge_code_db_cr), Discount Code, Correction Code, GL Account, HSN Code, Tax Template Id.
  Options read `CODE  Name`.
- Checkboxes (click their `label[for]`): `ftralw` Forex (fx_allowed), `picserpt` shift-end report,
  `trimdtry` Reference mandatory (reference_flg), `afaddpst` advance deposit, `solif` Summarize One
  Line (summary_flag), `pcbyusr` Posting allowed by user (default on), `smsapl`, `dncacif`, `inctax`.
- GL Account dropdown only has 100001-100003 on QC2. Excel GL 100004+ can't be set. GST Type and Tax
  Template lists are empty.
- Allowance quirk: MRAL → MFCH (credit non-tax → debit tax code) was never offered. Others that
  first failed (PKS6, TNS6, VTVA, CCM1) worked on retry.

## Fixes found 2026-11-27 (WEBSU)

- **GL Accounts** (`SSNC04_CAGLAC`, header search `gl acc`): form is just Code + Description.
  Create the missing GL numbers there first, then the GL Account dropdown on Charge Code offers them
  (WEBSU now has 100004 Cash … 100012 Municipality Tax & Other Settlements).
- **Forex on Tax/Service codes**: the checkbox is hidden in Tax mode. Workaround in edit:
  click `chrg`, tick `ftralw`, click `tax` again, re-click `taxsrv`, Update. Payload
  `Master/ChargeCode/UpdateChargeCode` then carries `Tax_Srv_Flag:"T", Fx_Allowed:"Y"`.
- **GST Type master is broken (defect)**: `GST Type` screen (`SSNC04_CPGSTTYPE`) →
  `Master/GstTypes/CreateGstTypes` returns 400 `Cannot insert the value NULL into column
  'country_code', table 'QCPMS.WISH.prm_gst_types'`. The form only sends gst_Type + description.
  So GST Type (MVAT/MTAX) can't be set on charge codes until this is fixed.
- Verify by opening each code: the edit icon fires `GetChargeCode` with the code in the body.
  That response is the full saved record (dr_Cr_Flg, charge_Code_Type, flags, gl_Account_Code,
  gst_Type, ...), which is good for field-by-field diffing against the Excel.

## ng-select virtual-scroll trap

The dropdowns render only ~10 options and the search matches descriptions too. Typing a 2-letter
code like `WA`, `NC` or `CA` matches many "...Allowance" / "...Correction" rows, so the wanted option
never renders. Fall back to searching by the master's description, then match the option by
`/^\s*CODE(\s|$)/`.

## Approach that worked

Data is built with Python from the Excel and injected once into `window.__cc` via
`browser_run_code_unsafe` (`require` is not available there). A runner script in `.playwright-mcp/`
loops items: create mode, then edit mode for the allowance pass. Afterwards, verify by clicking
Refresh and diffing the `GetChargeCode` response against the Excel. Descriptions: WBR00 used Title
Case (matching the base codes). The WEBSU workbook already had curated English/Arabic text, so it was
kept verbatim.
