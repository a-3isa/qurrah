# Automatic Mode Full Test Plan: two real ESP32 boards, one whole school day

> **For the executor (Sonnet 5.5):** use superpowers:executing-plans and run this in the main session, task by task. Don't start subagents. This is a **test run, not a build**: you change no product code. You record what the system really does.

**Goal:** prove that the platform works in **automatic mode** (smart bands and readers), from the radio to the parent's phone screen, over a whole school day in real time, with two real ESP32 boards in the chain.

**Run day:** Wednesday 16 December 2026 (a school day, `dayOfWeek` 3). **First bell T0 = 10:00 Cairo**, last bell 12:50.

```
strap board ──Bluetooth──► reader board ──Wi-Fi, MQTT──► EMQX (Docker) ──► API ──► dashboard + parent app
                     crowd.js (7 other readers, 34 other bands) ──┘
```

- **Strap board** = Layla Hassan's band, all day: `DC:0D:30:00:01:01`.
- **Reader board** = the school gate (`LIVE-GATE-A`) until 09:52, then Room 204 (`LIVE-R204`) until 12:20, then the gate again. It really changes serial and key over USB.
- **`crowd.js`** plays everyone else, through the same broker, with the same logins and messages as the firmware.

**Read first, in this order:**
1. This plan, completely.
2. `docs/SYSTEM.md` sections 2 to 9. Expected results come from here.
3. `docs/superpowers/plans/2026-12-05-manual-mode-full-test.md`, called **the base plan** below. Its **Evidence Rule** applies word for word, and Tasks 6 and 7 below reuse its check IDs.
4. `docs/test-runs/manual-2026-12-05/EVIDENCE.md`, "Rulings", and `FINDINGS.md`. They correct mistakes in the base plan.

---

## Global constraints

- **Evidence folder:** `docs/test-runs/auto-2026-12-16/` in the main checkout: `EVIDENCE.md`, `FINDINGS.md`, `logs/`, `shots/`, `tools/` (already there). Don't commit it unless Ahmed asks.
- **Code under test:** the worktree `D:\school-system\school-system-auto`, branch `test/auto-2026-12-16` = `main` (8e48f03) + PR #50 merged + one bench fix to the firmware build (8a73b63; see F-1 in this run's FINDINGS.md: without it the reader can't start). Dependencies are installed. Never push this branch. Never edit it, except for the mutation probes in Task 1, which you restore at once.
- **Databases:** never touch port 5432, and leave the `supabase_db_*` container alone. Use your own throwaway cluster on 55432. Never run `prisma migrate reset`, `DROP` or `TRUNCATE`.
- **Ports:** API 3010, dashboard 3011, parent app 3012, broker 1883.
- **Never read** `%USERPROFILE%\.school-bench\wifi.txt`. `board.py` reads it for you and hides it in the logs. Never print a reader's key in EVIDENCE.md.
- **Flashing:** only the two boards matched to ports in B-1, with Ahmed's permission. Never write to any other port.
- **Don't fake the clock.** Wait for real times. Wait with the Monitor tool or a background command, not a foreground `sleep`.
- **Stop only what you started.**
- **Writing scripts:** use the Write tool, not shell heredocs (they leave junk files on this machine). `last-run/lib.ts` holds the helpers from last time (`call`, `form`, `rec`, `sql`, `codeFor`). Copy it into your scratchpad and change `RUN` and `SCR` to today's folders.
- **Never change a test or the product to get a pass.** Record the failure and go on.

### Nobody is at the bench

Ahmed is away on the run day. **Never wait for an answer:** decide, write the decision in EVIDENCE.md under "Rulings" with what it costs if wrong, and go on. Everything that needs hands happens the evening before (**Task 2, done on 15 December with Ahmed present**) or after he is back.

| Check | With nobody there |
|---|---|
| HW-1, HW-2 | `!reset` (a hardware reset over USB) replaces pulling the plug. Record it as a reset, **not** as a power cut |
| HW-3 | The console's `off` and `on` replace the BOOT button |
| HW-6, and real power cuts | DEFERRED until Ahmed is back. List them at the top of the final report with the exact steps |

**If a board stops answering:** `!reset` it, then restart its bridge, then flash it again, once each. If it is still dead, `crowd.js` takes over its part (move Layla's steps, or the reader's `off` and `shadow` ranges, into `crowd.json`). Mark the board checks BLOCKED from that minute and finish the day. If neither board works at 09:20, run the whole day this way and say so in the first line of the report.

