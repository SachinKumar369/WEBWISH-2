# WebWish QC2 – Group Management modify path (BDAR, user CR01, tested 30/12/2026)

**Result:** 12 new bugs (5 High, 5 Medium, 2 Low). M-01 to M-04 come from the first run; M-05 to M-12 are all in the **Modify Group Members** dialog. 6 bugs from the 28/12/2026 list were checked again: 5 still happen, 1 is fixed.

**Scope:** rate, availability, picked-up, sharer, day use, date extend, date decrease, block update. Second run: Modify Group Members (Shift Dates By, Make Arrival and Departure Dates As, Manual Rate, Room Type).

## Setup

- Login page `https://qc2.prologicfirst.in/Webwish_APP/login/VbVTQ%2BZtgWSQXorhA7ugdw%3D%3D`, user **CR01**, property **BDAR**, business date **26/11/2026**.
- Rate codes: **CBIF** (Cobone with Iftar) 462.53 and **CBSH** (Cobone with Suhur) 277.18 per night, on Classic Pool King (DMK) and Classic Pool Twin (DMT). WLKRO (0.00) for the Presidential Suite.
- New group values: Market Segment CORPORATE GROUPS, Business Source BRAND WEBSITE, Domicile India → **No-Block**.
- Availability was read from the services behind the eye/watch → Availability grid. The Presidential Suite result was also confirmed on the grid itself.
- Screenshots: `BDAR_GRP_CR01_2026-12-30_evidence/`, named by bug ID.

## New bugs

### M-01 (High) Shortening a sharer's stay counts the shared room twice
1. Create a group 08/12/2027 to 11/12/2027 with rate WLKRO. Block the **Presidential Suite**, 1 room (the hotel has only 1).
2. **+ Rooming List** → add guest C1ME1 for 08/12–11/12 → Save.
3. Open + Rooming List again → sharer icon on C1ME1 → add sharer C1MES for 08/12–11/12 → Save. Availability is 0 on all three nights: correct.
4. In the rooming list, change only the **sharer's** Departure to **09/12/2027** → Save → "Guest(s) reservation successfull."
- **Actual:** Picked Up becomes **0** on 09/12 and 10/12 although C1ME1 still has the room, and availability of the suite becomes **−1** on both nights. The detail service shows the room once under Group and once more under FIT.
- **Expected:** Picked Up stays 1 and availability stays 0. The room is still used by one guest.
- **Seen 4 times:** twice on DMK 12–15/01/2028 (one extra room lost per night), once on the suite, once with a sharer who **arrives later** (DMK 17–19/12/2027).
- **Not affected:** shortening the main guest while the sharer stays longer; cancelling the main guest (day-use group).
- **Impact:** rooms that are free are shown as sold. A second guest could not be picked up into the suite (refused, 7005), so no double sale was possible this way.
- **Workaround:** open + Rooming List and press Save again without changes. The numbers are recalculated correctly.

### M-02 (Medium) The first guest of a rooming list save gets a rounded rate
1. Group with rate CBIF (462.53), block DMK 3 rooms, 02/12/2027 to 05/12/2027.
2. + Rooming List → add C1MA1 and C1MA2, both at Manual Rate 462.53 → Save once.
3. Open each guest in Guest Management.
- **Actual:** C1MA1 has Agreed Rate **463.00** and room charges **1,389.00** for 3 nights. C1MA2 has 462.53.
- **Expected:** 462.53 and 1,387.59 for both.
- The same happened to the first guest of the other CBIF groups, and with CBSH the rate was stored as 277 instead of 277.18.

### M-03 (Medium) Keep Rate cannot be switched off, so a member's rate cannot be changed from the rooming list
1. Rooming list → pencil on a saved guest → switch **Keep Rate** off → Update → Save → "Guest(s) reservation successfull."
2. Open the pencil again, or read the member back.
- **Actual:** Keep Rate is on again. The request does send it as off. **Manual Rate** also stays locked with Keep Rate off.
- **Expected:** the choice is saved, or the switch is not offered.
- **Please confirm:** whether Manual Rate is locked because of CR01's user rights.

### M-04 (Low, seen once) Opening Group Management in several tabs at the same moment shows a raw SQL error
1. Same CR01 login in four tabs; open Group Management in all of them at the same time.
- **Actual:** in 3 tabs "Violation of PRIMARY KEY constraint 'pk_prm_user_activity_logs'. Cannot insert duplicate key…(500)". The screen works after OK.
- **Expected:** writing the activity log should never show an error to the user.

## New bugs in Modify Group Members (second run)

**Where:** Group Details → open the block → tick one or more guests → **Modify** in the bottom bar. All examples use rate CBIF (462.53) and a block of DMK 3 and DMT 2 rooms, with guests picked up in DMK.

