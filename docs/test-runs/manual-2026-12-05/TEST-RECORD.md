# Test record: the manual-register (no smart bands) school, full run

This is the record of a full test of the platform as a school without smart bands would use it. It covers unit tests, integration tests and one real school day run in real time. It is written to be read on its own. The raw evidence is in `EVIDENCE.md`, the faults in `FINDINGS.md`, and every individual observation (Cairo time, check ID, exact output) in `logs/live.jsonl`. Screenshots are in `shots/`.

## At a glance

| Phase               | When (Cairo)                     | PASS | FAIL | BLOCKED |
| ------------------- | -------------------------------- | ---- | ---- | ------- |
| 1 Unit tests        | Sat 5 Dec 2026, from about 13:08 | 7    | 1    | 0       |
| 2 Integration tests | Sat 5 Dec 2026, afternoon        | 17   | 1    | 0       |
| 3 Live school day   | Tue 8 Dec 2026, 08:07–12:20      | 96   | 2    | 4       |

The two faults that matter most:

- **F-18 (important).** Closing a trip that has no lesson periods marks the child "On a trip" for the **whole day**, even when the trip leaves after school. It also overwrites registers the teachers have already saved. In this run it changed six Present marks to On a trip.
- **F-15 (important).** The Activity log says "Who changed what, and when", but it never shows **who**. The name is stored; the API and the page just don't show it.

Everything else that failed is small: wording, Arabic forms, display, test coverage and one stale script. Attendance itself (registers, absence questions, alerts, excuses and report-card day counts) behaved correctly throughout the day.

## How the run was set up

- **Code under test:** commit `60a0ddb`, branch `chore/docker`. No product code, test or plan was changed during the run, and nothing was committed.
- **Machine:** Windows 11, Node v25.2.1 (the docs say Node 22: F-1), Flutter 3.44.4, PostgreSQL 18.
- **Database:** a throwaway PostgreSQL cluster in a temporary folder on port 55432, database `school_live`. The real databases on port 5432 were never touched.
- **Running parts:** the API on port 3010, the staff dashboard on 3011, the parent app (Flutter web) on 3012. Email and WhatsApp were switched off, so the sign-in codes were read from the API log.
- **How people were played:** each staff member and parent had their own account and sign-in. Registers were saved with each teacher's own session through the API, at the real lesson times, by a timed script. Screens were checked in Chrome: the dashboard as Hana Nabil (teacher) and Samia Adel (Student Affairs), and the parent app as Dina Ahmed.
- **The day:** Tuesday 8 December 2026. The first bell (T0) was 09:40.

### Run times

| Part                                                                              | Time                                                 |
| --------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Phase 1 and 2                                                                     | Saturday 5 December, afternoon                       |
| Phase 3, building the school                                                      | Tuesday 08:07–08:20                                  |
| Phase 3, parents joining, messages, behaviour, marks, clubs, trips (morning part) | 08:16–08:50                                          |
| Phase 3, the school day                                                           | 09:40–12:30 (registers 09:41–12:06; checks to 12:15) |
| Close-down and this record                                                        | 12:15–12:30                                          |

### What was not tested, and why

- **A second parent-app instance on port 3013.** The first attempt to start it was refused by the session's safety check, and it wasn't retried. The "second device" checks used a second API session and the browser app instead.
- **The next school day (L-ATT-11).** The run ended the same day, so the excused absences on Adam's second excused day weren't seen.
- **The feminine Arabic form in a parent notification.** Nothing happened to a girl today that triggers a gendered message, so only the masculine form was seen on screen. The wording exists in the code.
- **Turning one module on and having its dependency turn on too.** Every module that can be switched on depends only on the core module, which is always on.
- **Screen-only details,** dropped for time; the API side of each was checked:
  - the parent app keeping the chosen child when moving between tabs
  - the live chat screen and its "Seen" marker
  - the exam-timetable print view
  - the "copy phone numbers" button for trip permissions
  - the refused screens for the social worker
  - the green and amber colours on a student's absence history
- **The real email and WhatsApp services, push notifications on a phone, and printing on paper.**

## Phase 1: unit tests (Sat 5 Dec)

| Suite                                                             | Result                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| API unit tests (Jest)                                             | 12 suites, 88 tests, all passed                                    |
| Dashboard unit tests (Vitest)                                     | 6 files, 42 tests, all passed                                      |
| Parent app                                                        | `flutter analyze`: no issues. `flutter test`: 84 tests, all passed |
| Skip scan (`.skip`, `.only`, `xit`, `todo` across all test files) | none found                                                         |

**Mutation probes.** We broke the code on purpose to see whether a test would notice, then restored each file.

| Probe     | What was broken                                                        | What happened                                                                                  | Verdict                              |
| --------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------ |
| U-PROBE-1 | The Arabic dual form in `arN` (the "two students" case)                | The test file the plan named still passed. Only one unrelated test (minutes in Arabic) failed. | FAIL: `arN` has no direct test (F-2) |
| U-PROBE-2 | The rule that reads a child's gender from the national number, flipped | One test failed, showing the wrong gender                                                      | PASS                                 |
| U-PROBE-3 | The grade band taken from the rounded percentage                       | Two tests failed ("Very good" expected, "Excellent" received)                                  | PASS                                 |