---

## Review focus

These came from reading the code against this day. Each could hurt a real school. **They are suspicions, not results:** write down what happens, whichever way it goes.

1. **A child the gate has seen is reported as "didn't come to school".** `sendAbsenceNotices` looks only at lesson marks, not at the gate. SYSTEM §5 promises the message only for a child "not accounted for". → **A-NOTICE-2** (imp11, imp06)
2. **A reader that dies late in a lesson and comes back just after the bell makes the whole class absent.** The evaluator checks the reader's *latest* report 2 minutes after the bell, so it looks alive although the lesson's last 15 minutes are missing. SYSTEM §6 says such a lesson can't be decided by bands. → **A-OFF-2** (5/1, period 3)
3. **Readings saved during a broker outage are lost when it ends.** The reader may reconnect and send its backlog before the API has subscribed again. SYSTEM §9: "keeps up to 1,500 readings and sends them later". → **HW-5**
4. **A parent is told twice that the child has arrived.** The gate and the follow-up alert each send "… has arrived at school". SYSTEM §5: each message is sent once. → **A-ALERT-2** (Youssef, Ziad)
5. **Internal words reach the screen.** The API's follow-up texts say "Gateway …" and "strap battery". CLAUDE.md forbids "strap", "gateway" and "RSSI" on screen. → **A-WORDS-1**

---

## The school

The base plan's "Live Test School", **with last run's corrections already applied**, and automatic attendance on.

- **Staff, subjects, students, parents, passwords:** as in the base plan, Task 5, plus Rulings 7 and 9 (Ms. Rasha Fouad is added; 30 imported students). 38 students in all.
- **Student codes decide the bands**, so enrol the named students in this order: 0001 Layla, 0002 Omar, 0003 Youssef, 0004 Mariam, 0005 Ziad, 0006 Adam, 0007 Nour, 0008 Hana Extra (the forced 7th in 4/1).

| Student | Band |
|---|---|
| Named, code `2026-00NN` | `DC:0D:30:00:01:NN` |
| Imported `impKK` | `DC:0D:30:00:02:KK`, in the Excel **Strap** column |
| **imp17** | none, on purpose |

**Periods:** 10:00–10:25, 10:25–10:50, *break*, 11:00–11:25, 11:25–11:50, *break*, 12:00–12:25, 12:25–12:50. **Absence message time: 10:40.** Detection rules: the defaults (70 %, 10 min, −70 / −85 dBm, 10 min, 5 min, 20 %).

**Wednesday's timetable:**

| Class (room) | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| 4/1 (204) | Math, Hana | English, Karim | *Science, Hana* | Arabic, Mona | Math, Hana | Arabic, Mona |
| 4/2 (205) | English, Karim | Math, Hana | Arabic, Mona | *Science, Hana* | Arabic, Mona | Math, Hana |
| 5/1 (301) | Arabic, Mona | Math, Sherif | English, Karim | Math, Sherif | *Science, Tarek* | English, Karim |
| 5/2 (302) | Math, Sherif | Arabic, Mona | Math, Sherif | English, Karim | English, Karim | *Science, nobody* |
| Prep 1/1 (401) | *Science, Tarek* | Arabic, Rasha | English, Tarek | Arabic, Rasha | Math, Sherif | Math, Sherif |
| Prep 1/2 (402) | Math, Rasha | *Science, Tarek* | Arabic, Rasha | English, Tarek | Arabic, Rasha | English, Tarek |

*Science* is in the Science lab, which has **no reader**. There is one such lesson in every period, and it must be marked by hand.

- F-6 from last time: a lesson with no teacher can't be added by hand. For 5/2 Science, assign Sherif, add the lesson, then unassign him.
- The trip and the "Monday" lessons of the base plan move to **Thursday 17 December**.

**Readers:** `LIVE-GATE-A` "Main gate" and `LIVE-GATE-B` "Side gate" (gates); `LIVE-R204`, `LIVE-R205`, `LIVE-R301`, `LIVE-R302`, `LIVE-R401`, `LIVE-R402` (rooms).

---

## The day script

`make-day.js` writes all of this. Don't type it by hand. Copy this table into EVIDENCE.md **before 09:40**.

