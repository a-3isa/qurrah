# Pilot Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Get from "built, nothing sold" to a signed free manual-mode pilot for the February 2027 term, with the system running safely in production.

**Architecture:** The plan has three parts. Part A is Ahmed's own business work: the name, prices, the legal position, sales and kill criteria. It is not code, and every task ends in a written decision or a booked meeting. Part B is the only code: a "register not taken" follow-up that closes the silent-miss gap in manual mode, and a health check plus job heartbeat so a failed 08:15 run gets noticed. Part C turns the system into a live service: a production deploy, backups, a real push on a real phone, a runbook, and pilot onboarding.

**Tech Stack:** NestJS 11, Prisma 6, PostgreSQL 16, Next.js 15, Flutter. An external heartbeat monitor (Healthchecks.io free tier or similar) and an uptime monitor.

**Spec:** `docs/superpowers/specs/2026-12-18-council-verdict.md`

## Global Constraints

- **Feature freeze:** no PR unless a named school asked for it or it blocks the pilot. Part B is the whole of the allowed new code.
- Every rule in `CLAUDE.md` applies: Cairo time with the helpers in `apps/api/src/common/time.ts`, British spelling, refined Arabic, fixed vocabulary, roles enforced in the API, schema changes shipped with a migration, CI green, no test that depends on the time of day.
- Staff-facing Arabic uses gender-neutral noun forms. Every new server sentence for staff goes in `apps/api/src/common/staff-text.ts`, with its Arabic pattern in `SERVER_AR` (`apps/web/lib/i18n.tsx`) and a sample in `apps/web/lib/i18n.test.ts`.
- Never run `prisma migrate reset`, `DROP` or `TRUNCATE` without asking Ahmed. Tests use a database whose name ends in `_test`.
- School names, contacts and meeting notes stay **outside the repository**, in Ahmed's own sheet or notes.
- Never paste secrets into chat. Ahmed sets them on the server himself.
- Weeks are Egyptian work weeks (Sunday to Thursday). Week 1 = 20–24 December 2026.

## Review Focus

1. **A lesson with no teacher assigned** (`teacherId` null): the follow-up must still be raised, with a sentence that names no teacher. Test in Task B1.
2. **A partly marked register** (the teacher saved some children, or a trip wrote `ON_TRIP` for a few): it still counts as not taken, because "taken" means every active student in the class has a record, the same rule as the dashboard's "Done". Test in Task B1.
3. **A day the school is closed** (weekend, holiday, mid-year break): no follow-ups. Test in Task B1.
4. **A step of the minute job throws:** the heartbeat reports failure and names the step, and the other steps still run. Test in Task B2.
5. **The heartbeat address is unreachable or slow:** the minute job must not hang or fail because of it. Test in Task B2.

---

## Part A — Ahmed's business tasks (no code)

Each task ends with a written result. Claude can draft documents and do research, but every decision is Ahmed's.

### Task A1: Clear the desk (Week 1, Sunday, one sitting)

- [ ] **Step 1: Merge the minor and patch Dependabot PRs once CI is green on each:** #56 (npm minor/patch group), #55 (shared_preferences), #47 (firebase_core), #46 (firebase_messaging).
- [ ] **Step 2: Close the major bumps with a comment, "Deferred until after the pilot (feature freeze)":** #45 (cupertino_icons 2), #43 (@types/node 26), #42 (@nestjs/websockets 12, which doesn't match NestJS 11 core), #41 (vitest 5).
- [ ] **Step 3: Decide the two stale PRs.** #57 (the manual test record): merge it, since the test runs are already kept in the repo (PR #65). #50 (desk test broker and fake strap): mark it draft and leave it for Task A9.
- [ ] **Step 4: Decide the local `chore/docker` branch:** push it as a PR for Task C1 if Docker is the deploy route, otherwise delete it.
- [ ] **Step 5: Add a "Feature freeze until the pilot signs" line to the top of `PLAN.md` section 6, with the gate rule.**

Done when: `gh pr list --state open` shows only #50 (draft) and anything Task C1 needs.

### Task A2: Lock the name (Week 1, Sunday)

