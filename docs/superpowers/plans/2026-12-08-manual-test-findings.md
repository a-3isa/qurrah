# Manual-test findings: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the product faults the manual-mode test found (FINDINGS F-1 to F-21), each pinned by a test that failed first.

**Architecture:** Small, separate fixes across the API (NestJS + Prisma), the dashboard (Next.js) and the parent app (Flutter). There are no schema changes. The audit actor name is joined in the controller, and the report card's Arabic year-group name is a new optional snapshot field.

**Tech Stack:** NestJS 11, Prisma 6, Jest (unit and e2e), Next.js 15 + Vitest, Flutter (flutter_test).

**Spec:** `docs/test-runs/manual-2026-12-05/FINDINGS.md` (the evidence is in `EVIDENCE.md` in the same folder).

**Branch:** `fix/manual-test-findings`, cut from `chore/docker` at `60a0ddb`, the commit that was tested.

## Global Constraints

- Times are Cairo time, 24-hour, with Latin digits. Use the helpers in `apps/api/src/common/time.ts`.
- English uses British spelling. Arabic uses polite plural forms («يُرجى», «اتصلوا»), never the singular imperative or the singular possessive.
- Every word on the dashboard lives in `apps/web/lib/strings.ts` (en + ar). Every word in the parent app lives in `apps/parent/lib/strings.dart`. When an API message changes, update its row in `SERVER_AR` (`apps/web/lib/i18n.tsx`) and in the parent's server-message map.
- Never skip or weaken a test. Change a test's expectation only where this plan changes the behaviour on purpose, and say so in the commit.
- No schema change and no migration.
- CI must stay green: API typecheck, unit and e2e tests; `next build`; `flutter analyze` and `flutter test`.
- e2e tests run against `TEST_DATABASE_URL`, whose name must end in `_test`. Use the throwaway cluster on port 55432; never touch port 5432.

## Not changed (rulings)

- **F-1 (Node 25 vs 22):** docs only. TESTING.md will say "22 or newer; CI uses 22" (Task 12).
- **F-4, F-8:** faults in the test plan, not in the product. Nothing to change.
- **F-5 (`behavior` key):** the key is stored in every school's module settings, so renaming it would need a data migration for no user-visible gain. Leave it.
- **F-6 (a lesson with no teacher by hand vs. copy):** SYSTEM.md §Timetable documents both behaviours on purpose: placing a subject asks for its teacher the first time, while a copied week brings subjects over without one and warns. `test/subjects.e2e-spec.ts:194` pins the first behaviour. Leave it.

## Review Focus

1. **A trip that overlaps part of a period (leaves 11:50 during P5, 11:40–12:05).** That period counts as taken. Test in Task 1.
2. **A trip closed after a teacher has already marked a lesson Late.** Late is kept, like Present. Test in Task 1.
3. **An audit entry whose actor was deleted or is the platform owner (no school).** The "Who" column shows a dash and doesn't crash. Test in Task 2.
4. **A school-written text of several lines in the Arabic app.** Each line is isolated separately, because a newline ends an isolate. Test in Task 10.
5. **A 401 from a login form (wrong password) in the parent app.** This must NOT be treated as "session ended". Only a 401 while holding a token counts. Test in Task 11.

---

### Task 1: Trips take only the lessons they overlap, and never overwrite a child seen in class (F-18)

**Files:**
- Modify: `apps/api/src/activities/trips.ts` (`applyAttendance` ~275; `validate` message line 119)
- Modify: `apps/web/lib/i18n.tsx:172`, `apps/web/lib/strings.ts` (`wholeDay` en ~260 + ar)
- Modify: `docs/SYSTEM.md:139,240,244`
- Test: `apps/api/test/trips.e2e-spec.ts`

**Interfaces:**
- Produces: `applyAttendance(trip: { …; departTime: string; returnTime: string }, actor)`. The callers pass the whole trip row.