| Who | What the bands do | Expected |
|---|---|---|
| **Layla** (real board) | Gate 09:45. Room 204 all of P1. P2: first heard 10:37. P4 whole. P5 until 12:20, then the gate, then silent from 12:23 | P1 PRESENT, P2 **LATE**, P4 PRESENT, P5 PRESENT, P6 ABSENT; **left early** told at about 12:33 |
| Omar (5/2) | Not heard all day | ABSENT; 10:40 question; excuse flow of the base plan → all EXCUSED |
| Adam (5/1) | Not heard; excuse accepted before 10:00 | EXCUSED, no question |
| Youssef (4/1) | Side gate 10:56 | P1, P2 ABSENT; question; Heba answers **No** → urgent alert, closes by itself after 10:56; P4–P6 PRESENT |
| Ziad (4/2) | Side gate 10:57 | P1, P2 ABSENT; question; no answer → alert at 10:55, closes after 10:57; P3 PRESENT |
| imp05 (4/2) | Not heard all day | ABSENT, question, no-answer alert |
| Nour (Prep 1/2) | Gate 10:05, Room 402 from 10:12 | P1 **LATE**; Sami told at 10:10–10:12 that she hasn't joined Math |
| imp06 (4/2) | Leaves Room 205 at 10:12 | P1 ABSENT, "Left lesson early", **48%**; P2 PRESENT |
| imp11 (5/1) | Through the gate, not in P1 | P1 ABSENT, "Missed a lesson", parent told at about 10:10; P2 PRESENT |
| imp13 (5/1) | P2: own room −60, next room −75 | PRESENT in 5/1 |
| imp14 (5/1) | P2: next room −58, own room −78 | ABSENT, "Missed a lesson" |
| Mariam (Prep 1/1) | At school, not heard in P4 | Rania told at 11:35; Rasha marks her Present at 11:38; Rania told again |
| imp16 (5/2) | Battery 15 % | one low-battery item |
| imp17 (5/2) | No band | "No smart band"; no automatic record |
| 5/1, P3 | Room 301's reader silent 11:10–11:26 | Review focus 2 |
| 5/2, P3 and P4 | Room 302's reader silent 11:05–11:58 | both lessons left for a manual mark |
| Prep 1/2, P5–P6 | Class away (exam elsewhere), entered before 12:00 | ON_TRIP, nobody absent |
| `DC:0D:30:00:09:99` | Heard at the gate, not registered | ignored, no row |
| Everyone else | Gate 09:40–09:48, own room every period | PRESENT everywhere except the lab |

**Expected automatic records for one check:** P1 = every banded student of the five classes not in the lab. Compute the number in SQL before 10:27.

---

## Task 0: Set up (08:00)

- [ ] **ENV-1 Baseline.** In the worktree: `git log --oneline -1` (expected `8a73b63`), `git status --short` (expected empty), `node --version`, `flutter --version`, `pio --version`. Paste them.
- [ ] **ENV-2 Cluster** on 55432, in your scratchpad, **UTF-8** (without `-E UTF8` Windows refuses Arabic):
  ```
  initdb -D <scratchpad>/pgtest -U school -A trust -E UTF8 --locale=C
  ```
  Start it with `Start-Process pg_ctl` (the base plan says how). Create `school_test`, `school_shadow`, `school_live`. Expected: `show server_encoding` → `UTF8`.
- [ ] **ENV-3 Broker.** Copy `dev/mqtt/compose.yml` and `dev/mqtt/emqx.conf` from the worktree to `<scratchpad>/mqtt/`. In the copies, change `host.docker.internal:3000` to `:3010` (two places) and the compose `name:` to `school-mqtt-bench`. `docker compose -f <copy> up -d`.
- [ ] **ENV-4 API** on `school_live`. Migrate and seed the owner as in the base plan, Task 3. Then start it in the background from `apps/api`, output to `logs/api.log`:
  ```
  DATABASE_URL=postgresql://school@127.0.0.1:55432/school_live  PORT=3010  JWT_SECRET=<48 characters>
  MQTT_URL=mqtt://localhost:1883  MQTT_USERNAME=api  MQTT_PASSWORD=dev-api-password  MQTT_HOOK_SECRET=dev-hook-secret
  npx ts-node --transpile-only src/main.ts
  ```
  Expected: `[MQTT] Connected to mqtt://localhost:1883`. A few `Not authorized` lines before it are normal.
- [ ] **ENV-5 Screens.** Dashboard on 3011, parent app on 3012 (base plan, Task 3). Screenshot each sign-in page.
- [ ] **ENV-6 The computer's address.** `ipconfig`, the **Wi-Fi** adapter. It was 192.168.1.10 on 15 December; use today's. Not the VMware, WSL or WARP ones.

