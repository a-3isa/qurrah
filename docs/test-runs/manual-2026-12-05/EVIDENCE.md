# Manual-mode test run: evidence

Plan: `docs/superpowers/plans/2026-12-05-manual-mode-full-test.md`
Commit under test: `60a0ddb` on branch `chore/docker`. Run started Sat 2026-12-05 ~13:08 Cairo.
Phase 1–2 run today (Saturday). Phase 3 (live day) needs a Sunday.

## Summary (written at the end, Tue 2026-12-08 12:20 Cairo)

| Phase | When | PASS | FAIL | BLOCKED | Notes |
|---|---|---|---|---|---|
| 1 Unit | Sat 2026-12-05 ~13:08 | 7 | 1 | 0 | FAIL = U-PROBE-1: `arN` has no direct test (F-2) |
| 2 Integration | Sat 2026-12-05 | 17 | 1 | 0 | FAIL = the shipped reference-school script is stale (F-3) |
| 3 Live day | Tue 2026-12-08 08:07–12:20 | 96 | 2 | 4 | FAIL = L-AUD-1 (no "who" on the Activity log, F-15); L-SET-14 (plan defect, no product fault). BLOCKED = parent app B on 3013, L-OWN-3 "brings its dependency" (no module has one), L-ATT-11 (next day), L-AR-4 feminine form (no event) |

The most important findings: **F-18** (closing an after-school trip overwrote a whole day of taken registers) and **F-15** (the Activity log never says who). All findings are in FINDINGS.md (F-1 to F-21).

Not run, for lack of time or because they need a person's eyes:
- the L-PAR-4 child carry-over between tabs
- the L-MSG-6 live chat and "Seen" screen
- the L-ACA-6 exam-timetable print screenshot
- the L-ACT-2 "copy phone numbers" clipboard
- the L-ATT-10 refused screens (the API refusals were checked)
- the L-ABS-10 profile colours

**Timeline, planned against actual (T0 09:40):**

| Event | Planned | Actual |
|---|---|---|
| P1 registers saved | T0+1 = 09:41 | 09:41:07 |
| Bell P2: screen moves on without a reload | 10:05 | 10:05 (seen at 10:05:15) |
| "Still to mark" check | T0+30 = 10:10 | 10:07 (screen), 10:10:05 (API) |
| Absence questions (job) | T0+40 = 10:20 | notice rows **10:20:58** (5 rows, 6 notifications) |
| Heba answers No → urgent alert | at once | 10:22:11 |
| No-answer alerts (Ziad, imp05, imp12) | T0+55 = 10:35 | **10:35:58** |
| P3 saved → alerts close, parents told | 10:41 | saved 10:41:10, closed 10:41:58 |
| Omar's excuse accepted | before P4 | 10:41:14 |
| Prep 1/2 away P5–P6 | before P5 | 11:06:11 (re-posted 11:41:26, see P5) |
| Poll close | 11:40 | vote refused at 11:41:08 |
| Trip permission deadline | 12:10 | late answer refused at 12:12:19 |
| End of day (5/2 P6 left unmarked) | 12:30 | summary read 12:12:06 |

## ENV-1 Baseline
- Expected: tools present.
- Actual: node v25.2.1 (docs say Node 22: **note**), Flutter 3.44.4, Postgres 18 binaries, git working tree has only untracked `Project`, `docs/School-Platform-Overview.pdf`, `docs/superpowers/`, `firmware/fake-strap/`.
- Verdict: PASS (node version differs from docs: see FINDINGS F-1)

## ENV-2 Throwaway cluster
- Action: `initdb` + `pg_ctl start -o "-p 55432"`, `createdb` ×3.
- Expected: school_live, school_shadow, school_test.
- Actual: query on `pg_database` printed `school_live`, `school_shadow`, `school_test`.
- Verdict: PASS

## U-API-1 API unit tests
- Expected: 12 suites passed, 0 failed, 0 skipped.
- Actual (`logs/unit-api.txt`): `Test Suites: 12 passed, 12 total` / `Tests: 88 passed, 88 total`. Suites: national-id, registry, rules, grades, cors, push-text, time, calendar, login-throttle, audience, meetings, jobs.
- Verdict: PASS

## U-WEB-1 Dashboard unit tests
- Expected: 6 files passed.
- Actual (`logs/unit-web.txt`): `Test Files  6 passed (6)` / `Tests  42 passed (42)`.
- Verdict: PASS

## U-APP-1 / U-APP-2 Parent app
- Actual: `flutter analyze` → `No issues found! (ran in 36.7s)`. `flutter test` → `00:09 +84: All tests passed!`
- Verdict: PASS (84 tests)

## U-SKIP-1 Skip scan
- See bottom of file once re-run (first Grep attempt rejected the glob).

## U-PROBE-1 arN dual form (mutation: delete `if (n === 2) return two;` in `apps/web/lib/strings.ts`)
- Expected: `strings.test.ts` fails on the count cases.
- Actual: `npx vitest run lib/strings.test.ts` → `Tests  5 passed (5)`. **The named file does not test arN.** Whole web suite: `Test Files 1 failed | 5 passed`, failing test `lib/i18n.test.ts > serverTextAr … > counts minutes the Arabic way`.
- Verdict: FAIL as written (plan assumed strings.test.ts covers arN). Real coverage: only the "minutes" sentence in i18n.test.ts covers the dual form. See F-2. File restored (`git status` clean).

## U-PROBE-2 national-id gender parity (flip `% 2 === 1 ? 'MALE'`)
- Actual: `Tests: 1 failed, 1 passed, 2 total`, diff `Expected - 1 / Received + 1`.
- Verdict: PASS (test checks the output). File restored.

## U-PROBE-3 bandOf uses rounded percentage
- Actual: `Tests: 2 failed, 12 passed, 14 total`; `Expected: "Very good"  Received: "Excellent"` and `Expected: "A"  Received: "A*"`.
- Verdict: PASS (the 84.99 case exists and checks the label). File restored.

## U-SKIP-1 Skip scan
- Action: Grep `\.skip\(|xit\(|xdescribe\(|\.only\(|skip:|test\.todo|it\.todo` over `apps/**/*{spec,test,_test}*`.
- Expected: no matches. Actual: `No matches found`. Verdict: PASS.

## I-E2E-1 API e2e
- Action: `jest --config test/jest-e2e.config.js --runInBand --testTimeout=60000` against `school_test` on 55432 (`logs/e2e.txt`).
- Expected: all e2e specs pass, 0 skipped. The plan said 25 files; `ls apps/api/test/*.e2e-spec.ts` = **24** (plan miscounted: it counted helpers.ts, global-setup.ts and the jest config).
- Actual: `Test Suites: 24 passed, 24 total` / `Tests: 340 passed, 340 total`. Suites: messaging, academics, subjects, trips, activities, excuses, core, behaviour, automatic, events, no-straps, push, attendance, security, parent-signup, structure, lesson-live, timetable-copy, locations, import, chat-cluster, plan-features, setup-progress, chat-discovery.
- Verdict: PASS. (I-E2E-3: ran once at ~13:11 Cairo, no failures, so no flakiness evidence either way.)

## I-MIG-1 Migration drift
- Actual: `No difference detected.` exit 0. Verdict: PASS

## I-TSC-1 / I-BUILD-1
- API `tsc --noEmit`: no output. Dashboard `tsc --noEmit`: exit 0.
- `next build` (logs/web-build.txt): `✓ Compiled successfully in 8.5s`, `✓ Generating static pages (37/37)`, route table lists `/today`, `/excuses`, `/attendance/[classId]/[periodId]`, `/report-cards/[id]`, `/academics/report-cards/[id]`, `/login`. Verdict: PASS

## L-ENV-1/2 Live DB and API
- `prisma migrate deploy` → `All migrations have been successfully applied.`; seed → `Owner account ready: owner@live.test`.
- API on 3010: `curl /api/auth/me` → `401`. Verdict: PASS

## L-ENV-4 Reference school (no straps) — DEVIATION
- Action: `npx ts-node scripts/demo-plain.ts --api http://localhost:3010`.
- Expected: `Plain school ready … no straps`.
- Actual: `POST /timetable: 400 {"message":"This subject isn’t one of this class’s subjects. Add it to the year group’s subjects first."}`. The script is stale (see F-3). Used a patched **copy** (scratchpad `demo-ref.ts`, adds year-group subjects + `/timetable/assign`, extra teachers). Ended with `Plain school ready (cmxabhoym00a7bcro585njqka): … Sign in as admin@ref3.school / demo-admin-1`.
- Left over: two half-built schools in `school_live` from the failed runs (admin@plain.school, admin@ref.school, admin@ref2.school). Harmless, throwaway DB.
- Verdict: FAIL for the shipped script (F-3); reference school itself PASS.