- [ ] **Step 1: Write the failing tests** in `trips.e2e-spec.ts`, after the "closes the answers" block:
  - `it('takes only the lessons its times overlap when no periods are given')`: create a trip with `fromPeriod/toPeriod` undefined, `departTime` set inside the 2nd period of the spec's grid and `returnTime` after the last period ends. Consent for Salma. Close the trip. Assert that Salma's ON_TRIP rows are exactly the periods from the 2nd one to the end, and none before.
  - `it('touches no lesson when the trip leaves after school')`: departTime after the last period ends. After closing, the result's `marked` is `0` and Salma has no ON_TRIP rows.
  - `it('keeps a Present or Late mark a teacher saved before the trip closed')`: save Salma PRESENT in P1 and LATE in P2 through the register API. Then close a P1–P3 trip. P1 stays PRESENT and P2 stays LATE (each with its original `markedById`); P3 is ON_TRIP. Then cancel the trip: P1 and P2 are still there.
  - Change line 86's expected message to `'Give both fromPeriod and toPeriod, or neither to use the trip’s times.'`. This is a deliberate copy change.
- [ ] **Step 2:** Run `npx jest -c test/jest-e2e.config.js trips` → the 3 new tests and the message test fail.
- [ ] **Step 3: Implement.**
  - With no fromPeriod, use the school's periods where `toMinutes(p.startTime) < toMinutes(returnTime) && toMinutes(p.endTime) > toMinutes(departTime)`. Find them with `period.findMany` for the school, then filter in code.
  - Load the existing records of the consented students for those periods on that date where `status in [PRESENT, LATE]`, and skip those (student, period) pairs.
  - Update the doc comment and the validate message.
  - In SERVER_AR, use «…أو اتركوهما فارغتين لتُحسب الحصص من موعدي الذهاب والعودة.».
  - Change `wholeDay` to 'From its times' / «حسب موعدي الذهاب والعودة».
  - In SYSTEM.md, replace "the whole day when none are given" with "the lessons its times overlap when none are given; a child already marked Present or Late in a lesson keeps that mark".
- [ ] **Step 4:** Run the trips e2e → all pass.
- [ ] **Step 5:** Commit: "Trips take only the lessons their times overlap".

### Task 2: The Activity log says who (F-15)

**Files:**
- Modify: `apps/api/src/audit/audit.ts` (`AuditController.list`)
- Modify: `apps/web/app/(app)/audit/page.tsx`, `apps/web/lib/strings.ts` (`audit.who` en/ar)
- Test: `apps/api/test/core.e2e-spec.ts:281` block

**Interfaces:**
- Produces: each `GET /audit` row gains `actor: { name: string; honorific: string | null; role: Role } | null`.

- [ ] **Step 1: Write the failing test.**
  - In the "records an audit trail" test, assert that the admin's own entry has `actor.name` equal to the admin's name and `actor.role === 'SCHOOL_ADMIN'`.
  - Add a row with `actorId: null` through prisma and assert that its `actor` is `null`.
- [ ] **Step 2:** Run the core e2e → fails (`actor` undefined).
- [ ] **Step 3: Implement.**
  - After `findMany`, run one `user.findMany({ where: { id: { in: ids } }, select: { id, name, honorific, role } })` and map the users onto the rows.
  - On the page, add a "Who" column between When and What. Show `staff(a.actor)` for staff, the plain name for a parent, and `—` when there is no actor.
  - `audit.who`: 'Who' / 'مَن'.
- [ ] **Step 4:** Run the core e2e → passes. Run `npx tsc --noEmit -p .` in apps/web → clean.
- [ ] **Step 5:** Commit: "Show who made each change in the Activity log".

### Task 3: Every logged action has words, and a class away isn't "a trip" (F-16, F-17)

**Files:**
- Modify: `apps/web/lib/serverMessages.ts` (add `apiAuditActions(): string[]`)
- Modify: `apps/web/lib/strings.ts` `audit.actions` (en ~490, ar ~1032)
- Test: `apps/web/lib/strings.test.ts`