## Task 1: Unit and integration tests (start at 08:05, in the background)

Run these while you build the school. Run them **in the worktree**, with the commands of the base plan, Tasks 1 and 2.

- [ ] **U-API, U-WEB, U-APP, U-SKIP.** Expected: nothing failed, nothing skipped. Last run had 88 API, 42 dashboard and 84 app tests; PR #54 and PR #50 added more, so **fewer than that is a FAIL**.
- [ ] **U-FW-1 Reader logic.** Windows has no C compiler, so `pio test -e native` fails here. Build once with it to fetch Unity, then run in WSL:
  ```
  wsl -d Ubuntu -- bash -lc "cd /mnt/d/school-system/school-system-auto/firmware/gateway && g++ -std=gnu++17 -x c++ -I lib/sightings -I .pio/libdeps/native/Unity/src test/test_sightings/test_main.cpp .pio/libdeps/native/Unity/src/unity.c -o /tmp/sight && /tmp/sight"
  ```
  Expected: `17 Tests 0 Failures 0 Ignored`.
- [ ] **U-PROBE-A Do the band tests check output?** In `apps/api/src/devices/rules.ts`, change the loudest-reader comparison `s.rssi > best.rssi` to `<`, and run `rules.spec.ts`. Expected: it fails. Paste the line, then `git restore` the file.
- [ ] **I-E2E-1** All e2e specs against `school_test`, `--testTimeout=60000`. Expected: all pass, 0 skipped. Paste the test titles of `automatic`, `lesson-live`, `locations`.
- [ ] **I-MIG-1, I-TSC-1, I-BUILD-1** as in the base plan.

## Task 2: The boards (the evening before, with Ahmed present)

On the run morning, read EVIDENCE.md for the port mapping and the results of B-1 to B-4 and B-W. **Whatever isn't marked PASS there still has to be done first thing.** If Wi-Fi fails, the firmware prints nothing: rebuild with `PLATFORMIO_BUILD_FLAGS="-D CORE_DEBUG_LEVEL=4"` to see the reason (15 = wrong password), then go back to the normal build. A strap that logs `Brownout detector was triggered` lacks power: park it (`esptool --after no_reset chip_id`) so it doesn't fill the log. Don't repeat them if they passed. **COM numbers change when a board is replugged** (both USB chips report the same serial number). Match each port by the chip address every time: `esptool.py --port COMx read_mac`. READER is `a8:42:e3:a9:a1:40`. Then restart the bridges (B-3).

- [ ] **B-1 Which is which.** List the ports before, after the first board and after the second (`pio device list`). Each new port is the board just plugged in. Expected: two new **USB** ports (CP210x, CH340 or CH9102). The Bluetooth ports COM3 to COM6 are never ours. Write the mapping in EVIDENCE.md.
- [ ] **B-2 Flash.** Both were built on 15 December, so this takes about a minute each.
  ```
  pio run -d firmware/gateway -e esp32dev-plain -t upload --upload-port <reader port>       (in the worktree)
  pio run -d docs/test-runs/auto-2026-12-16/tools/strap-pio -t upload --upload-port <strap port>   (in the main checkout)
  ```
  Expected: `Hash of data verified.` for each. Paste it and the chip line.
- [ ] **B-3 Bridges.** In `tools/`, in the background: `python board.py <reader port> gateway` and `python board.py <strap port> strap`. You type to a board by appending a line to `logs/cmd-gateway.txt` or `logs/cmd-strap.txt`. A bridge holds its port, so send `!quit` before flashing again.
- [ ] **B-4 The strap is Layla's band.** Send `mac DC:0D:30:00:01:01`, `battery 85`, `save`, `show`. Then `!reset`, and `show` again. Expected: the same address and battery after the reset.

- [ ] **B-W Wi-Fi and the firewall, the evening before.** With a temporary reader on a bench database, do B-5 and B-6 once. Expected: `MQTT connected`, and one stored reading. This is the last chance to fix the Wi-Fi file, the firewall rule, WARP or a driver with a person there.

Continue at B-5 once the readers exist (Task 3).

### If the strap board still doesn't work

State at 01:02 on 16 December: it restarts with `Brownout detector was triggered` each time its radio starts, so B-4 and B-6 haven't passed. On the run morning, look at its log for 30 seconds. If it still restarts, or isn't there, don't spend the morning on it. Use this path:

- **Day script:** `NO_STRAP=1 node make-day.js …` instead of `node make-day.js …`. The simulator then plays Layla's band at the same times, under the real reader's name. The reader board stays real all day: Wi-Fi, broker, moving rooms, restarts and outages.
- **Mark NOT RUN, with the reason "no working strap board":** B-4, B-6, B-7, HW-2, HW-3, HW-6. Don't claim that a real band was heard over Bluetooth.
- **Still run, but label "simulated band":** A-LIVE, A-P1, A-P2, A-LEFT-1, A-VISITS-1, and A-BATT-1 (the 18 % is already in the script, 11:18 to 11:21).
- **HW-5 (broker outage):** the board's reconnection times still count. The check for a reading in every minute is NOT RUN: the simulator doesn't keep readings while the broker is down, as the board does.
- **B-9:** there is no strap to switch off.

If the strap data runs through the USB-TTL adapter (only TX, RX and GND), `!reset` does nothing: skip HW-2, and expect its COM number to differ from a normal USB connection. The adapter's chip is an old PL2303HXA. In a new USB port, Windows gives it a driver that refuses it, so leave it in the port where it worked.

## Task 3: Owner and school (08:20 to 09:20)

Build it through the API, reusing `tools/last-run/t5a.ts` to `t5d.ts` and `grid.js` (Ruling 6). Read each script before running it: the day, periods, grid, students and features change. Record the base plan's checks **L-OWN-1 to 5, L-SET-1 to 16**, with these differences:

- [ ] **L-OWN-5** Switch **automatic attendance ON**. Expected: `"School"."attendanceMode"` = `AUTOMATIC`, and "Smart band readers" and "Where students are" appear in the admin menu.
- [ ] **L-SET-13** The Excel template **has** a Strap column. Put the 30 bands in it, except imp17's. Add two bad rows to the first upload: the address `DC:0D:30:ZZ`, and one band used twice. Expected: both listed with their row numbers, nothing saved.
- [ ] **A-DEV-1 Register 8 readers** as the owner. Expected: each shows its activation code and a key, once. Save the keys in `<scratchpad>/readers.json` (`{"LIVE-GATE-A": "…", …}`).
- [ ] **A-DEV-2 Claim them in the dashboard** as Samia: two by hand in the browser, the rest through the API. Expected refusals, with their texts: a wrong code; a room reader with no room; a code already used by another school (make a small second school for it).
- [ ] **A-DEV-3 Bands.** Register the 8 named students' bands. Expected refusals: the same address twice; a second band for Layla; a non-address. Then unassign one, see it as "Spare", and give it back.
- [ ] **A-DEV-4 Detection rules.** The page shows the defaults. A share of 1.5 is refused. Change one value, read it back, and **restore the default**.
- [ ] **A-DEV-5 New key.** Give `LIVE-GATE-B` a new key. Expected: the old one is refused (`simulate-gateway.ts --mqtt` prints `Broker refused`), the new one works. Update `readers.json`.
- [ ] **A-DEV-6 Who can.** Hana and Nada: changing a reader, a band or a rule → 403. Parents → 403.

## Task 4: The boards join the school (09:20 to 09:38)

- [ ] **B-5 Configure the reader** through `cmd-gateway.txt`: `!wifi`, `set serial LIVE-GATE-A`, `set secret <key>`, `set mqttHost <ENV-6 address>`, `set mqttPort 1883`, `set mqttTls off`, `save`, `show`, `reboot`. Expected in the serial log: `Wi-Fi connected, IP …`, then `MQTT connected`. Expected in the dashboard: "Main gate" reporting, firmware `1.0.0`.
  - `Wi-Fi connected` but `MQTT connection failed`: the firewall rule is missing, the address is wrong, or WARP is on. Compare with B-W, which worked the evening before. Don't change the firewall yourself.
  - No `Wi-Fi connected`: the network isn't 2.4 GHz, or the file is wrong.
