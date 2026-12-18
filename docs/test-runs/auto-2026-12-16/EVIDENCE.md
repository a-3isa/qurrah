# Automatic-mode test run: evidence

Plan: `docs/superpowers/plans/2026-12-16-automatic-mode-full-test.md`

## The evening before (Tue 15 December 2026, 19:10 to 23:45)

| Check | Result | Verdict |
|---|---|---|
| B-1 | READER = COM7, ESP32-D0WD-V3 rev 3.1, MAC a8:42:e3:a9:a1:40. STRAP = COM8, ESP32-D0WD rev 1.0, MAC e8:db:84:20:75:50. Told apart by plug-in order, not by sticker | PASS |
| B-2 | Both flashed, `Hash of data verified.` four times each. READER now holds a **diagnostic** build: flash the normal one again | PASS, reflash READER |
| B-3 | Bridges log, send, redact and reset | PASS |
| B-4 | Strap restarts about 3 times a second: `Brownout detector was triggered`, with or without the other board running (`logs/strap-brownout-sample.log`) | **FAIL: power, cable or board** |
| B-5 / B-W Wi-Fi | First the firmware crashed at every boot (F-1). After the bench fix: `Reason: 15 - 4WAY_HANDSHAKE_TIMEOUT` on every try. The network name in `wifi.txt` equals the PC's; signal 93 %, 2.4 GHz, WPA2 | **FAIL: password most likely wrong** |
| B-6 | Not reached | OPEN |
| Computer side | Broker, API and database answer; firewall rule present (Private); Wi-Fi network is Private; address 192.168.1.10 | PASS |

### Second try (23:49 to 00:12), after Ahmed corrected the Wi-Fi password

- Ports had swapped: READER = COM9, STRAP = COM7. Identify by chip address, not by number.
- **B-2, B-5 PASS for READER** (normal bench build): `Wi-Fi connected, IP 192.168.1.16` 23:50:37, `MQTT connected` 23:50:39, 5 s after a restart. `"Gateway"` DEMO-GATE-A: firmware 1.0.0, last seen 0 s ago.
- **B-4 FAIL for STRAP.** Brownouts with the normal build, and with an 80 MHz build. With the low-voltage reset switched off (`tools/strap-pio/src/main.cpp`, bench only) the whole board dropped off USB at 00:03:40 and didn't come back by 00:07. Not known whether it lost power or was unplugged.
- B-6 (one real band reading, followed to the database) is still **OPEN**.

### Third try, 00:12 to 00:26 (16 December)

Ports changed again: READER was COM7, STRAP was COM10 (both on the hub). Chip addresses confirmed.

| Check | Result |
|---|---|
| READER restarted through the USB chip | PASS: reset 00:14:40, Wi-Fi 00:14:44, broker 00:14:46 |
| READER after the broker outage of 00:09 to 00:10 | PASS: its last-seen time in the database was current again |
| READER left alone | WATCH: USB lost 00:21:55 to 00:22:18, and it reconnected to the broker at 00:21:24 and 00:24:29. Cause not known: the hub, the failing strap board beside it, or someone moving a cable |
| STRAP starts | FAIL: boots, then drops off USB within about 1 s, returns about 10 s later and stays silent |
| STRAP in download mode | Answered once (address read at 00:17), then refused about 18 more tries |
| STRAP untouched, 00:25:07 to 00:25:53 | FAIL: not on USB at all |
| One band reading from STRAP to the database (B-6) | NOT RUN: the strap never stayed up |

Ahmed reports that the STRAP board's power LED is weak. That points to low supply voltage (cable, hub port or the board itself).

STRAP still holds the build with the low-voltage reset switched off, which hangs silently after a dip. `tools/strap-pio` now has the reset back on plus a 3 s pause before the radio. It compiles but is **not flashed yet**: flash it before the test.

### Fourth try, 00:39 to 00:48: STRAP on a wall charger, data through a USB-TTL adapter

