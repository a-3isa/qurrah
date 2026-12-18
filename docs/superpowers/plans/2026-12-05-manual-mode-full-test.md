# Manual Mode Full Test Plan (unit → integration → live end-to-end)

> **For agentic workers:** Use superpowers:executing-plans to run this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking. This is a **test run, not a build**: you change no product code. You record what the system actually does.

**Goal:** Prove that the platform works in **manual mode**: no smart bands, no readers, and teachers taking every register on the classroom PC. Every feature a manual-mode school can use is tested in three layers. Each check records the real output the system produced.

**Architecture:**
- **Phase 1:** unit tests (API Jest, dashboard Vitest, parent app `flutter test`).
- **Phase 2:** integration tests (API e2e against Postgres, migration drift, dashboard build), plus a live API contract pass against a running API.
- **Phase 3:** a live school day in real time. You build a brand-new school from the owner console through the dashboard, then run a full Sunday at realistic size (3 year groups, 6 classes, 5 teachers, 37 students, 36 lessons) as owner, Student Affairs, five teachers, a social worker and six parent accounts. You use real clocks, real background jobs and real notifications.

**Tech Stack:**
- NestJS 11 + Prisma 6 + PostgreSQL
- Next.js 15 dashboard
- Flutter parent app (web build)
- Claude in Chrome for the browser
- `psql` for database read-backs

**Spec:**
- `docs/SYSTEM.md`: what every feature must do; your expected results come from here.
- `docs/TESTING.md`: setup.
- `PLAN.md` §8: decisions.
- `CLAUDE.md`: voice, vocabulary, look.

Read `docs/SYSTEM.md` in full before Phase 3.

---

## THE EVIDENCE RULE (the user's main requirement — read twice)

**A check passes only when you have the actual output in hand and it matches the expected output.** None of the following counts as a pass:
- "tests green"
- "exit code 0"
- "page loaded"
- "no error shown"
- "the request returned 200"

For every check, write one evidence entry:

```
### <ID> <short name>
- Action: <exactly what you did: URL, button, request, input values>
- Expected: <the exact value/text/row, quoted from SYSTEM.md or derived from the inputs>
- Actual: <pasted verbatim: response JSON body (trimmed to the relevant fields), on-screen text from get_page_text/read_page, notification title+body, psql row, log line, test-runner summary line>
- Proof: <screenshot file name, and/or psql query used>
- Verdict: PASS | FAIL | BLOCKED (why)
```

Rules:
1. **Expected is written before you act.** If you only work out what "right" is after seeing the result, you will accept whatever you see.
2. **Read the result back from a second place** whenever it changes state. For example, the teacher saves a register. Check the screen shows it, then query `"AttendanceRecord"` and paste the rows, then check what the parent app shows. A UI toast saying "Saved" is not proof of what was saved.
3. **Wording is output.** Notification and message text is compared word for word against SYSTEM.md §5 and CLAUDE.md "Words and voice":
   - British spelling
   - fixed vocabulary
   - the child's gender in Arabic («وصل/وصلت»)
   - staff names with their title
   - 24-hour times with Latin digits

   A wrong word is a FAIL with severity "copy".
4. **Refusals are output too.** When something must be refused, paste the HTTP status **and** the message body, and confirm nothing was saved (psql count before and after).
5. **For test runners, the output is the summary plus the list:**
   - Paste the runner's final summary line(s).
   - Paste the per-file pass counts.
   - Report every skipped, todo or pending test by name.
   - "Passed" with fewer tests than the inventory below is a FAIL.
6. **Never** edit a test, skip a test, or change product code to get a pass. A failure is a finding: record it, with its output, and carry on with the next check.

Evidence goes in `docs/test-runs/manual-<YYYY-MM-DD>/`:
- `EVIDENCE.md`: all entries, in task order.
- `shots/`: screenshots, named `<ID>.png`.
- `logs/`: raw runner and API output.
- `FINDINGS.md`: every FAIL and BLOCKED, with the steps to reproduce it, expected and actual, and a severity:
  - `blocker`: a feature can't be used
  - `major`: wrong data or a wrong person told
  - `minor`
  - `copy`: wording, spelling, vocabulary
  - `look`: visual or design-token problems

Do **not** commit this folder unless Ahmed asks.

---

## Global Constraints

- **Databases:**
  - Never touch Ahmed's databases on port 5432.
  - Never run `prisma migrate reset`, `DROP` or `TRUNCATE` on any database you did not create in Task 0.
  - Tests use only databases whose name ends in `_test`.
- **Throwaway Postgres:** run your own cluster on **port 55432**, from the Postgres 18 binaries in `C:\Program Files\PostgreSQL\18\bin`:
  - `initdb -D <scratchpad>\pgtest -U school -A trust`
  - then start it with `Start-Process pg_ctl` and `-o "-p 55432"`. Do not use `-w` in the foreground; it hangs the shell.
- **Databases in that cluster:**
  - `school_test`: Phase 1 and 2.
  - `school_shadow`: the migration drift check.
  - `school_live`: Phase 3.
- **Ports.** Ahmed's own API may be on 3000, so:

  | Port | What runs there |
  |---|---|
  | 3010 | API (`PORT=3010`) |
  | 3011 | Dashboard (`npx next dev -p 3011` with `NEXT_PUBLIC_API_URL=http://localhost:3010/api`) |
  | 3012 | Parent app A (`flutter run -d web-server --web-port 3012 --dart-define=API_URL=http://localhost:3010/api`) |
  | 3013 | Parent app B (same command, second instance) |

- **Two sessions per app:** the token lives in `localStorage` per origin. `http://localhost:3011` and `http://127.0.0.1:3011` are separate sign-ins. CORS allows both in development. Use this to run admin and teacher side by side, and the same for parents on 3012/3013.
- **Codes:** `SMTP_URL` and `WHATSAPP_*` stay empty. Email and WhatsApp codes print in the API log. Run the API with its output teed to `logs/api.log`, and read codes from there.
- **Time:**
  - Everything is Cairo time (`Africa/Cairo`), 24-hour.
  - The attendance job ticks every 60 s (`apps/api/src/attendance/attendance.ts:123`).
  - **Do not fake the clock.** This is a live test; wait for real times.
  - When a step says "wait until HH:MM", poll with short checks. Do not use long sleeps.
- **Shell quirk on this machine:**
  - Shell `>` and backticks inside inline scripts create zero-byte junk files.
  - Write any script to the scratchpad with the Write tool, then run it.
  - Before finishing, list `git ls-files --others --exclude-standard` and delete only zero-byte files you created. First check each with `git ls-files --error-unmatch`.
- **Output caps** (global CLAUDE.md):
  - Pipe long output through `| tail -60` or `Select-Object -First 80`.
  - Keep the full raw output in `logs/`, not in your context.
- **Scope = manual mode:**
  - The school's **automatic attendance (straps)** feature stays **off** for the whole run.
  - Gateways, straps, the simulator and firmware are out of scope, except to prove they are absent (Task 9).