- [ ] **B-6 One reading, followed all the way.** Strap `on`. For one 5-second window, paste: the serial log, the `"Sighting"` row (gateway, band, rssi, seenAt) and `"Strap".battery`. Expected: the same band, 85 %, `seenAt` within 10 s of the clock.
- [ ] **B-7 Not ours.** Strap `mac C0:11:22:33:44:55` for 30 s. Expected: no new rows, and the heartbeat continues. Then `set minRssi -10` on the reader, strap back to its own address, 30 s. Expected: no rows. Reset `minRssi` to `-95`.
- [ ] **B-8 Wrong key.** `set secret wrong`, `save`, `reboot`. Expected: `MQTT connection failed, next try in N s`, with N growing (2, 4, 8… at a random point in the upper half), and nothing stored. Put the right key back.
- [ ] **B-9 Clean start.** `GatePresence` for today must be empty before 09:40. If the tests above made a row for Layla, delete **that one row** on `school_live` and write the SQL in EVIDENCE.md. Then send the strap `off`: it is on air whenever it starts, and she must not arrive before 09:45.
- [ ] **Start the day.**
  ```
  node make-day.js <scratchpad>/readers.json 10:00 <scratchpad>      (no strap board: put NO_STRAP=1 in front, see Task 2)
  python timed.py <scratchpad>/board-day.txt          (background, output to logs/timed.log)
  node crowd.js <scratchpad>/crowd.json               (background, output to logs/crowd.log)
  ```
  Expected: `34 simulated bands, 18 board commands; last bell 12:50:00`, and `crowd.log` shows 8 readers loaded and connected (the two the board plays stay quiet while it plays them).
  - `crowd.json` and `board-day.txt` hold keys: keep them in the scratchpad.
  - **Running late?** Choose a later T0 in steps of 15 minutes, up to 13:00. Change the periods and the absence time to match, and run `make-day.js` again. Every time in this plan then moves by the same amount.

**Parents join** (base plan Task 6, L-PAR-1 to 8, `last-run/t6.ts`) any time between 08:50 and 09:38, with this difference:
- [ ] **A-CONSENT-1** Dina signs up in the app. Expected: the **tracking consent** comes before anything else, and `"User"."consentAt"` is set only after she agrees. Amr signs up but **doesn't** agree yet.

---

## Task 5: The live day (09:40 to 12:55)

Every check needs the **screen or message**, plus the **row** behind it.

**Arrivals**
- [ ] **A-GATE-1 Layla, real board, 09:45.** Expected: one `GatePresence` row at 09:45; Dina and Amr one message each: "Layla has arrived at school / Layla came in through Main gate at 09:45." Paste the serial lines, the row and the app screen.
- [ ] **A-GATE-2 Everyone.** At 09:55, expected: **31** arrivals (30 simulated + Layla; the other 7 are Omar, Adam, imp05, imp17, Youssef, Ziad and Nour). Today's "arrived" count, the SQL count and "Where students are" must agree.
- [ ] **A-GATE-3** Nothing stored for `…:09:99`.
- [ ] **HW-4 The reader moves (09:52).** Expected: the serial log shows the reboot; "Room 204" reports firmware `1.0.0`. The time from `reboot` to `MQTT connected`: paste it.

**Period 1**
- [ ] **A-LIVE-1 Hana's screen at 10:03**, without a reload. Expected: "Live from the smart bands…", Layla "In class", Youssef "Band not detected today" and listed first. Let it refresh twice.
- [ ] **A-LIVE-2 Where students are**, 10:05. Expected: Layla in Room 204. Dina's app shows Room 204 with the time; **Amr's doesn't** (no consent). Then Amr agrees, and his does.
- [ ] **A-MISS-1 At 10:10–10:12.** Expected: "hasn't joined…" for exactly **Nour** and **imp11**, once each. None for Youssef, Omar, Ziad or Adam (never came through the gate).
- [ ] **A-LAB-1** Tarek marks Prep 1/1's Science by hand. Saving without a reason → refused (paste it); with one → saved.
- [ ] **A-P1 Decided at 10:27–10:28.** Expected: the day script's P1 column, `source` AUTOMATIC; Layla about 1,500 seconds; imp06's item says 48%; the lab lesson "… has no gateway. Mark … manually."; no record for imp17. Nobody is decided before 10:27.

**Period 2**
- [ ] **A-P2 Layla late, real board.** At about 10:35 Dina is told she hasn't joined English. Heard again at 10:37. At 10:52: **LATE**, `firstSeenAt` 10:37. Also imp13 PRESENT and imp14 ABSENT.
- [ ] **A-NOTICE-1 At 10:40–10:42.** Expected question for exactly **Youssef, Omar, Ziad, imp05**; not Adam or Nour; counts the same 3 minutes later.
- [ ] **A-NOTICE-2** Did imp11 or imp06 get one too? They came through the gate. Expected: **no**. Paste the rows and the text (review focus 1).
- [ ] **A-ALERT-1** Heba answers No → urgent banner and item at once. Ziad and imp05: an alert at 10:55–10:57.
- [ ] **L-ABS-4, L-ABS-7** Omar's excuse, sent, rejected, sent again, accepted (base plan).