- [ ] **Step 1: Write the failing test** `it('names every action the API writes to the Activity log, in both languages')`.
  - It walks `API_SRC` recursively for `*.ts` (not `*.spec.ts`).
  - For every `audit.log(` call up to the next `;`, it collects the quoted strings that match `/^[a-z]+(\.[a-z]+)+$/i`.
  - It expects the list to have more than 60 entries. For each action, `en.audit.actions[a]` must be a non-empty string, and `ar.audit.actions[a]` must match `/[؀-ۿ]/`.
  - It also expects `en.audit.actions['attendance.away']` to be `'Marked a class away'`.
- [ ] **Step 2:** Run `npx vitest run lib/strings.test.ts` → fails, listing the missing keys.
- [ ] **Step 3: Implement.**
  - Add a label for every missing key, in both languages. Staff actions use the past tense, as in the existing labels: «أرسل إعلانًا», «فتح باب الاشتراك في رحلة», …
  - `attendance.away`: 'Marked a class away' / «سجّل غياب فصل خارج المدرسة».
- [ ] **Step 4:** Run vitest → passes.
- [ ] **Step 5:** Commit: "Name every Activity log action in plain words".

### Task 4: A closed day's register says why and can't be edited (F-11)

**Files:**
- Modify: `apps/api/src/attendance/attendance.service.ts` (`roster`, ~75–104)
- Modify: `apps/web/app/(app)/attendance/page.tsx`
- Test: `apps/api/test/attendance.e2e-spec.ts`

- [ ] **Step 1: Write the failing test** `it('opens a weekend register read-only, saying why')`.
  - As the admin, `GET /attendance/classes/:c/periods/:p?date=<a non-school weekday in the past>`.
  - Expect `canEdit === false` and `readOnlyReason === 'That day isn’t a school day.'`.
  - For a holiday, expect `'There’s no school that day: <name>.'`.
- [ ] **Step 2:** Run the attendance e2e → fails (`canEdit` is true).
- [ ] **Step 3: Implement.**
  - In `roster`, call `this.calendar.day(school, date)`. When the day isn't open, override `canEdit` to false and set `readOnlyReason` to the same text as the save at line 181. Extract it as `closedReason(status)` and reuse it in both places.
  - On the take page, fetch `/school/day?date=`. When it's closed, show `t.eg.closed[...]` (as the Today page does at `today/page.tsx:25`) in place of `t.take.none`.
- [ ] **Step 4:** Run the attendance e2e → passes. Run the web tsc → clean.
- [ ] **Step 5:** Commit: "Say why a register on a closed day can’t be edited".

### Task 5: The shown percent never contradicts its band (F-9)

**Files:**
- Modify: `apps/api/src/academics/grades.ts` (add `shownPercent`)
- Modify: the call sites `assessments.ts:329`, `report-cards.ts:123,126`, `scores.ts:27`
- Test: `apps/api/src/academics/grades.spec.ts`

**Interfaces:**
- Produces: `shownPercent(p: number, bands: Band[]): number`. This is `round1(p)` unless rounding moves it into another band; then it is `Math.floor(p * 10) / 10`.

- [ ] **Step 1: Write the failing test** `describe('shownPercent')`, using the default bands:
  - `shownPercent(84.99)` → `84.9`
  - `shownPercent(84.94)` → `84.9`
  - `shownPercent(66.666)` → `66.7`
  - `shownPercent(85)` → `85`
- [ ] **Step 2:** Run `npx jest grades` → fails (not exported).
- [ ] **Step 3:** Implement it and use it at the 4 call sites in place of `round1`. The band is still computed from the exact value.
- [ ] **Step 4:** Run `npm test` → all unit tests pass.
- [ ] **Step 5:** Commit: "Never show a percent that rounds into the next band".

### Task 6: Report-card days count the days the school took attendance; the Arabic card names the year group in Arabic (F-19, F-20)

**Files:**
- Modify: `apps/api/src/academics/report-cards.ts` (`attendance()` ~98–116; context `grade` select line 78; `snapshotOf` line 130)
- Modify: `apps/api/src/academics/grades.ts:99` (`ReportSnapshot.class` gets `gradeNameAr?: string | null`)
- Modify: `apps/web/components/ReportCardSheet.tsx:58`
- Modify: `docs/SYSTEM.md:221`
- Test: `apps/api/test/academics.e2e-spec.ts` (report-card block)