### M-05 (High) After a room type change, the guest's charges stop following the rate and the dates
1. Guest C1SB1, 17/12–20/12/2027. Modify → Manual Rate **300.55** → Save. Charges are 901.65: correct.
2. Modify → Room Type **Classic Pool Twin** → Save.
3. Modify → Room Type Classic Pool King + Manual Rate **200** → Save. Charges stay 901.65 (expected 600.00).
4. Modify → Make Arrival and Departure Dates As **17/12–18/12/2027** → Save. Open the guest.
- **Actual:** the guest stays **1 night** but room charges are still **901.65**, which is 3 nights at 300.55.
- **Expected:** charges are recalculated after every change.
- **Same on 4 guests:** C1SA2, C1SC1 and C1SC2 have Agreed Rate 300.55 but charges of 1,387.59 to 1,389.00; C1SA1 was cut to 2 nights and is still charged for 3.
- **Comparison:** guests whose room type was never changed are recalculated correctly.

### M-06 (High) Shifting or changing dates deletes the guest's manual rate
1. Guest C1SA2 has Manual Rate **300.55**.
2. Modify → Make Arrival and Departure Dates As 02/12–05/12/2027 → Save → "Details created/updated successfully."
- **Actual:** Agreed Rate becomes **0.00** and the guest is charged the full price, **1,387.59** instead of 901.65. No message.
- **Expected:** the agreed rate stays 300.55.
- The rate is also deleted by Shift Dates By, by saving with Shift **0** and nothing else changed, and by a room type change answered **No** to "Do you want to modify the agreed rate?".
- Opening Modify and pressing Save without a change is therefore enough to lose the rate.

### M-07 (High) A room type change also takes a room on the departure night
1. Group 12/01–15/01/2028. Move guest C1SC1 to **Presidential Suite** (the hotel has 1) → Save.
- **Actual:** Block Summary shows the suite for 12/01 to **15/01**, and the availability grid shows 0 on 15/01, although nobody stays that night. The block panel does not show 15/01, so the user cannot see or remove it there.
- **Expected:** only 12, 13 and 14/01 are used.
- **Seen on every room type change of a guest who leaves on the group's departure date** (DMK, DMT and the suite). The extra room stays held after the guest is moved away again.
- **It also blocks valid changes:** C1SB1 (17/12–20/12/2027) could not be moved to the suite, "Availability Failed for date -> {0}. (866)". The suite was free on 17, 18 and 19/12; only the departure night, 20/12, was taken by another group.
- **Workaround:** extend the group by one day, delete the block line, then set the dates back.

### M-08 (High) Changing only one of two sharers counts the shared room twice
Main guest and sharer share one DMK room for the whole group stay.
1. Modify only the **main guest**: departure one day earlier → Save.
   - **Actual:** Picked Up is 0 on the last night and availability drops by one more room, although the sharer still has the room. The same happens on the first night when the main guest arrives one day later.
2. On another pair, Modify only the **main guest**: Room Type Classic Pool Twin → Save.
   - **Actual:** the sharer stays behind in Classic Pool King as a separate room, outside the block (Picked Up 0, one extra room on all 3 nights). No warning.
- **Expected:** the room is counted once, and the user is told that the guest shares a room.
- Same effect as M-01, but here the **main guest** triggers it too; in the rooming list the main guest could be shortened without a problem.

### M-09 (Medium) Room type cannot be changed for two guests at once, and sharers cannot be modified together
1. Clean group: DMK 3 with C1SH1 and C1SH2 (not sharing), DMT 2 free. Tick both → Modify → Room Type Classic Pool Twin → Save.
- **Actual:** "Group Block update Failed (7092)". Nothing changes. The same for a type that is not blocked yet. One guest at a time works.
2. Tick a main guest **and** the sharer → Make Arrival and Departure Dates As, one day shorter → Save.
- **Actual:** also 7092 (seen in two groups). So sharers can't be changed together, and changing them one by one gives M-08.
- **Expected:** all ticked guests are changed, or the message says why not. Date changes for two guests who don't share do work.

### M-10 (Medium) Expected Arrival and Expected Departure keep the old dates, and Stay Details can no longer be saved
1. Change a guest from 08/12–11/12 to 09/12–11/12/2027 with Modify.
2. Open the guest: Expected Arrival Date is still **08/12/2027**.
3. Stay Details pencil → Update without a change.
- **Actual:** "Expected Arrival Date can only be one day greater than Arrival Date (7043)". After an earlier departure: "Expected Departure Date can only be one day less than Departure (7044)".
- **Expected:** the expected dates move with the stay.