**Break and period 3 (4/1 is in the lab, so the boards are free)**
- [ ] **A-ALERT-2 At 10:56–10:59.** Youssef's and Ziad's alerts close by themselves. Expected: **one** arrival message to Heba and one to Rania. Paste all of them (review focus 4).
- [ ] **HW-1 Reader silent, then reset, 11:00 to 11:08.** At 11:00 send `set mqttHost 192.0.2.1` (an address that never answers), `save`, `reboot`. Expected: "Room 204" offline item at 11:05–11:07. At 11:08 put the right address back, `save`, `!reset`. Expected: Wi-Fi and MQTT return **with nothing more typed**, as `LIVE-R204`. Paste the seconds from reset to `MQTT connected`.
- [ ] **HW-2 Strap reset, 11:12** (`!reset`). Expected: it comes back by itself with Layla's address and 85 %.
- [ ] **HW-3 Strap off and on, 11:16** (console, 10 seconds apart). Expected: `Off air.`, `On air.`, and the rows stop and start with it.
- [ ] **A-BATT-1** Strap `battery 18` at 11:18, then `battery 85` at 11:21. Expected: one low-battery item for Layla (18 %), one for imp16 (15 %), and none added later.
- [ ] **A-OFF-1 5/2 Math (Room 302 dead).** At 11:12 Sherif's screen says the reader is offline and everyone starts Present. He marks Omar Absent and saves. Expected at 11:27: the offline item; no automatic records.
- [ ] **A-OFF-2 5/1 English (Room 301 silent 11:10–11:26), read at 11:28.** Expected: the school is asked to mark it by hand, and nobody is called absent because the reader was off. Paste all six records, the items and any messages to parents (review focus 2). Then Karim corrects the register.
- [ ] **A-MAP-1** At 11:20, "Where students are": who is under "needs a look"? Expected: exactly those not heard for 10 minutes. Paste the list. 4/1 in the lab will be on it: write down how that looks to a school.

**Period 4**
- [ ] **HW-5 Broker outage inside a lesson.** `docker compose -f <copy> stop emqx` at 11:32:00, `start` at 11:35:00. Expected in the serial log: `Publish failed, keeping reports for later`, growing waits, then `MQTT connected`. Expected in SQL: Layla has readings in **every minute** 11:32, 11:33 and 11:34, with their real times. Paste the count per minute, and the times the board and the API reconnected (review focus 3).
- [ ] **A-FORGOT-1 Mariam.** Rania told at 11:35–11:37; Rasha marks her Present at 11:38; Rania told "is now in Arabic in Room 401. … Please disregard the earlier message."; the item closes. With Rania's app in Arabic, **paste the feminine wording**, which last run never saw.

**Break**
- [ ] **A-RESTART-1 The API is down when a lesson must be decided.** Stop the API at 11:51:00 and start it at 11:54:30. Expected: within 2 minutes of starting, P4 is decided **once**; the board and the crowd report again with nothing typed; no message is sent twice. Layla P4 PRESENT. 5/2 P4 left for a manual mark.

**Periods 5 and 6**
- [ ] **L-ATT-8** Prep 1/2 away for P5–P6, entered at 11:56. Expected: ON_TRIP, and no "missing" messages about them.
- [ ] **A-LEFT-1 Layla leaves, real board.** The reader becomes the gate at 12:20, and the strap goes silent at 12:23. Expected at 12:33–12:35: "Layla left school early / Layla left through the school gate at 12:2x…" to Dina and Amr, and one to each admin. P5 PRESENT. P6 ABSENT, with no "missed a lesson" message.
- [ ] **A-MANUAL-1 A person's mark wins.** During P5, Mona marks imp07 Absent with a reason, although the band is in the room. Expected after 12:27: still ABSENT, MANUAL.
- [ ] **A-DAY-1 12:52 to 12:56.** Everyone goes out through the gate after the last bell. Expected: no "left early" for anyone. Each of the 36 lessons, compared with the day script: paste the grid of class × period × status × source from SQL, and Today's counts beside it.
- [ ] **A-VISITS-1** Layla's page, "Today's movements". Expected: gate, 204, 204, 204, gate, with times that match the serial log.