- [ ] **Step 1: Write the failing tests.**
  - A card for a term in which the school recorded attendance on one day only has `attendance.days === 1`.
  - The card's `class.gradeNameAr` equals the grade's `nameAr`.
- [ ] **Step 2:** Run the academics e2e → fails.
- [ ] **Step 3: Implement.**
  - `days` = the open days in the range on which the school has at least one attendance record. Use `attendanceRecord.findMany({ where: { schoolId, date: range }, distinct: ['date'], select: { date: true } })`, intersected with `openDays`.
  - Select `grade.nameAr` and store it in the snapshot.
  - The sheet shows `lang === 'ar' && s.class.gradeNameAr ? gradeNameAr : gradeName`. Older snapshots have no Arabic name and keep the English one.
  - SYSTEM.md: change "over the open school days of the term so far" to "over the school days of the term on which the school took attendance".
- [ ] **Step 4:** Run the academics e2e → passes.
- [ ] **Step 5:** Commit: "Count report-card days from the days attendance was taken".

### Task 7: Club sessions on the calendar start when the child joined (F-10)

**Files:**
- Modify: `apps/api/src/activities/events.ts` (~285–297)
- Test: `apps/api/test/events.e2e-spec.ts`

- [ ] **Step 1: Write the failing test.**
  - Set a child's ENROLLED enrolment `joinedAt` (through prisma) to a day in the middle of the calendar range.
  - The parent's `GET /calendar` CLUB items for that child all have `date >= that day`, and at least one exists.
- [ ] **Step 2:** Run the events e2e → fails.
- [ ] **Step 3:** Select `joinedAt` on the enrolments. Skip dates before `localParts(joinedAt, school.timezone).date`.
- [ ] **Step 4:** Run the events e2e → passes.
- [ ] **Step 5:** Commit: "Show a club on the calendar from the day the child joined".

### Task 8: The code message says the tries may have run out (F-7)

**Files:**
- Modify: `apps/api/src/auth/auth.ts:92`; `apps/web/lib/i18n.tsx:216`; `apps/parent/lib/strings.dart:536`; `apps/parent/test/widget_test.dart`
- Test: `apps/api/test/parent-signup.e2e-spec.ts`

Only the text changes; the message must stay the same in every case. A separate "too many tries" message would tell an attacker whether an account exists, because only real codes count tries.

- [ ] **Step 1: Write the failing test.**
  - After 5 wrong codes, the right code returns 401 with the message `'That code is wrong, has expired or was tried too many times. Ask for a new one.'`.
  - An unknown email's code gets the same message.
- [ ] **Step 2:** Run the parent-signup e2e → fails.
- [ ] **Step 3:** Change the text in all four places. The Arabic is «الرمز غير صحيح أو انتهت صلاحيته أو تجاوز عدد المحاولات. يُرجى طلب رمز جديد.».
- [ ] **Step 4:** Run the e2e, `flutter test` and vitest → pass.
- [ ] **Step 5:** Commit: "Say a code may have run out of tries".

### Task 9: Polite plural Arabic in the urgent banner and settings (F-21)

**Files:** `apps/web/lib/strings.ts:854,1014,1021`. Test: `apps/web/lib/strings.test.ts`

- [ ] **Step 1: Write the failing test** `it('addresses staff in the polite plural')`. No string in `ar` (walked with `walk`) matches `/اتصل ب|اشتراكك(?!م)|باقتك(?!م)/`.
- [ ] **Step 2:** Run vitest → fails.
- [ ] **Step 3:** Change the wording to «اتصلوا بأولياء الأمور الآن», «ضمن اشتراككم», «ليس ضمن اشتراككم», «ضمن باقتكم» and «ليس ضمن باقتكم».
- [ ] **Step 4:** Run vitest → passes.
- [ ] **Step 5:** Commit: "Use the polite plural in the urgent banner and settings".

### Task 10: School-written text keeps its own direction in the Arabic app (F-12)