## I-API-1…10 Contract pass (`logs/contract.txt`, verbatim)
- I-API-1 wrong password → `401 {"message":"Wrong email or password."}` no token. PASS
- I-API-2 admin `/auth/me` → `role=SCHOOL_ADMIN schoolId=true honorific=MS`. PASS
- I-API-3 teacher `GET /students` → `403 {"message":"Your role can’t do this."}`. PASS
- I-API-4 admin `GET /students` → `200 count=24`, codes all match `2026-NNNN`. PASS
- I-API-5 admin `/devices/gateways|straps|rules` → each `403 "Smart bands and readers (automatic attendance) aren’t part of this school’s subscription."`. PASS
- I-API-6 `/school` → `absenceNoticeTime=08:30`, `attendanceMode":"MANUAL"`, no strap/tracking keys. PASS
- I-API-7 parent1 `/parent/children` → `count=2 names=Layla,Salma` (matches seeding rule: i=0 and i=12 share parent1). PASS
- I-API-8 parent1 other child `today` → `404 Child not found.`; `GET /students/<id>` → `403`. PASS
- I-API-9 timetable 4/1 → `sundayEntries=6 p1=08:00-08:45`. PASS
- I-API-10 overlapping period → `400 "Overlaps period 1 (08:00–08:45)."`, periods before 6 / after 6. PASS