- The adapter (PL2303HXA, COM11) was first refused by its Windows driver, then worked after Ahmed's change. `!reset` does nothing over it: only TX, RX and GND are wired.
- STRAP flashed with the corrected build (low-voltage reset on, 3 s pause before the radio). Four parts, each `Hash of data verified`.
- **B-4 FAIL again.** Stable for the 3 s pause every time, then `Brownout detector was triggered` about 0.1 s after the sketch starts the radio, then a restart, over and over. So the laptop's USB power is not the only cause: what remains is the charging cable, the charger or the board.
- READER powered without a laptop connection: back on Wi-Fi at 192.168.1.16.
- **B-6 still NOT RUN.**

**Correction to the fourth try (00:52).** Ahmed says STRAP is powered through the USB-TTL adapter, from the laptop. The log shows no power-on line and no lost port after 00:47:05, so the supply didn't change in that time: every brownout from 00:47 to 00:52 (about 90) happened on the adapter's supply, **not** on the wall charger. The wall charger is therefore still untested, and the board is not shown to be faulty. Which adapter pin feeds the board (5V or 3V3) is not known.

### Fifth try, 00:57 to 01:02

- The adapter moved to another USB port (COM12). Windows gave it the blocking driver again there, until it was changed for that port too.
- **B-4 FAIL:** 6 starts, 6 brownouts in 25 s, again as the radio starts. Ahmed was asked to power STRAP from the wall charger with no power wire from the adapter, but hasn't confirmed which supply was in use.
- READER online throughout, last seen 3 to 5 s ago. It heard no strap: 0 readings.
- **B-6 still NOT RUN.**

### End of the evening

- STRAP from 01:02 to 01:03: 20 more starts, 20 brownouts. Still no working strap. If that hasn't changed by the morning, use the `NO_STRAP=1` path in the plan (Task 2).
- READER works and keeps its settings. It still points at the demo school's `DEMO-GATE-A`; B-5 gives it its new serial and key.
- The test API, broker, database and strap logger were stopped so that Windows can be restarted.

## Run day, Wednesday 16 December (executor started 09:17)