## Phase 2: integration tests (Sat 5 Dec)

| Check                                                                                                 | Result                                                                                                                                                                          | Verdict            |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| API end-to-end tests against a throwaway database                                                     | 24 suites, 340 tests, all passed. (The plan said 25 because it counted helper files: F-4.)                                                                                      | PASS               |
| Database migrations against the schema                                                                | "No difference detected."                                                                                                                                                       | PASS               |
| Type checks, API and dashboard                                                                        | clean                                                                                                                                                                           | PASS               |
| Dashboard production build                                                                            | compiled; 37 pages                                                                                                                                                              | PASS               |
| API contract checks I-API-1 to I-API-10 (sign-in, roles, parents' children, devices refused, periods) | each gave the expected status and text, e.g. a teacher reading the student list → 403 "Your role can’t do this."                                                                | PASS, 10 of 10     |
| The no-smart-band demo school script (`scripts/demo-plain.ts`)                                        | stops at the first timetable lesson: "This subject isn’t one of this class’s subjects." It wasn't updated when year groups got subjects (F-3). A patched copy built the school. | FAIL (script only) |

## Phase 3: the school as built

**Live Test School** («مدرسة الاختبار الحي»), Complete plan, manual register, school days Sunday to Thursday, absence question time 10:20, office hours 08:00–14:00, principal Dr. Magdy Wahba.

**Staff:**

- Student Affairs: Ms. Samia Adel, plus a second account, Laila Mourad
- Social worker: Ms. Nada Ali
- Teachers: Ms. Hana Nabil, Mr. Karim Fawzy, Ms. Mona Saeed, Mr. Sherif Kamal, Mr. Tarek Lotfy, and Ms. Rasha Fouad (added by ruling 7)
- One teacher, Temp Teacher, was deactivated during the test

**Classes and pupils:** 6 classes and 38 pupils.

- 4/1: 7 pupils (one over its 6 places, on purpose); class teacher Hana
- 4/2: 7; class teacher Karim
- 5/1: 6; class teacher Mona
- 5/2: 6; class teacher Sherif
- Prep 1/1: 6; class teacher Tarek
- Prep 1/2: 6; no class teacher

Seven pupils were enrolled by hand, with their documents and parents. Thirty came from an Excel import.

**The pupils the story follows:**

- Layla (4/1) and Omar (5/2): mother Dina, father Amr
- Youssef (4/1): mother Heba and guardian Mahmoud
- Mariam (Prep 1/1) and Ziad (4/2): mother Rania
- Adam (5/1): mother Fatma
- Nour (Prep 1/2, Sudanese, passport only): father Sami
- Tamer Fouad (4/2) and Habiba Shawky (5/1): imported pupils whose mothers never signed up

**The Tuesday timetable (36 lessons):**

| Class    | P1 09:40        | P2 10:05        | P3 10:40        | P4 11:05        | P5 11:40        | P6 12:05             |
| -------- | --------------- | --------------- | --------------- | --------------- | --------------- | -------------------- |
| 4/1      | Math (Hana)     | English (Karim) | Science (Hana)  | Arabic (Mona)   | Math (Hana)     | Arabic (Mona)        |
| 4/2      | English (Karim) | Math (Hana)     | Arabic (Mona)   | Science (Hana)  | Arabic (Mona)   | Math (Hana)          |
| 5/1      | Arabic (Mona)   | Math (Sherif)   | English (Karim) | Math (Sherif)   | Science (Tarek) | English (Karim)      |
| 5/2      | Math (Sherif)   | Arabic (Mona)   | Math (Sherif)   | English (Karim) | English (Karim) | Science (no teacher) |
| Prep 1/1 | Science (Tarek) | Arabic (Rasha)  | English (Tarek) | Arabic (Rasha)  | Math (Sherif)   | Math (Sherif)        |
| Prep 1/2 | Math (Rasha)    | Science (Tarek) | Arabic (Rasha)  | English (Tarek) | Arabic (Rasha)  | English (Tarek)      |

Each lesson is 25 minutes, with breaks 10:30–10:40 and 11:30–11:40.

### The real clock, planned against actual (T0 = 09:40)

| Event                                                          | Planned      | Actual                                                                |
| -------------------------------------------------------------- | ------------ | --------------------------------------------------------------------- |
| First registers saved                                          | 09:41        | 09:41:07                                                              |
| Teacher's screen moves to the next lesson without a reload     | at each bell | seen at 09:40, 10:05, 10:40 and 11:40 (screen); 11:05 and 12:05 (API) |
| "Still to mark" list                                           | 10:10        | 10:07                                                                 |
| Absence questions sent                                         | 10:20        | 10:20:58                                                              |
| Heba says she doesn't know where Youssef is → urgent alert     | at once      | 10:22:11                                                              |
| No answer for 15 minutes → urgent alert (Ziad, Tamer, Habiba)  | 10:35        | 10:35:58                                                              |
| Youssef and Ziad registered at P3 → alerts close, parents told | 10:41        | saved 10:41:10, closed 10:41:58                                       |
| Prep 1/2 marked away for P5–P6                                 | before 11:40 | 11:06:11                                                              |
| Poll closes                                                    | 11:40        | late vote refused 11:41:08                                            |
| Trip permission deadline                                       | 12:10        | late answer refused 12:12:19                                          |
| 5/2 P6 left unmarked on purpose                                | —            | the only unmarked lesson at the end                                   |

### The attendance script, planned against actual

| Pupil                        | Planned                                            | What actually happened                                                                                                                                                                                                                                                                                       |
| ---------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Youssef (4/1)                | Absent P1–P2, Late P3                              | As planned. Question sent at 10:20:58 (to Heba and Mahmoud). Heba answered No → urgent alert at 10:22:11. Saving him Late at P3 closed it at 10:41:58, and both were told "Youssef has arrived at school".                                                                                                   |
| Omar (5/2)                   | Absent all day; excuse rejected, re-sent, accepted | Question sent; Dina answered Yes and sent an excuse with a photo. Rejecting without a reason was refused; with a reason, Dina read it. She re-sent and it was accepted at 10:41. P1–P3 became Excused, and P4 and P5, saved as Absent afterwards, were stored as Excused. (P6 was the lesson left unmarked.) |
| Ziad (4/2)                   | Absent P1–P2, Present P3, mother doesn't answer    | Alert at 10:35:58; closed at 10:41:58 when P3 was saved; Rania told.                                                                                                                                                                                                                                         |
| Mariam (Prep 1/1)            | Absent P1, Present P2                              | No question, as planned.                                                                                                                                                                                                                                                                                     |
| Adam (5/1)                   | Absent all day, already excused                    | No question. Every absence was stored as Excused, with the excuse attached.                                                                                                                                                                                                                                  |
| Nour (Prep 1/2)              | Late P1                                            | No question.                                                                                                                                                                                                                                                                                                 |
| Tamer (4/2) and Habiba (5/1) | Absent all day, parents never signed up            | Questions sent (the import gives each parent an account, so a notification is stored). Alerts at 10:35:58. Nada closed Tamer's with a note; Habiba's stayed open, correctly.                                                                                                                                 |
| Prep 1/2                     | Away P5–P6 for an exam                             | Stored as "On a trip" with the reason shown on the register. (My script overwrote P5 once; re-posting the away restored it. See the trips story.)                                                                                                                                                            |

Totals at the end matched the database for every period: P1 30 present, 1 late, 5 absent, 2 excused … P6 23 present, 2 absent, 1 excused, 6 away.

## Phase 3 scenarios

Each scenario starts with a short story, then the checks. The "who" column is the person whose account did it.

### Owner and subscription

The platform owner signs in, creates the school on the Essentials plan with Samia as its Student Affairs, and tries switching modules off and on. Then the school moves to Complete with automatic attendance off. Near the end of the day the owner briefly drops the school back to Essentials to see what disappears, then restores Complete.

| Check   | Who                | What was done                              | Expected                                                              | What actually happened                                                                                                                                                                                                                          | Verdict        |
| ------- | ------------------ | ------------------------------------------ | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| L-OWN-1 | owner              | sign in, list schools                      | the existing schools listed                                           | 4 earlier schools, later 5 with Live Test School (38 students, Complete)                                                                                                                                                                        | PASS           |
| L-OWN-2 | owner              | create the school on Essentials            | core, attendance and messaging on; chat, polls and meetings off       | exactly that                                                                                                                                                                                                                                    | PASS           |
| L-OWN-3 | owner              | switch core off; attendance off and on     | core refused; dependencies respected                                  | "Core is always on."; attendance off and on allowed. The "brings its dependency" half can't happen: no available module has one                                                                                                                 | PASS / BLOCKED |
| L-OWN-4 | owner              | switch on transport, canteen               | refused                                                               | "Transport isn’t available yet.", "Canteen & wallet isn’t available yet."                                                                                                                                                                       | PASS           |
| L-OWN-5 | owner              | Complete plan, automatic attendance off    | every module and feature on; smart bands off                          | as expected; the Manage panel shows smart bands Off                                                                                                                                                                                             | PASS           |
| L-MSG-8 | owner, Dina, Samia | Essentials at 12:13, then back to Complete | announcements stay; chat, polls and meetings go; the API refuses them | Announcements 200; chats, polls, meetings and contacts 403 "This isn’t part of this school’s subscription." The menu drops them, and settings shows «ليس ضمن اشتراكك». Back on Complete, everything returns and Dina's chats and polls are kept | PASS           |

### Setup

Samia resets her password, then builds the school through the API: settings, crest, year groups, the academic year and holidays, rooms, periods, subjects, staff, the teachers of each class, the timetable, seven enrolments by hand and thirty by Excel import. The setup guide on Today counts the steps.

| Check    | Who   | What was done                                                     | Expected                                                                      | What actually happened                                                                                                  | Verdict            |
| -------- | ----- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------ |
| L-SET-1  | Samia | forgot password; 5 wrong codes, then the right one                | reset works; locked after 5 tries                                             | reset works; after 5 wrong tries the right code is refused too. The message doesn't say why (F-7)                       | PASS               |
| L-SET-2  | Samia | watch the setup guide                                             | the count rises                                                               | "7 of 8 steps done"                                                                                                     | PASS               |
| L-SET-3  | Samia | school days, times, principal, crest (PNG, SVG, fake PNG, remove) | Sun–Thu default; SVG and fake files refused; remove shows the initials shield | as expected; after removing, the sidebar shows a burgundy shield with gold "LT"                                         | PASS               |
| L-SET-4  | Samia | add the Egyptian year groups                                      | Primary 1–6 and Prep 1–3 with Arabic names                                    | as expected                                                                                                             | PASS               |
| L-SET-5  | Samia | year and holidays                                                 | holidays saved, today not a holiday                                           | as expected                                                                                                             | PASS               |
| L-SET-6  | Samia | periods; an overlapping one                                       | overlap refused                                                               | "Overlaps period 1 (09:40–10:05)."                                                                                      | PASS               |
| L-SET-7  | Samia | subjects; delete an unused one                                    | counts shown, delete allowed                                                  | as expected                                                                                                             | PASS               |
| L-SET-8  | Samia | staff; reset Karim's password                                     | staff with titles; new password works                                         | as expected                                                                                                             | PASS               |
| L-SET-9  | Samia | teachers of each class                                            | each teacher's lessons and class                                              | as expected                                                                                                             | PASS               |
| L-SET-10 | Samia | timetable by hand; clashes                                        | clashes refused                                                               | "Hana Nabil already teaches 4/1 in period 1." A lesson without a teacher can't be added by hand but can be copied (F-6) | PASS               |
| L-SET-11 | Samia | copy a week                                                       | copied where teachers are free                                                | as expected; 36 Tuesday lessons in the end                                                                              | PASS               |
| L-SET-12 | Samia | 7 enrolments; wrong documents and national numbers                | each mistake refused with a clear message                                     | as expected; typing a national number fills the date of birth and gender                                                | PASS               |
| L-SET-13 | Samia | Excel import: a bad file, a good file, a re-import                | bad rows listed with row numbers; good file imports; re-import updates        | 5 errors listed, nothing imported; then 30 created; then 30 updated, 0 created                                          | PASS               |
| L-SET-14 | —     | setup guide gone                                                  | guide gone                                                                    | stays at step 6, correctly, because the plan itself leaves 5/2 Science and French without a teacher                     | FAIL (plan defect) |
| L-SET-15 | Samia | a 7th pupil in a full class; guardians                            | warning on screen; can't remove the only guardian                             | as expected                                                                                                             | PASS               |
| L-SET-16 | Samia | deactivate a teacher                                              | their next request is refused                                                 | "Your session has expired. Sign in again."                                                                              | PASS               |

### Staff and access

Teachers see only their own lessons. Hana, Mona and Sherif try to open registers and data that aren't theirs. Nada, the social worker, works with follow-ups but can't touch staff or settings.

| Check             | Who        | What was done                                                                    | Expected                            | What actually happened                                                   | Verdict |
| ----------------- | ---------- | -------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------ | ------- |
| L-ATT-4 / L-SEC-1 | Hana, Mona | open other teachers' registers                                                   | refused                             | 403 "You don’t teach this class in this period."                         | PASS    |
| L-ATT-9           | Hana       | edit last Thursday's register                                                    | refused                             | "Past days can only be corrected by an admin."                           | PASS    |
| L-ATT-9           | Sherif     | open 5/2 Science, which has no teacher                                           | the plan said refused               | allowed, by design: class teachers can mark their own class. Plan defect | PASS    |
| L-SEC-2           | Hana       | day summary, student list, follow-ups                                            | refused                             | 403 each                                                                 | PASS    |
| L-ATT-10          | Nada       | follow-ups, attendance, students; close an alert with a note; staff and settings | the first allowed, the last refused | as expected; her note is stored                                          | PASS    |
| L-SET-16          | Samia      | deactivate a teacher                                                             | signed out at once                  | as expected                                                              | PASS    |

### Enrolment and import

Covered under Setup: L-SET-12, L-SET-13 and L-SET-15, all PASS. The Excel template has no smart-band column (L-NOSTRAP-4, PASS).

### Parent sign-up

Dina activates her account in the app, with codes by email and WhatsApp. The other parents follow through the API. Amr forgets his password; one imported mother asks for too many codes.

| Check   | Who             | What was done                            | Expected                                                     | What actually happened                                                            | Verdict |
| ------- | --------------- | ---------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------- |
| L-PAR-1 | unknown person  | request a code for an unregistered email | the same screen, no email sent                               | same screen; nothing in the log                                                   | PASS    |
| L-PAR-2 | Dina            | sign up in the app                       | lands on Today with both children                            | as expected. No consent screen, which is correct for a school without smart bands | PASS    |
| L-PAR-3 | Amr and others  | sign up; Amr tries Dina's mobile         | duplicate mobile refused                                     | "This mobile number is already used by another account."                          | PASS    |
| L-PAR-4 | Dina            | app tabs                                 | Today, Messages, School, Notifications, Account; no tracking | as expected (child carry-over between tabs not checked)                           | PASS    |
| L-PAR-5 | Dina            | change mobile                            | the school is told; the number changes                       | as expected                                                                       | PASS    |
| L-PAR-6 | Amr             | forgot password                          | reset works                                                  | as expected                                                                       | PASS    |
| L-PAR-7 | imported mother | 6 code requests in an hour               | the 6th refused                                              | "Too many codes. Try again in an hour."                                           | PASS    |
| L-PAR-8 | Fatma           | planned excuse for Adam, with a PDF      | accepted; Adam's absences become excused                     | as expected                                                                       | PASS    |

### School day and attendance

From 09:40 every teacher saved each register within its lesson. Hana's "My class" screen was watched at the bells. At 10:07 Samia checked which lessons were still to mark, and at the end compared the day's totals with the database.

| Check    | Who                | What was done                               | Expected                                                                       | What actually happened                                                                                               | Verdict |
| -------- | ------------------ | ------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------- |
| L-ATT-1  | Hana, Mona, Sherif | My class before 09:40                       | own first lesson or not started                                                | "Free period. Next: 4/1 Math in Room 204 at 09:40."                                                                  | PASS    |
| L-ATT-2  | Hana               | My class at 09:40                           | the lesson appears with no reload; everyone starts Present; no smart-band line | as expected                                                                                                          | PASS    |
| L-ATT-3  | every teacher      | save all 36 registers to the script         | statuses as scripted; each saved by its own teacher                            | every period: 38 rows (32 at P6), statuses as scripted, saved by the right teacher                                   | PASS    |
| L-ATT-5  | Hana, Mona         | screens at each bell                        | move to their own next lesson                                                  | as expected at every bell                                                                                            | PASS    |
| L-ATT-6  | Karim              | mark Ziad Present, then Absent              | one record, the latest                                                         | one record, Absent                                                                                                   | PASS    |
| L-ATT-7  | Samia              | "still to mark" at 10:07; totals at the end | only unsaved lessons; totals match the database                                | the 2 unsaved P2 lessons (later ones shown as not started); totals equal SQL for all 6 periods; only 5/2 P6 unmarked | PASS    |
| L-ATT-8  | Samia              | Prep 1/2 away P5–P6                         | no one absent; the register says why                                           | "On a trip" with "Science exam in the main hall" on every row                                                        | PASS    |
| L-ATT-11 | —                  | the next school day                         | Adam's absences excused                                                        | not reached                                                                                                          | BLOCKED |

### Absences and excuses

At 10:20 the school asks parents of children with no presence today whether they know where their child is. Dina knows; Heba doesn't; Rania doesn't answer. Omar's excuse goes through a rejection before it's accepted. Mariam has an older absence from last Thursday to excuse.

| Check    | Who                     | What was done                                      | Expected                                                       | What actually happened                                                                         | Verdict |
| -------- | ----------------------- | -------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------- |
| L-ABS-1  | —                       | before 10:20                                       | no questions                                                   | 0                                                                                              | PASS    |
| L-ABS-2  | the system              | questions at 10:20                                 | Youssef, Omar, Ziad, Tamer, Habiba only; Dina gets one         | exactly those 5 at 10:20:58; 6 notifications; Dina 1                                           | PASS    |
| L-ABS-3  | —                       | 4 minutes later                                    | not sent again                                                 | unchanged                                                                                      | PASS    |
| L-ABS-4  | Dina                    | answers Yes; sends an excuse with a photo          | waiting for the school                                         | PENDING                                                                                        | PASS    |
| L-ABS-5  | Heba, Samia             | Heba answers No                                    | urgent alert to every admin, with her phone; closes on arrival | to both admins at once; red banner on every page; closed automatically at 10:41:58             | PASS    |
| L-ABS-6  | Rania (no answer), Nada | wait 15 minutes                                    | alert at 10:35 ±1; closes on P3                                | 10:35:58; closed 10:41:58; Nada closed Tamer's by hand with a note                             | PASS    |
| L-ABS-7  | Samia, Dina             | reject without a reason, with one; re-send; accept | refused, read, all lessons excused                             | as expected, including lessons saved after acceptance                                          | PASS    |
| L-ABS-8  | Samia, Rania            | last Thursday: mark Mariam absent, then excuse it  | the six records become excused                                 | as expected                                                                                    | PASS    |
| L-ABS-9  | Heba                    | excuse 8 days back; 31 days long; once restricted  | all refused                                                    | "up to 7 days after", "at most 30 days", "Child not found."                                    | PASS    |
| L-ABS-10 | Samia                   | absence history for Omar, Mariam, Youssef          | excused, excused, no excuse                                    | as expected (colours not checked)                                                              | PASS    |
| L-ABS-11 | Samia                   | register for Saturday                              | no school; can't save                                          | save refused "That day isn’t a school day." The screen says "no lessons", not "weekend" (F-11) | PASS    |

### Messaging

Hana announces to her class, Samia to the school, then an emergency early dismissal. Parents vote in polls, write to teachers and book parents' evening slots.

| Check   | Who                | What was done                                             | Expected                                                       | What actually happened                          | Verdict |
| ------- | ------------------ | --------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------- | ------- |
| L-MSG-1 | Hana               | announcement to 4/1                                       | the preview count equals the parents reached                   | 9 = 9 = 9                                       | PASS    |
| L-MSG-2 | Hana               | announce to 5/2 and the whole school                      | refused                                                        | "Teachers can write to their own classes only." | PASS    |
| L-MSG-3 | Dina               | reads it                                                  | only her read is recorded                                      | as expected                                     | PASS    |
| L-MSG-4 | Samia, Dina, Amr   | emergency message; confirmations                          | 38 parents; the confirmed count rises                          | 0 → 1 → 2                                       | PASS    |
| L-MSG-5 | Dina               | named and anonymous polls; vote after closing             | names only on the named poll; late vote refused                | as expected; "This poll has closed."            | PASS    |
| L-MSG-6 | Dina, Laila, Samia | write to a teacher and to Student Affairs; message length | 2,000 characters accepted, 2,001 refused; any admin can answer | as expected                                     | PASS    |
| L-MSG-7 | Dina, Amr, Hana    | booking clashes; cancellations                            | one booking per slot; late cancel refused                      | as expected                                     | PASS    |
| L-MSG-8 | owner              | Essentials plan                                           | see Owner and subscription                                     | —                                               | PASS    |

### Behaviour

Hana praises Layla. Samia records an incident about Youssef, shares it, and then edits a note after the teacher's 24-hour window.

| Check   | Who               | What was done                                   | Expected                                                 | What actually happened | Verdict |
| ------- | ----------------- | ----------------------------------------------- | -------------------------------------------------------- | ---------------------- | ------- |
| L-BEH-1 | Hana              | praise for Layla                                | both parents told; total 3                               | as expected            | PASS    |
| L-BEH-2 | Hana, Samia, Heba | incident                                        | the teacher refused; the parent sees it only when shared | as expected            | PASS    |
| L-BEH-3 | Hana              | dated tomorrow; 31 days back                    | refused                                                  | as expected            | PASS    |
| L-BEH-4 | Hana, Samia       | edit after 24 hours (note aged in the database) | the teacher refused, the admin allowed; both logged      | as expected            | PASS    |

### Academics and report cards

Every teacher sets a quiz for each of their classes and marks every pupil. Hana adds a quiz and a midterm for 4/1 and publishes them. After the day, Samia generates, comments, publishes and prints term 1 report cards for 4/1 and 5/2.

| Check   | Who                   | What was done                         | Expected                                                                                            | What actually happened                                                                                                                                       | Verdict |
| ------- | --------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| L-ACA-1 | all teachers          | 22 quizzes, 139 marks                 | each by its own teacher; one mark per pupil                                                         | 22 of 22; no mismatch; Karim refused on Hana's subject                                                                                                       | PASS    |
| L-ACA-2 | Hana                  | marks, absences, limits               | Layla 85, Youssef 60, imported pupil 50; 21/20 and 3 decimals refused                               | as expected                                                                                                                                                  | PASS    |
| L-ACA-3 | —                     | 84.99 %                               | "Very good"                                                                                         | "Very good", but shown as **85** (F-9)                                                                                                                       | PASS    |
| L-ACA-4 | Hana, Dina            | publish; change; unpublish; delete    | parents see marks only once published; one grouped row                                              | «درجتان جديدتان لـLayla في الرياضيات», one row; the change seen at once; Hana can't unpublish; published marks can't be deleted                              | PASS    |
| L-ACA-5 | Karim, Hana           | read or write another teacher's marks | refused; class teacher can read                                                                     | as expected                                                                                                                                                  | PASS    |
| L-ACA-6 | Samia, Dina           | exam clashes; parent view             | clashes refused; parents see upcoming exams                                                         | as expected (print view not captured)                                                                                                                        | PASS    |
| L-ACA-7 | teachers, Samia, Dina | report cards                          | comments by the right people; days by the whole-day rule; frozen once published; unpublish hides it | Omar excused, Youssef late, Layla present; frozen; hidden and back. The day count says "62 days" (F-19); the Arabic card shows "Primary 4" in English (F-20) | PASS    |
| L-ACA-8 | Samia                 | edit grade bands, reset               | 85/75/65/50                                                                                         | as expected                                                                                                                                                  | PASS    |

### Clubs, trips and events

Chess has one place, so Youssef waits behind Layla until she leaves. A museum trip for 4/1 collects signed permission, is closed after its deadline and then cancelled. An after-school book-fair trip tests the bus headcount. A class assembly event gets photos.

| Check   | Who                            | What was done                                        | Expected                                                                             | What actually happened                                                                                                                                                          | Verdict                           |
| ------- | ------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| L-ACT-1 | Dina, Heba, Samia, Hana, Karim | club places, waiting list, over capacity, attendance | as planned                                                                           | Youssef moved up and Heba told; over-capacity add logged; Karim refused the roster                                                                                              | PASS                              |
| L-ACT-2 | Samia, Dina, Amr               | trip permission                                      | draft hidden; parents told who answered; fee change announced                        | as expected; both signed names logged                                                                                                                                           | PASS                              |
| L-ACT-3 | Samia, Amr, Hana               | late answer; close; cancel; headcount                | late answer refused; On a trip for the trip's periods; removed on cancel; bus 1 of 1 | as expected, **but** closing the after-school book fair marked Layla On a trip for all six of today's lessons, over her teachers' marks (F-18; her day was restored afterwards) | PASS, with important finding F-18 |
| L-ACT-4 | Samia, Dina                    | event photos; file checks; calendar                  | 2.5 MB and fake images refused; parents told once                                    | as expected. Art club appears on the calendar before Layla joined (F-10)                                                                                                        | PASS                              |

### Security and separated families

Heba is restricted from Youssef, Dina signs out on every device, and parents try the staff dashboard and other families' children.

| Check   | Who               | What was done                                                          | Expected                                                  | What actually happened                                                                                                                                          | Verdict  |
| ------- | ----------------- | ---------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| L-SEC-3 | Dina              | sign in to the dashboard; open other families' children                | refused                                                   | "Parents use the school’s mobile app. This dashboard is for school staff."; other children → "Child not found."                                                 | PASS     |
| L-SEC-4 | Samia, Hana, Heba | restrict Heba, then mark, announce, praise, publish marks, open a trip | Heba gets nothing; Youssef gone from her app; chat closed | 13 → 13 notifications; her list empty; chat 404 for her, "closed" for Hana; Mahmoud (control) got all 4                                                         | PASS     |
| L-SEC-5 | Dina              | sign out of all devices                                                | the other sessions are refused at once                    | 401 on the next request; the browser app shows only a banner and keeps the old screen (F-14)                                                                    | PASS     |
| L-AUD-1 | Samia             | Activity log                                                           | each entry shows who and when                             | entries complete in the database, but the screen has no "who" column; many actions show raw keys; the class-away entry reads "Marked a trip" (F-15, F-16, F-17) | **FAIL** |

### No smart bands

The school has no smart bands, so nothing about bands, readers or the location of a child should appear anywhere.

| Check       | Who   | What was done                     | Expected                            | What actually happened                                                           | Verdict |
| ----------- | ----- | --------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- | ------- |
| L-NOSTRAP-1 | Samia | menu                              | no "Where students are", no readers | none; sidebar says "Manual register"                                             | PASS    |
| L-NOSTRAP-2 | Samia | Today, a student page             | no gate or location wording         | none                                                                             | PASS    |
| L-NOSTRAP-3 | Hana  | register                          | no smart-band line                  | none                                                                             | PASS    |
| L-NOSTRAP-4 | Samia | Excel template                    | no smart-band column                | none                                                                             | PASS    |
| L-NOSTRAP-5 | Dina  | app                               | no tracking consent, no location    | none                                                                             | PASS    |
| L-NOSTRAP-6 | Samia | all 11 device and location routes | refused                             | 11 of 11: "Smart bands and readers … aren’t part of this school’s subscription." | PASS    |

### Arabic, look and keyboard

The dashboard and the app were used in Arabic for part of the day. Wording, plural forms, staff titles, digits, colours and keyboard focus were checked.

| Check    | Who   | What was done                   | Expected                                                            | What actually happened                                         | Verdict        |
| -------- | ----- | ------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- | -------------- |
| L-AR-1   | Samia | Arabic dashboard                | right-to-left, Naskh headings                                       | as expected on Classes, Today, Students and the register       | PASS           |
| L-AR-2   | Samia | counts                          | correct Arabic number forms                                         | «6 فصول», «26 طالبًا», «38 طالبًا», «12 طالبًا»                | PASS           |
| L-AR-3   | Samia | staff titles                    | «مس Hana Nabil», «مستر Karim Fawzy»                                 | as expected                                                    | PASS           |
| L-AR-4   | Dina  | app in Arabic                   | masculine for Omar, feminine for a girl                             | «لم يحضر Omar…» correct; no message about a girl came up today | PASS / BLOCKED |
| L-AR-5   | Samia | digits and codes in Arabic text | Latin digits, left to right                                         | as expected (wrapped in direction isolates)                    | PASS           |
| L-AR-6   | Samia | 14 pages in both languages      | no "strap", "gateway", "RSSI", American spellings; fixed vocabulary | 0 hits; menu labels match the vocabulary                       | PASS           |
| L-LOOK-1 | Samia | colours and shapes              | ivory, Oxford navy, burgundy and gold; 10 px panels; no shadows     | as expected (dark mode live; light from the stylesheet)        | PASS           |
| L-LOOK-2 | Samia | keyboard through New enrolment  | visible focus ring                                                  | gold focus ring on every field                                 | PASS           |

Arabic wording findings: English text written by the school shows its punctuation on the wrong side in the Arabic app (F-12). The urgent banner and the settings page use singular forms where the house style asks for the polite plural (F-21).

## Findings

The full table, with steps and suggested fixes, is in `FINDINGS.md`.

| ID                 | Severity        | In one line                                                                                                             |
| ------------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| F-18               | important       | Closing a trip with no periods marks the whole day On a trip, even after school, and overwrites teachers' registers     |
| F-15               | important       | The Activity log never shows who made a change; the API sends only an id                                                |
| F-3                | major (tooling) | `scripts/demo-plain.ts` no longer builds the demo school                                                                |
| F-2                | minor (tests)   | The Arabic "two" form in `arN` has no direct test                                                                       |
| F-6                | minor           | A lesson with no teacher can be copied in but not added by hand                                                         |
| F-7                | copy            | After 5 wrong codes the message doesn't say the tries ran out                                                           |
| F-9                | minor           | 84.99 % shows as 85 next to "Very good"                                                                                 |
| F-10               | minor           | Club sessions show on the calendar before the child joined                                                              |
| F-11               | minor           | A Saturday register opens as editable; the screen says "no lessons", not "weekend"                                      |
| F-12               | minor           | In the Arabic app, punctuation of English school text jumps to the wrong end                                            |
| F-14               | minor           | After "sign out of all devices" the app keeps showing old data under a banner                                           |
| F-16               | copy            | Many Activity log actions show raw keys such as `trip.open`                                                             |
| F-17               | copy            | A class marked away is logged as "Marked a trip"                                                                        |
| F-19               | minor           | Report cards count every school day since term start, not the days recorded                                             |
| F-20               | minor           | The Arabic report card shows the year group in English                                                                  |
| F-21               | copy            | Singular forms in the urgent banner and on the settings page                                                            |
| F-1, F-4, F-5, F-8 | notes           | Node version; the plan's test count; the module key spelling; plan defects (the timetable couldn't be built as written) |