---
## RESUME NOTE (written 2026-12-05 evening)
Phases 1–2 done. Phase 3 (live day) waits for Sunday 2026-12-06 by the user's choice.
Stopped: test API (3010) and the throwaway Postgres. Data kept in scratchpad `pgtest` (cluster, port 55432; DBs school_test, school_shadow, school_live).
To resume: start cluster with `pg_ctl -D <scratchpad>/pgtest -o "-p 55432" start`; API with `DATABASE_URL=postgresql://school@127.0.0.1:55432/school_live PORT=3010 JWT_SECRET=<any 48 chars> npx ts-node-dev --respawn --transpile-only src/main.ts` in apps/api. Owner: owner@live.test / Owner-live-2026. Reference no-straps school: admin@ref3.school / demo-admin-1 (not needed for Task 5, which builds a new school).
If the scratchpad was cleared: recreate cluster, createdb school_live, `prisma migrate deploy`, `OWNER_EMAIL=owner@live.test OWNER_PASSWORD=Owner-live-2026 npm run seed`.
Still to start: dashboard `next dev -p 3011` (NEXT_PUBLIC_API_URL=http://localhost:3010/api) and two Flutter web-servers on 3012/3013. Start Task 5 early enough that T0+170 ends before 23:00.

---
# Phase 3, run on Tue 2026-12-08 (unattended scheduled run)

Started 08:07 Cairo. Commit under test still `60a0ddb` (`chore/docker`). Live day = **Tuesday** (dayOfWeek 2).
Raw output of every API/SQL check below is in `logs/live.jsonl` (one JSON line per observation, Cairo time). Scripts: scratchpad `lib.ts`, `t5a.ts`…; the import workbooks are in `logs/import-*.xlsx`.

## Rulings (made during the run)
- Ruling 1 (given): live day is Tuesday, timetable built on dayOfWeek 2; L-SET-3 still checks the Sun–Thu default. Cost if wrong: Sunday-specific behaviour untested (none known).
- Ruling 2 (given): L-ABS-11 uses Sat 2026-12-05 as the no-school day. Cost: none.
- Ruling 3 (given): trip and "Monday" parts move to Wed 2026-12-09; L-ATT-11 BLOCKED (time) unless still running. Cost: Adam's next-day excuse not seen.
- Ruling 4 (given): L-ABS-8 "last Thursday" = 2026-12-03.
- Ruling 5 (given): T0 = 08:07 rounded up to 08:10, + 90 min = **09:40**.
- Ruling 6: the school is built **through the API** (scripted, each call's status and body recorded), not by hand in the dashboard; the browser is used for the screen checks (menus, pages, wording, look, the parent app). Why: one unattended executor, ~300 form operations in 90 minutes is not reliable through a browser extension. Cost if wrong: dashboard form behaviour (client-side checks such as the full-class warning, the national-number autofill, the setup-guide clicks) is only checked where a browser check says so.
- Ruling 7: **the plan's teacher map is impossible.** Mona would teach Arabic in 6 classes = 10 lessons in 6 periods; Sherif Math in 4 classes + 4/2 Science = 8 lessons in 6 periods. Smallest fix: a new teacher **Ms. Rasha Fouad** teaches Arabic in Prep 1/1 and Prep 1/2 and Math in Prep 1/2; **4/2 Science moves from Sherif to Hana**; Science in 5/1 stays with Tarek. Each subject teacher now has 5–6 lessons. Cost if wrong: Mona's gradebook shows 4 Arabic classes, not 6.
- Ruling 8: the Tuesday grid was solved by a script keeping every class's planned subjects; rows 4/1, 4/2, 5/1, 5/2 are exactly the plan's, Prep 1/1 and Prep 1/2 are reordered (final grid in L-SET-11). Cost: none on the checks.
- Ruling 9: the plan's import counts don't add up (5 per class, 4/1 gets 4 = 29, not 30). Imported 30: imp01–04 → 4/1, **imp05–10 → 4/2 (6)**, imp11–15 → 5/1, imp16–20 → 5/2, imp21–25 → Prep 1/1, imp26–30 → Prep 1/2. Cost: 4/2 has 7 students.
- Ruling 10: the API log was restarted into `logs/api.log` (the Phase 2 copy was overwritten when the API started; Phase 2 evidence above quotes it already).

## The day's clock (T0 = 09:40)
| Period | Start | End |
|---|---|---|
| P1 | 09:40 | 10:05 |
| P2 | 10:05 | 10:30 |
| Break | 10:30 | 10:40 |
| P3 | 10:40 | 11:05 |
| P4 | 11:05 | 11:30 |
| Break | 11:30 | 11:40 |
| P5 | 11:40 | 12:05 |
| P6 | 12:05 | 12:30 |
Absence question time = **10:20** (T0+40). No-answer alert due ≥ 10:35 (15 min after the notice row's sentAt).

## Attendance script, expected outcomes (written 08:20, before T0)
Read from `apps/api/src/attendance/attendance.service.ts:446` (`sendAbsenceNotices`) and `apps/api/src/excuses/excuses.ts:296-400` (alerts):
- The notice goes to students with an ABSENT record today and **no** PRESENT/LATE/EXCUSED/ON_TRIP record, no notice yet, and **no excuse of any status covering today**; one `"Notification"` per non-restricted guardian (`attendance.absentCheck`, title "<Name> didn’t come to school today").
- Any notice left unanswered 15 min → urgent alert (AttendanceException ABSENT_UNKNOWN + `attendance.urgentAbsence` to each active admin). Alerts close when a PRESENT/LATE record exists; parents get `attendance.arrived` "<Name> has arrived at school".

| Student | Script | Expected |
|---|---|---|
| Youssef (4/1) | Absent P1–P2, Late P3 | notice at ~10:20; **2** notifications (Heba + guardian Mahmoud added in L-SET-15); Heba answers No → alert at once; closes when P3 Late saved; Heba + Mahmoud get "arrived" |
| Omar (5/2) | Absent all day | notice; Dina 1 notification (not 2); Yes → excuse → rejected → re-sent → accepted → all 6 EXCUSED |
| Ziad (4/2) | Absent P1–P2, Present P3 | notice; Rania no answer → alert ≥ 10:35; closes on P3 Present |
| Mariam (Prep 1/1) | Absent P1, Present P2 (saved before 10:20) | no notice |
| Adam (5/1) | Absent all day | no notice; records stored EXCUSED with excuseId |
| Nour (Prep 1/2) | Late P1, Present after | no notice |
| imp05 (4/2) | Absent all day; parent never signs up | notice row **yes**; `"Notification"` row **yes** (the import made a User for imp05@live.test, so the plan's "no user" is wrong); no answer possible → alert ≥ 10:35 |
| imp12 (5/1) | Absent all day; parent not signed up | same as imp05 |
| Prep 1/2 | away P5–P6 | no ABSENT rows P5–P6 |
Expected notice rows: Youssef, Omar, Ziad, imp05, imp12 = **5**; absentCheck notifications = **6**.

## Task 3: live stack (08:07–08:16)
### L-ENV-1/2 Cluster and API
- Action: started the existing scratchpad cluster (port 55432); API on 3010 (`ts-node-dev`, `SMTP_URL`/`WHATSAPP_*` empty, output to `logs/api.log`).
- Expected: `curl /api/auth/me` → 401; the 4 earlier schools still in `school_live`.
- Actual: `401`; `"School"` rows: Nile Valley Language School (no straps), Reference School (no straps), Reference School Two (no straps), Reference School Three (no straps). Log: `Nest application successfully started`.
- Verdict: PASS
### L-ENV-3 Sign-in pages
- Dashboard 3011 and parent app A 3012 up (HTTP 200 each). App sign-in screen seen (title "Sign in", "Activate your account"). Dashboard login screenshot not saved; owner page text quoted under L-OWN-1.
- **Parent app B on 3013 was not started:** the first `flutter run` attempt (with `--web-hostname 0.0.0.0`) was refused by the session's safety check; I restarted app A on localhost only and did not start a second Flutter build. The second parent session uses `127.0.0.1:3012`, and parents beyond that run through the API.
- Verdict: PASS (3011, 3012) / BLOCKED (3013: see above)
### L-ENV-4 Reference school
- Already built on 2026-12-05 (`admin@ref3.school`); not rebuilt. Verdict: PASS (unchanged, see Phase 2).

## Task 5: owner and school build (08:10–08:15, through the API: Ruling 6)
### L-OWN-1 Owner sign-in
- Expected: the Schools page lists "Nile Valley Language School (no straps)".
- Actual (screen, `localhost:3011/owner`): "5 schools on the platform … Live Test School 38 students Complete 6 · Reference School Three (no straps) 24 students · … · Nile Valley Language School (no straps) 0 students". API before the build: 4 names, the same.
- Verdict: PASS
### L-OWN-2 Create the school (Essentials, admin Samia)
- Expected: modules on = core, attendance, messaging; chat, polls, meetings off.
- Actual: `POST /owner/schools` 201 `"plan":"ESSENTIALS","attendanceMode":"MANUAL","absenceNoticeTime":"08:15","schoolDays":[0,1,2,3,4]`. SQL `"SchoolModule"`: `attendance | t`, `core | t`, `messaging | t | {"chat": false, "polls": false, "meetings": false}`, every other module `f`.
- Verdict: PASS
### L-OWN-3 Module dependency
- Expected: switching off a module another needs: refused; switching on one that needs another: the needed one turns on.
- Actual: off core → `400 "Core is always on."`; off attendance → 200 (nothing available needs it); on again → 200. **Every available module needs only `core`**, which is always on, so "turning one on brings its dependency" can't happen with the modules that exist (transport/canteen/payments, which have dependencies, are unavailable).
- Verdict: PASS for what can happen; the "brings its dependency" half is BLOCKED (no available module has a dependency besides core).
### L-OWN-4 Unbuilt module
- Actual: transport → `400 "Transport isn’t available yet."`; canteen → `400 "Canteen & wallet isn’t available yet."`. Verdict: PASS
### L-OWN-5 Complete plan, features, automatic attendance off
- Actual: `PUT plan COMPLETE` 200; modules after: `messaging:on {"chat":true,"polls":true,"meetings":true}`, `activities:on {"paidActivities":true,"trips":true,"events":true}`, `academics:on {"reportCards":true}`, `behavior:on {"merits":true}`, `attendance:on {"automatic":false,…}`. SQL `"School"`: `MANUAL | COMPLETE`. Screen (owner Manage panel): "Smart bands (automatic attendance) … Off". Shot `shots/L-OWN-5-modules.jpg`.
- Verdict: PASS
### L-SET-1 Admin forgot password + lock-out
- Actual: `POST /auth/password/forgot` 201 `{"sent":true,"expiresInSeconds":900}`; log line `[Email] (SMTP_URL not set) to samia@live.test: Live Test School: your password reset code 746143 · رمز إعادة تعيين كلمة المرور`; reset 201; new password signs in (201), old one `401 "Wrong email or password."`.
- Lock-out (fresh code 135864): wrong code ×5 → each `401 "That code is wrong or has expired. Ask for a new one."`; then the **right** code → `401` same message; `Admin-live-2` still works.
- Verdict: PASS (locked after 5). Note F-7 (copy/minor): the locked state says "wrong or has expired", not that tries ran out, so the user can't tell they must ask for a new code because of the tries.
- (My first lock-out attempt was invalid: my log reader returned null and sent an empty code, `400 "The code has 6 digits."`. Fixed the reader and redid it.)
### L-SET-2 / L-SET-14 Setup guide
- Actual: API `/school/setup` at start: all 0. After the build: `"withoutTeacher":3,"lessons":42,"students":38`. Screen (Today): "Getting your school ready · 7 of 8 steps done", step 6 "Choose who teaches each subject in each class … Start". Shot `shots/L-SET-2-today-guide.jpg`.
- Expected (plan): count rises, guide gone at L-SET-14.
- Verdict: L-SET-2 PASS (count rises). **L-SET-14 FAIL as written, no product fault:** the plan itself leaves 5/2 Science without a teacher, and French (added to Prep 1) has none, so step 6 stays open. The guide is right to stay.
### L-SET-3 Settings and crest
- Actual: before: `"schoolDays":[0,1,2,3,4]` (Sun–Thu, includes Tuesday). After PATCH, SQL: `{0,1,2,3,4} | 10:20 | 08:00 | 14:00 | Dr. Magdy Wahba`. Crest PNG 200, SQL `image/png | 306`; SVG → `400 "Please use a PNG, JPG or WebP image for the crest."`; text bytes named `.png` → same 400; SQL unchanged. The sidebar shows the burgundy crest (shot L-SET-2).
- Crest **Remove** not yet done (kept for the report-card print); see the end of the run.
- Verdict: PASS
### L-SET-4 Structure
- Actual: `/grades/egypt` → Primary 1–6 "الصف الأول الابتدائي" … "الصف السادس الابتدائي", Preparatory 1–3 "الصف الأول الإعدادي" … (stage PRIMARY / PREPARATORY). Screen Classes: "Primary 26 students … 4/1 … Ms. Hana Nabil 7 of 6 … Preparatory 12 students … Prep 1/2 … No class teacher assigned 6 of 30".
- Verdict: PASS
### L-SET-5 Year and holidays
- Actual: holidays added: `2026-10-06 Armed Forces Day`, `2027-01-07 Coptic Christmas`, `2027-04-25 Sinai Liberation Day`, `2027-06-30 June 30 Revolution`. Today (2026-12-08) not among them. (25 January falls in the mid-year break, so it is rightly left out.)
- Verdict: PASS
### L-SET-6 Rooms and periods
- Actual: SQL `"Period"`: 1 09:40–10:05 … 6 12:05–12:30. Overlap 09:50–10:00 → `400 "Overlaps period 1 (09:40–10:05)."`; count stays 6. Verdict: PASS
### L-SET-7 Subjects
- Actual: `GET /subjects`: Math/Arabic/English/Science each `"yearGroups":3,"classes":6`; French `"yearGroups":1,"classes":2`; Prep 1/1 and Prep 1/2 subjects include French, 4/1's don't. Drama before delete: `"classes":[4/1, 4/2] "lessons":0,"assessments":0`; DELETE `{"ok":true}`; SQL count 0. (The confirmation dialog is a browser confirm; the counts it shows come from this response.)
- Verdict: PASS
### L-SET-8 Staff
- Actual: `GET /staff`: MS Hana Nabil, MR Karim Fawzy, MS Mona Saeed, MS Nada Ali (SOCIAL_WORKER), MS Rasha Fouad, MS Samia Adel (SCHOOL_ADMIN), MR Sherif Kamal, MR Tarek Lotfy, MR Temp Teacher. Screen shows "Ms. Samia Adel". Karim reset: old password `401`, new one 201.
- Verdict: PASS
### L-SET-9 Teachers of each class
- Actual (Hana's profile after the timetable): `lessonsPerWeek 9`, homerooms `["4/1"]`, `4/1 Math 4/wk`, `4/1 Science 2/wk`, `4/2 Math 2/wk`, `4/2 Science 1/wk` (Tuesday + 4/1's Wednesday). Verdict: PASS
### L-SET-10 / 10b Timetable and clashes
- Actual: each hand lesson's response names the class's teacher (e.g. `4/1 P3 Science 201 teacher=Hana Nabil room=Science lab`). Clash: 4/2 P1 Math → `409 "Hana Nabil already teaches 4/1 in period 1."`; 5/2 P1 Arabic → `409 "Mona Saeed already teaches 5/1 in period 1."`.
- Verdict: PASS
- **F-6 (minor):** a lesson for a subject with no teacher **cannot be added by hand**: `POST /timetable` 5/2 Science → `400 "Choose the teacher of this subject in this class."`. But **copy week does create it** (`"withoutTeacher":[{"subject":"Science"}]`, row with `teacherId` null). The plan wants 5/2 Science on the timetable with no teacher (Student Affairs marks it). Workaround used: assign Temp Teacher, add the lesson, then unassign (`teacherId: null`). The lesson keeps `teacherId` empty (SQL `6 | Science |`). So "no teacher" lessons are possible only by a detour.
### L-SET-11 Copy week
- Actual: 4/1→4/2 `copied 0`, every lesson `TEACHER_BUSY` (Hana/Karim/Mona teach both classes in the same periods); 5/1→5/2 `copied 1` (P5 Science) + `withoutTeacher: Science`; Prep 1/1→Prep 1/2 `copied 2` (P5, P6 Math, teacher Rasha: the target class's own teacher). Then the target grids were rebuilt to the planned ones. SQL Tuesday `"TimetableEntry"` count: **36**.
- Final grid (SQL):
  - 4/1: Math(Hana) | English(Karim) | Science(Hana) | Arabic(Mona) | Math(Hana) | Arabic(Mona)
  - 4/2: English(Karim) | Math(Hana) | Arabic(Mona) | Science(Hana) | Arabic(Mona) | Math(Hana)
  - 5/1: Arabic(Mona) | Math(Sherif) | English(Karim) | Math(Sherif) | Science(Tarek) | English(Karim)
  - 5/2: Math(Sherif) | Arabic(Mona) | Math(Sherif) | English(Karim) | English(Karim) | Science(—)
  - Prep 1/1: Science(Tarek) | Arabic(Rasha) | English(Tarek) | Arabic(Rasha) | Math(Sherif) | Math(Sherif)
  - Prep 1/2: Math(Rasha) | Science(Tarek) | Arabic(Rasha) | English(Tarek) | Arabic(Rasha) | English(Tarek)
- Verdict: PASS (the room-clash variant wasn't reached: the teacher check fired first).
### L-SET-12 New enrolment, 7 named students
- Refusals (count 0 before and after): no parent → `400 ["Add the student’s mother, father or guardian."]`; files `[]` → `400 "Add the student’s photo and birth certificate."`; photo only → `400 "Add the birth certificate."`; birth day 16 vs DOB 15 → `400 "The national number says the student was born on 2016-03-16. Check the date of birth or the number."`; girl's number as boy → `400 "The national number is a girl’s. Check the gender or the number."`.
- Created 2026-0001…0007 (201 each). Nour: SQL `Nour | SD | (no national number) | P01234567`. Reuse of Layla's number → `409 "Student 2026-0001 already has this national number."`. Dina: SQL `dina@live.test | 2 | Layla 4/1, Omar 5/2`.
- Screen (New enrolment): typing `31704220101625` filled date of birth `2017-04-22`, chose **Girl**, and showed "Born 2017-04-22 in Cairo · Girl".
- Verdict: PASS
### L-SET-13 Import
- Template headers: Student code, First name, Last name, Arabic name, Class, Mother name/email/mobile, Father…, Guardian… — **no Strap column** (L-NOSTRAP-4 PASS).
- Bad file: `"errors":[{"row":3,"Mother email is missing…"},{"row":3,"Each student needs at least one parent…"},{"row":9,"Mother mobile “01010000008” needs the country code, like +201001234567."},{"row":17,"There is no class called “4/9”…"},{"row":22,"Student code 2026-0120 appears twice in the sheet."}],"imported":false`; count 7 / 7.
- Good file: preview `create 30, errors []`; import `imported:true`; count **37**. Re-import with one name changed: `update 30, create 0`; count 37; SQL `2026-0107 → Renamed`.
- Sizes: 4/1 6 of 6, 4/2 7, others 6. Verdict: PASS
### L-SET-15 Full class and parent links
- Screen: choosing 4/1 on New enrolment shows "4/1 is full. Enrolling this student will exceed its places." (shot `L-SET-15-full-class-warning.jpg`). Through the API the 7th student (2026-0008 Hana Extra) is added without a question (the warning is a screen-only guard), 4/1 = 7.
- Guardian Mahmoud Ramadan added to Youssef: 201. Removing Adam's only guardian → `400 "A student needs at least one parent or guardian. Add another before removing this one."`. `/parents?q=Rania` → Rania Adel with Mariam (Prep 1/1) and Ziad (4/2).
- Verdict: PASS
### L-SET-16 Deactivate
- Actual: Temp Teacher `/auth/me` 200 → admin sets `active:false` → the very next `/auth/me` and `/attendance/my-lessons` → `401 "Your session has expired. Sign in again."`. Verdict: PASS

## Task 6: parents join (08:16–08:17)
### L-PAR-1 Unregistered email
- Screen (app): `nobody@live.test` → "Please check your email · If this address is registered with the school, a 6-digit code has been sent to nobody@live.test" — same screen as for `dina@live.test`. `grep -c nobody@live.test api.log` = **0**; Dina's gave a code line. Shot `L-PAR-1-nobody.jpg`. Verdict: PASS
### L-PAR-2 Dina signs up (in the app)
- Actual: email code → mobile `+20 100 999 8877` → WhatsApp code (log `code for +201009998877: 285197`) → password → lands on **Today** "Good morning, Dina · Tuesday 8 December", switcher **Layla 4/1 | Omar 5/2**, tabs Today, Messages, School, Notifications, Account. Shot `L-PAR-2-dina-today.jpg`. Admin Today → Messages: "Dina Ahmed updated their mobile number · Dina Ahmed verified their mobile number, +201009998877, when signing up in the app."
- "Consent first": **no consent screen**, and SQL `consentAt` empty. The app shows the consent only when `me.straps == true` (`apps/parent/lib/main.dart:125-126`: "Tracking consent only matters at a school that subscribes to smart bands"). The plan's expectation is out of date; correct for a no-straps school (L-NOSTRAP-5).
- Verdict: PASS
### L-PAR-3 Other parents
- Amr with Dina's mobile → `400 "This mobile number is already used by another account."`. Then Amr, Heba, Rania, Fatma, Sami signed up (API) with their own mobiles. Children: Amr `Layla (4/1)`; Heba `Youssef (4/1)`; Rania `Mariam (Prep 1/1), Ziad (4/2)`; Fatma `Adam (5/1)`; Sami `Nour (Prep 1/2)`. Verdict: PASS
### L-PAR-4 Tabs
- Dina's app: Today, Messages, School, Notifications, Account; no tracking text, no "where the child is" (L-NOSTRAP-5 PASS). Rania's chosen-child carry-over between Today and School: checked later in the app (see below).
### L-PAR-5 Change mobile
- Actual: `+201009998866` verified; admin message "Dina Ahmed verified a new mobile number, +201009998866, in the app. It replaces +201009998877."; SQL phone `+201009998866`. Verdict: PASS
### L-PAR-6 Forgot password (Amr): reset 201, signs in with `Parent-live-2`. Verdict: PASS
### L-PAR-7 Code limits: imp01 requests 1–5 → `201 {"sent":true}`; #6 → `429 "Too many codes. Try again in an hour."`. Verdict: PASS
### L-PAR-8 Planned excuse
- Actual: Fatma's excuse 2026-12-08..2026-12-09 APPOINTMENT with PDF → 201 `"status":"PENDING","hasFile":true,"fileMime":"application/pdf"`; admin accepts → APPROVED (SQL `APPROVED | 2026-12-08 | 2026-12-09 | APPOINTMENT | t`). Fatma: "Adam’s excuse was accepted — The school accepted the excuse for 2026-12-08 to 2026-12-09." Adam's day in the app: `"excuse":{"status":"APPROVED"}`, lessons P1–P6 with real times. Records checked in Task 7.
- Verdict: PASS (so far)

## Task 9 checks done early (before T0)
- L-NOSTRAP-1: admin menu (verbatim) "Today | Attendance register | Follow-ups | Excuses | Conversations | Announcements | Polls | Parent meetings | Emergency message | Gradebook | Exam timetable | Report cards | Behaviour notes | Clubs & activities | Trips | Events | Students | Parents | Classes | Import from Excel | Faculty & staff | Timetable | School structure & year | School settings | Activity log"; sidebar subtitle "Manual register". No "Where students are", no readers/devices. PASS
- L-NOSTRAP-2: Today text has no "came in through the gate"; Layla's page has "Absences and excuses", "Attendance · last two weeks", no "Where today". PASS
- L-AR-1: Classes in Arabic: `dir=rtl lang=ar`, h1 font "Noto Naskh Arabic", body "IBM Plex Sans Arabic"; sidebar on the right. Shot `L-AR-1-classes-ar.jpg`. PASS (Today/register/students Arabic shots during the day)
- L-AR-2 (so far): «6 فصول», «26 طالبًا», «12 طالبًا» — correct `arN` forms. PASS so far
- L-AR-3: «مس Hana Nabil», «مستر Karim Fawzy», «مستر Sherif Kamal». PASS
- L-LOOK-1: stylesheet `:root { --bg: #F6F4EF; … --accent: #1B2A4E; … --crest: #7A1F2E; --gold: #C9A75A }`; the dark-mode block `--accent: #D6BA75`, and this machine is in dark mode, so computed `--accent` = `#D6BA75`; panel radius `10px`, `box-shadow: none`, hairline border. The light computed values couldn't be read (the extension can't switch the colour scheme), so light is checked from the stylesheet only. PASS (dark live, light from CSS)
- L-LOOK-2: tabbing New enrolment, 3 fields in a row: `outline: solid 1.78px rgb(214,186,117)`, `:focus-visible` true. Shot `L-LOOK-2-focus.png`. PASS

## Task 8: messaging, behaviour, academics, activities (07:55–08:28, before T0)
Raw output for every line below is in `logs/live.jsonl` under the check ID.

### L-MSG-1 Announcement to one class
- Expected: 4/1 has 7 students and 9 linked parents (Layla 2, Youssef 2, 5 imported mothers), so the preview and the send should both say 9, and each parent gets one notification.
- Actual: SQL expected **9** = preview **9** = sent **9**; one `announcement` notification per parent; Dina **1**. Verdict: PASS
### L-MSG-2 Teacher limits
- Actual: Hana → 5/2 and Hana → whole school: both `403 "Teachers can write to their own classes only."`. Hana → 4/2: allowed (201).
- The plan expected 4/2 to be refused, but Hana teaches 4/2 Math and Science (Ruling 7), so allowing it is correct. Plan defect, not a product fault. Verdict: PASS
### L-MSG-3 Read receipts: after Dina opens it, only Dina has `readAt`; the other 8 are empty. Verdict: PASS
### L-MSG-4 Emergency message
- Actual: teacher → 403. Samia → 38 parents. Confirmed count 0 → 1 (Dina) → 2 (Amr). Dina's banner list is empty after she acknowledges. Verdict: PASS
### L-MSG-5 Polls (close 11:40)
- Actual: the named poll's results show `byOption` with names ("Dina Ahmed" under Monday after she changed her vote); the anonymous poll shows counts only, no names.
- A vote after 11:40 is checked later in the day (see below).
### L-MSG-6 Conversations
- Layla's contacts: Ms. Hana Nabil (Math, Science, class teacher), Mr. Karim Fawzy, Ms. Mona…, Samia (Student Affairs); office hours 08:00–14:00.
- Message length: 2,000 characters accepted; 2,001 → `400 "body must be shorter than or equal to 2000 characters"`.
- Omar's contacts list Laila Mourad (the second Student Affairs account) as Student Affairs; Samia isn't listed. Dina → Samia via Omar → 403. Dina → Laila → 201.
- "Any Student Affairs answers": Samia's thread list shows the Dina–Laila thread. Samia replies → 201. Dina sees "Good morning, the shop opens on Sunday at 08:00." under her question.
- Verdict: PASS. (The live screen and "Seen" are checked in the browser later, if time allows.)
### L-MSG-7 Parent meetings
- Two bookings for the same slot at once: Amr 201, Dina `409 "Someone has just booked this time. Please choose another."`.
- A second booking the same day → `400 "You already have a meeting with this teacher that day."`.
- Cancel more than 2 h ahead: OK.
- Hana deletes the window: Amr gets "Your meeting with Ms. Hana Nabil on 2026-12-08 at 12:40 was cancelled".
- Cancel a slot less than 2 h ahead → `400 "It’s too late to cancel online. Please call the school."`.
- Verdict: PASS
### L-BEH-1 Praise: Dina and Amr each get +1 notification; Layla's total is 3 points. Verdict: PASS
### L-BEH-2 Incident
- Hana → `403 "Incidents are recorded by Student Affairs."`.
- Samia records one: Heba sees nothing until it is shared; after sharing, 1 notification (rows 3 → 4).
- Verdict: PASS
### L-BEH-3 Dates: tomorrow → `400 "A note can’t be dated in the future."`; 31 days back → `400 "A note can be dated up to 30 days back."`. Verdict: PASS
### L-BEH-4 24-hour edit window
- The note was backdated 25 h in SQL. The first try used `now()`, which gives Cairo time against UTC storage, so the note was only 23 h old; this was redone with `now() at time zone 'utc'`.
- Hana's edit → 403. Samia's edit → allowed.
- The Activity log has `behaviour.edit` entries.
- Verdict: PASS
### L-ACA-1 Marks at scale
- Out of the year → `400 "That date isn’t in an academic year."`.
- 22 "quiz 1" assessments, each marked by its own teacher: 22 of 22 saved, 139 marks. The SQL mismatch query (marks ≠ class size) returns nothing.
- Scores: `10 + ((i*3) % 11)` in student-code order.
- Karim makes a 4/1 Math quiz → `403 "You can only mark subjects you teach."`.
- `/academics/teaching` for Mona and Sherif: `canMark` is true only for their own class–subject pairs.
- Verdict: PASS
### L-ACA-2 Gradebook
- 4/1 Math: Layla 85 Excellent; Youssef 60 Pass; Hamza Saleh (2026-0101) 50 Pass.
- 21/20 → "Scores must be between 0 and 20."; 12.345 → "Scores can have at most 2 decimals."
- Verdict: PASS
### L-ACA-3 Rounding: Omar 849.9/1000 = 84.99%. Shown as **85** with band **"Very good"**: the band uses the unrounded value. PASS against the plan's expectation (no grade bump), but the screen shows 85 next to "Very good" while 85 is the Excellent line. → **F-9**
### L-ACA-4 Publishing
- Before publishing: Dina sees nothing.
- After publishing the quiz and the midterm: 2 `marks.published` notifications per 4/1 parent, e.g. "New mark for Layla in Math: Fractions quiz".
- Changing Layla 17 → 18 shows 86.3 at once.
- Hana unpublishes → 403. Deleting the published quiz → `400 "Published marks can’t be deleted. Unpublish them first."`.
- Verdict: PASS. (Hana deleting the empty, unpublished quiz earlier was allowed, which is correct; it was recreated.)
### L-ACA-5 Who can see marks
- Karim reads or writes Hana's midterm → `403 "You can see only the classes and subjects you teach."`.
- Hana reads 4/1 English (7 marks; she is the class teacher), but writing → 403.
- Verdict: PASS
### L-ACA-6 Exam timetable
- Same class, same time → "This class already has an exam at that time."; same room → "That room is already used for an exam at that time."
- Dina sees the Science midterm on 2026-12-15 before its marks are published.
- Exams need times: "Exams need a start and an end time." (The midterm was made 08:00–09:00, Room 204.)
- Verdict: PASS
### L-ACA-8 Grade bands: edit, then reset → 85/75/65/50. Verdict: PASS
### L-ACT-1 Clubs
- Chess (capacity 1): Layla ENROLLED, Youssef WAITLISTED #1. When Layla leaves, Youssef is promoted and Heba gets "Good news: Youssef now has a place in Chess club".
- An admin adding over capacity → `{"overCapacity":true}`.
- Art: paid. Hana marks attendance for 2.
- Karim sees the catalogue, but the roster and attendance → `403 "You can manage only the clubs you supervise."`.
- Verdict: PASS
### L-ACT-2 Trip (Wed 2026-12-09, P1–P2, consent by 12:10 today)
- A draft is invisible to Dina. Opening it notifies the 4/1 parents (Heba and Mahmoud too, since they aren't restricted yet).
- Dina Yes → Amr is told; Amr No → Dina is told; the audit shows both with signed names. Amr then changed to Yes.
- Fee 150 → 175 → `trip.changed` "The trip Visit to the Egyptian Museum has changed" to Dina and Amr.
- Close and cancel: after 12:10 (see below).
### L-ACT-4 Photos and calendar
- 3 photos OK; 2.5 MB → `413 "File too large"`; text saved as .jpg → `400 "Photos must be JPEG, PNG or WebP."`. Publishing → 1 notification per 4/1 parent.
- The calendar items carry `studentId`, plus the Coptic Christmas holiday and the mid-year break.
- Minor: Art club appears from 2026-12-01, before Layla joined (F-10).
- Verdict: PASS

## Task 7: the live day (Tue 2026-12-08, T0 09:40)
The whole day ran from one timed script: `t7.ts <phase>`, started by `day.sh` at each bell. Each teacher's own token marked their own lesson, using `PUT /attendance/classes/:c/periods/:p`. Raw output is in `logs/live.jsonl`.

### Before T0 (08:44)
- **L-ATT-1** `/attendance/now`:
  - Hana: `"now":null,"next":{"className":"4/1","period":1,"startTime":"09:40","subject":"Math","room":"Room 204","students":7,"marked":0}`
  - Mona: next 5/1 Arabic P1, Room 301, 6 students
  - Sherif: next 5/2 Math P1
  - A not-started state with each teacher's own first lesson. PASS (API; the screen is checked at P1)
- **L-ABS-1** `AbsenceNotice` rows today = **0**. PASS
- **L-ABS-11** Saturday 2026-12-05:
  - Dashboard register for that date: «لا توجد حصص في هذا اليوم.» ("There are no lessons on this day"). Shot `L-ABS-11-saturday.jpg`.
  - The API register for Sat 4/1 P1 → 200 with `"canEdit":true,"readOnlyReason":null`. Saving → `400 "That day isn’t a school day."`. SQL rows on 2026-12-05 = 0.
  - Nothing can be saved: PASS. But the screen says "no lessons", not "No school today (weekend)", and the API register calls the day editable (F-11).
- **L-ABS-8** Thursday 2026-12-03:
  - Admin opens Prep 1/1 P1 for Thursday → 200, `canEdit:true`, every student `status:null` (the screen starts them as Present).
  - Mariam marked Absent P1–P6: 6 × 200; SQL 6 × `ABSENT | -`.
  - Rania's excuse for Thursday (SICK) → 201 PENDING. Admin accepts → SQL 6 × `EXCUSED | t` (excuseId set).
  - PASS
- **L-ATT-9 (past day)** Hana opens 4/1 P1 Thursday → 200 `canEdit:false, readOnlyReason:"Past days can only be corre…"`. Saving → `403 "Past days can only be corrected by an admin."`. PASS
- **L-ABS-9** refused excuses:
  - 8 days ago (2026-11-30) → `400 "An excuse can be sent up to 7 days after the absence. For an older one, please contact the school."`
  - 2026-12-09..2027-01-08 → `400 "An excuse can be sent up to 30 days ahead."`
  - 2026-12-07..2027-01-06, a 31-day range that ends within 30 days, so the range rule is tested on its own → `400 "One excuse can cover at most 30 days."`
  - PASS (the restricted-Heba case is in Task 9)

## Task 9 (continued, 08:45–08:50, before T0)
- **L-SEC-2** Hana GET `/attendance/summary`, `/students` and `/attendance/exceptions`: each `403 "Your role can’t do this."`. PASS
- **L-SEC-3** Parents and the dashboard:
  - Dina signs in at `localhost:3011/login`: refused with "Parents use the school’s mobile app. This dashboard is for school staff." Shot `L-SEC-3-dina-dashboard.jpg`.
  - The login page header showed "Nile Valley Language School (demo)". That is the `sp-school` value this browser saved on that origin from Phase 2's demo school, not a fault.
  - API with Dina's token:
    - staff routes `/attendance/summary` and `/students/:id` → 403
    - another family's child `/parent/children/:id/today` (Youssef, Mariam, Nour) → `404 "Child not found."`
    - control: her own Layla → 200
  - PASS
- **L-NOSTRAP-6** As admin, every Devices and locations route returns `403 "Smart bands and readers (automatic attendance) aren’t part of this school’s subscription."`:
  - GET/claim/PATCH/DELETE gateways
  - GET/POST/PATCH straps
  - GET/PUT rules
  - GET `/locations` and `/locations/students/:id`
  - 11 of 11. PASS
- **L-ATT-1 (screen)** Hana's My class at 08:51 shows "Between periods · Free period. Next: 4/1 Math in Room 204 at 09:40. Period 1 · 09:40–10:05". Shot `L-ATT-1-hana-before.jpg`. PASS. Copy note: before the first lesson of the day, the screen calls it a "Free period".
- **L-AR-1** Arabic Today and Students:
  - Today: «الثلاثاء، 8 ديسمبر · الفصل الدراسي الأول · 2026/2027», «تجهيز مدرستكم · تم إنجاز 7 من 8 خطوات», and the period legend «✓ حاضر ◔ متأخر ✕ غائب – بعذر ↗ في رحلة».
  - Students: «38 طالبًا».
  - Right-to-left, sidebar on the right. Shots `L-AR-1-today-ar.jpg` and `L-AR-1-students-ar.jpg`. The register in Arabic is in the L-ABS-11 shot.
  - PASS
- **L-AR-5 (dashboard)** Times, codes and class names inside Arabic text are wrapped in Unicode isolates (`⁦09:40⁩`, `⁦4/1 · Math⁩`, `⁦+201009998866⁩`) and use Latin digits: «ح1 09:40», «2026-12-03». PASS
- **L-AR-6** Main-page text (`main.innerText`) on 14 pages, in Arabic and then English: /today, /attendance, /attendance/exceptions, /excuses, /students, /classes, /staff, /modules, /announcements, /timetable, /activities, /audit, /setup, /students/import.
  - Search: `strap|gateway|rssi|enrollment|color|authorized` (and plurals).
  - Result: **0 hits** on every page in both languages.
  - Menu, English: "Today | Attendance register | Follow-ups | … | Faculty & staff | … | School settings | Activity log".
  - Menu, Arabic: «كشف الحضور», «المتابعات», «هيئة التدريس والعاملون», «إعدادات المدرسة», «سجل النشاط».
  - Both match the fixed vocabulary. PASS

### P1 (09:40–10:05), marked at 09:41:07
- **L-ATT-2**
  - Screen: Hana's My class switched at 09:40 without a reload to "Period 1 · 09:40–10:05 · 4/1 · Math · Room 204 · Save register (7) · 7 present · Every student starts as Present. Tap anyone absent, then save the register." All 7 rows start Present, and there is no smart-band line (L-NOSTRAP-3 PASS). Shot `L-ATT-2-hana-p1.jpg`.
  - API: Hana `now` = 4/1 Math P1, `marked:0`; Sherif `now` = 5/2 Math P1; Mona `now` = 5/1 Arabic P1.
  - PASS
- **L-ATT-3 P1** All 6 registers were saved by their own teacher (200 each). SQL read-back:
  - total rows **38** (the plan said 37; the classes hold 7+7+6+6+6+6 = 38 after Ruling 9 and the forced 7th in 4/1)
  - not-present rows: `4/1 Youssef Ramadan ABSENT (Hana Nabil)`, `4/2 Tamer Fouad ABSENT (Karim Fawzy)`, `4/2 Ziad Fathy ABSENT (Karim)`, `5/1 Adam Gamal EXCUSED excuseId=cmxeb4fow… (Mona Saeed)`, `5/1 Habiba Shawky [imp12] ABSENT (Mona)`, `5/2 Omar Hassan ABSENT (Sherif Kamal)`, `Prep 1/1 Mariam Fathy ABSENT (Tarek Lotfy)`, `Prep 1/2 Nour Haddad LATE (Rasha Fouad)`
  - markers per class: 4/1 Hana, 4/2 Karim, 5/1 Mona, 5/2 Sherif, Prep 1/1 Tarek, Prep 1/2 Rasha, each the P1 teacher in the grid
  - Adam's Absent was stored **EXCUSED with excuseId** (from the planned excuse).
  - PASS
- **L-ATT-4** Hana GET and PUT on 5/2 P1 → `403 "You don’t teach this class in this period."`. Mona GET on 4/1 P1 (Hana's Math) → same 403. Mona's lessons today: 6, all Arabic (5/1, 5/2, 4/2, 4/1, 4/2, 4/1). PASS (also L-SEC-1)
- **L-ATT-6** Karim saves Ziad Present (SQL `PRESENT`), then Absent → SQL `1 | ABSENT | Karim Fawzy`: one row, holding the latest save. PASS
- **L-ATT-9 (unassigned lesson)**
  - Samia opens 5/2 P6 Science: 200, 6 students.
  - Sherif opens it too: **200, canEdit**. The code allows it on purpose: "a teacher can mark lessons they teach (or their homeroom class)" (`attendance.service.ts:61-69`), and Sherif is 5/2's class teacher.
  - The plan's "Sherif refused" is wrong for a homeroom teacher. Plan defect (F-8), not a product fault. I didn't save, so 5/2 P6 stays unmarked as the script requires.
  - Verdict: PASS against the design

### P2 (10:05–10:30)
- **L-ATT-5 bell 10:05** Hana's screen moved without a reload to "Period 2 · 10:05–10:30 · 4/2 · Math · Room 205 · Save register (7)". API: Hana now = 4/2 Math; Mona now = 5/2 Arabic, matching the grid. PASS
- 10:06:17: P2 saved for 4/1 (Karim), 4/2 (Hana), Prep 1/1 (Rasha; Mariam **Present**, before 10:20) and Prep 1/2 (Tarek). 5/1 and 5/2 held back for L-ATT-7.
- **L-ATT-7 at T0+27 (10:07)** Attendance register, "Only lessons still to mark" ticked:
  - "P2 10:05 5/1 · Math 0 / 6 · Now" and "P2 10:05 5/2 · Arabic 0 / 6 · Now", which are exactly the two unsaved P2 lessons
  - then P3–P6 as "Not started"
  - no P1 lesson listed
  - Shot `L-ATT-7-still-to-mark.jpg`. PASS (later lessons are also listed, marked "Not started")
- 10:10:05: P2 saved for 5/1 (Sherif) and 5/2 (Mona). SQL P2: 38 rows; not present = Youssef, Tamer Fouad (imp05), Ziad, Adam EXCUSED (excuseId), Habiba Shawky (imp12), Omar. Mariam is Present. Markers are the P2 teachers of the grid. PASS
- **L-ATT-7 (counts)** API summary at 10:10: P1 `PRESENT 30, LATE 1, ABSENT 6, EXCUSED 1` (= 38), matching the P1 SQL rows above; P2 `23 / 0 / 3 / 0` before 5/1 and 5/2 were saved. The end-of-day comparison is below.

### Absence questions (job time 10:20)
- **L-ABS-2**
  - SQL `AbsenceNotice` rows, all sent **10:20:58**: Habiba Shawky (imp12), Omar Hassan, Tamer Fouad (imp05), Youssef Ramadan, Ziad Fathy = **5**, as expected.
  - None for Layla, Mariam (Present P2), Adam (excused) or Nour (Late).
  - `attendance.absentCheck` notifications = **6**:
    - dina: "Omar didn’t come to school today / Omar hasn’t been marked present at school today. Do you know why Omar isn’t at school?"
    - heba and mahmoud: Youssef
    - imp05: Tamer
    - imp12: Habiba
    - rania: Ziad
  - Dina's absentCheck count = **1** (Omar only).
  - PASS. The plan's prediction "no Notification for imp05" was wrong (the import creates a user), as written down before T0.
- **L-ABS-4** Dina answers Yes for Omar → `201 {"answer":"KNOWS","alerted":false}`. Excuse SICK with a JPG → 201 `"status":"PENDING","hasFile":true,"fileMime":"image/jpeg"`. Her list shows "2026-12-08 PENDING" (waiting for the school). PASS
- **L-ABS-5** Heba answers No for Youssef → `201 {"answer":"DOESNT_KNOW","alerted":true}`.
  - SQL exception `Youssef | ABSENT_UNKNOWN | OPEN | 10:22:11`.
  - `attendance.urgentAbsence` "URGENT: Youssef Ramadan isn’t at school and the parents don’t know where" went to **both** admins (samia, laila).
  - Follow-ups item: "Youssef Ramadan (4/1) didn’t come to school and the parents said they don’t know where the child is. Call the parents to find out where Youssef is: Heba Mostafa +201005550002, Mahmoud Ramadan." Heba's phone is shown; Mahmoud has none on file.
  - Screen: a red banner "Urgent: a student isn’t at school and nobody knows where · Their parents said they don’t know where they are, or didn’t answer. Call the parents now. Youssef Ramadan · Open the follow-ups →" on Today and on Students (shots `L-ABS-5-banner-today.jpg`, `L-ABS-5-banner-students.jpg`). Today shows "Open follow-ups 1 · Oldest at 10:22", "Absent 5 · Period 2", "Present · period 2 32 of 38".
  - Closing at P3: see below.
- **L-AR-4 (part)** Dina's app in Arabic (shot `L-AR-4-app-notifications-ar.jpg`):
  - «لم يحضر Omar إلى المدرسة اليوم. هل تعلمون السبب؟», the **masculine** form for Omar. PASS
  - Layla's items use neutral forms («أحسنتم! ثناء من المدرسة على Layla», «درجتان جديدتان لـLayla في الرياضيات»), so the feminine verb form never came up for her today. The feminine wording exists in `strings.dart:169` and `push-text.ts` (`g(boy, girl, neutral)`), but it is **not seen on screen**: BLOCKED (no event for a girl today).
- **L-ACA-4 (grouping)** The app shows the two published marks as one row: «درجتان جديدتان لـLayla في الرياضيات» ("two new marks for Layla in Math", with the dual form). PASS
- Finding F-12 (display): in the Arabic app, English text written by the school (poll questions, announcements) shows its end punctuation on the wrong side: "?How happy are you with the new bus times", ".Because of the weather warning…". Shot `L-AR-4-app-messages-ar.jpg`.
- Check (not a finding, see below): Dina's Account screen still shows the **old** mobile "+20 100 999 8877" after the change to +201009998866 made at 08:17 (L-PAR-5, through the API while this app session was open).
- F-13 follow-up: after a page reload the Account screen shows "+20 100 999 8866". It was only a stale screen in a session left open while the number changed elsewhere. Not recorded as a finding.
- **L-ABS-3** Notice rows / absentCheck notifications at 10:22 = `5/6`; at 10:26 = `5/6`. Sent once. PASS
- **L-ABS-7 (part 1)**
  - Reject Omar's excuse without a reason → `400 "Say why the excuse is rejected: the parent will read it."`.
  - With a reason → 201. Dina's notification: "Omar’s excuse was not accepted / The school did not accept the excuse for 2026-12-08. Please attach the doctor’s note, not a blank page." Her list: "2026-12-08 REJECTED Please attach the doctor’s note…".
  - Dina re-sends (JPG) → 201 PENDING.
  - Acceptance is after P3 (below).
- **L-ABS-6** No-answer alerts, checked at 10:37:
  - Notices: Omar `KNOWS`, Youssef `DOESNT_KNOW`, and Ziad, Tamer (imp05), Habiba (imp12) unanswered.
  - Exceptions: `Youssef OPEN 10:22:11` (the No answer), `Ziad OPEN 10:35:58`, `Tamer OPEN 10:35:58`, `Habiba OPEN 10:35:58`.
  - `urgentAbsence` "URGENT: Ziad Fathy isn’t at school and the parents don’t know where" at **10:35:58** to samia and laila. Same for Tamer and Habiba.
  - Planned T0+55 = 10:35 ±1 min; actual **10:35:58** (sentAt 10:20:58 + 15 min, on the next minute tick). PASS

### P3 (10:40–11:05), marked at 10:41:10
- **L-ATT-5 bell 10:40** Hana's screen "Period 3 · 10:40–11:05 · 4/1 · Science · Science lab". API: Mona now = 4/2 Arabic. PASS
- **L-ATT-3 P3** 38 rows. Not present: Youssef **LATE** (Hana), Tamer ABSENT, Adam EXCUSED, Habiba ABSENT, Omar ABSENT. Ziad Present. Markers are the P3 teachers. PASS
- **L-ABS-5 / L-ABS-6 closing** Read 4 s after saving: still OPEN (the job runs each minute). SQL afterwards:
  - `Youssef RESOLVED 10:41:58 "Closed automatically: the student arrived at school at 10:41."`
  - `Ziad RESOLVED 10:41:58` with the same note
  - `attendance.arrived` "Youssef has arrived at school" to heba and mahmoud, and "Ziad has arrived at school" to rania, at 10:41:58
  - PASS (closed on the first tick after the save)
- **L-ABS-7 (part 2)** 10:41:14: admin accepts Omar's re-sent excuse (201). Dina: "Omar’s excuse was accepted". SQL Omar P1–P3: `EXCUSED | excuseId set` × 3. PASS
- Adam P1–P3: `EXCUSED | cmxeb4fow…`. PASS

### Social worker (10:46)
- **L-ATT-10**
  - Nada GET Follow-ups 200 (4 items), attendance summary 200, students 200 (38).
  - She resolves Tamer's (imp05) alert with a note → 201. SQL `RESOLVED | Called the mother at 10:50; he is at home with a cold. | resolvedBy set`. (The time inside the note is just text I wrote.)
  - GET /staff → 403, POST /staff → 403, PATCH /school (settings) → 403, each `"Your role can’t do this."`. GET /school is 200: she can read the school's name and settings, but not change them.
  - PASS (API). The refused screens weren't opened in the browser.
- L-ABS-6 manual close: Tamer's note above. Habiba's alert stays open all day (nobody answers): expected.

### L-SEC-4 Restricted parent (run by hand at 11:06; the runner had skipped this step, see "Runner note")
- Before restricting: Heba starts a thread with Hana about Youssef (201) and posts (201). Heba has **13** notification rows.
- Admin restricts Heba for Youssef → 200. Then:
  1. Hana marks Youssef ABSENT in 4/1 P3 and restores LATE (200, 200)
  2. 4/1 announcement "Reading books" sent → `recipients 8` (9 parents − Heba)
  3. shared praise for Youssef → 201
  4. "Plants quiz" published for 4/1 Science → 201
  5. Zoo trip opened for 4/1 → 201
- Heba's rows: **13 → 13**, no new titles.
- Control, Mahmoud (Youssef's unrestricted guardian), got 4: "A note from school about Youssef", "New mark for Youssef in Science: Plants quiz", "Permission needed: Zoo visit on 2026-12-10 for Youssef", and the announcement.
- Heba's `/parent/children` → `[]` (Youssef was her only child).
- Heba opens or writes in the Youssef thread → `404 "Conversation not found."`. Hana writes to Heba → `403 "This conversation is closed."`.
- **L-ABS-9 (restricted)** Heba sends an excuse for Youssef → `404 "Child not found."`.
- PASS

### P4 (11:05–11:30), marked at 11:06:10
- **L-ATT-5 bell 11:05** API: Hana now = 4/2 Science (Science lab); Mona now = 4/1 Arabic (Room 204), matching the grid. PASS
- **L-ATT-3 P4** 38 rows. Not present: Tamer ABSENT, Adam EXCUSED, Habiba ABSENT, **Omar EXCUSED excuseId=cmxefqbr…**. PASS
- **L-ABS-7 (part 3)** Omar P4 was saved as Absent by Karim, after the acceptance, and stored **EXCUSED** with the excuseId. SQL Omar P1–P4 all `EXCUSED | t`. P5 and P6 below.
- **L-ATT-8** 11:06:11, before P5: admin marks Prep 1/2 away P5–P6 "Science exam in the main hall" → 201 `"periods":2,"students":6`.

**Runner note:** the timed runner (`day.sh`) skipped the extra lines I added after it started (sh had already read ahead), so the 10:50 restriction phase didn't fire. It was run by hand at 11:06 instead, after P4. That doesn't change what it checks. The 12:13 post-day step is also run by hand.

### L-SEC-5 Sign out of all devices (11:07)
- Two Dina sessions, A and B, through the API, plus her open app session in the browser (signed in since 08:16, and again after the 10:23 reload).
- B GET 200. A `POST /auth/sign-out-everywhere` → `201 {"signedOut":true}`. Then B → `401 "Your session has expired. Sign in again."`, and A itself → the same 401. A fresh sign-in → 200.
- The browser app's next request (tapping Today) → red banner «يُرجى تسجيل الدخول أولًا.» ("Please sign in first"). The old screen stays underneath, and the app doesn't go back to the sign-in screen (F-14). Shot `L-SEC-5-app-after-signout.jpg`.
- Verdict: PASS (every other session refused). Parent app B on 3013 was not used (BLOCKED at L-ENV-3); the browser session stood in for the second device.

### L-AUD-1 Activity log (11:08)
- SQL `"AuditLog"` (latest of each required kind, with actor and Cairo time):
  - `student.create | Samia Adel | 08:14:13 | {"code":"2026-0008",…}`
  - `attendance.mark | Hana Nabil | 11:06:28`
  - `excuse.approve | Samia Adel | 10:41:14`
  - `activity.enrol | Samia Adel | 08:28:10 | {"overCapacity": true}` (the forced club add)
  - `trip.consent | Amr Hassan | 08:28:11 | {"decision":"GIVEN","signedName":"Amr Hassan"}`
  - `behaviour.edit | Samia Adel | 08:24:54`
- In total 63 action kinds were recorded today. The data is complete, including who.
- **Screen** (`/audit`, shot `L-AUD-1-activity-log.jpg`):
  - The subtitle says "Who changed what, and when", but the table has only **When | What | Details**. No one's name is shown. `GET /audit` returns `actorId` and no name (`app/(app)/audit/page.tsx:44`).
  - Many actions show as raw keys: "announcement.send", "trip.open", "trip.create", "assessment.publish", "marks.save", "assessment.create", "behaviour.note", "announcement.create", "chat.thread".
  - The class-away entry reads "Marked a trip" / «سجّل رحلة» (`lib/strings.ts:491`, `:1033`), with details "Reason: Science exam in the main hall".
- Verdict: **FAIL** on "each shows who" (F-15). The entries themselves PASS. F-16 and F-17 are copy findings.

### P5 (11:40–12:05), marked at 11:41:07
- **L-ATT-5 bell 11:40** Hana's screen "Period 5 · 11:40–12:05 · 4/1 · Math · Room 204". API: Mona now = 4/2 Arabic. PASS
- **L-ATT-8 Class away**
  - Rasha's Prep 1/2 P5 register before saving: every student `"status":"ON_TRIP","source":"MANUAL","reason":"Science exam in the main hall","markedBy":"Samia Adel"`. The register says why. PASS
  - **Test-script error (mine):** the P5 script then saved Prep 1/2 as all Present (Rasha, 200), overwriting the away (SQL P5 `PRESENT 6`, P6 `ON_TRIP 6`). The product allows this because a teacher can correct the register (`canEdit:true`).
  - Fix: at 11:41:26 the admin re-posted the away → 201 → SQL P5 `ON_TRIP 6`, P6 `ON_TRIP 6`. The P6 step no longer saves Prep 1/2.
  - No Prep 1/2 student is absent in P5–P6. PASS
  - Notes:
    - The away is stored with the **On a trip** status (↗) even for an exam in the hall (see F-17).
    - Posting the same away twice makes a second `Away` record; it isn't refused or merged (minor).
- **L-ATT-3 P5** 38 rows. Not present: Tamer ABSENT, Adam EXCUSED, Habiba ABSENT, Omar **EXCUSED** (saved by Karim after the acceptance). PASS
- **L-ABS-7** Omar P1–P5 all `EXCUSED | t`.
- **L-MSG-5** Dina votes after the 11:40 close → `400 "This poll has closed."`. PASS

### P6 (12:05–12:30), marked at 12:06:17
- **L-ATT-5 bell 12:05** API: Hana now = 4/2 Math, `next:null`; Mona now = 4/1 Arabic, `next:null`. (Hana's screen was last read at the P5 bell.) PASS
- P6 saved for 4/1 (Mona), 4/2 (Hana), 5/1 (Karim) and Prep 1/1 (Sherif). **5/2 P6 left unmarked on purpose.** Prep 1/2 not saved by its teacher (class away). SQL P6: 32 rows (38 − 6 for 5/2). Prep 1/2 `ON_TRIP × 6` marked by Samia Adel. Not present: Tamer ABSENT, Adam EXCUSED, Habiba ABSENT. PASS
- Omar has **5** EXCUSED rows (P1–P5), not 6, because P6 is the lesson left unmarked by the script. Every saved one is EXCUSED with the excuseId. **L-ABS-7 PASS.**

### End of the day (12:12)
- **L-ATT-7** API summary against SQL `GROUP BY period, status`. They match on every period:

| P | API PRESENT/LATE/ABSENT/EXCUSED/ON_TRIP | SQL |
|---|---|---|
| 1 | 30/1/5/2/0 | 30/1/5/2/0 |
| 2 | 32/0/4/2/0 | 32/0/4/2/0 |
| 3 | 33/1/2/2/0 | 33/1/2/2/0 |
| 4 | 34/0/2/2/0 | 34/0/2/2/0 |
| 5 | 28/0/2/2/6 | 28/0/2/2/6 |
| 6 | 23/0/2/1/6 | 23/0/2/1/6 |

  (P1 EXCUSED is 2 because Omar's P1 became EXCUSED once his excuse was accepted.) Lessons with no records: **only `5/2 | 6`**. PASS
- **L-ABS-10** `/students/:id/absences`:
  - Omar: 2026-12-08 `EXCUSED`, 5 excused lessons, the excuse APPROVED, "submittedBy: Dina Ahmed"; totals `days 1, excused 1`.
  - Mariam: 2026-12-03 `EXCUSED` (6 lessons, APPROVED, by Rania Adel); 2026-12-08 `NO_EXCUSE` (1 absent lesson, P1); totals `days 2, excused 1, noExcuse 1`.
  - Youssef: 2026-12-08 `NO_EXCUSE` (P1, P2 absent).
  - The plan expected Mariam "today Excused", but in our script Mariam had no excuse for today (absent P1 only), so NO_EXCUSE is correct.
  - PASS (API; the green/amber colours on the profile screen weren't captured)

### L-ACT-3 Trips: closing, cancelling, headcount (12:12)
- Amr answers after the 12:10 deadline → `400 "The deadline for this permission slip has passed. Please contact the school."`.
- ON_TRIP rows on 2026-12-09 before closing: none. **Close** → `201 {"ok":true,"marked":2}` → SQL `Layla | 1 | ON_TRIP`, `Layla | 2 | ON_TRIP` (only Layla had permission; P1–P2 as set).
- **Cancel** → 201 → rows on 2026-12-09: **0**. "The trip Visit to the Egyptian Museum on 2026-12-09 has been cancelled" went to the 4/1 parents (amr, dina, extra, imp01…). Heba, now restricted, got none.
- Headcount trip "Book fair" today 13:00–15:00, no periods: open, Dina Yes, close (allowed before the deadline by an admin) → `marked 6`. Headcount `going 1, left 0, back 0`. Layla on the bus → `left 1`; back → `back 1` (`leftAt`/`backAt` stamped).
- The Zoo trip from L-SEC-4 was cancelled.
- Verdict: PASS. But **F-18**: closing the after-school trip marked **all six of Layla's lessons today ON_TRIP**, overwriting the Present marks her teachers had saved (SQL P1–P6 `ON_TRIP | Samia Adel | 12:12:20`). No periods means "the whole day" (`trips.ts:119`, `:277`), whatever the departure time, and records already taken are replaced (`:287`).
  - To keep the report cards true, the admin re-saved 4/1 P1–P6 as the teachers had them (12:12:43) → Layla `PRESENT × 6`. Those six rows now show Samia as the marker.

### L-ACA-7 Report cards (12:12–12:14)
- Generate 4/1 → 7 cards, 5/2 → 6.
- Comments:
  - Hana Math 200, Hana Science 200, Karim English 200, Mona Arabic 200
  - Karim on Math → `403 "You can only comment on subjects you teach."`
  - Hana as class teacher 200
  - Hana writing the principal's comment → `403 "Only Student Affairs can write the principal’s comment."`; admin 200
  - Sherif as 5/2 class teacher 200
  - Sherif on 5/2 Science (no teacher) → 403; admin 200
- Expected day counts, read from `AttendanceRecord` before publishing:
  - Layla `P,P,P,P,P,P` → present
  - Youssef `A,A,L,P,P,P` → late
  - Omar `E,E,E,E,E` → excused
- Published snapshots:
  - Layla `attendance {present 1, late 0, absent 0, excused 0, days 62}`
  - Youssef `{late 1}`
  - Omar `{excused 1}`
  - All match the whole-day rule. PASS
- Layla's card: Math 86.3 % Excellent, Science 80 % Very good, overall 83.1 % Very good; "Class teacher: Ms. Hana Nabil"; "Principal: Dr. Magdy Wahba" (from settings).
- **Frozen:** Hana changes Layla's quiz 18 → 10 after publishing; the published card is **identical**. PASS
- Unpublish Layla → Dina sees 0 cards; republish → 1. (The mark was set back to 18 before republishing.) PASS
- Print page EN (`L-ACA-7-card-en.jpg`) and AR (`L-ACA-7-card-ar.jpg`): crest present, A4 sheet, RTL in Arabic, «مس Hana Nabil», «د. Magdy Wahba», «⁦62⁩ يومًا».
- Notes:
  - **F-19**: "Attendance: 62 days, absent 0 · Present 1 · Late 0 · Excused 0". The 62 is every school day since the term began, though records start today, so 61 days are unaccounted for.
  - **F-20**: the Arabic card shows the year group in English, "Primary 4".

### L-MSG-8 Essentials plan (12:13–12:14)
- Owner → Essentials (200). Modules: activities, academics and behaviour **off**; messaging on with `chat:false, polls:false, meetings:false`.
- Dina `/parent/announcements` 200. `/parent/threads`, contacts and `/parent/polls` → `403 "This isn’t part of this school’s subscription."`. Posting in her chat → same 403.
- Samia `/announcements` 200; `/threads`, `/polls`, `/meetings` → same 403.
- Dashboard:
  - The menu drops Conversations, Polls, Parent meetings, academics, behaviour and activities (shot `L-MSG-8-menu-essentials.jpg`), and `/polls` sends you back to Today.
  - School settings shows «ليس ضمن اشتراكك» ("Not in your subscription") on chat, polls and meetings, and «ليس ضمن باقتك» on activities, academics and behaviour (shot `L-MSG-8-settings-essentials.jpg`).
- Back to Complete (200): every module on again with all features (`chat/polls/meetings true`, `trips/events/paidActivities true`, `reportCards`, `merits`). Dina's 2 threads and 2 polls are kept.
- Verdict: PASS. A page reached by URL sends you to Today rather than showing "Not in your subscription" there.

### L-SET-3 Crest removed (12:14)
- `DELETE /school/logo` (API, because the Remove button asks for confirmation) → `{"ok":true}`; SQL `logoMime` = none. The sidebar shows the burgundy shield with gold initials **"LT"** (shot `L-SET-3-crest-removed.png`). PASS