### M-11 (Medium) Minus sign and decimal point are dropped without a message
- **Shift Dates By -1** is sent as **1**, so dates move later instead of earlier. There is no way to shift a stay to earlier dates. **1.5** becomes 15.
- **Manual Rate -50** is saved as **50.00**.
- **Expected:** negative days are supported, or the entry is refused with a message.

### M-12 (Low) Make Arrival and Departure Dates As without dates gives a wrong message
- Leave the dates empty, or type dates outside the group stay (the field is cleared) → Save → "Group Block update Failed (7092)".
- **Expected:** "Please select the dates" or "Dates must be within the group stay".

## Bugs from 28/12/2026 checked again

| # | Status | Seen on 30/12/2026 |
|---|---|---|
| N-02 | Still open | Cutting group dates into a pick-up (departure earlier, or arrival later) → raw SQL "Transaction count after EXECUTE…(500)". Nothing is saved. A day-use group gives a proper refusal (7669) |
| G-03 | Still open | Member extended from 19/12 to 21/12, past the group departure: 2 hidden block nights, still held after the member was shortened back. Released by extending the group over them and shortening it again |
| G-16 | Still open | Day-use member, Departure typed one day later: the cell is cleared, Save → "One or more validation errors occurred." |
| G-23 | Still open | "Availability Failed for date -> {2028-02-03}. (866)" still shows the braces; generic 7092 |
| Sharer past the main guest's stay (742) | Still open | Refused correctly, but with the wrong text: "Additional Service Dates should be between Arrival and Departure Dates (742)" |
| G-27 | **Fixed** | A day-use group can now be created and changed with a single date |

## Passed

| Area | Checks | Result |
|---|---|---|
| Rate | Group rate CBIF → CBSH and back | Block rate plan, new members and the group's future postings follow the new rate |
| Rate | Member rate code CBIF → CBSH in the guest's stay details | Agreed Rate 277.18, room charges 831.54 |
| Block update | DMK 3 → 5; all nights at once; 200 rooms; below picked up | Exact; exact; refused 866; refused 7092 |
| Picked up | Add guests; extend or shorten a guest inside the block; move into a night with 0 rooms | Exact, availability unchanged; exact; refused 7005 |
| Date extend | Departure +2 nights; arrival −1 night | New nights start at 0 rooms, then exact after the block update |
| Date decrease | Departure −1 with free block rooms; both ends after the guest was shortened | Dropped nights released at once |
| Sharer | Add a sharer (overnight and day use); main guest leaves first; cancel the main guest | No extra room taken; room kept for the sharer |
| Day use | Block, block 3 → 5, pick-up, day use → 2 nights → day use with a guest picked up | Exact, only the days in the stay change |
| Modify: Shift Dates By | 2 days inside the group; past the group departure; two guests where one doesn't fit | Exact; refused 886; refused 886 and nobody is moved |
| Modify: Make Arrival and Departure Dates As | Later arrival, earlier departure, extend, day use, two guests together | Picked Up exact, availability unchanged |
| Modify: Manual Rate | 300.55 for two guests; 250 for one | Agreed Rate saved for the ticked guests only; charges follow for guests whose room type was not changed |
| Modify: Room Type | One guest to a blocked type; to a sold-out type; to a type without a price, answered Yes | Picked Up moves correctly on the stay nights; refused 866; refused 615 |
| Modify: cancelled guest | Tick a cancelled guest | No Modify button |

## Observations to confirm

- Changing the group rate code does not change members already picked up, and the user is not told.
- **Manual Rate** can be changed by CR01 in Modify, although it is locked in the rooming list pencil (M-03).
- Manual Rate accepts 0.00 (no room charge) and 999,999,999.00 without a warning.
- A guest can be moved to a type that has no price for the rate code when the question is answered No; answered Yes it is refused (615).
- After a guest is moved out of a type that Modify blocked by itself, that block stays (suite still held with 0 picked up).
- A block with Adult 2 still opens the rooming-list entry with 1 adult.

## Not tested in this run

Two different users, sharer rate split, changing the rate code per night in the block's Rate Plan, and in-house group members (including Modify for a checked-in guest).

## Test data

All cancelled: 201266271202 (C1MA), 201267271217 (C1MB), 201268280112 (C1MC), 201269280203 (C1MD), 201270271208 (C1ME). Availability is back to its starting values for 01–28/12/2027, 10–24/01/2028 and 01–14/02/2028.

Second run, all cancelled: 201272271202 (C1SA), 201273271217 (C1SB), 201274280112 (C1SC), 201275280203 (C1SD), 201276271220 (C1SE), 201277280208 (C1SF), 201278271208 (C1SG), 201279271223 (C1SH). Availability was compared again and is back to its starting values.