**Files:**
- Modify: `apps/parent/lib/widgets.dart` (add `written`)
- Modify: the sites in `lib/screens/` that show text written by the school or a parent:
  - `messages.dart:246,249,289,293,363,369,384,477,810`
  - `notifications.dart:125-128` (only the raw title/body branches)
  - `behaviour.dart:161`, `event.dart:50,58`, `trips.dart:121,200,212`, `clubs.dart:160`, `grades.dart:292`, `day.dart:112-113`, `calendar.dart:161`
- Test: `apps/parent/test/widget_test.dart`

**Interfaces:**
- Produces: `String written(String s)`. Each line of `s` is wrapped in a first-strong isolate: `s.split('\n').map((l) => '⁨$l⁩').join('\n')`.

- [ ] **Step 1: Write the failing test** `test('written isolates each line')`:
  - `written('How happy?')` → `'⁨How happy?⁩'`
  - `written('a.\nb.')` → `'⁨a.⁩\n⁨b.⁩'`
- [ ] **Step 2:** Run `flutter test` → fails (undefined).
- [ ] **Step 3:** Add the helper and wrap the sites.
- [ ] **Step 4:** `flutter analyze && flutter test` → clean and passing.
- [ ] **Step 5:** Commit: "Keep school-written text in its own direction".

### Task 11: A session ended elsewhere returns the app to sign-in (F-14)

**Files:**
- Modify: `apps/parent/lib/api.dart` (`_decode`; add `void Function()? onSessionEnded`)
- Modify: `apps/parent/lib/main.dart` (`_GateState.initState`)
- Test: `apps/parent/test/widget_test.dart`

- [ ] **Step 1: Write the failing tests.**
  - Api unit test: with a stored token, a 401 response calls `onSessionEnded` once and clears the token. Without a token (a login with a wrong password), a 401 does not call it.
  - Widget test: sign in with a mock client, show Home, make the next request return 401, and pump. `LoginScreen` is shown.
- [ ] **Step 2:** Run `flutter test` → fails.
- [ ] **Step 3: Implement.**
  - In `_decode`, take `hadToken` before `signOut`, then call `onSessionEnded?.call()` when it is true.
  - Gate sets the callback. It pops to the first route, sets `_pushOn = false` and does `setState(() => _me = null)` when mounted.
- [ ] **Step 4:** `flutter analyze && flutter test` → pass.
- [ ] **Step 5:** Commit: "Return to sign-in when the session ends elsewhere".

### Task 12: Demo script, arN test, docs (F-3, F-2, F-1)

**Files:**
- `apps/api/scripts/demo-plain.ts`: mirror `demo.ts:100-128`. Add teachers Mona and Karim (`@plain.school`, password `demo-teacher-1`), the year-group subjects and `/timetable/assign`, and drop `teacherId` from the `/timetable` posts. Update the header comment's list of logins.
- `apps/web/lib/strings.test.ts`: `it('counts in Arabic: one, two, few, many')`, using `arN` with the students forms:
  - 0 → '0 طالب'
  - 1 → 'طالب واحد'
  - 2 → 'طالبان'
  - 3 → '3 طلاب'
  - 11 → '11 طالبًا'
  - 103 → '103 طلاب'
- `docs/TESTING.md:10,17`: "22 or newer (CI uses 22)".

- [ ] **Step 1:** Write the arN test. Run it, then delete the `n === 2` line temporarily and watch it fail. Restore the line.
- [ ] **Step 2:** Fix demo-plain.ts. Run it against the scratchpad cluster's API (`OWNER_EMAIL=… npx ts-node scripts/demo-plain.ts`) → it finishes and prints the logins.
- [ ] **Step 3:** Update the docs.
- [ ] **Step 4:** Commit: "Bring demo-plain up to date; pin arN’s forms; Node 22+".

### Task 13: Full check

- [ ] API: `npx tsc --noEmit -p .`, `npm test`, `npm run test:e2e` (TEST_DATABASE_URL on 55432, `_test`) → all green
- [ ] Web: `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build` → green
- [ ] Parent: `flutter analyze`, `flutter test` → green
- [ ] Add a "Fixed in fix/manual-test-findings" column to FINDINGS.md (the evidence folder is untracked; this edit stays local).
