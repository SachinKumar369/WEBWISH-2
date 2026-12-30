# Room Type and Room setup (bulk data creation)

Verified 2026-11-27 on WEBSU (WEBWISHSAUDI) via Playwright MCP, UI only. The property had no room
types and no rooms. Created 5 types × 5 rooms:

| Type | Description | Max A/Y/C | Category | Floor | Rooms |
|---|---|---|---|---|---|
| STD | Standard Room | 2/1/1 | A | 1F | 101–105 |
| SUP | Superior Room | 3/1/2 | A | 2F | 201–205 |
| DLX | Deluxe Room | 3/1/2 | A | 3F | 301–305 |
| EXE | Executive Room | 3/1/2 | B | 4F | 401–405 |
| STE | Suite (is Suite on) | 4/2/2 | B | 4F | 406–410 |

All in Block B1, Section S1, default occupancy 2. Room description is `<type name> <no>`.

## Room Type (`SystemSetup/SSNC01_RMTYPE`, header search `room type`)

- APIs: `Master/RoomType/GetRoomType`, `GetDropdownData`, `CreateRoomtype` (payload `room_Type`,
  `default_Adult`, `maximum_Adult/Youth/Child`, `block_No`, `category_Id`, `suite_Flag`,
  `dummy_Ind`, `hK_Credits`, `pms_User_Limit`, `other_User_Limit`, ...).
- Form (`ngb-modal-window`): `input[placeholder="Enter Room Type Code"]`, `Enter Description`,
  `Enter Long Description` (required), number inputs under labels Default Occupancy (adult)*,
  Maximum Adult(s)/Youth(s)/Child(s), ng-selects Block and Category, toggles `#suit` (is Suite?) and
  `#dmmy` (is Dummy?), Housekeeping Credits, Booking Limits PMS User / Other User.
- QC2 masters on WEBSU: Block `B1 Main Building`, Category `A`, `B`.

## Room (`SystemSetup/SSNC01_ROOMNO`, header search `room`, pick the exact text "Room")

- List API `Master/RoomMaster/GetRoomMaster`. `room_No` comes back left-padded (`"  101"`), so trim it.
- Form fields by label: Room Number*, Room Type* (ng-select), Room Description*, Block*, Floor*,
  Section, Attributes, Checkout Message, Maximum Pax allowed, Housekeeping Credits, toggles
  `#drmitry` Dormitory / `#srvces` / `#cmpnt` component room, Parent Room Number, Extension 1–8.
- Floors on WEBSU: GF, 1F–4F. Sections S1–S3 (Section A/B/C). There are no room attributes.
- Save → swal `Details created/updated successfully.` The browser console logs many errors while
  saving rooms, but every save persisted (verified via GetRoomMaster: 25 rows).