- **Push to phones:** not testable (no Firebase key). "Notified" means a row in `"Notification"` and the item in the app's Notifications list.

---

## Review Focus

These failure modes are the most likely to hurt a real manual-mode school. Each has a named check below.

1. **The wrong day or wrong time decides attendance.**
   - Expected: the absence question goes out once, at the school's set time, only on a school day, and only for children with no present, late, excused or on-a-trip lesson.
   - Checks: **L-ABS-1…11**.
2. **A restricted (separated-family) parent learns about the child.**
   - Expected: no notification, register entry, mark, note, trip or announcement about that child reaches them.
   - Checks: **L-SEC-4**, plus a restricted-parent line in each module task.
3. **A teacher reaches beyond their own lessons.**
   - Expected: the API refuses (not only the menu hiding it) other teachers' lessons, school-wide lists and other subjects' marks.
   - Checks: **L-SEC-1…3**.
4. **Strap things leak into a no-straps school.**
   - Expected: no "Where students are", Devices, strap column in the import, tracking consent, "came in through the gate", or strap line on the register. Devices endpoints refuse.
   - Checks: **L-NOSTRAP-1…6**.
5. **Arabic wording is wrong.**
   - Expected:
     - gender agreement in parent messages
     - `arN` plural forms on the dashboard
     - staff titles («مس»، «مستر»)
     - Latin digits for times, left to right inside Arabic text
   - Checks: **L-AR-1…6**.

---

## Inventory (what "all tests ran" means)

| Layer | Files | Location |
|---|---|---|
| API unit | 12 `*.spec.ts` | `apps/api/src/**` (academics/grades, attendance/jobs, auth/login-throttle, common/audience, common/cors, common/time, devices/rules, messaging/meetings, notifications/push-text, platform/registry, setup/calendar, students/national-id) |
| Dashboard unit | 6 | `components/CopyWeekModal.test.tsx`, `components/SetupGuide.test.tsx`, `components/TimeInput.test.ts`, `lib/hooks.test.ts`, `lib/i18n.test.ts`, `lib/strings.test.ts` |
| Parent unit/widget | 2 | `apps/parent/test/every_test.dart`, `widget_test.dart` |
| API e2e (integration) | 25 `*.e2e-spec.ts` | `apps/api/test/` |

If the count found on disk differs, record the new count as Actual, then continue with the files on disk.

---

### Task 0: Environment and evidence folder

**Files:**
- Create: `docs/test-runs/manual-<date>/EVIDENCE.md`, `FINDINGS.md`, `shots/`, `logs/`
- Create: a scratchpad Postgres cluster
- Modify: nothing in the repo

- [ ] **Step 1: Record the baseline.**
  - Run `git rev-parse --short HEAD`, `git status --short | head -20`, `node --version`, `flutter --version | head -1`.
  - Paste all of it as entry **ENV-1**.
  - The branch and commit under test go at the top of EVIDENCE.md.
- [ ] **Step 2: Start the throwaway cluster.**
  - Start it on 55432 and create `school_test`, `school_shadow` and `school_live` (owner `school`).
  - **ENV-2 Actual:** the output of `psql -h 127.0.0.1 -p 55432 -U school -l`, showing the three databases.