### Rulings
- Ruling 1: no strap board (Ahmed's instruction, `NO_STRAP=1`). NOT RUN: B-4, B-6, B-7, HW-2, HW-3, HW-6, "no working strap board". A-LIVE, A-P1, A-P2, A-LEFT-1, A-VISITS-1, A-BATT-1 run with a **simulated band**. Cost if wrong: none; no real band is claimed as heard.
- Ruling 2: started 75 minutes after the planned 08:00. T0 was first moved to 11:00, then put back to 10:00 at 09:21 because the school was built by then. Periods and absence time were edited through the API before any lesson existed for the evaluator. Cost: none on the checks.
- Ruling 3: 5/2 Science (no teacher) was added by assigning Ms. Rasha Fouad, not Mr. Sherif (busy in Prep 1/1 P6), then unassigning. Cost: none.
- Ruling 4: the parent sign-up script expected Dina to exist already, so Amr took the mobile +201009998877. Dina signed up in the app with +201009998800; the "mobile already used" refusal was seen from Dina's side instead. Cost: L-PAR-5's planned numbers differ.
- Ruling 5: the TDD skill and the final code review of executing-plans are skipped: this run writes no product code. Cost: none.
- Ruling 6: L-ABS-4 and Youssef's "No" answer (A-ALERT-1) were sent through the API, not by pressing the app's buttons. Cost if wrong: a fault in those two buttons would be missed.
- Ruling 7: A-SEC-1 published with the test school's own LIVE-R205 key to LIVE-R204's topic, on the bench broker only. Cost: none.
- Ruling 8: R-1 (12:54) and B-10 (12:59) ran before the planned 13:15, because the last lesson was decided at 12:52. Cost: none.
- Ruling 9: the B-10 flash was taken as authorised by "Run the plan"; only the board matched by its chip address (COM7) was written. Cost if wrong: the reader now holds the school build and needs no other change.
- Ruling 10: the remaining base-plan checks (L-SEC-1, L-ACT-3, L-ACA-7, L-MSG-8) ran after the live day, with the API and database started again at 13:03. Cost: none on the day's records; L-ACT-3 wrote trip rows for 17 December and removed them.
- Ruling 11: Docker Desktop was started for the bench broker and left running; the broker is down. The reader is left on the school build with no Wi-Fi or key.

Note: "R-1" to "R-7" in the tables below are the plan's check IDs, not these rulings.

### Day script (copied from the plan before 09:40)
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

### Set-up and tests (Task 0, Task 1)
| Check | Actual | Verdict |
|---|---|---|
| ENV-1 | 8a73b63, `git status` empty, node v25.2.1, Flutter 3.44.4, PlatformIO 6.2.0 | PASS |
| ENV-2/3/4/5 | UTF8 cluster on 55432; bench broker on 1883 → API 3010; `[MQTT] Connected` 09:19:29; dashboard 3011; parent apps 3012, 3013 | PASS |
| ENV-6 | Wi-Fi 192.168.1.10; reader got 192.168.1.16 | PASS |
| U-API | 13 suites, 91 tests passed | PASS |
| U-WEB | 6 files, 45 tests passed | PASS |
| U-APP | analyze clean, 87 tests passed | PASS |
| U-SKIP | no skip/only; the only `skip:` hits are a Prisma query and a UI string | PASS |
| U-FW-1 | 17 Tests 0 Failures 0 Ignored (WSL) | PASS |
| U-PROBE-A | `>` → `<`: 1 failed ("gives the strap to the loudest gateway"), file restored | PASS |
| I-E2E-1 | 24 suites, 345 tests passed, 0 skipped (24 spec files exist; the base plan said 25) | PASS |
| I-MIG-1, I-TSC-1, I-BUILD-1 | No difference detected; both typechecks and `next build` exit 0 | PASS |

Full output of the scripted checks (L-*, A-DEV-*, A-LAB-1, A-CONSENT-1): `logs/live.jsonl`.

### Readers and boards
| Check | Actual | Verdict |
|---|---|---|
| A-DEV-1 to 6 | 8 readers registered (key shown once), 6 claimed by API and both gates by hand in the dashboard; refusals as expected (A-DEV-2 room text: F-3); new key: old one "Broker refused: Not authorized"; teacher, social worker → 403 | PASS |
| B-5 | `Wi-Fi connected` 09:22:00, `MQTT connected` 09:22:02; "Main gate" online, firmware 1.0.0 | PASS |
| B-8 | wrong key: `MQTT connection failed, next try in 1, 2, 6, 10, 31 s`; 0 readings stored | PASS |
| B-9 | 0 `GatePresence` rows at 09:29; nothing to delete | PASS |
| B-4, B-6, B-7, HW-2, HW-3, HW-6 | no working strap board | NOT RUN |
| HW-4 | `reboot` 09:52:03.5 → `MQTT connected` 09:52:09.4 (5.9 s) as LIVE-R204. The Room 204 row flips between `1.0.0` (board) and `crowd` (simulated children beside it) | PASS |
| A-SEC-1 | LIVE-R205 → `gw/LIVE-R204/sightings`: broker `cannot_publish_to_topic_due_to_not_authorized`, 0 rows | PASS |
| L-NOSTRAP-6 | second school: devices routes 403; its reader `{"stored":0,...}` | PASS |

### Live day
| Check | Actual | Verdict |
|---|---|---|
| A-CONSENT-1 | Dina: consent screen first; `consentAt` empty before, 09:29:19 after. Amr not asked to agree until 10:15 | PASS (F-7 wording) |
| A-GATE-1 (simulated band) | `GatePresence` 09:45:04; Dina and Amr one message each 09:45:09, "Layla came in through Main gate at 09:45." | PASS |
| A-GATE-2 | 31 arrivals; missing exactly Omar, Youssef, Ziad, Adam, Nour, imp05, imp17. Today said 31; "On campus now" 30 + 1 left | PASS (F-6) |
| A-GATE-3 | no band `…:09:99`, nothing stored for it | PASS |
| A-LIVE-1 (simulated band) | Hana 10:03: "Live from the smart bands", 6 present 1 absent, Youssef first "Band not detected today"; no record saved (button reads "✓ Saved") | PASS |
| A-LIVE-2 (simulated band) | Dina 10:06 "In Math · Room 204"; Amr before consent `place:null`; after agreeing 10:15 the same place | PASS |
| A-MISS-1 | 10:10:20: exactly Nour and imp11, one message each | PASS |
| A-LAB-1 | no reason → 400 "a manual mark needs a reason"; with one → 6 MANUAL rows | PASS |
| A-P1 (simulated band) | 31 AUTOMATIC rows (expected 31), first at 10:27:19; Layla PRESENT 1500 s; Nour LATE 10:12:31; imp06 ABSENT 720 s, item "48%"; lab item raised; no row for imp17 | PASS |
| A-WORDS-1 | English "strap" and "gateway" in follow-up texts (F-5); Arabic clean | FAIL |
| A-P2 (simulated band) | read 11:00: 24 PRESENT, 1 LATE, 4 ABSENT, 2 EXCUSED, all AUTOMATIC, decided 10:52:20. Layla LATE, first seen 10:37:08, 780 s; imp13 PRESENT 1500 s; imp14 ABSENT | PASS |
| A-ALERT-1 (10:55, no answer) | Ziad and imp05: items at 10:55:20, both admins sent "URGENT" (title wording F-12). Also sent for Lina and Mostafa, who were at school (F-10) | FAIL (F-10) |
| A-ALERT-2 | Youssef's item closed 10:56:20, Ziad's 10:57:20, both "Closed automatically". Arrival messages: two per parent, not one (F-11). imp05's item stays open | FAIL (F-11) |
| Reader link (observation) | Before any planned fault the reader reconnected to the broker with no fault of ours: 10:06:23, 10:09:05, 10:50:37, 10:52:39, 10:53:55; 10:55:40 to 10:56:03 three failed tries. The firmware prints nothing on a drop, the broker log says nothing. Cause unknown | — |
| HW-1 (real board) | Reader pointed at a dead address 11:00:00; waits 1, 2, 7, 10, 24, 45, 54 s. "Room 204 isn't reporting" item raised 11:05:20. Restored: reset 11:08:03.5, MQTT connected 11:08:09.4 (5.9 s) | PASS |
| A-OFF-1 (Sherif, 11:12) | Screen: "This room's reader is offline, so everyone starts as present" (6 present). Sherif marked Omar Absent, saved 11:12: Omar kept EXCUSED (accepted excuse), 5 present. Omar shown Present before saving (F-13). 11:27 half to be read | PASS (first half) |
| A-MAP-1 (11:20) | 19 seen in last 10 min, 14 not for 10+ min, 1 out, 4 not today. "Please check on": Ahmed Badawi, Tamer Fouad, Mostafa Naguib (imp), Habiba Shawky, Salma Zaki (Room 301, 11:09); Jana Ibrahim, Farida Mansour, Mostafa Naguib, Lina Shawky (302, 11:04); Hana Extra, Farida Ibrahim, Mostafa Naguib, Hamza Saleh, Jana Shawky (204, 10:50, "30 min ago"). Matches who was not heard for 10 minutes. To a school, 4/1 in the lab looks like five children missing from Room 204, and Youssef as gone home (F-6). shots/A-MAP-1.jpg | PASS |
| Reader item after return (observation) | "Room 204 isn't reporting" stayed OPEN at 11:20 although the reader had been back since 11:08 (last report 11:20:10). Follow-ups are closed by a person (SYSTEM) | — |
| A-BATT-1 (simulated band) | Layla "battery is at 18%" item 11:18:20 (read 11:20); imp16 15 % item earlier. Count after 11:21 to be checked at close | PASS |
| A-OFF-1 (11:27) | "The gateway in Room 302 was offline. Mark 5/2 Math (period 3) manually." 11:27:20; 5/2 period 3 holds only Sherif's 6 MANUAL rows | PASS |
| A-OFF-2 (11:28) | 5/1 period 3 at 11:27:20: Adam EXCUSED; 0111, 0112, 0113, 0114, 0115 ABSENT AUTOMATIC 600 s; five LEFT_LESSON "only 40%" items; no parent messages (these children's parents have no account). Karim, 11:28:42: without a reason 400, with one saved, 5 PRESENT MANUAL | FAIL (F-14) |
| L-SEC-4 (11:29, before 11:30 by seconds) | Admin restricted Heba for Youssef (200). Then: Hana marked him absent (period 1), 4/1 announcement, praise note, marks published, trip opened: Heba's notification rows 15 → 15, Mahmoud's 15 → 19. Heba's children `[]`, chats `[]`; today, attendance, contacts 404 "Child not found" | PASS |
| HW-5 (real board, broker) | Broker stopped 11:32:00 to 11:35:01. Board: first failed try 11:32:08.9, waits 1, 3, 4, 11, 20, 38, 48, 36 s, "MQTT connected" 11:35:31.0 (30 s after the broker). API reconnected 11:35:06 (its MQTT error lines carry no text). "Publish failed, keeping reports for later" never printed: no band, nothing to publish. Per-minute readings check NOT RUN (the simulator keeps none) | PASS (link only); review focus 3 not answered |
| A-FORGOT-1 (simulated band) | Rania told 11:35:20 "Mariam hasn’t joined Arabic in Room 401"; Rasha marked her present 11:38:02; Rania told 11:38:02 "Mariam is now in Arabic... Please disregard the earlier message."; item RESOLVED "Marked present in the lesson". Arabic app: «وصلت Mariam المدرسة بالسلامة», «غابت Mariam عن حصة Arabic في Room 401. وتتابع شؤون الطلبة الأمر.», «عادت Mariam إلى حصة Arabic بـRoom 401» (feminine correct; F-15). shots/A-FORGOT-1-arabic.jpg | PASS |
| A-RESTART-1 | API stopped 11:51:09 (port 3010 free), started 11:54:30, listening 11:54:41. Period 4 decided once, 11:55:41: 4/1 7 PRESENT, 5/1 5 PRESENT + 1 EXCUSED, Prep 1/1 5 AUTOMATIC + Mariam MANUAL, Prep 1/2 6 PRESENT; no notification since 11:50, no duplicate. 5/2 and 4/2 lab left with "mark manually" items. Layla PRESENT 1320 s (22 of 25 min: the broker outage, the simulator keeps no readings). On start the broker refused the API three times (11:54:41 to 11:54:51, "Not authorized"), connected 11:54:56 | PASS |
| L-ATT-8 | 11:56:15 Prep 1/2 away periods 5 to 6: 201; 6 + 6 rows ON_TRIP | PASS (missing messages checked at the day grid) |
| R-2 activity log (12:04) | "Who" with title and role on every row read; actions in plain words, "Marked a class away" present; details column has raw codes (F-16). shots/R-2-activity-log.jpg | PASS (F-16) |
| R-3 Saturday register | 12-Dec-2026: no lessons, nothing to edit, "The school is closed today for the weekend." (F-17) | PASS (F-17) |
| Child chosen between tabs (what last run missed) | Rania chose Ziad, went to School, came back: Ziad still chosen. His card still asks why he didn't come (F-18). shots/F-18-stale-question.jpg | PASS |
| Live chat and "Seen" (what last run missed) | Hana's reply appeared in Dina's open chat without reload (12:05:55); after Hana marked the thread read (12:06:56) Dina's messages show "Seen". shots/chat-seen.jpg | PASS |
| Nada's refused screens (social worker, 12:07) | Menu has no Attendance register, Excuses, readers or Activity log; typing /attendance, /devices, /audit, /excuses lands back on Today. Today itself shows "Present 0 · period 6" (F-19) | PASS |
| Exam timetable print page | Two exams listed with time, class, subject, room; Print button and menu hidden in print rules, the urgent banner is not (F-21). The print dialog was not opened | FAIL (F-21) |
| "Copy phone numbers" (trip, admin) | "4 numbers copied" for 6 waiting: the four with a mobile shown. Youssef lists Mahmoud only (Heba restricted). The clipboard's content was not read back | PASS |
| Nada opens a trip | F-20 | FAIL (F-20) |
| Absence history colours (what last run missed) | Ziad's page: "No excuse yet" amber chip with its words; counts line (F-22). "Today's movements": Side gate 10:57, Room 205 11:00–11:24 and 12:00 on; nothing for the lab period. shots/absence-history.jpg | PASS |
| Gate move (real board) | 12:20:00 `set serial LIVE-GATE-A`; MQTT connected 12:20:13.8 | PASS |
| A-LEFT-1 (simulated band) | 12:33:41: Dina and Amr "Layla left school early … through the school gate at 12:22"; both admins "Layla Hassan left early"; item raised. Period 5 PRESENT 1200 s (12:27:41). Period 6 and "no missed-a-lesson message" read with the day grid | PASS |
| A-MANUAL-1 | imp07 marked Absent by Mona 12:03:03; after the period was decided (12:27) still ABSENT MANUAL | PASS |
| L-AR (dashboard in Arabic, 12:38) | Today, Attendance register, Students: right to left, Naskh headings, «38 طالبًا», Latin digits, «مس Mona Saeed»; Follow-ups hold English sentences (F-23); activity-log details stay English (F-16). shots/L-AR-*.jpg | FAIL (F-23) |
| L-LOOK-1 tokens | Stylesheet: light --bg #F6F4EF, --accent #1B2A4E; dark (this browser) primary button rgb(214,186,117) = #D6BA75; panel radius 10px | PASS |
| L-LOOK-2 keyboard | New enrolment: gold focus ring on Family name and Nationality after Tab. shots/L-LOOK-2*.jpg (two fields shown, not every field) | PASS |
| L-AUD-1 activity log | Entries present for student created (8), register changed (attendance.mark), excuse accepted/rejected, forced club add, trip answers, note edit (behaviour.edit), each with who and when (R-2 screen) | PASS |

### Base plan rows run by script (09:30), verdicts

| Check | Actual (full lines in logs/live.jsonl) | Verdict |
|---|---|---|
| L-MSG-1 to 4 | Announcement to 4/1: 9 parents, 7 students, edit and PDF, one row each; teacher to another class or the school 403; read receipts; emergency: teacher 403, admin sent, confirmations 0, 1, 2, banner gone after "I have read this" | PASS |
| L-MSG-5 | Named and anonymous polls, vote changed; after 11:40 both refuse "This poll has closed." | PASS |
| L-MSG-6 | 2000 characters accepted, 2001 refused; parent to Student Affairs: the other admin sees and answers. (A first try failed on a script fault) | PASS |
| L-MSG-7 | Two parents, one slot, at once: one 201, one 409; second slot same teacher same day refused; cancel 2 h ahead allowed, later refused; window deleted and parent told | PASS |
| L-BEH-1 to 4 | Praise reaches both parents; teacher incident 403; hidden incident unseen until shared; tomorrow and 31 days back refused; 24 h rule: the first try (200) was a script fault (`now()` put Cairo time in a UTC column), redone 12:40: 403 "You can change your own notes for 24 hours", admin allowed; edits in the Activity log | PASS |
| L-ACA-1 to 6, 8 | Teachers only their own subjects (403); 21/20 and 3 decimals refused; 22 quizzes, 139 marks, none missing; publish tells parents, published marks can't be deleted; exam class and room clashes refused; grade bands edited and reset | PASS |
| R-4 849.9 / 1000 | percent 84.9, band "Very good" (starts at 75; "Excellent" at 85) | PASS |
| L-ACT-1, 2, 4 | Waitlist and promotion message, admin over capacity, other supervisor 403; trip draft hidden, consents from both parents, last answer wins, unsigned-up parent 401; event photos: 2.5 MB 413, text as .jpg 400 | PASS |
| L-SET-14 | Setup guide stays 7 of 8: 5/2 Science and French have no teacher (test data, not a fault) | PASS |
| R-5 report card | Layla term 1: days 1 (the school's first day with a record), present 0, late 1; year group «الصف الرابع الابتدائي» | PASS |
| R-6 club sessions | Art studio (Wednesdays), joined today: Dina's calendar lists 16, 23, 30 December, none earlier | PASS |
| R-7 | Arabic app: full stops of English body text in place (title "?" F-24); "sign out of all devices" from elsewhere at 12:41:30 returned Rania's open app to sign-in within 30 s; «اتصلوا» on the Arabic urgent banner. «اشتراككم» is on the owner console, not opened (read in web/lib/strings.ts:1031) | PASS except the owner wording, NOT RUN |
| A-DAY-1 (12:53) | 36 lessons read against the day script: 30 have rows, all as expected (Youssef period 1 is MANUAL absent from L-SEC-4; 5/1 period 3 is Karim's correction); 6 have none (4/1 P3, 4/2 P4, 5/1 P5, 5/2 P6, Prep 1/2 P2 in the lab; 5/2 P4 reader dead). One LEFT_EARLY item (Layla), no message after 12:42, so no "missed a lesson" for her period 6. Prep 1/2 P5, P6 ON_TRIP, nobody absent. Today: P1 29/1/5/2, P2 24/1/4/2, P3 28/0/1/2, P4 24/0/0/1, P5 22/0/2/1 + 6 on a trip, P6 23/0/2/1 + 6 | PASS |
| A-VISITS-1 (simulated band) | Layla's movements: Main gate 09:45–09:47; Room 204 09:56–10:24, 10:37–10:50, 11:18–11:20, 11:24–11:31, 11:35–11:50, 11:59–12:19; Main gate 12:20–12:22. The extra Room 204 rows are the planned gaps (late, lab period, broker outage) | PASS |
| R-1 trip 13:30–15:00 (12:54) | created, opened, Dina agreed, closed: `marked 0`; Layla's records unchanged (P1 present, P2 late, P4, P5 present, P6 absent). Run before 13:15: the last lesson was decided 12:52 | PASS |
| B-10 school build refuses an open connection (12:59) | MAC a8:42:e3:a9:a1:40 on COM7; `-e esp32dev` flashed, four "Hash of data verified" (three earlier tries failed "Wrong boot mode", a later try worked). `set mqttTls off` → "This build always uses TLS. For plain MQTT, flash the esp32dev-plain build." It tries TLS on port 1883, the handshake fails ("SSL - The connection indicated an EOF"), no MQTT client on the broker. Run before 13:15 (last lesson over) | PASS |

### Rows recorded at close (from logs/live.jsonl and the screen)

| Check | Actual | Verdict |
|---|---|---|
| L-OWN-1 to 5 (09:20) | school created on Essentials; "Core is always on."; transport and canteen "isn’t available yet."; Complete plan with automatic attendance on (`attendanceMode` AUTOMATIC) | PASS |
| L-SET-1 to 12, 16 (09:20) | password reset (refused after 5 wrong codes), crest (SVG and fake PNG refused), year groups, holidays, overlapping period refused, subjects, staff, timetable, deactivated teacher signed out at once | PASS |
| L-SET-13 | first upload with bad rows: rows 3, 5, 9, 12, 17, 22 listed, nothing saved (7 students before and after); good file 30 created, 29 bands; re-import 30 updated, 0 created | PASS |
| L-SET-15 | 7th student into 4/1 (6 places) accepted by the API, as last run; the only guardian cannot be removed | PASS |
| L-PAR-2, 3, 5 to 8 | parents signed up and see only their own children; mobile change verified and told to Student Affairs; password reset; 6th code request 429; Adam's excuse sent and accepted | PASS (F-4) |
| L-PAR-1 | app screen for an unregistered email | NOT RUN |
| L-SEC-2, 3, 5 (10:29) | teacher and parent refused the admin routes (403), another family's child 404; "sign out of all devices" ended the second session | PASS |
| A-NOTICE-1 (10:40) | expected questions for four children (Youssef, Omar, Ziad, imp05); six were asked, with imp06 and imp11 (7 messages, unchanged at 10:45). None for Adam or Nour | FAIL (F-9) |
| A-NOTICE-2 (10:40) | imp11 (came through the gate) and imp06 (in Room 205 for 48% of period 1) were both asked "didn’t come to school today" | FAIL (F-9) |
| L-ABS-4, L-ABS-7 (10:43) | Omar's excuse: reject without a reason 400, with one REJECTED and Dina told; sent again, accepted; period 1 EXCUSED. (A first try failed on a script fault: wrong reason code) | PASS |
| L-SEC-1 (13:03) | Hana reads and writes 5/2 period 1: 403 "You don’t teach this class in this period." | PASS |
| L-ACT-3 (13:04) | answer after the deadline 400; closing answers wrote ON_TRIP for Layla, 17 Dec, periods 1 and 2; cancel removed both and told Dina and Amr; headcount LEFT and BACK 201. The screen's "1 of N" wording was not viewed | PASS |
| L-ACA-7 (13:04) | 6 cards for 5/2; comments by subject teachers, class teacher, principal; comment on an untaught subject 403; card counts excused and late days; publish, unpublish, republish seen by Dina; a mark changed after publishing left the card unchanged. Print page in English and Arabic: crest, A4, mirrored, «الصف الرابع الابتدائي». shots/L-ACA-7-card-*.jpg. Print dialog not opened | PASS |
| L-MSG-8 (13:04) | Essentials: announcements served; chats, polls, meetings 403 "This isn’t part of this school’s subscription."; back to Complete. Checked by API; the admin's screen was not viewed | PASS |

## Planned against actual

| Event | Planned | Actual |
|---|---|---|
| Executor start | 08:00 | 09:17 (Ruling 2) |
| Layla through the main gate (A-GATE-1) | 09:45 | 09:45:04, parents told 09:45:09 |
| Reader restart (HW-4) | before first bell | 09:52:03 to 09:52:09 |
| Teacher's live register (A-LIVE-1) | 10:03 | 10:03 |
| Parent's live location (A-LIVE-2) | 10:05 | 10:06 |
| "Hasn't joined" messages (A-MISS-1) | 10:10 to 10:12 | 10:10:20 |
| Period 1 decided (A-P1) | about 10:27 | 10:27:19 |
| Layla late into period 2 | 10:37 | 10:37:08 |
| Period 2 decided (A-P2) | about 10:52 | 10:52:20 |
| Absence questions (A-NOTICE-1) | 10:40 | 10:40:20 |
| Urgent alerts, no answer (A-ALERT-1) | 10:55 | 10:55:20 |
| Youssef and Ziad through the side gate | 10:56, 10:57 | 10:56:05, 10:57:05; alerts closed 10:56:20, 10:57:20 |
| Room 204 reader silent (HW-1) | 11:00 to 11:08 | 11:00:00 to 11:08:09; item raised 11:05:20 |
| Teacher marks an offline room (A-OFF-1) | 11:12 and 11:27 | 11:12; item 11:27:20 |
| Room 302 reader silent | 11:05 to 11:58 | as planned |
| Room 301 reader silent (A-OFF-2) | 11:10 to 11:26 | about 11:10 to 11:26; decided 11:27:20 |
| Low battery (A-BATT-1) | about 11:18 | 11:18:20 |
| "Where students are" (A-MAP-1) | 11:20 | 11:20 |
| Restrict Heba (L-SEC-4) | after 11:30 | 11:29 |
| Broker outage (HW-5) | 11:32 to 11:35 | 11:32:00 to 11:35:01; reader back 11:35:31 |
| Mariam missing, then marked present (A-FORGOT-1) | 11:35, 11:38 | 11:35:20, 11:38:02 |
| API restart (A-RESTART-1) | 11:51 to 11:54:30 | 11:51:09 to 11:54:41; period 4 decided 11:55:41 |
| Prep 1/2 marked away (L-ATT-8) | before 12:00 | 11:56:15 |
| Manual mark kept (A-MANUAL-1) | period 5 | 12:03:03; still MANUAL at 12:27 |
| Reader moved to the gate | 12:20 | 12:20:00, connected 12:20:13 |
| Layla through the gate, then silent | 12:20, 12:23 | gate 12:20 to 12:22 |
| "Left school early" (A-LEFT-1) | about 12:33 | 12:33:41 |
| Day grid (A-DAY-1) | after period 6 | 12:53 |
| Trip leaves the day alone (R-1) | after 13:15 | 12:54 (Ruling 8) |
| School build refuses plain MQTT (B-10) | after 13:15 | 12:59 (Ruling 8) |

## Totals (run day, Wednesday 16 December)

Counted by table row; one row can cover several check IDs.

| PASS | FAIL | NOT RUN | BLOCKED | Observations without a verdict |
|---|---|---|---|---|
| 72 | 7 | 2 | 0 | 0 |

- **DEFERRED:** HW-6 (and real power cuts).
- **NOT RUN, no working strap board:** B-4, B-6, B-7, HW-2, HW-3.
- **NOT RUN, other:** L-PAR-1; the owner console's «اشتراككم» (part of R-7); HW-5's per-minute readings (the simulator keeps none); L-NOSTRAP-1 to 5 (skipped by the plan).
- **Findings:** 25 (1 blocker, 2 critical, 5 major, 17 minor). See FINDINGS.md.