## Rulings made during the run

| #   | Ruling                                                                                                                                             | Cost if wrong                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | The live day was Tuesday (given by Ahmed).                                                                                                         | Anything that behaves differently on a Sunday went untested; none is known. |
| 2   | Saturday 5 December stood in as the no-school day (given).                                                                                         | None.                                                                       |
| 3   | The trip and next-day parts moved to Wednesday 9 December; the next-day check is blocked (given).                                                  | Adam's second excused day wasn't seen.                                      |
| 4   | "Last Thursday" was 3 December (given).                                                                                                            | None.                                                                       |
| 5   | T0 was 09:40 (given).                                                                                                                              | None.                                                                       |
| 6   | The school was built through the API, with screens checked in the browser.                                                                         | Client-side form behaviour was checked only where a screen check says so.   |
| 7   | The plan's teacher map was impossible (Mona would have taught 10 lessons in 6 periods). A teacher, Rasha, was added and 4/2 Science moved to Hana. | Mona's gradebook shows 4 Arabic classes, not 6.                             |
| 8   | The Tuesday grid was solved by a script, keeping each class's subjects.                                                                            | None on the checks.                                                         |
| 9   | 30 pupils were imported (the plan's numbers added up to 29), so 4/2 has 7.                                                                         | None.                                                                       |
| 10  | The API log was restarted for the live day.                                                                                                        | The Phase 2 log copy was overwritten; its evidence was already quoted.      |
| 11  | Sherif marking 5/2's teacherless lesson counts as correct: the code lets class teachers mark their own class.                                      | If the plan was right, this is a missed fault.                              |
| 12  | Layla's day was restored by the admin after F-18, so the report cards show the real day.                                                           | Those six records now show Samia as the marker.                             |
| 13  | The restriction check ran at 11:06 instead of 10:50, because the timed runner skipped a step added after it started.                               | None: the check doesn't depend on the time.                                 |

## Where things are

- `EVIDENCE.md`: every check with its expected and actual output, and a summary at the top
- `FINDINGS.md`: findings F-1 to F-21
- `logs/live.jsonl`: 638 timed observations; the other files in `logs/` are tool output and the import workbooks
- `shots/`: 25 screenshots named by check ID
- The throwaway database cluster is stopped but kept in the session's temporary folder until this record has been read