- [ ] **Step 3: Install and generate.**
  - Run `npm install` at the root.
  - Run `npx prisma generate` in `apps/api`.
  - Run `flutter pub get` in `apps/parent`.
  - If `npm install` rewrites `package-lock.json`, `git restore` it.
  - An EPERM on the Prisma DLL rename is harmless (Ahmed's API holds it). Record it if it happens.

---

### Task 1: Unit tests

**Files:** read only. Logs go to `logs/unit-*.txt`.

- [ ] **Step 1: API unit tests.**
  - Run in `apps/api`: `npx jest --config jest.config.js --verbose 2>&1 | tee <logs>/unit-api.txt | tail -60`
  - **U-API-1 Expected:** `Test Suites: 12 passed, 12 total`. Tests: N passed, 0 failed, 0 skipped.
  - **Actual:** the summary lines, plus each suite name with its test count, taken from the verbose log.
- [ ] **Step 2: Dashboard unit tests.**
  - Run in `apps/web`: `npx vitest run --reporter=verbose 2>&1 | tee <logs>/unit-web.txt | tail -60`
  - **U-WEB-1 Expected:** 6 files passed, 0 skipped.
- [ ] **Step 3: Parent app.**
  - Run in `apps/parent`: `flutter analyze 2>&1 | tail -20`
  - **U-APP-1 Expected:** `No issues found!`
  - Then run `flutter test --reporter expanded 2>&1 | tee <logs>/unit-app.txt | tail -40`
  - **U-APP-2 Expected:** `All tests passed!` Record the test count from the last `+N` line.
- [ ] **Step 4: Hidden-skip scan.**
  - Search the test files for `.skip(`, `xit(`, `xdescribe(`, `it.only(`, `describe.only(`, `test.skip`, `skip:` (Dart).
  - **U-SKIP-1 Expected:** no matches. Actual: the Grep output.
- [ ] **Step 5: Probes (do the tests check output?).** Each probe:
  1. Make one temporary edit.
  2. Run the one test file.
  3. Paste the failing assertion line it prints.
  4. `git restore <file>`.
  5. Paste `git diff --stat` showing it is clean.

  **Expected:** each probe FAILS the named test. If a probe passes, the test does not check output: record that in FINDINGS (`major`).

  | ID | Temporary edit | Run | Must fail |
  |---|---|---|---|
  | U-PROBE-1 | In `apps/web/lib/strings.ts`, change `arN` so it returns the plural-form word for every count (first `return` in its body) | `npx vitest run lib/strings.test.ts` | the arN count cases |
  | U-PROBE-2 | In `apps/api/src/students/national-id.ts`, flip the gender digit check (odd ↔ even) | `npx jest src/students/national-id.spec.ts` | the gender case |
  | U-PROBE-3 | In `apps/api/src/academics/grades.ts`, change the band lookup to use the rounded percentage | `npx jest src/academics/grades.spec.ts` | the 84.99 → "Very good" case, if present; if no such case exists, record "not covered" as a `minor` finding |

  If a named file or function doesn't exist, search for it with Grep, use the real one, and record the real path.

---

### Task 2: Integration tests (API e2e against Postgres)

**Files:** read only. Logs go to `logs/e2e.txt`.

- [ ] **Step 1: Run all 25 specs.**
  - Run in `apps/api` with `TEST_DATABASE_URL=postgresql://school@127.0.0.1:55432/school_test`:
    `npx jest --config test/jest-e2e.config.js --runInBand --testTimeout=60000 --verbose 2>&1 | tee <logs>/e2e.txt | tail -80`
  - **I-E2E-1 Expected:** `Test Suites: 25 passed, 25 total`, 0 failed, 0 skipped.
  - **Actual:** the summary, plus a table of spec file → test count → pass/fail, built from the log.
- [ ] **Step 2: Read back the manual-mode specs.**
  - Open the log section for each of these specs and paste their test titles: `no-straps`, `attendance`, `excuses`, `core`, `security`, `parent-signup`, `messaging`, `academics`, `behaviour`, `activities`, `trips`, `events`, `import`.
  - Mark each title against the Phase 3 check that covers the same behaviour (for example, "refuses devices without the feature" → L-NOSTRAP-6).
  - **I-E2E-2 Actual:** that table.
  - A SYSTEM.md manual-mode rule with **no** e2e test and **no** Phase 3 check is a gap: list it in FINDINGS as `minor`, type "coverage".
- [ ] **Step 3: Check for time-of-day dependence.**
  - Note the Cairo time the run started.
  - **I-E2E-3:** if any test fails, re-run only that spec once. If it now passes, record both outputs and mark the test flaky (`major`): CLAUDE.md forbids time-of-day dependence.
- [ ] **Step 4: Migration drift.**
  - Run in `apps/api`: `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url postgresql://school@127.0.0.1:55432/school_shadow --exit-code`
  - **I-MIG-1 Expected:** `No difference detected.`
- [ ] **Step 5: Builds.**
  - Run `npx tsc --noEmit -p .` in `apps/api`. **I-TSC-1 Expected:** no output, exit 0.
  - Run `npx tsc --noEmit -p . && npm run build` in `apps/web` (tail 30). **I-BUILD-1 Expected:** the route table is printed, listing every route in `apps/web/app` (40 pages, including `/today`, `/attendance/[classId]/[periodId]`, `/excuses`, `/report-cards/[id]`), and no "Failed to compile".

---

### Task 3: Start the live stack on `school_live`

- [ ] **Step 1: Migrate and seed.**
  - Run in `apps/api` with `DATABASE_URL=postgresql://school@127.0.0.1:55432/school_live`: `npx prisma migrate deploy`.
  - Then `OWNER_EMAIL=owner@live.test OWNER_PASSWORD=Owner-live-2026 npm run seed`.
  - **L-ENV-1 Actual:** the last lines of both commands.
- [ ] **Step 2: Start the API.**
  - Start it in the background with `PORT=3010`, `JWT_SECRET=<random 48 chars>` and that `DATABASE_URL`. Leave `SMTP_URL` and `WHATSAPP_*` empty. Pipe its output to `logs/api.log`.
  - **L-ENV-2 Expected:** `curl -s -o NUL -w "%{http_code}" http://localhost:3010/api/auth/me` prints `401`.
- [ ] **Step 3: Start the dashboard and two parent apps** on 3011, 3012 and 3013 (commands in Global Constraints). Load the Chrome tools in one ToolSearch call (see the browser instructions in your system prompt).
  - **L-ENV-3 Expected:** a screenshot of each sign-in page.
- [ ] **Step 4: Fill the reference school.**
  - Run `npx ts-node scripts/demo-plain.ts --api http://localhost:3010` with the owner env.
  - **L-ENV-4 Expected:** the log line `Plain school ready (<id>): no straps, no gateways, no tracking.`
  - This school is the read-only reference for the contract pass (Task 4) and for the Excel import file (Task 5, L-SET-13). The live day runs on the new school you build in Task 5.

---

### Task 4: Live API contract pass (integration against the running API)

Write a script with the Write tool, `<scratchpad>/contract.ts`, and run it with `npx ts-node` from `apps/api`. It signs in with the plain school's accounts:
- `admin@plain.school` / `demo-admin-1`
- `hana@plain.school` / `demo-teacher-1`
- `parent1@plain.school` / `demo-parent-1`

For each row it prints method, path, role, status and the relevant body fields. Paste its output as **I-API-1…**.

| ID | Request (role) | Expected actual output |
|---|---|---|
| I-API-1 | `POST /auth/login` with a wrong password ×1 | 401 and an error body; no token field |
| I-API-2 | `GET /auth/me` (admin) | `role` = admin role, `schoolId` set, `honorific` = `MS` |
| I-API-3 | `GET /students` (teacher) | refused (403); body says forbidden |
| I-API-4 | `GET /students` (admin) | 200; array of **24**; each has a `code` matching `2026-00NN` |
| I-API-5 | Any `/devices…` list endpoint (admin) | refused; body names the missing feature (paste it) |
| I-API-6 | `GET /school` (admin) | `absenceNoticeTime` = `08:30`; the straps feature is off |
| I-API-7 | Parent's own children endpoint (parent1) | only parent1's child(ren); compare names with the seeding loop in `demo-plain.ts` (sibling rule: `i >= 12 && i % 4 === 0`) |
| I-API-8 | Parent asks for a student id that is not theirs | refused (403 or 404); no student fields in the body |
| I-API-9 | Timetable for 4/1, Sunday (admin) | 6 entries; period 1 = `08:00`–`08:45` |
| I-API-10 | `POST /periods` overlapping `08:00–08:45` (admin) | refused; paste the message; `SELECT count(*) FROM "Period"` is unchanged before and after |

Find the exact routes with Grep over `apps/api/src/**/*.controller.ts` (`@Get(`, `@Post(`). Record the route you used.

---

### Task 5: Live day, part A: owner and school build (Sunday, before "school opens")

**The run day is a Sunday (Cairo).** Phase 3 starts on a Sunday morning.
- Sunday is a default school day, so no settings change is needed. **L-SET-3** checks that Sunday–Thursday is the default.
- If the run actually starts on another weekday, write it at the top of EVIDENCE.md and build the same timetable on that weekday's `dayOfWeek` instead of Sunday (`0`).
- Do not run Phase 3 on a Friday or Saturday.

This school is built entirely by hand in the browser, at a realistic size: **3 year groups, 6 classes, 5 teachers, 36 students, 6 lessons a day.**

**Choose the day's clock first.**
- Let **T0** = the current Cairo time rounded up to the next 5 minutes, plus 90 min (the setup time).
- Six 25-minute periods with two breaks:

  | Period | Start | End |
  |---|---|---|
  | P1 | T0 | T0+25 |
  | P2 | T0+25 | T0+50 |
  | Break | T0+50 | T0+60 |
  | P3 | T0+60 | T0+85 |
  | P4 | T0+85 | T0+110 |
  | Break | T0+110 | T0+120 |
  | P5 | T0+120 | T0+145 |
  | P6 | T0+145 | T0+170 |

- Absence message time = **T0+40** (during P2).
- If T0+170 falls after 23:00, start on another Sunday.
- Write T0 and every derived time at the top of EVIDENCE.md.

**The school** (all emails `@live.test`):

| Year group | Classes | Class teacher |
|---|---|---|
| Primary 4 | 4/1 (capacity **6**), 4/2 | Hana, Karim |
| Primary 5 | 5/1, 5/2 | Mona, Sherif |
| Prep 1 (preparatory stage) | Prep 1/1, Prep 1/2 | Tarek, *none* (left empty on purpose) |

| Staff | Role | Subjects |
|---|---|---|
| Ms. Samia Adel `samia@live.test` | Student Affairs | all |
| Ms. Hana Nabil `hana@live.test` | Teacher | Math in 4/1, 4/2; Science in 4/1 |
| Mr. Karim Fawzy `karim@live.test` | Teacher | English in 4/1, 4/2, 5/1, 5/2 |
| Ms. Mona Saeed `mona@live.test` | Teacher | Arabic in all 6 classes |
| Mr. Sherif Kamal `sherif@live.test` | Teacher | Math in 5/1, 5/2, Prep 1/1, Prep 1/2; Science in 4/2 |
| Mr. Tarek Lotfy `tarek@live.test` | Teacher | English and Science in Prep 1/1, Prep 1/2; Science in 5/1 |
| Ms. Nada Ali `nada@live.test` | Social worker | none |

Science in **5/2 has no teacher** on purpose.

Passwords: staff `Staff-live-1`, admin `Admin-live-1`.

**The students you follow by name.** These are entered by hand. The other 30 come from the Excel import.

| Student | Gender | Class | Parents | Special |
|---|---|---|---|---|
| Layla Hassan | girl | 4/1 | Mother Dina `dina@live.test`; Father Amr `amr@live.test` | two parents |
| Omar Hassan | boy | 5/2 | Mother Dina (same account) | sibling in another year group |
| Youssef Ramadan | boy | 4/1 | Mother Heba `heba@live.test` | restricted later (L-SEC-4) |
| Mariam Fathy | girl | Prep 1/1 | Mother Rania `rania@live.test` | — |
| Ziad Fathy | boy | 4/2 | Mother Rania (same account) | — |
| Adam Gamal | boy | 5/1 | Guardian Fatma `fatma@live.test` | guardian only |

There is a 7th by-hand student, **Nour Haddad** (girl, Prep 1/2): Sudanese nationality, so passport number and no national number; Father Sami `sami@live.test`.

That makes 7 by hand + 30 imported = 37. 4/1 ends with 6 + 1 forced = the full-class warning (see L-SET-12).

**Timetable: Sunday (and Monday for 4/1, needed by the trip).** Each class has 6 lessons: Math, English, Arabic, Science, Math, Arabic (order per class below). Rooms:
- 4/1 → Room 204, 4/2 → 205, 5/1 → 301, 5/2 → 302, Prep 1/1 → 401, Prep 1/2 → 402
- Science → Science lab or Lab 2 (both kind LAB)

| Class | P1 | P2 | P3 | P4 | P5 | P6 |
|---|---|---|---|---|---|---|
| 4/1 | Math | English | Science | Arabic | Math | Arabic |
| 4/2 | English | Math | Arabic | Science | Arabic | Math |
| 5/1 | Arabic | Math | English | Math | Science | English |
| 5/2 | Math | Arabic | Math | English | English | Science |
| Prep 1/1 | Science | Arabic | Math | English | Math | Arabic |
| Prep 1/2 | Math | Science | English | Arabic | Arabic | English |

Before building, check the table with your own timetable sheet: no teacher may be in two classes in the same period. With the subject map above, Mona (Arabic) and Karim/Sherif/Tarek must not collide.
- Where a collision exists, **don't change the plan silently.** Try it in the UI.
- Expected: the clash is refused with a message (that is check **L-SET-10b**).
- Then move one lesson and record the final grid in EVIDENCE.md. The final grid is the expected source for every register check in Task 7.

- [ ] **L-OWN-1 Owner sign-in.**
  - Sign in at `localhost:3011` as `owner@live.test`.
  - Expected: the Schools page lists "Nile Valley Language School (no straps)".
- [ ] **L-OWN-2 Create the school.**
  - Name "Live Test School", Arabic «مدرسة الاختبار الحي», plan **Essentials**, first admin Samia.
  - Expected: modules on = core, attendance, messaging. Chat, polls and meetings show as not in the subscription.
  - Read back the `"SchoolModule"` rows (check the column names at `schema.prisma:149` first).
- [ ] **L-OWN-3 Module dependency.**
  - Switching off a module another module needs: refused, with the message pasted.
  - Switching on a module that needs another: the needed one turns on too.
- [ ] **L-OWN-4 Unbuilt module.**
  - Try one (transport, canteen…). Expected: "… isn't available yet".
- [ ] **L-OWN-5 Change the plan to Complete.**
  - Expected: chat, polls and meetings turn on.
  - Switch on activities, academics and behaviour, plus the features merit points, report cards, trips, events and paid activities, wherever each switch lives (SYSTEM.md §2).
  - Keep **automatic attendance OFF**. Screenshot it.
- [ ] **L-SET-1 Admin Forgot password** on `127.0.0.1:3011`.
  - Expected: a 6-digit code in `api.log` (paste the line). Set `Admin-live-2` and sign in.
  - Wrong code 5 times on a fresh request. Expected: locked; paste the message.
- [ ] **L-SET-2 Setup guide.**
  - Expected: Today shows the 8-step checklist with 0 done and the first step highlighted.
  - Re-check after each later step. Expected: the count rises (paste "n of 8" each time) and the guide is gone at L-SET-14.
- [ ] **L-SET-3 School settings.**
  - Expected: school days default to **Sunday–Thursday**; paste them. Today (Sunday) is included.
  - absence time T0+40
  - office hours 08:00–14:00
  - principal's name "Dr. Magdy Wahba"
  - Crest:
    - Upload a square PNG. Expected: it shows in the sidebar.
    - Upload an SVG, and then a `.png` that really holds text bytes. Expected: both refused.
    - **Remove**. Expected: the gold-initials shield.
- [ ] **L-SET-4 Structure.**
  - "Add these grades" with **Primary and Preparatory** ticked. Expected: Primary 1–6 and Prep 1–3 with Arabic names; paste the list.
  - Create the 6 classes from the table, with 4/1 at capacity 6.
  - Expected: the Classes tab groups them by stage (Primary / Preparatory) and shows "0 of 6"-style fullness; paste it.
- [ ] **L-SET-5 School year and holidays.**
  - Year 2026/2027: 2026-09-13 → 2027-06-30, term 2 starts 2027-02-07, break 2027-01-24 → 2027-02-04.
  - "Add Egypt's fixed holidays". Expected: the fixed holidays that fall on a school day; paste the dates. Today is not among them.
- [ ] **L-SET-6 Rooms and periods.**
  - Rooms: 204, 205, 301, 302, 401, 402 (classrooms) and Science lab, Lab 2 (LAB).
  - Periods P1–P6 as chosen (24-hour `TimeInput`).
  - A period overlapping P1: refused, with the message pasted.
- [ ] **L-SET-7 Subjects.**
  - Math «الرياضيات», Arabic «اللغة العربية», English, Science «العلوم», each with lessons per week, added to all 3 year groups.
  - Expected: each subject shows "3 year groups · 6 classes" (or the exact wording); paste it.
  - Add "French" only to Prep 1. Expected: it appears in Prep 1/1 and Prep 1/2 and in no Primary class.
  - Create "Drama" and delete it. Expected: the confirmation names the counts.
- [ ] **L-SET-8 Staff.**
  - Create the 5 teachers and Nada with titles. Expected: Faculty & staff shows each with their title; paste the list.
  - Reset Karim's password. Expected: the new one works and the old one fails.
- [ ] **L-SET-9 Teachers of this class.**
  - Assign every row of the staff table. Leave 5/2 Science empty.
  - Expected: Hana's profile shows 4/1 and 4/2 with lessons per week, and "class teacher of 4/1".
- [ ] **L-SET-10 Timetable.**
  - Build 4/1, 5/1 and Prep 1/1 Sunday by hand. Expected: choosing a subject brings its teacher.
  - **L-SET-10b:** any teacher clash is refused, with the message naming it.
  - Also build 4/1 **Monday** (P1 Math, P2 English…) for the trip.
- [ ] **L-SET-11 Copy week.**
  - Copy 4/1 → 4/2, 5/1 → 5/2 and Prep 1/1 → Prep 1/2 (own rooms, fill empty).
  - Expected for each copy:
    - lessons that couldn't go in are listed (the lab is busy, so another LAB-kind room or a listing)
    - 5/2 Science is listed as having no teacher
    - each copied lesson takes the target class's own teacher
  - Then fix the grids to match the planned table above, by hand where the copied order differs.
  - Paste the `"TimetableEntry"` count for Sunday. Expected: **36**.
- [ ] **L-SET-12 New enrolment, the 7 named students.**
  1. Save with no parent, then with no photo or birth certificate. Expected: both refused; paste the messages.
  2. National number for Layla (girl, born 2016-03-15). Expected: date of birth and gender fill in by themselves. Change a birth digit. Expected: refused.
  3. Omar with **dina@live.test** again. Expected: one parent account with 2 children in different year groups.
  4. Nour (Sudanese): Expected: a passport number is accepted and no national number is asked for.
  5. Reuse Layla's national number on another student. Expected: refused.
- [ ] **L-SET-13 Import from Excel, 30 students** (5 per class; 4/1 gets 4 so it holds 6). Mothers `imp01…imp30@live.test`.
  - Put **3 bad rows** in the first upload:
    - row 3: no parent email
    - row 9: a mobile without `+20`
    - row 17: an unknown class "4/9"
  - Make **row 22** a duplicate code.
  - Expected: the check step lists exactly those 4 problems with their row numbers, and the `"Student"` count is unchanged.
  - Fix and import. Expected: +30, total **37**.
  - Re-import with one name changed. Expected: updated, total still 37.
  - Expected: the template has **no strap column** (L-NOSTRAP-4).
  - Expected: each class shows its fullness, 4/1 "6 of 6".
- [ ] **L-SET-14 Setup guide gone.** Screenshot.
- [ ] **L-SET-15 Full class and parent links.**
  - Add one more student to 4/1. Expected: the full-class warning; paste it. Keep the student (forced), so 4/1 = 7.
  - Add a Guardian to Youssef.
  - Removing the last parent of a one-parent student: refused.
  - Expected: the Parents page search for "Rania" shows her with Mariam (Prep 1/1) and Ziad (4/2).
- [ ] **L-SET-16 Deactivate.**
  - A throwaway teacher is signed in on another origin. Deactivate them. Expected: their next request is refused at once; paste it.

---

### Task 6: Live day, part B: parents join (before T0)

Parent sessions:
- app A: `localhost:3012` and `127.0.0.1:3012`
- app B: `localhost:3013` and `127.0.0.1:3013`

That is 4 at once; sign out and in for the rest.

- [ ] **L-PAR-1 Unregistered email.**
  - `nobody@live.test`. Expected: the same answer on screen as for a registered email, and **no** code line in `api.log`. Paste both.
- [ ] **L-PAR-2 Dina signs up** (email code → mobile `+201009998877` with WhatsApp code → `Parent-live-1`).
  - Expected:
    - consent first
    - the switcher shows **Layla (4/1)** and **Omar (5/2)**
    - the admin's Today → Messages shows the mobile-changed message; paste it
- [ ] **L-PAR-3 Amr, Heba, Rania, Fatma and Sami sign up** with their own mobiles.
  - Amr tries Dina's mobile. Expected: refused.
  - Expected: Rania sees Mariam and Ziad; Fatma, a guardian, sees Adam; Sami sees Nour.
  - Paste each switcher.
- [ ] **L-PAR-4 Tabs.**
  - Expected: Today, Messages, School, Notifications and Account.
  - No tracking consent text and no "where the child is now" (L-NOSTRAP-5).
  - The child chosen on Today stays chosen on School (check with Rania).
- [ ] **L-PAR-5 Change mobile.** Dina changes hers. Expected: a new admin message.
- [ ] **L-PAR-6 Forgot password.** Amr: a code, then a new password, then signed in.
- [ ] **L-PAR-7 Code limits.**
  - Request codes for `imp01@live.test` 6 times in an hour. Expected: the 6th is refused; paste it.
- [ ] **L-PAR-8 Planned excuse before school.**
  - Fatma sends an excuse for Adam covering **today and tomorrow** (appointment, PDF attached).
  - Admin accepts it before T0.
  - Expected: Adam's day shows excused, and every absence marked for him today and tomorrow becomes Excused automatically (checked in Task 7).

---

### Task 7: Live day, part C: the whole Sunday (T0 → T0+170), in real time

**Every one of the 36 Sunday lessons is marked by its own teacher** (or by Student Affairs for 5/2 Science), in a session signed in as that teacher.
- Teachers rotate across `localhost:3011` and `127.0.0.1:3011` (sign in and out).
- Mark each lesson within its period, not afterwards, so the "My class now" bell behaviour is seen live.
- Exception: **5/2 P6 is left unmarked** on purpose.

**The attendance script.** Write the expected outcome column into EVIDENCE.md **before T0**. Everyone not listed is Present in every lesson.

| Student | What happens | Expected outcome |
|---|---|---|
| Youssef (4/1) | Absent P1, P2; arrives P3 → **Late** | notice at T0+40; Heba answers **No** → urgent alert; the alert closes when P3 Late is saved; Heba told |
| Omar (5/2) | Absent all day | notice; Dina answers **Yes** → excuse → rejected → re-sent → accepted → all 6 records EXCUSED, including P4–P6 marked **after** acceptance |
| Ziad (4/2) | Absent P1, P2, present from P3 | notice; Rania **doesn't answer** → urgent alert at T0+55 (15 min); closes when P3 Present is saved |
| Mariam (Prep 1/1) | Absent P1, Present P2 (saved before T0+40) | **no** notice (has a present lesson) |
| Adam (5/1) | Absent all day | **no** notice (accepted excuse covers today); records EXCUSED with `"excuseId"` |
| Nour (Prep 1/2) | Late P1, Present after | **no** notice |
| imp05 (4/2) | Absent all day; parent has no app account | write the expected **after** reading `apps/api/src/attendance/jobs.ts`: notice row yes or no; no `"Notification"` row (no user) |
| imp12 (5/1) | Absent all day, sibling of nobody | notice; the parent isn't signed up, as for imp05 |
| All of Prep 1/2 | Class away P5–P6 (exam elsewhere) | not absent in P5–P6 |

- [ ] **L-ATT-1 Before T0.**
  - Each teacher lands on **My class now**. Expected: their own P1 lesson or a not-started state. Paste Hana's and Mona's.
- [ ] **L-ATT-2 At T0+1.**
  - Expected, without a reload: Hana sees 4/1 Math and Sherif sees 5/2 Math, every child starting **Present**, with no strap line (L-NOSTRAP-3).
- [ ] **L-ATT-3 P1 registers.** All 6 P1 registers are saved per the script.
  - Read back: `SELECT c.name, s."firstName", r.status, r.source, u.name FROM "AttendanceRecord" r JOIN … WHERE date = today AND "periodId" = P1`. Paste it.
  - Expected: 37 rows, the statuses from the script, and each `"markedById"` = that class's P1 teacher.
- [ ] **L-ATT-4 Teachers can't reach other lessons.**
  - Hana opens 5/2's P1 register: refused in the UI (not listed) and through the API (403); paste it (L-SEC-1).
  - Mona (Arabic everywhere) can open only her own Arabic lessons.
- [ ] **L-ATT-5 At each bell** (T0+25, +60, +85, +120, +145).
  - Expected: Hana's and Mona's screens move to their next own lesson, or "no lesson now", without a reload. They never show someone else's lesson.
  - Paste the text at each bell, compared with their grids.
- [ ] **L-ATT-6 Correction.**
  - Karim marks Ziad Present at 4/2 P1 and sets him back to Absent. Expected: one row, with the latest save.
- [ ] **L-ATT-7 Register overview.**
  - At T0+30, Admin → Attendance register for today, "still to mark" filter. Expected: lists exactly the P2 lessons not yet saved.
  - At the end of the day, expected: only **5/2 P6**.
  - Expected: Today's per-period present/absent counts match a SQL `GROUP BY "periodId", status`. Paste both.
- [ ] **L-ABS-1 Before T0+40.** Expected: 0 `"AbsenceNotice"` rows for today.
- [ ] **L-ABS-2 At T0+40, wait for the job (≤ 2 min).**
  - Expected: notice rows for exactly Youssef, Omar, Ziad, imp12 (+ imp05 per your reading of the code); none for Layla, Mariam, Adam or Nour.
  - Paste the rows and the parents' `"Notification"` title and body.
  - Wording: English as in strings; Arabic masculine for Youssef, Omar, Ziad (check when that parent's app is in Arabic; L-AR-4).
  - Dina gets **one** question (Omar), not two.
- [ ] **L-ABS-3 Sent once.** Expected: the counts are unchanged 3 minutes later.
- [ ] **L-ABS-4 Dina answers Yes for Omar.**
  - Expected: the excuse form opens for today. Send it (Illness, a JPG). Expected: "waiting for the school".
- [ ] **L-ABS-5 Heba answers No for Youssef.**
  - Expected:
    - a red urgent banner on **every** admin page (screenshot two)
    - a Follow-ups urgent item with Heba's phone
    - every admin notified
  - Save P3 Late for Youssef. Expected: the alert closes by itself and Heba is told; paste it.
- [ ] **L-ABS-6 Ziad timeout.**
  - Rania doesn't answer. At T0+55, ±1 min, expected: an urgent alert for Ziad. Paste its creation timestamp.
  - P3 Present. Expected: it closes.
  - Also close another alert manually with a note (staff): paste the stored note.
- [ ] **L-ABS-7 Excuse decisions.**
  - Reject Omar's excuse without a reason: refused. Reject with a reason: Dina reads it.
  - Dina re-sends. Admin accepts. Expected: Omar's P1–P3 records become EXCUSED, and P4–P6 marked Absent afterwards are stored as EXCUSED directly. Paste all 6 rows.
- [ ] **L-ABS-8 Past-day excuse.**
  - Admin opens **last Thursday's** registers from the Attendance register and marks Mariam Absent in P1–P6 for that date. Expected: it opens with everyone Present at the start.
  - Then Rania sends an excuse for last Thursday (within 7 days). Accept it. Expected: those 6 rows become EXCUSED.
- [ ] **L-ABS-9 Refused excuses.**
  - dated 8 days ago: refused
  - a 31-day range: refused
  - Heba, once restricted (L-SEC-4), sending one for Youssef: refused
- [ ] **L-ABS-10 Absences and excuses.**
  - Omar's and Mariam's profiles. Expected: today Excused (green), last Thursday Excused, and the totals. Paste them.
  - Also Youssef: no excuse yet (amber).
- [ ] **L-ABS-11 Saturday.**
  - Admin opens the register for yesterday (Saturday). Expected: "No school today" (weekend), and nothing can be saved. Paste it.
- [ ] **L-ATT-8 Class away.**
  - Admin marks Prep 1/2 away for P5–P6 before P5. Expected: none of its students absent in P5–P6, and the register says why.
- [ ] **L-ATT-9 Past and unassigned lessons.**
  - Hana editing last Thursday: refused (only today's lessons). Paste it.
  - 5/2 Science (no teacher): only Student Affairs can mark it. Sherif's attempt: refused.
- [ ] **L-ATT-10 Social worker.**
  - Nada sees students, attendance and Follow-ups, and resolves an exception with a note.
  - Staff and School settings: refused (UI + API 403).
- [ ] **L-ATT-11 Monday check (optional, next day).**
  - If the run continues to Monday: Adam's Monday absences are stored as EXCUSED from the planned excuse. Otherwise mark BLOCKED (time).

---

### Task 8: Live day, part D: every other module (during and after lessons)

Each line is a check ID. Use the same Action / Expected / Actual / Proof format, with a psql read-back for anything that writes. The expected behaviour is the matching SYSTEM.md section; quote it in Expected.

**Messaging (§5 Messaging)**
- [ ] **L-MSG-1 Teacher announcement.**
  - Hana drafts an announcement to 4/1, attaches a PDF, edits it, and sees the parent count before sending.
  - Expected count: the distinct parents of 4/1, minus restricted ones; compute it from SQL first.
  - Send. Expected: each parent gets **one** notification, including Dina, who has 2 children.
- [ ] **L-MSG-2 Teacher limits.**
  - Expected: Hana cannot target 4/2 or the whole school (UI and API).
- [ ] **L-MSG-3 Read receipts.**
  - Admin announcement to all. Dina opens it. Expected: admin sees "read" for Dina only.
- [ ] **L-MSG-4 Emergency message** (admin only, to every parent).
  - Expected: it shows red at the top of the parent's Today until **I have read this**, and the dashboard's confirmed count goes 0 → 1 → 2.
  - Expected: a teacher cannot send one (403).
- [ ] **L-MSG-5 Polls.**
  - A non-anonymous poll and an anonymous poll, each with 3 answers, multi-choice on one, closing at T0+120.
  - Dina votes, then changes her vote. Expected: admin sees who voted only on the non-anonymous poll.
  - After closing: a change is refused.
- [ ] **L-MSG-6 Chat.**
  - Dina → Hana. Expected: the message arrives live on Hana's screen without a reload, and "Seen" appears once Hana opens it.
  - Paste 2,000 characters. Expected: accepted. 2,001: refused.
  - Dina → Student Affairs: any admin can answer.
- [ ] **L-MSG-7 Meetings.**
  - Hana offers a window today at T0+180 to T0+240 (≥ 2 h ahead), with 15-min slots.
  - Dina (app A) and Amr (app B) tap the **same slot** together. Expected: one gets it, the other is asked to choose another; paste both.
  - Expected: a second booking with Hana on the same day is refused.
  - Dina cancels. Expected: allowed (> 2 h ahead).
  - Hana deletes the window. Expected: Amr is notified.
  - A slot < 2 h ahead: parent cancel refused.
- [ ] **L-MSG-8 Essentials plan.**
  - Owner switches the school to Essentials for a moment. Expected:
    - the app's Messages tab still shows announcements
    - chat, polls and meetings disappear
    - the API refuses them
    - admin sees "Not in your subscription"
  - Switch back to Complete.

**Behaviour (§5 Behaviour)**
- [ ] **L-BEH-1 Teacher praise.**
  - Hana gives Layla praise ★ "kindness", +3, using the ★ on her register row.
  - Expected: Dina **and** Amr each get one notification, the app's School › Behaviour shows it, and the merit total is 3.
- [ ] **L-BEH-2 Incident limits.**
  - Expected: Hana cannot record an incident (403).
  - Admin records an incident about Youssef (moderate, −5, a place, the action taken). Expected: Heba sees nothing until the admin shares it, then exactly one notification.
- [ ] **L-BEH-3 Note dates.**
  - A note dated tomorrow: refused. Dated 31 days back: refused.
- [ ] **L-BEH-4 24-hour edit window.**
  - Hana edits her note now. Expected: allowed.
  - Then, on `school_live` only, run `UPDATE "BehaviourNote" SET "createdAt" = now() - interval '25 hours' WHERE id = …`. Record the SQL in the evidence; this is the one permitted clock shortcut, because waiting 24 h is not practical.
  - Expected: Hana's edit is refused and the admin's edit is allowed.
  - Expected: both edits appear in the Activity log.

**Academics (§5 Academics)**
- [ ] **L-ACA-1 Assessments.**
  - Hana creates a Math quiz (max 20, weight 1) and a midterm (max 50, weight 3) for 4/1.
  - Expected: a date outside the school year is refused.
  - **At scale:** every teacher also creates one quiz for **each** of their subject-class pairs (about 20 assessments), and enters marks for every student in them, with whole numbers 0–20 of your choosing written in EVIDENCE.md before entry.
  - Expected: each teacher's Gradebook lists only their own pairs. Paste Mona's list (6 Arabic classes) and Sherif's.
  - Expected: a SQL `count(*)` of `"Mark"` per assessment equals the class size.
- [ ] **L-ACA-2 Marks.**
  - Layla 17/20 and 42.5/50.
  - Youssef: Abs on the quiz (unexcused), then 40/50.
  - An imported student: Abs pressed twice on the quiz (excused), then 25/50.
  - 21/20: refused. 12.345: refused or rounded (paste which).
  - Expected term percentages, computed by hand **before** reading:
    - Layla: (1·0.85 + 3·0.85) / 4 = **85.00%**
    - Youssef: (1·0 + 3·0.8) / 4 = **60.00%**
    - imported student: excused quiz left out → 25/50 = **50.00%**
  - Paste the gradebook values.
- [ ] **L-ACA-3 Grade-band boundary.**
  - Arrange a score that gives **84.99%** under the national bands (for example a single assessment, max 10 000, score 8 499). Expected band: "Very good", not "Excellent".
- [ ] **L-ACA-4 Publishing.**
  - Before publishing, Dina's Grades view shows nothing for the quiz.
  - Publish. Expected: one notification per parent, and the app list groups the same day's marks for one child into one row ("N new marks for Layla").
  - Change a published mark. Expected: the parent sees the new value at once.
  - Expected: Hana cannot unpublish (only Student Affairs can), and an assessment with published marks cannot be deleted.
- [ ] **L-ACA-5 Who sees which subject.**
  - Expected: Karim cannot open Hana's Math in 4/1 (403).
  - Expected: Hana, as class teacher of 4/1, can **read** English but not write it.
- [ ] **L-ACA-6 Exams.**
  - Two exams for 4/1 that overlap: refused. Two classes in one room at once: refused.
  - Exam timetable print view: screenshot.
  - Dina sees upcoming exams even unpublished.
- [ ] **L-ACA-7 Report cards.**
  - Prepare **4/1 and 5/2**, term 1.
  - 4/1: Hana comments on Math and Science, Karim on English, Mona on Arabic, Hana as class teacher, admin as principal (with the principal's name from settings).
  - 5/2: Sherif as class teacher. Science has no teacher, so only Student Affairs can comment on it; confirm Sherif can't.
  - Expected: Omar's card counts today as an **excused** day, and Youssef's counts today as late or present per the whole-day rule. Compute the expected day counts from `"AttendanceRecord"` first.
  - Publish, then change a mark. Expected: the published card is unchanged (frozen).
  - Unpublish. Expected: the parent no longer sees it.
  - Republish. Print page in EN and AR: screenshots, A4, crest present.
  - Days at school on the card match `"AttendanceRecord"` (whole days only).
- [ ] **L-ACA-8 Grade-band edits.**
  - School settings → grade bands: edit national bands, then **Reset to default**. Expected: Excellent 85, Very good 75, Good 65, Pass 50.

**Activities (§5 Clubs, Trips, Events)**
- [ ] **L-ACT-1 Clubs.**
  - Chess: 1 place, Primary 4, supervisor Hana, sign-up open.
  - Art: fee 300 (paid activities on).
  - Dina joins Layla to Chess. Expected: enrolled.
  - Heba joins Youssef. Expected: waiting list #1.
  - Dina takes Layla out. Expected: Youssef moves up and Heba is told.
  - Admin adds a student to full Chess. Expected: allowed, with an entry in the Activity log. Mark the Art fee paid.
  - Hana takes Chess attendance (if Chess meets today). Expected: Karim sees the catalogue only.
- [ ] **L-ACT-2 Trip permission.**
  - A trip for 4/1 on **Monday** (the next school day), taking P1–P2, fee 150, leader Hana, deadline today at T0+150.
  - Draft: no parent sees it.
  - Open. Expected: the 4/1 parents are notified (not the restricted one, see L-SEC-4).
  - Dina signs "Dina Ahmed" with Yes. Expected: Amr is told who answered.
  - Amr answers No. Expected: the latest answer stands.
  - Expected: the Activity log shows both answers, each with the typed name.
  - "Copy phone numbers of those waiting": paste the clipboard text.
  - Change the fee. Expected: the parents who answered are told.
- [ ] **L-ACT-3 Closing and cancelling.**
  - After the deadline, the slip is closed for parents.
  - **Close answers.** Expected: `"AttendanceRecord"` rows with ON_TRIP for the students with permission, P1–P2, on the trip date. Paste the rows.
  - **Cancel** the trip. Expected: exactly those rows are gone (count before and after), and the parents are told.
  - Headcount: make a second trip dated **today** (if a school day), open, answer, close, then tap on-bus and back. Expected: "On the bus 1 of N", "Back 1 of N".
- [ ] **L-ACT-4 Events and calendar.**
  - An event for 4/1 with 3 photos (JPEG, PNG, WebP).
  - Upload a 2.5 MB image: refused. A `.jpg` that holds text bytes: refused.
  - Publish. Expected: the 4/1 parents are notified once.
  - Calendar in the app: Dina with "all children" shows Layla's event, trip and exam, and Omar's items, each item naming its child. The holidays and the mid-year break show in January.

---

### Task 9: Security, no-straps and language sweeps

- [ ] **L-SEC-1 Other teachers' lessons.** Hana opening Karim's lesson: covered in L-ATT-4.
- [ ] **L-SEC-2 School-wide data.**
  - Hana calls the day summary, the student list and the exceptions list. Expected: 403 each; paste them.
- [ ] **L-SEC-3 Parents and the dashboard.**
  - Dina signs in on the dashboard. Expected: refused. Her API call for another family's student is refused.
- [ ] **L-SEC-4 Restricted parent.**
  - Admin restricts **Heba** for Youssef. Then:
    - Hana marks Youssef absent
    - a 4/1 announcement is sent
    - a praise note for Youssef is shared
    - marks are published
    - a trip is opened
  - Expected: Heba has **0** new `"Notification"` rows (count before and after), and the app no longer lists Youssef.
  - Expected: Heba can't open Youssef's chat, and teachers can't write to her.
- [ ] **L-SEC-5 Sign out of all devices.**
  - Dina is signed in on 3012 and 3013. She presses "Sign out of all devices" on one. Expected: the other's next request returns 401.
- [ ] **L-NOSTRAP-1** Admin menu: no "Where students are", no "Smart band readers" or Devices. Paste the menu text.
- [ ] **L-NOSTRAP-2** Today: no "came in through the gate". A student page: no "Where today".
- [ ] **L-NOSTRAP-3** Register: no strap line (from L-ATT-2).
- [ ] **L-NOSTRAP-4** Excel template: no strap column (from L-SET-13).
- [ ] **L-NOSTRAP-5** App: no tracking consent and no location (from L-PAR-4).
- [ ] **L-NOSTRAP-6** API: every Devices route refuses for this school (gateways, straps, rules). Paste each.
- [ ] **L-AR-1 Arabic mirroring.**
  - Switch the dashboard to عربي. Expected: right-to-left, Naskh headings. Screenshots of Today, Attendance register, Students.
- [ ] **L-AR-2 Plural forms.**
  - Counts read «طالب واحد», «طالبان», «3 طلاب», «24 طالبًا» wherever counts show. Make 4/1 hold 1, 2 and 3 students in turn by filtering or moving students only if needed. Otherwise read the counts that exist and check each against `arN`'s rules.
- [ ] **L-AR-3 Staff titles.** «مس Hana Nabil», «مستر Karim Fawzy».
- [ ] **L-AR-4 Child's gender.**
  - Parent app in Arabic. Expected: Omar's absence question uses the masculine form and Layla's notifications the feminine form, for example «وصلت»/«غابت» against «وصل»/«غاب». Paste both bodies from `"Notification"` and from the screen.
- [ ] **L-AR-5 Latin digits.**
  - Expected: times and codes inside Arabic text show Latin digits and run left to right (08:40, not ٠٨:٤٠). Screenshot.
- [ ] **L-AR-6 Vocabulary.**
  - Grep visible page text (get_page_text) on 10 main pages in both languages for the forbidden words "strap", "gateway" and "RSSI", and for American spellings ("enrollment", "color", "authorized").
  - Expected: none. Check the fixed vocabulary table in CLAUDE.md against the menu labels.
- [ ] **L-LOOK-1 Design tokens.**
  - Via javascript_tool `getComputedStyle`, read the body background (`#F6F4EF` light), the primary button background (`#1B2A4E`) and the panel border radius (10px).
  - Dark mode (emulate `prefers-color-scheme: dark`): the action colour becomes `#D6BA75`. Paste the values.
- [ ] **L-LOOK-2 Keyboard.**
  - Tab through New enrolment. Expected: a visible focus ring on every field. Screenshot 3 of them.
- [ ] **L-AUD-1 Activity log.**
  - Expected entries for at least: a student created, a register changed, an excuse accepted, a forced club add, a trip answer, a note edit. Each shows who and when. Paste them.

---

### Task 10: Close out

- [ ] **Step 1: Stop the processes and the cluster.**
  - Stop the dashboard, the parent apps and the API.
  - Run `pg_ctl -D <scratchpad>\pgtest -m fast stop`.
  - Keep the cluster folder until Ahmed has read the report.
- [ ] **Step 2: Junk sweep.**
  - Run `git status --short`. Expected: only `docs/test-runs/…` and this plan as new. No product file is modified.
  - If `package-lock.json` or `pubspec.lock` changed, `git restore` them.
  - Delete the zero-byte junk files you created (see Global Constraints).
- [ ] **Step 3: Summary at the top of EVIDENCE.md.**
  - Counts of PASS, FAIL and BLOCKED per phase.
  - The T0 timeline as it really ran: planned time against the actual time each job fired. For example: absence question planned T0+40, first notice row created at <timestamp>.
  - The top 5 findings by severity.
- [ ] **Step 4: Report to Ahmed in chat.**
  - The three phase totals.
  - Every blocker and major finding, each with its ID and its one-line actual output.
  - The path to the evidence folder.
  - No claims without an evidence ID.

---

## Notes for the executor

- **Where things live.**
  - Routes: Grep `apps/api/src/**/*.controller.ts`.
  - Tables: Prisma model names quoted as-is, for example `"AttendanceRecord"`, `"AbsenceNotice"`, `"Notification"`, `"Excuse"`, `"BehaviourNote"`, `"TripConsent"`. There is no `@@map`.
  - Dashboard words: `apps/web/lib/strings.ts`. App words: `apps/parent/lib/strings.dart`. Use them to find the exact expected wording before a check.
- **When a check depends on a failed earlier one,** mark it BLOCKED with the earlier ID, and set up its own preconditions by another route if you can (for example SQL `INSERT` on `school_live`, recorded).
- **Pacing.**
  - Phase 1–2: about 30 min.
  - Task 5–6: about 90 min (that is what T0 allows for). Start on Sunday early enough that T0+170 ends in school hours.
  - Task 7: tied to the clock.
  - Task 8–9: about 3–4 h. Many Task 8 checks fit into the gaps between lessons on Sunday; do them then.
  - Don't rush the timed checks: a job that fires late is a finding, and so is one that fires early.