**The walk**
- [ ] **HW-6 Real signal. DEFERRED: needs Ahmed.** For the desk only, record the same figures now, from Layla's readings of the day. The rest, when he is back: Set the reader to `minRssi -100`. The strap runs on a power bank, 2 minutes at each place: **1 m; 5 m; the doorway; the next room with the door closed**. Then 1 minute at 1 m, held tightly in the hand. Record the median, the lowest and the number of readings a minute from `"Sighting"`. Compare with −70 (gate) and −85 (room). This is a measurement, not a pass or fail: **say whether the next room would count as inside the room.** It speaks for this board only, not for the real FSC-BP107D.

## Task 6: Everything else (from 08:50, in gaps, and after 13:15)

Run the base plan's **Task 8** (messaging, behaviour, academics, activities) and the **L-SEC, L-AR, L-LOOK, L-AUD** checks of Task 9, reusing `last-run/t8*.ts`. **Skip L-NOSTRAP**, except L-NOSTRAP-6 on a second school without bands: its Devices requests are refused, and a reader it owns stores nothing.

Differences and additions:
- [ ] **L-SEC-4** Restrict Heba **after 11:30**. Also expected: no band messages about Youssef, and his location isn't shown to her.
- [ ] **A-SEC-1** Through the broker, `LIVE-R205` publishes to `gw/LIVE-R204/sightings` (`simulate-gateway.ts --mqtt … --topic`). Expected: nothing stored.
- [ ] **A-WORDS-1** Read the visible text of Today, Attendance register, Follow-ups, Where students are, Smart band readers, a student page and School settings, in both languages. Expected: no "strap", "gateway" or "RSSI" (review focus 5).
- [ ] **What last run missed:** the child chosen staying chosen between tabs; the live chat and "Seen"; the exam timetable print page; "Copy phone numbers"; Nada's refused screens; the colours in a student's absence history.

**Were last run's faults really fixed?** One check each, with output:

| ID | Finding | Check |
|---|---|---|
| R-1 | F-18 | Close a 13:30–15:00 trip today for 4/1. Layla's six records are unchanged |
| R-2 | F-15, F-16, F-17 | The Activity log has "Who", plain words for every action, and "Marked a class away" |
| R-3 | F-11 | Saturday's register is read-only and says why |
| R-4 | F-9 | 849.9 / 1000 never reads "85 · Very good" |
| R-5 | F-19, F-20 | The report card counts days from the first attendance; the Arabic card shows the Arabic year group |
| R-6 | F-10 | Club sessions start on the day the child joined |
| R-7 | F-12, F-14, F-21 | English text in the Arabic app keeps its full stop at its end; the app returns to sign-in when the session ends elsewhere; «اتصلوا», «اشتراككم» |

- [ ] **B-10 The school build refuses an open connection.** After 13:15: flash `-e esp32dev` on the reader, `set mqttTls off`. Expected: "This build always uses TLS…", and it never connects to port 1883.

## Task 7: Close out

- [ ] Stop `crowd.js`, `timed.py`, the bridges (`!quit`), the API, the dashboard, the app, the bench broker (`docker compose … down`) and the cluster. Keep the cluster's folder.
- [ ] Clear the Wi-Fi from the reader: `set ssid`, `set pass`, `set secret`, each with nothing after it, then `save`. `show` confirms it. Tell Ahmed he can delete `wifi.txt`.
- [ ] Search the evidence folder for reader keys and tokens before you finish. Expected: none.
- [ ] `git status --short` in the worktree: empty. In the main checkout: nothing new except the evidence folder.
- [ ] `EVIDENCE.md`: the totals, and a **planned against actual** table for every timed event.
- [ ] `FINDINGS.md`: every FAIL and BLOCKED, with steps, expected, actual and severity (base plan scale).
- [ ] `TEST-RECORD.md`: the same shape as last run's, for a reader who wasn't there. It has a section **"What the real boards proved, and what they didn't"**: not proved here are TLS to a real broker, Wi-Fi loss, many real bands at once, range in a real school, and the battery life of the real band.
- [ ] Tell Ahmed in chat: the totals, the five review-focus answers, each important finding with its ID, and the folder. No claim without a check ID.

## If time runs short

Keep this order: Tasks 0, 2, 3, 4, 5, the R-checks, Task 1, then Task 6. Say plainly what wasn't run.