- [ ] **Step 1: Check "Qurrah" / «قُرّة».** Search the Egyptian Trademark Office for classes 9, 38, 41 and 42, check the `.com`, `.com.eg` and `.app` domains, and check the Play Store and App Store for an app of the same name.
- [ ] **Step 2: Decide.** If the name is clear, buy the domain; if not, pick the next candidate and repeat Step 1 the same day. Record it as decision A7 in `PLAN.md` section 8, with the Latin and Arabic spellings.
- [ ] **Step 3: Redeploy the sales site under the name** (`d:\school-system\school-site`; follow the deploy steps in that repo's memory note: build with the final `NEXT_PUBLIC_SITE_URL`, then deploy).
- [ ] **Step 4: Send a test enquiry through the live contact form from your phone.** If the email doesn't arrive within 10 minutes, remove the form and keep WhatsApp as the only call to action.
- [ ] **Step 5: Put the name in the dashboard title, the parent app name and the email sender.** This is the one allowed copy change.

Done when: the domain is bought, the site is live under it, and an enquiry has arrived.

### Task A3: Set the three numbers (Week 1, Sunday, same sitting as A2)

- [ ] **Step 1: Work out the floor per student per year** = hosting (Task C1 quote ÷ expected students) + WhatsApp sign-up codes (one per parent, about two per student, at Meta's Egypt authentication rate) + email + support (your hours × hourly value ÷ students). Write the sum down.
- [ ] **Step 2: Set the ceiling** as a share of yearly tuition at a typical target school (use a published fee list). Start at 1–2%.
- [ ] **Step 3: Pick three numbers:** the Essentials price per student per year (between floor and ceiling), the setup fee (a base amount plus a per-student import charge), and the pilot terms: the February 2027 term free, the stated price from September 2027, and a written case study and testimonial in return.
- [ ] **Step 4: Record them in `PLAN.md` section 9 under "Price lines", plus decision A8 in section 8.**

Done when: you can say all three numbers out loud without looking.

### Task A4: Runway and kill criteria (Week 1)

- [ ] **Step 1: Write down the months of runway you have** (savings ÷ monthly need). Keep it private, not in the repo.
- [ ] **Step 2: Add decision A9 to `PLAN.md` section 8, the checkpoints:**
  - **31 January 2027:** at least 10 school meetings held and one pilot verbally agreed. If not, bring in a sales partner (Task A8).
  - **31 March 2027:** a pilot running with parents signed up and at least one paid contract for September. If not, change the offer (narrower or different buyer) or stop.
- [ ] **Step 3: Put both dates in your calendar.**

### Task A5: The one-page answer for directors and parents (Week 1–2)

Depends on A2, A3, and C1 Step 1 (the hosting region).

- [ ] **Step 1: Claude drafts `docs/sales/one-pager.md` in English and Arabic.** It answers six questions:
  - Where is the data kept?
  - Who can see it?
  - Does it leave Egypt?
  - What does it cost?
  - Who installs it and who supports it?
  - What happens if Ahmed is unavailable?
  
  The answers come from `docs/SYSTEM.md` (roles, consent, parents see only their own children, staff see only their own school) plus the decisions in A2, A3 and C1. It makes no claim the code can't back. Lead with the narrow promise: "Parents are told reliably when their child is absent."
- [ ] **Step 2: Ahmed corrects the draft and approves it, then prints 20 copies.**
- [ ] **Step 3: Add a "What happens if I'm unavailable" answer:**
  - a named backup person with read access to the runbook (Task C3)
  - the managed database with backups
  - manual mode needing no hardware visit

### Task A6: The legal position (Weeks 1–3)

- [ ] **Step 1: Book one paid consultation with an Egyptian lawyer who knows Law 151/2020.** Bring three questions:
  1. May children's attendance data be hosted outside Egypt, and on what terms?
  2. Do we need a licence or registration with the data protection centre?
  3. What must the data-processing agreement with each school say?
- [ ] **Step 2: Until the answer comes, mark hosting as "pending legal review" in `docs/OPERATIONS.md` and in the one-pager.**
- [ ] **Step 3: Get a short data-processing agreement and a pilot agreement** (free term, no warranty on hardware, data deleted on request, case study consent) from the same lawyer.
- [ ] **Step 4: Ask the first two schools you meet how the Ministry of Education treats wearables and parent tracking apps.** Record the answers as decision A10. Only bands raise this question, not manual mode.

### Task A7: Sell (Weeks 1–7)

- [ ] **Step 1: List 20 target schools in your own sheet** (outside the repo). Columns: school, type (language / international / national), fees band, area, decision maker, your warm link, status, next step, date.
- [ ] **Step 2: Contact every warm link first** (family, friends who teach or have children at a target school). Ask for 20 minutes with the owner, director or head of Student Affairs.
- [ ] **Step 3: Targets:** 5 meetings booked by **31 December 2026**, 10 held by **31 January 2027**.
- [ ] **Step 4: At each meeting, run the silent demo.** Sit a director, a teacher and, if possible, a parent in front of the production demo school (Task C1). Give each one task:
  - director: "find who is absent today"
  - teacher: "take the register for period 2"
  - parent: "find out where your child is"
  
  Say nothing and note every hesitation.
- [ ] **Step 5: Ask the teacher-habit questions at every school and log the answers:**
  - Is there a PC or tablet in each classroom?
  - How is the register taken today: paper, an SIS, or not every period?
  - Who chases a missing register?
  - Which system do they use now?
  - What would make them switch?
- [ ] **Step 6: After each meeting, write the three biggest confusions and any request in your notes.** A request that more than one school makes is the only route back to a code PR (the gate rule).
- [ ] **Step 7: Close the pilot.** Offer the A3 pilot terms with the A6 agreement. Signed = Part C Task C4 starts.

Weekly measure, every Thursday: meetings booked, meetings held, pilots offered, pilots signed. PRs merged is not a measure.

### Task A8: Decide on a sales partner (by 31 January 2027)

- [ ] **Step 1: On 31 January, compare the A7 numbers with the A4 checkpoint.**
- [ ] **Step 2: If the checkpoint is missed, or you dread the meetings, look for one school insider:** a retired principal or a former head of Student Affairs with a network. Offer a commission per signed school (for example, 20% of the first-year software fee) or equity if it works.
- [ ] **Step 3: Record the decision as A11 in `PLAN.md` section 8.**

### Task A9: Hardware proof project (starts only after a pilot signs)

- [ ] **Step 1: Buy 30 real FSC-BP107D bands and two spare ESP32 readers.**
- [ ] **Step 2: Fix the band board brown-out on Bluetooth start** (supply first: a bulk capacitor and a proper 3.3 V regulator; then the board).
- [ ] **Step 3: At the pilot school, after hours:**
  - range through real walls and doorways (HW-6)
  - readers restarting after a power cut
  - two weeks of battery readings
  
  Record the results in `docs/test-runs/hardware-<date>/`.
- [ ] **Step 4: Decide whether automatic mode is offered from September 2027.** Until this task passes, the sales site and the one-pager list bands as "coming".

---

## Part B — The allowed code

### Task B1: "Register not taken" follow-up

A manual-mode lesson whose register is not complete 10 minutes after it starts raises one follow-up for Student Affairs. Taking the full register resolves it. It closes the gap where a forgotten register sends parents nothing.

**Files:**
- Modify: `apps/api/prisma/schema.prisma` (`enum ExceptionType`, around line 750): add `REGISTER_NOT_TAKEN // a manual school's lesson has no full register 10 minutes after it began`
- Create: `apps/api/prisma/migrations/<timestamp>_register_not_taken/migration.sql` with `npx prisma migrate dev --name register_not_taken`
- Create: `apps/api/src/attendance/register-reminders.ts`
- Modify: `apps/api/src/common/staff-text.ts`
- Modify: `apps/api/src/attendance/attendance.ts` (`AttendanceJobs` constructor and `tick` steps; `AttendanceModule` providers)
- Modify: `apps/api/src/attendance/attendance.service.ts` (`mark`, line ~186)
- Modify: `apps/api/src/attendance/jobs.spec.ts`
- Modify: `apps/web/lib/strings.ts` (the four `ExceptionType` label maps, lines ~286, ~501, ~861, ~1075)
- Modify: `apps/web/lib/i18n.tsx` (`SERVER_AR`)
- Modify: `apps/web/lib/i18n.test.ts` (staffText samples, line ~131)
- Modify: `docs/SYSTEM.md` (attendance section: one paragraph on the follow-up)
- Test: `apps/api/test/register-reminder.e2e-spec.ts`

**Interfaces:**
- Produces:
  - `export const REGISTER_GRACE_MINUTES = 10;`
  - `@Injectable() export class RegisterReminders { constructor(prisma: PrismaService, calendar: SchoolCalendar); check(now?: Date): Promise<number> }`. It returns the number of follow-ups raised.
  - `staffText.registerNotTaken(l: LessonRef, teacher: string | null): string`. With a teacher: `` `The register for ${subject} with ${cls} (period ${n}) hasn’t been taken yet. Teacher: ${teacher}.` `` Without: `` `The register for ${subject} with ${cls} (period ${n}) hasn’t been taken yet.` ``
  - Dedupe key: `` `REGISTER_NOT_TAKEN:${classId}:${periodId}:${date}` ``

**Rules `check(now)` applies, per school:**
- Attendance module on, and `attendanceMode = MANUAL`. Automatic schools already get `GATEWAY_OFFLINE` follow-ups.
- The day is a school day and `SchoolCalendar.isOpen` (as in `sendAbsenceNotices`).
- For each of today's `TimetableEntry` rows whose period started at least `REGISTER_GRACE_MINUTES` ago (school time, `localParts` / `toMinutes`), and whose class has at least one active student:
  - The register counts as taken when the number of `AttendanceRecord` rows for (classId, periodId, date) is at least the number of active students in the class. This is the dashboard's "Done" rule in `apps/web/components/Lessons.tsx`.
  - If it isn't taken, raise `AttendanceException` with the type `REGISTER_NOT_TAKEN`, `classId`, `periodId`, the date, `message = staffText.registerNotTaken(...)` and the dedupe key, using `createMany({ skipDuplicates: true })`.
- Count the records with one `groupBy`, as `myLessons` does. Don't query per lesson.

- [ ] **Step 1: Write the failing e2e tests.** Copy the setup pattern of `test/no-straps.e2e-spec.ts`:
  - a school open every day, with `wideYear()`
  - classes 4-A (teacher Hana) and 4-B (no teacher), each with 2 students
  - class 4-C with no active students
  - period 1, 09:00–09:45, on today's weekday
  
  Always call `app.get(RegisterReminders).check(new Date(cairoAt(today, 'HH:MM')))` with an explicit time, so the test never depends on the clock.

```ts
it('raises nothing before ten minutes into the lesson', async () => {
  expect(await reminders.check(new Date(cairoAt(today, '09:09')))).toBe(0);
});
it('raises one follow-up per unmarked lesson ten minutes in, naming the teacher if there is one', async () => {
  expect(await reminders.check(new Date(cairoAt(today, '09:10')))).toBe(2);
  const rows = await prisma.attendanceException.findMany({ where: { schoolId, type: 'REGISTER_NOT_TAKEN' }, orderBy: { message: 'asc' } });
  expect(rows.map((r) => r.message)).toEqual([
    'The register for Math with 4-A (period 1) hasn’t been taken yet. Teacher: Hana.',
    'The register for Math with 4-B (period 1) hasn’t been taken yet.',
  ]);
  expect(rows.every((r) => r.status === 'OPEN' && r.periodId === periodId)).toBe(true);
});
it('never raises the same lesson twice', async () => {
  expect(await reminders.check(new Date(cairoAt(today, '09:20')))).toBe(0);
});
it('still counts a partly marked register as not taken', async () => { /* mark 1 of 2 in 4-A via POST attendance as Hana; the 4-A row stays OPEN */ });
it('resolves the follow-up when the full register is taken', async () => {
  // Hana marks both 4-A students
  const row = await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: `REGISTER_NOT_TAKEN:${classA}:${periodId}:${today}` } });
  expect(row.status).toBe('RESOLVED');
  expect(row.note).toBe('Register taken');
});
it('skips a class with no active students', async () => { /* no row with classId 4-C */ });
it('skips a closed day', async () => { /* add a Holiday on today, fresh period/date, check returns 0 */ });
it('skips automatic schools', async () => { /* prisma.school.update attendanceMode AUTOMATIC, new date key, check returns 0 */ });
```

- [ ] **Step 2: Run the tests to confirm they fail.**
  Run: `cd apps/api && npm run test:e2e -- register-reminder`
  Expected: FAIL. `RegisterReminders` can't be resolved, and the enum value doesn't exist.

- [ ] **Step 3: Add the enum value and create the migration.**
  Run: `cd apps/api && npx prisma migrate dev --name register_not_taken`
  Expected: a new folder holding `ALTER TYPE "ExceptionType" ADD VALUE 'REGISTER_NOT_TAKEN';`

- [ ] **Step 4: Implement `staffText.registerNotTaken`, then `RegisterReminders.check` in `register-reminders.ts`.** Register the class in `AttendanceModule` providers, inject it into `AttendanceJobs`, and add the step `['register reminders', () => this.reminders.check(now)]` straight after `'evaluator'`, so a reminder raised at 08:10 is in place before the 08:15 notices.

- [ ] **Step 5: In `AttendanceService.mark`, after the records are saved, resolve the follow-up.** Find any OPEN `REGISTER_NOT_TAKEN` exception for (schoolId, classId, periodId, date) and resolve it once the class's record count reaches its active-student count. Set `resolvedById = user.id`, `resolvedAt = now` and `note = 'Register taken'`.

- [ ] **Step 6: Update `jobs.spec.ts`.** Pass `{ check: step('reminders') }` to the constructor in its new position, and make the expected order `['evaluator', 'reminders', 'absence', 'approved', 'alerts', 'trips', 'flush']` in both order tests.

- [ ] **Step 7: Add the dashboard words.**
  - The label `REGISTER_NOT_TAKEN: 'Register not taken'` / `'لم يُرصد الحضور'`, in all four label maps.
  - In `SERVER_AR`, two patterns:
    - `/^The register for (.+) with (.+) \(period (\d+)\) hasn’t been taken yet\. Teacher: (.+)\.$/` → `` `لم يُرصد الحضور بعد في حصة ${sub} لفصل ${c} (الحصة ${p}). المعلم: ${x(t)}.` ``
    - the same without the teacher → `` `لم يُرصد الحضور بعد في حصة ${sub} لفصل ${c} (الحصة ${p}).` ``
    - Follow the `x()` usage of the neighbouring patterns for Latin names.
  - Add `registerNotTaken` samples (with and without a teacher) to `i18n.test.ts`.

- [ ] **Step 8: Run everything.**
  Run: `cd apps/api && npx tsc --noEmit -p . && npm test && npm run test:e2e -- register-reminder` and `cd apps/web && npx tsc --noEmit -p . && npx vitest run lib/i18n.test.ts`
  Expected: all PASS.

- [ ] **Step 9: Add one paragraph to `docs/SYSTEM.md`, in the attendance section, saying what Student Affairs sees and when. Then commit.**

```bash
git add apps/api/prisma apps/api/src apps/api/test/register-reminder.e2e-spec.ts apps/web/lib docs/SYSTEM.md
git commit -m "Tell Student Affairs when a register hasn't been taken"
```

### Task B2: Health check and job heartbeat

The server reports whether it and its database are alive, and the minute job tells an outside monitor after every run. Ahmed gets an email or a Telegram message if the 08:15 run fails or stops.

**Files:**
- Create: `apps/api/src/health/health.ts` (controller and module)
- Create: `apps/api/src/attendance/heartbeat.ts`
- Modify: `apps/api/src/app.module.ts` (import `HealthModule`)
- Modify: `apps/api/src/attendance/attendance.ts` (`tick` collects failed step names and calls the heartbeat)
- Modify: `apps/api/.env.example` (`JOBS_HEARTBEAT_URL=`)
- Modify: `docs/OPERATIONS.md` (settings table row and a "Monitoring" section)
- Test: `apps/api/src/attendance/heartbeat.spec.ts`, `apps/api/src/attendance/jobs.spec.ts`, `apps/api/test/core.e2e-spec.ts` (one health test)

**Interfaces:**
- Produces:
  - `GET /api/health` (marked `@Public()`). It returns `200 { ok: true, db: true, lastTickAt: string | null }`, or `503 { ok: false, db: false }` when `SELECT 1` fails.
  - `@Injectable() export class Heartbeat { constructor(); report(failed: string[]): Promise<void>; lastTickAt: Date | null }`
    - Reads `JOBS_HEARTBEAT_URL` once.
    - When it isn't set, it only records `lastTickAt`.
    - When it is set, it does a GET to the URL if `failed` is empty, otherwise a POST to `${url}/fail` with the body `failed.join(', ')`.
    - It uses `fetch` with `AbortSignal.timeout(5000)` and catches every error. Monitoring must never break the job.
  - `AttendanceJobs.tick` calls `await this.heartbeat.report(failedStepNames)` once at the end, inside the `finally`.
  - `Heartbeat` is provided and exported by `AttendanceModule`. `HealthModule` imports `AttendanceModule` to read `lastTickAt`.

- [ ] **Step 1: Write the failing unit tests.** Mock global `fetch`.

```ts
it('pings the address when every step succeeded', async () => { /* report([]) → fetch called once with (url, GET-ish) */ });
it('reports failure with the step names', async () => { /* report(['absence notices']) → fetch(`${url}/fail`, { method: 'POST', body: 'absence notices' }) */ });
it('does nothing but record the time when no address is set', async () => { /* fetch not called; lastTickAt set */ });
it('never throws when the monitor is down', async () => { /* fetch rejects → report resolves */ });
// jobs.spec.ts
it('tells the heartbeat which steps failed', async () => { /* make('absence') → report called with ['absence notices'] */ });
// core.e2e-spec.ts
it('answers the health check without signing in', async () => { /* GET /api/health → 200, ok: true, db: true */ });
```

- [ ] **Step 2: Run the tests to confirm they fail.**
  Run: `cd apps/api && npx jest src/attendance/heartbeat.spec.ts src/attendance/jobs.spec.ts`
  Expected: FAIL. `Heartbeat` is not defined.

- [ ] **Step 3: Implement `Heartbeat`, add the health controller, and wire both into `tick`.** Keep the existing per-step `try/catch`, and push the step name into `failed` in its `catch`.

- [ ] **Step 4: Run the tests to confirm they pass.**
  Run: `cd apps/api && npx tsc --noEmit -p . && npm test && npm run test:e2e -- core`
  Expected: PASS.

- [ ] **Step 5: Document it in `docs/OPERATIONS.md`, under "Monitoring".** Cover:
  - creating a check at the monitor with a 2-minute period and a 3-minute grace
  - putting its ping URL in `JOBS_HEARTBEAT_URL`
  - adding an uptime monitor on `https://<api>/api/health` every 5 minutes
  - routing both monitors' alerts to Ahmed's phone

  Then commit.

```bash
git add apps/api/src apps/api/test apps/api/.env.example docs/OPERATIONS.md
git commit -m "Report the minute job to a monitor and add a health check"
```

Ship B1 and B2 as one PR, `feat/pilot-safety`, after `/check` passes.

---

## Part C — Run it for real

### Task C1: Production deploy (Weeks 2–3)

- [ ] **Step 1: Choose the host.** Claude compares two or three options:
  - a managed Postgres with daily backups and point-in-time restore
  - a small app server or container service
  - for each: region, monthly cost in EGP, and a Law 151 note
  
  Ahmed picks one. Prefer a region close to Egypt (EU / Middle East) until the A6 legal answer comes. Record the choice in `docs/OPERATIONS.md`, with "pending legal review" until then.
- [ ] **Step 2: Domain and HTTPS** under the A2 name: `app.<domain>` for the dashboard, `api.<domain>`, and `parents.<domain>` for the parent web app.
- [ ] **Step 3: Ahmed sets every value in the `docs/OPERATIONS.md` settings table on the server himself.** That covers `NODE_ENV=production`, `JWT_SECRET`, `CORS_ORIGINS`, SMTP, WhatsApp and Firebase. Leave out MQTT: the pilot runs in manual mode.
- [ ] **Step 4: Deploy the API (`npx prisma migrate deploy`) and the dashboard.** Check that `GET https://api.<domain>/api/health` returns `ok: true`.
- [ ] **Step 5: Restrict the Firebase keys** (follow `docs/OPERATIONS.md`, "Restrict the Firebase keys").
- [ ] **Step 6: Get a real push on a real phone.** Install the Android app pointing at production (`--dart-define=API_URL=https://api.<domain>/api`) on Ahmed's phone. Sign up as a parent of a demo child, have the demo admin mark that child Absent in period 1, and wait for the notice time. Done when the phone shows "… didn't come to school today" and the app lists it.
- [ ] **Step 7: Create the demo school on production** (`apps/api/scripts/demo.ts`). That script, not `demo-plain.ts`, which is out of date. Use it in every sales meeting.
- [ ] **Step 8: Set up both monitors** (Task B2 Step 5) and test the alert. Stop the API for 5 minutes and check that the alert reaches the phone.

### Task C2: Backups and a restore drill (Week 3)

- [ ] **Step 1: Turn on the host's daily backups with at least 14 days kept, and point-in-time restore if offered.**
- [ ] **Step 2: Run a restore drill.** Restore last night's backup into a new database whose name ends in `_restore_drill`, point a local API at it, sign in as the demo admin, and see today's data. Then delete that copy. Write the steps and the time it took into `docs/OPERATIONS.md`, under "Backups and restore".
- [ ] **Step 3: Repeat the drill every term.** Put it in the calendar.

### Task C3: Runbook and a drill without agents (Week 3)

- [ ] **Step 1: Claude drafts `docs/RUNBOOK.md`.** Each entry has symptoms, what to check (the exact SQL or URL), what to do, and what to tell the school and the parents, in both languages. The entries:
  1. A parent calls: "I got an absence message but my child is at school." Find the record, correct the mark, and check that the parent got the "now in …" follow-up. Apologise in the school's name.
  2. "Nobody got the 08:15 message." Check the heartbeat history, `Notification` rows with `sentAt` null, and Firebase settings.
  3. The site is down. Health check, host status, logs, restart.
  4. A teacher forgot the register. Find the `REGISTER_NOT_TAKEN` follow-up and have Student Affairs mark the lesson.
  5. Restore from backup (link to C2).
  6. Who to call if Ahmed is unavailable: the backup person from A5 Step 3, and what they may do.
- [ ] **Step 2: Ahmed does the drill alone, with no agent.** Using only the runbook, trace one absence notice on production from the `AttendanceRecord` row to the `AbsenceNotice` row to the `Notification` row to the phone. Note every point where you got stuck and fix the runbook.
- [ ] **Step 3: Read `AttendanceJobs.tick`, `sendAbsenceNotices` and `RegisterReminders.check` once, line by line, until you can explain each of them without help.**

### Task C4: Pilot onboarding (starts when a pilot signs)

- [ ] **Step 1: Create the school in the owner console:** Essentials, manual mode.
- [ ] **Step 2: Import students and parent emails with the Excel import.** Then build the structure and timetable with the school's Student Affairs, following the Today checklist.
- [ ] **Step 3: Train the teachers for 15 minutes on taking a register on the classroom PC, and Student Affairs for 15 minutes on Follow-ups and Today.**
- [ ] **Step 4: Send the parent sign-up message.** Use the school's own channel and a one-page "Activate your account" guide in both languages.
- [ ] **Step 5: In the first two weeks, check every school day at 08:30:** registers taken, notices sent, follow-ups open, sign-ups. Keep a short log in your notes. A pattern of missed registers goes back to Student Affairs first, and comes back to code only if the gate rule allows it.
- [ ] **Step 6: Weekly 15-minute call with the school contact.** Write down every request, and keep the case-study notes for the September contract.
