# Test record: automatic attendance (smart bands), full run

This is the record of a full test of the platform as a school with smart bands would use it: unit tests, integration tests and one school day run in real time on Wednesday 16 December 2026. It is written to be read on its own. The raw evidence is in `EVIDENCE.md`, the faults in `FINDINGS.md`, each scripted observation (Cairo time, check ID, output) in `logs/live.jsonl`, and screenshots in `shots/`.

**Read this first:** only **one real reader board** was used, and **no real band**. Every band, and every other reader, was simulated.

## Still to do by hand (DEFERRED)

**HW-6, range of a real band.** Needs a working band board.
1. Set the reader's `minRssi` to -100 so that nothing is filtered out.
2. Power the band from a power bank.
3. Stand it for 2 minutes each at 1 m, at 5 m, in the doorway, and in the next room with the door closed. Then hold it tightly in the hand at 1 m for 1 minute.
4. For each position, take from the reader's "Sighting" lines the median signal, the lowest signal and the readings per minute.
5. Compare with the gate threshold (-70) and the room threshold (-85).

**Real power cuts.**
1. During a lesson, pull the reader's power for 2 minutes and restore it.
2. Pull it again for 7 minutes.
3. Note how long it takes to reconnect, whether a "Room isn't reporting" item appears, and what the lesson's register says.

## At a glance

| Phase | When (Cairo) | Result |
|---|---|---|
| Hardware preparation | Tue 15 Dec 19:10 to Wed 01:02 | Reader working after one firmware fix (F-1). Band board never stayed up |
| Unit and integration tests | Wed 16 Dec, morning | all passed |
| Live school day | Wed 16 Dec, 09:17 to 13:05 | see the totals below |

Totals for the run day, counted by table row in `EVIDENCE.md` (one row can cover several check IDs): **72 PASS, 7 FAIL, 2 NOT RUN, 0 BLOCKED.** Further checks not run are listed below.

**Findings: 25** (1 blocker, 2 critical, 5 major, 17 minor).

### The faults that matter most

| ID | Severity | In one line |
|---|---|---|
| F-1 | blocker | The reader firmware on the main branch restarts for ever on a real ESP32. Fixed only on the test branch |
| F-10 | critical | Both admins got "URGENT: … isn't at school" for two children who were at school, one already marked present |
| F-14 | critical | A room reader silent for most of a lesson, back before the bell: five children who were in the room were recorded absent, with no request to mark by hand |
| F-9 | major | Parents are asked why their child didn't come, although the gate saw the child arrive. This causes F-10 |
| F-18 | major | The parent app keeps asking "didn't come to school today?" after the child has arrived |
| F-19 | major | Today says "Present 0" when a class is marked away for later periods |
| F-8 | major | Arabic "missed a lesson" text garbles class names with a space, such as Prep 1/2 |
| F-23 | major | Arabic follow-ups show the "mark by hand" items in English |

## The five questions this run set out to answer

1. **Is a child who came through the gate, but isn't in a lesson, treated as not at school?** Yes (F-9, F-10).
2. **If a room reader is silent for most of a lesson and returns before the bell, are children called absent?** Yes (F-14).
3. **After a broker outage, do the stored readings still count the children present?** **Not answered.** The reader reconnected 30 seconds after the broker returned, but with no real band it had nothing stored to send.
4. **Does a late arrival after an urgent alert send one message or two?** Two, 15 seconds apart (F-11).
5. **Do the words "strap" or "gateway" reach the screen, and is everything translated?** They reach the English screens (F-5), and some Arabic follow-ups are untranslated (F-23).

## What the real boards proved, and what they didn't

**Proved, with one real reader (ESP32):**
- It joins Wi-Fi and the broker, and the school sees it online (B-5).
- A wrong key is refused and nothing is stored (B-8).
- It reconnects after a restart in about 6 seconds (HW-4), after being pointed at a dead address (HW-1), and after a 3-minute broker outage (HW-5).
- When silent, the school is told the room isn't reporting (HW-1).
- It can be given a new room or gate identity during the day.
- The school build refuses to run without TLS (B-10).

**Not proved:**
- **A real band being heard.** The band board lost power as soon as its radio started (B-4), so B-4, B-6, B-7, HW-2 and HW-3 were not run.
- TLS to a real broker. The day ran on a plain bench broker.
- Wi-Fi loss.
- Many real bands at once.
- Range in a real school, and the signal thresholds.
- The battery life of the real band.
- That no readings are lost across an outage (question 3).

**Seen but not explained:** the real reader dropped and rejoined the broker several times with no fault of ours (10:06 to 10:56, again 11:10). Neither the firmware nor the broker logged a reason. Worth watching before a school relies on it.

## How the run was set up

- **Code under test:** commit `8a73b63`, branch `test/auto-2026-12-16`, in a separate folder. It carries the F-1 fix. No product code or test was changed for the run.
- **Machine:** Windows 11, Node v25.2.1, Flutter 3.44.4, PlatformIO 6.2.0.
- **Database:** a throwaway PostgreSQL cluster on port 55432. The real databases were not touched.
- **Running parts:** API on 3010, staff dashboard on 3011, parent app (web) on 3012 and 3013, bench MQTT broker on 1883. Sign-in codes were read from the API log.
- **The day:** first bell 10:00, six 25-minute periods, absence question 10:40. The run started 75 minutes late and the timetable moved to suit.
- **The school:** 6 classes, the same test school shape as the manual-register run, with smart bands on. Layla's band was "heard" by the real reader's room through a simulator; other rooms used simulated readers.
- **How people were played:** each with their own account. Much was done through the API by timed scripts; key screens were checked in Chrome. Where an answer was sent through the API, the app's button was not pressed.

## Unit and integration tests

| Suite | Result |
|---|---|
| API unit tests | 13 suites, 91 tests passed |
| Dashboard unit tests | 6 files, 45 tests passed |
| Parent app | analyze clean, 87 tests passed |
| Firmware logic tests | 17 passed, 0 failed |
| API end-to-end | 24 suites, 345 tests passed, 0 skipped |
| Migrations, type checks, dashboard build | no difference; clean; built |
| Mutation probe (reader choice rule reversed) | 1 test failed, as it should |

## The live day

| Area | What worked | What didn't |
|---|---|---|
| Arrivals and live view | 31 arrivals by the gate, one message per parent; live register and child's location | A child in a room with no reader shows as "left" (F-6) |
| Automatic registers | Periods decided on time; late, left-early and weak-signal cases as expected; a manual mark is never overwritten; 30 lessons with records matched the script | F-14 |
| Absence questions and alerts | Sent on time; alerts close when the child arrives | F-9, F-10, F-11, F-12 |
| Faults | Reader offline, broker outage and API restart recovered; no duplicate messages after the restart | F-14 |
| Privacy and access | A restricted parent got nothing; teachers, parents and the social worker were refused what isn't theirs; a reader can't publish as another | F-20 (display only) |
| Messaging, behaviour, academics, activities | Passed, mostly through the API | |
| Arabic and look | Right-to-left layout, tokens, report card | F-8, F-23, F-24 |

## What was not tested

- **No working band board:** B-4, B-6, B-7, HW-2, HW-3. HW-6 is deferred (above).
- **L-PAR-1,** the app screen for an unregistered email.
- **The owner console's Arabic «اشتراككم».**
- **HW-5's count of readings per minute:** the simulator keeps none.
- **L-NOSTRAP-1 to 5:** manual-register checks, covered by the 8 December run. L-NOSTRAP-6 was run.
- **Screens checked only through the API:** the trip headcount's "1 of N" wording, and the admin's "not in your subscription" screen.
- **Real email, WhatsApp, phone push notifications and printing on paper.**

## Left as it is on the machine

- The reader is on the school firmware with no Wi-Fi name, password or key. It still has the test serial and broker address.
- The test programs are stopped. Docker Desktop, started for the broker, is still running. The database cluster's folder is kept in a temporary folder.
- The file with the Wi-Fi password (`wifi.txt`, in the `.school-bench` folder of your user folder) is no longer needed and can be deleted.
