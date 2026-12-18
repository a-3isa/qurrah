# Automatic-mode test findings: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task, yourself, in this session. Do not spawn subagents unless Ahmed asks. Steps use checkbox (`- [ ]`) syntax for tracking.

**Written for:** Claude Sonnet 5.5, starting with no memory of the investigation. The causes below were found by reading the code at `origin/main` `8e48f03`; do not re-investigate them.

**Goal:** Fix all 25 faults the automatic-mode test found (F-1 to F-25), each software fix pinned by a test that failed first.

**Architecture:** Four pull requests, merged in order. One shared rule decides "this child is at school" for the absence question, the urgent alert and the parent's card. Reader silences are stored, so a lesson the reader mostly missed goes to the teacher instead of marking children absent. Staff sentences move to one file that the dashboard's Arabic test reads.

**Tech Stack:** NestJS 11, Prisma 6, PostgreSQL 16, Jest; Next.js 15, Vitest; Flutter; PlatformIO (ESP32, Unity).

**Spec:** `docs/test-runs/auto-2026-12-16/FINDINGS.md` (evidence in `EVIDENCE.md` beside it; intended behaviour in `docs/SYSTEM.md` sections 5 and 6). Both the spec folder and this plan are untracked files; never add them to a fix PR.

| PR | Branch | Tasks | Findings |
|---|---|---|---|
| A | `fix/reader-boot` | 1 | F-1, F-2, F-25 |
| B | `fix/false-absences` | 2–6 | F-6, F-9, F-10, F-11, F-12, F-13, F-14, F-18 |
| C | `fix/staff-and-parent-words` | 7–9 | F-3, F-5, F-7, F-8, F-15, F-23, F-24 |
| D | `fix/dashboard-findings` | 10–14 | F-4, F-16, F-17, F-19, F-20, F-21, F-22 |

---

## How to work

1. Do tasks in order. For each: read the named functions, write the test, see it fail **for the stated reason**, implement, see it pass, commit. One commit per task.
2. Find code by the function name or quoted text. Line numbers drift.
3. Cut every branch from fresh main: `git fetch origin && git switch -c <branch> origin/main`, then `npm ci`. Start C only after B is merged, and D only after C is merged.
4. Commit with explicit paths (`git add <file> …`), never `git add .` or `git add -A`: the repo root holds Ahmed's untracked files (`Project`, `docs/superpowers/`, `docs/School-Platform-Overview.pdf`, `docs/test-runs/auto-2026-12-16/`).
5. Create source files with the Write tool, not heredocs or `node -e`. This machine leaves zero-byte files behind when shell text contains `>` or backticks. Before each commit check `git ls-files --others --exclude-standard`; delete only empty files you did not mean to create.
6. Copy all text exactly. English sentences use the typographic apostrophe `’` and quotes `“ ”`, not `'` or `"`.
7. Open each PR with `gh pr create --base main`. **Ahmed merges.** Then wait.

**Stop and ask Ahmed when:**
- a test fails for a reason this plan does not predict, and 2 attempts have not explained it;
- an existing test needs a changed expectation that the task does not list;
- a step would touch port 5432, an `.env` file, or a database whose name does not end in `_test` or `_dev2`;
- you want to change a file or behaviour that no task names.

Never make a test pass by skipping it, loosening it, or catching the error.

### Test database (once per machine start)

Ahmed's own Postgres is on 5432: never use it. Start a throwaway one on 55432, in PowerShell:

```powershell
$bin = 'C:\Program Files\PostgreSQL\18\bin'; $data = "$env:LOCALAPPDATA\Temp\school-pgtest"
if (-not (Test-Path $data)) { & "$bin\initdb.exe" -D $data -U school -A trust -E UTF8 }
Start-Process "$bin\pg_ctl.exe" -ArgumentList "start -D `"$data`" -o `"-p 55432`"" -WindowStyle Hidden
```

Wait a few seconds, then, the first time only:

```powershell
& "$bin\createdb.exe" -h 127.0.0.1 -p 55432 -U school school_test
& "$bin\createdb.exe" -h 127.0.0.1 -p 55432 -U school school_dev2
```

If 55432 is already in use, a cluster is already running: use it.

### Commands

| What | Where | Command (Git Bash) |
|---|---|---|
| API unit tests | `apps/api` | `npm test -- <name>` |
| API e2e | `apps/api` | `TEST_DATABASE_URL=postgresql://school@127.0.0.1:55432/school_test npm run test:e2e -- <name>` |
| New migration | `apps/api` | `DATABASE_URL=postgresql://school@127.0.0.1:55432/school_dev2 npx prisma migrate dev --name <name>` |
| Dashboard tests | `apps/web` | `npx vitest run <path>` |
| Parent app | `apps/parent` | `flutter analyze && flutter test --reporter compact` |
| Firmware | `firmware/gateway` | `pio test -e native && pio run -e esp32dev` |

- `<name>` is a regular expression on the file name: `"at-school|excuses"` runs both.
- If `prisma generate` ends with `EPERM … rename … query_engine`, Ahmed's API is running. The types are updated anyway; carry on.
- **Before every push**, run the `check` skill with `TEST_DATABASE_URL` set as above. It leaves out the dashboard tests, so also run `npx vitest run` in `apps/web`.

## Global Constraints

- Times are Cairo time, 24-hour, Latin digits. Use the helpers in `apps/api/src/common/time.ts`.
- Tests must pass at any hour. New e2e specs use a fixed past Sunday (`pastSunday()` and `cairoAt(date, 'HH:mm')` from `test/helpers.ts`) and pass `now` explicitly.
- British spelling. Arabic uses polite plurals; sentences to parents agree with the child's gender; sentences to staff use noun forms.
- On screen never "strap", "gateway" or "RSSI": say "smart band" / «السوار الذكي» and "smart band reader" / «جهاز قراءة الأساور». Code names stay as they are.
- Dashboard words live in `apps/web/lib/strings.ts` (`en` and `ar`), parent-app words in `apps/parent/lib/strings.dart`. A changed API sentence needs its row in `SERVER_AR` (`apps/web/lib/i18n.tsx`).
- Schema changes ship with a migration. Never run `prisma migrate reset`, `DROP` or `TRUNCATE`, and never edit an applied migration.

## Product decisions

Ahmed agreed to all five as written on 2026-12-16. Do not ask again; build them as they stand.

1. **Silent reader (F-14).** If a room's readers were silent for more than `gatewayOfflineMinutes` (5) *in total* during a lesson, the whole lesson goes to manual marking, even for children clearly heard. Shorter silences are left out of the 70% calculation.
2. **"At school" (F-9, F-10).** A child is at school today if they came through a gate, have a lesson marked Present or Late, or were heard in their lesson's room for any part of an automatically decided lesson. A teacher's manual Absent overrides only the last one. Excused and On a trip still stop the question, as today.
3. **Rooms with no reader (F-6).** During lessons, a child last heard arriving at a gate more than 10 minutes ago is listed under "Please check on", not "Left".
4. **Partly missed days (F-22).** The totals count only whole days of absence; partly missed days get their own count.
5. **Social worker on a trip (F-20).** They see the trip and its counts, not the parents' answers.

## Review Focus

1. **The reader comes back *during* a lesson.** Parents must not be told "hasn't joined Math" for children it could not hear. Task 3.
2. **The reader kept its readings and sends them late.** Those minutes count as heard. Task 3.
3. **The parent presses "No" on an old screen after the child arrived.** No urgent alert. Task 2.
4. **A child heard for part of a lesson, then marked Absent by the teacher, never through a gate.** The question is still asked. Task 2.
5. **Class and subject names that both contain spaces ("Prep 1/2", "Islamic Studies").** Arabic puts each in its place. Task 7.

---

# PR A: `fix/reader-boot`

### Task 1: The reader starts, says why Wi-Fi fails, and tells the truth about TLS (F-1, F-2, F-25)

**Cause:** `platformio.ini` sets `CONFIG_BT_NIMBLE_MAX_CONNECTIONS=0`; the ESP32's Bluetooth controller refuses 0 and the board restarts for ever. `connectWifi()` prints nothing on failure. `GatewayConfig::print` shows the saved TLS setting, but a build without `ALLOW_PLAIN_MQTT` always uses TLS.

**Files:**
- Modify: `firmware/gateway/platformio.ini`, `firmware/gateway/src/main.cpp`, `firmware/gateway/src/config.h`, `firmware/gateway/lib/sightings/sightings.h`
- Test: the one `.cpp` file in `firmware/gateway/test/test_sightings/`

**Interfaces (in `namespace sightings`, `inline`, no Arduino types):**
- `const char* wifiProblem(uint8_t reason)`
- `const char* tlsLine(bool stored, bool plainAllowed)`

- [ ] **Step 1: Write the failing tests**, and add both to the `RUN_TEST` list:

```cpp
void test_says_why_wifi_failed() {
  TEST_ASSERT_EQUAL_STRING("no network with this name", wifiProblem(201));
  for (uint8_t r : {15, 202, 204}) TEST_ASSERT_EQUAL_STRING("wrong password, or the signal is too weak", wifiProblem(r));
  TEST_ASSERT_EQUAL_STRING("could not connect", wifiProblem(99));
}

void test_the_tls_line_says_what_the_build_will_do() {
  TEST_ASSERT_EQUAL_STRING("on", tlsLine(true, false));
  TEST_ASSERT_EQUAL_STRING("on", tlsLine(true, true));
  TEST_ASSERT_EQUAL_STRING("off", tlsLine(false, true));
  TEST_ASSERT_EQUAL_STRING("on (this build always uses TLS; the saved \"off\" is ignored)", tlsLine(false, false));
}
```

- [ ] **Step 2:** Run `pio test -e native`. Expected: compile error, `wifiProblem` not declared.
- [ ] **Step 3: Implement** the two functions in `sightings.h`, then:
  - `platformio.ini`: change the flag to `=1`, with the comment line `; 1, not 0: the ESP32 Bluetooth controller refuses 0 and the board restarts for ever.`
  - `main.cpp`, below the includes: `static_assert(CONFIG_BT_NIMBLE_MAX_CONNECTIONS >= 1, "The ESP32 Bluetooth controller does not start with 0 connections");`
  - `main.cpp`: add `static volatile uint8_t wifiReason = 0;`. In `setup()`, before `connectWifi()`:

```cpp
WiFi.onEvent([](WiFiEvent_t, WiFiEventInfo_t info) { wifiReason = info.wifi_sta_disconnected.reason; }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
```

  - `connectWifi()`: in the failure branch, after `wifiRetry.failed(...)`, print `Wi-Fi: %s (reason %u), next try in %u s` using `wifiProblem(wifiReason)`, `wifiReason` and `wifiRetry.wait / 1000`. Never print the password.
  - `config.h`: include `<sightings.h>`; `print()` uses `tlsLine(mqttTls, plain)`, where `plain` is `true` only under `#ifdef ALLOW_PLAIN_MQTT`.
- [ ] **Step 4:** Run `pio test -e native && pio run -e esp32dev`. Expected: all pass and the build succeeds. Then set the flag to 0, confirm the build stops at the `static_assert`, and set it back to 1.
- [ ] **Step 5: Commit** `Let the reader start, and say why Wi-Fi fails`. Run the checks, push, open PR A.
- [ ] **Step 6: Real board.** Ask Ahmed to plug in the reader and agree to flashing. Flash `esp32dev`, watch serial for 60 s: one start banner, no `abort()`. Set a wrong Wi-Fi password: the reason line appears. If the board isn't available, write "not checked on a real board" in the PR.

PR #50 also edits `platformio.ini`. Mention in PR A that the value must stay 1 when #50 merges.

---

# PR B: `fix/false-absences`

### Task 2: One rule for "at school" (F-9, F-10, F-18)

**Cause:** `sendAbsenceNotices` looks only at lesson marks, so a child who came through the gate and missed period 1 is "absent". `checkAlerts` raises the urgent alert without looking again. `childToday` returns the question for the rest of the day.

**Files:**
- Create: `apps/api/src/attendance/at-school.ts`, `apps/api/test/at-school.e2e-spec.ts`
- Modify: `apps/api/src/attendance/attendance.service.ts` (`sendAbsenceNotices`, `childToday`), `apps/api/src/excuses/excuses.ts` (`answerCheck`, `raiseAlert`, `checkAlerts`), `docs/SYSTEM.md` section 5

**Interfaces:**
- Produces, for Tasks 2 and 4:

```ts
export const atSchoolKey = (studentId: string, date: Date) => `${studentId}|${isoDate(date)}`;
/** When each child was first known to be at school that day. A child missing from the map is not known to be there. */
export async function atSchool(prisma: PrismaService, pairs: { studentId: string; date: Date }[]): Promise<Map<string, Date>>;
```

- [ ] **Step 1: Set up the spec.** Follow `automatic.e2e-spec.ts` (`startApp`, `ownerClient(app, prisma, 'ats')`, SMART school, every day a school day, `automatic: true`, `attendanceMode: 'AUTOMATIC'`, `absenceNoticeTime: '10:40'`).
  - One class; period 1 is 10:00–10:45, period 2 is 10:50–11:35; a GATE reader and a ROOM reader, claimed by the school.
  - Students Lina, Mostafa, Omar, Ziad and Heba, each with a smart band and a parent who can sign in. Use phones `+201219000001` and up (unused elsewhere).
  - `const day = pastSunday();` and `const t = (hhmm: string) => new Date(cairoAt(day, hhmm));`
  - Write gate and lesson rows with Prisma: `gatePresence.create`, `attendanceRecord.create`. Dates are `dbDate(day)`.
- [ ] **Step 2: Write the failing tests.** Each child is ABSENT in period 1. Call `app.get(AttendanceService).sendAbsenceNotices(t('10:40'))` and `app.get(ExcusesService).checkAlerts(t('10:56'))`.

| Test name | Set-up | Expect |
|---|---|---|
| `does not ask about a child who came through the gate but missed the lesson` | Mostafa: `arrivedAt` 09:45 | no `AbsenceNotice`, no `attendance.absentCheck` |
| `does not ask about a child heard in the room for part of the lesson` | Lina: source AUTOMATIC, `secondsSeen: 720`, `firstSeenAt` 10:05 | the same |
| `still asks when the teacher marked the child absent by hand` | Omar: source MANUAL, `secondsSeen: 720` | one `AbsenceNotice` |
| `raises no urgent alert for a child who arrived after the question` | Ziad asked at 10:40, `arrivedAt` 10:50 | no `ABSENT_UNKNOWN` item, no `attendance.urgentAbsence` naming Ziad, notice `alertedAt` null |
| `a late No about a child who has arrived alerts nobody` | Ziad's parent posts `/absence-check` with `knows: false` | body `{ answer: 'DOESNT_KNOW', alerted: false }`, no urgent item |
| `the question leaves the parent’s day once the child has arrived` | Heba asked at 10:40 | `GET /api/parent/children/:id/today?date=<day>`: `check` is an object before `arrivedAt` is written, `null` after |

- [ ] **Step 3:** Run e2e `at-school`. Expected: all fail except `still asks when…`, which guards against fixing too much.
- [ ] **Step 4: Implement `atSchool`.** Group pairs by day. For each day run two queries:
  - `gatePresence` with `arrivedAt` not null;
  - `attendanceRecord` where `OR: [{ status: { in: [PRESENT, LATE] } }, { source: AUTOMATIC, secondsSeen: { gt: 0 } }]`.

  A record's time is `firstSeenAt ?? updatedAt`; keep the earliest. A gate arrival replaces it. Return an empty map for no pairs, without a query.
- [ ] **Step 5: Use it.**
  - `sendAbsenceNotices`: keep the query; then remove children found by `atSchool` from `absent`, before `if (!absent.length) continue`.
  - `raiseAlert`: first line returns `false` if the child is at school.
  - `answerCheck`: `const raised = count && !dto.knows ? await this.raiseAlert(…) : false;` and return `alerted: raised || !!notice.alertedAt`.
  - `childToday`: `check` is `null` when the child is at school.
  - `checkAlerts`: replace the first `UPDATE` with this, then continue with `alertFor(due, …)`:

```ts
const waiting = await this.prisma.absenceNotice.findMany({
  // A day back is enough: this runs every minute.
  where: { answer: null, alertedAt: null, sentAt: { lte: new Date(now.getTime() - ALERT_AFTER_MINUTES * 60_000), gte: new Date(now.getTime() - DAY_MS) } },
  select: { studentId: true, date: true },
});
const here = await atSchool(this.prisma, waiting);
const missing = waiting.filter((n) => !here.has(atSchoolKey(n.studentId, n.date)));
// Locking every due notice in one statement means each alert still goes once.
const due = missing.length
  ? await this.prisma.$queryRaw<{ studentId: string; date: Date }[]>`
      UPDATE "AbsenceNotice" AS n SET "alertedAt" = (${now}::timestamptz AT TIME ZONE 'UTC')
      FROM (VALUES ${Prisma.join(missing.map((m) => Prisma.sql`(${m.studentId}, ${isoDate(m.date)}::date)`))}) AS v(student, day)
      WHERE n."studentId" = v.student AND n."date" = v.day AND n."answer" IS NULL AND n."alertedAt" IS NULL
      RETURNING n."studentId", n."date"`
  : [];
```

  - `checkAlerts`, second half: build `seenOn` with `atSchool(this.prisma, open.map((e) => ({ studentId: e.studentId!, date: e.date })))` in place of the two lookups.
- [ ] **Step 6:** Run e2e `"at-school|excuses"`. Expected: PASS, with `excuses.e2e-spec.ts` unchanged.
- [ ] **Step 7:** In SYSTEM.md section 5, state decision 2 in the 08:15 row and under "The question".
- [ ] **Step 8: Commit** `Never report a child missing who is at school`

### Task 3: A lesson the reader mostly missed goes to the teacher (F-14)

**Cause:** `evaluatePeriod` only checks that the reader was heard in the last 5 minutes of the lesson. A reader silent for 15 minutes and back before the bell passes, and the silent minutes count against every child. `checkLessonsInProgress` has the same hole: it can tell parents "hasn't joined" as soon as a silent reader returns.

**Files:**
- Modify: `apps/api/prisma/schema.prisma` + migration; `apps/api/src/devices/rules.ts`, `ingest.ts`, `evaluator.ts`; `docs/SYSTEM.md` section 6
- Test: `apps/api/src/devices/rules.spec.ts`, `apps/api/test/automatic.e2e-spec.ts`; create `apps/api/test/reader-silence.e2e-spec.ts`

**Interfaces:**

```prisma
// A stretch in which a reader reported nothing, stored when it is heard again. Kept as long as the readings.
model GatewaySilence {
  id        String   @id @default(cuid())
  gatewayId String
  from      DateTime
  to        DateTime

  gateway Gateway @relation(fields: [gatewayId], references: [id], onDelete: Cascade)

  @@index([gatewayId, to])
}
```

Add `silences GatewaySilence[]` to `Gateway`. In `rules.ts`:

```ts
/** A reader reports every few seconds, so nothing for this long is a silence worth remembering. */
export const SILENCE_MS = 90_000;
export interface ReaderLog { silences: { from: Date; to: Date }[]; heardAt: Date[] }

/** The lesson's minutes in which no reader of the room was listening. Readings sent late count as listening. */
export function blindMinutes(start: Date, end: Date, readers: ReaderLog[]): Set<number> {
  const slots = Math.max(1, Math.round((end.getTime() - start.getTime()) / MINUTE));
  const blind = new Set<number>();
  for (let i = 0; i < slots; i++) {
    const from = start.getTime() + i * MINUTE;
    const to = Math.min(from + MINUTE, end.getTime());
    const listening = readers.some(
      (r) =>
        !r.silences.some((s) => s.from.getTime() <= from && s.to.getTime() >= to) ||
        r.heardAt.some((h) => h.getTime() >= from && h.getTime() < from + MINUTE),
    );
    if (!listening) blind.add(i);
  }
  return blind;
}
```

`decidePeriod` gains a last parameter `blind: Set<number> = new Set()`.

- [ ] **Step 1: Write the failing unit tests** in `rules.spec.ts` (lesson of 45 minutes):
  - silence from minute 10:20 to 26:10 → blind is slots 11 to 25, 15 of them;
  - the same with `heardAt` in slots 12 and 13 → 13 blind slots;
  - two readers, one silent → none;
  - child heard in slots 0–27 (28 of 45), blind slots 40–44 → PRESENT (28 of 40); without `blind` → ABSENT;
  - blind slots 0–9, child heard from slot 10 to 44 → PRESENT, not LATE.
- [ ] **Step 2: Write the failing e2e tests.** Same school set-up as Task 2 with owner tag `sil`, phones `+201219100001` and up, one lesson 10:00–10:45. Reports go through a helper that re-reads the reader each time, because `ingest` uses its `lastSeenAt`:

```ts
const report = async (serial: string, at: Date, sightings: { mac: string; rssi: number; at: number }[] = []) =>
  app.get(IngestService).ingest(await prisma.gateway.findUniqueOrThrow({ where: { serial } }), { sightings }, at);
```

  Each test uses its own day (`pastSunday()`, then `addDays(day, 1)`, …) so they don't share records; the timetable needs the lesson on each of those weekdays. Reports run every minute at :15 from 09:55, with the child in the room from 10:00.

| Test name | Reader | Expect |
|---|---|---|
| `a reader silent for 15 minutes and back before the bell marks nobody` | silent 10:20–10:35 | after `evaluatePeriod`: no `AttendanceRecord`, no `LEFT_LESSON`, one `GATEWAY_OFFLINE` item with that `classId` and `periodId` |
| `readings kept during a silence and sent afterwards still count` | same silence; at 10:36 one report carries a reading for each silent minute | PRESENT, no item |
| `a silence of 4 minutes still decides the lesson` | silent 10:20–10:24 | PRESENT (passes before the change too) |
| `tells no parent a child is missing while the reader was mostly silent` | child through the gate 09:40 (two readings, rssi −50, 4 s apart); room reader silent 09:56–10:11 | `evaluateSchool(school, 10:12)`: no `attendance.lessonAbsent`. Child heard 10:12:15, evaluated 10:13: still none |

- [ ] **Step 3:** Run `npm test -- rules` and e2e `reader-silence`. Expected: FAIL, except the 4-minute test.
- [ ] **Step 4: Schema and ingest.** Create migration `reader_silences`. In `ingest()`, next to the `lastSeenAt` update:

```ts
if (!gw.lastSeenAt || now.getTime() - gw.lastSeenAt.getTime() > SILENCE_MS) {
  await this.prisma.gatewaySilence.create({ data: { gatewayId: gw.id, from: gw.lastSeenAt ?? new Date(0), to: now } });
}
```

- [ ] **Step 5: `decidePeriod`.** `share = inRoom.length / Math.max(1, slots - blind.size)`. `late` also needs at least one slot below `rules.lateAfterMinutes` that is not blind.
- [ ] **Step 6: Evaluator.** Add a private `readerLogs(schoolId, gateways: { id: string; lastSeenAt: Date | null }[], start, end): Promise<Map<string, ReaderLog>>`:
  - load stored silences with `from < end` and `to > start`;
  - add `{ from: lastSeenAt ?? new Date(0), to: end }` when the reader was last heard at least a minute before `end`;
  - only for readers with a silence, read `heardAt`: `SELECT DISTINCT "gatewayId", date_trunc('minute', "seenAt") AS minute FROM "Sighting"` for the school, those readers and `[start, end)`. Compare times as the existing raw queries in this file do (`::timestamptz AT TIME ZONE 'UTC'`).

  Then:
  - `evaluatePeriod`: call it once for all room readers of the period's lessons. Replace the `alive` filter: if the room has no reader, or `blindMinutes(…).size > rules.gatewayOfflineMinutes`, push the existing offline item and `continue`. Keep `blind` on the `decidable` entry and pass it to `decidePeriod`.
  - `checkLessonsInProgress`: after `candidates` is known and not empty, get the logs for those lessons' readers from `start` to `now`. Drop candidates whose room is over the same limit, **without** adding them to `settled.ids`. Doing this after the `candidates` check keeps the existing "does not read the readings again" test true.
  - `purgeSightings`: also `deleteMany` silences with `to` before the same cut-off.
- [ ] **Step 7:** In `automatic.e2e-spec.ts`, test `stores a report in the same number of queries…`: first send one empty report from `GATE` and one from `R205`. A reader's first contact writes a silence, and the test is about the number of bands. Leave its assertions alone.
- [ ] **Step 8:** Run `npm test` and e2e `"automatic|lesson-live|reader-silence|at-school"`. Expected: PASS.
- [ ] **Step 9:** Rewrite "Gateway offline" in SYSTEM.md section 6 to say decision 1.
- [ ] **Step 10: Commit** `Ask for a manual register when the reader missed much of the lesson` (include the migration folder).

### Task 4: One arrival message, and a truthful alert title (F-11, F-12)

**Cause:** the gate tells the parents the child arrived, and `checkAlerts` tells them again when it closes the alert. `alertFor` has one fixed title, even when nobody answered.

**Files:**
- Modify: `apps/api/src/excuses/excuses.ts`, `apps/web/lib/i18n.tsx`
- Test: `apps/api/test/at-school.e2e-spec.ts`, `apps/api/test/excuses.e2e-spec.ts`, `apps/web/lib/i18n.test.ts`

- [ ] **Step 1: Write the failing tests.**
  - `at-school`: a new child is asked at 10:40 and alerted at 10:56. Then the gate reader reports two readings (rssi −50, 4 s apart) at 10:57 through `ingest`, then `checkAlerts(t('10:58'))` runs. The item is RESOLVED and the parent has exactly one `attendance.arrived`.
  - `excuses`, in `no answer within 15 minutes…`: Ali's title is `attendance.urgentAbsence: URGENT: Ali Test isn’t at school and the parents haven’t answered`. Omar's existing title assertion (parent said No) stays as it is.
  - `i18n.test.ts`: `URGENT: Salma Gamal isn’t at school and the parents haven’t answered` → `عاجل: Salma Gamal غير موجود في المدرسة، ولم يردّ أولياء الأمور بعد`.
- [ ] **Step 2:** Run both. Expected: FAIL (two arrival messages; old title; English text).
- [ ] **Step 3: Implement.** `alertFor(locked, why: 'UNKNOWN' | 'NO_ANSWER')` picks the title and the body wording; the two body phrases stay exactly as they are. `raiseAlert` passes the value on. In `checkAlerts`, resolve every item as now, but send the message only for children with no gate `arrivedAt` that day. Add the `SERVER_AR` row beside the existing `URGENT:` one.
- [ ] **Step 4:** Run both again. Expected: PASS, including the existing test where a child marked present in the register still sends its message.
- [ ] **Step 5: Commit** `Send one arrival message and say when parents haven’t answered`

### Task 5: A child who has just arrived isn't shown as gone (F-6)

**Cause:** `LocationsService.now` calls anyone last heard at a gate more than 10 minutes ago `left`.

**Files:** Modify `apps/api/src/devices/locations.ts`. Test: `apps/api/test/locations.e2e-spec.ts`

- [ ] **Step 1: Write the failing test** `keeps a child who came in and wasn’t heard since on the campus list`. Add two students with bands, last heard at `GATE` 15 minutes ago, with `GatePresence.arrivedAt` at that time. Skip by date, as the existing tests do, when 15 minutes ago was another Cairo day.
  - During lessons → `missing`.
  - After `leftAt` is set → `left`. With `leftAt` null and `lastGateAt` later than `arrivedAt` → `left`.
  - Before the first lesson: call `LocationsService.now(schoolId, at)` after moving the period to start 30 minutes from now with Prisma (restore it afterwards) → `recent`. Skip when that crosses midnight.
  - Yara (one loud reading, no confirmed arrival) stays `left`: existing assertion, unchanged.
- [ ] **Step 2:** Run e2e `locations`. Expected: `left` where `missing` and `recent` are wanted.
- [ ] **Step 3: Implement.** Make `arrivals` hold the whole `GatePresence` row and keep returning `arrivedAt`. Work out `openDay` once and use it in `schoolHours`. Replace the gate line:

```ts
else if (place?.kind === 'GATE') {
  const p = arrivals.get(s.id);
  // Came in, and nothing since says they went out: in a room with no reader, say.
  const stillIn = !!p?.arrivedAt && !p.leftAt && !(p.lastGateAt && p.lastGateAt > p.arrivedAt);
  state = stillIn && schoolHours ? 'missing' : stillIn && beforeLessons ? 'recent' : 'left';
}
```

  `beforeLessons` is an open day with periods and `time < periods[0].startTime`. The dashboard already shows `missing` and `recent` children at a gate, so it needs no change.
- [ ] **Step 4:** Run again. Expected: PASS. **Commit** `Keep a child who has just arrived on the campus list`

### Task 6: An accepted excuse shows before the register is saved (F-13)

**Cause:** `roster` loads excuses only if some record is already Absent or Excused, and `AttendanceList` starts everyone else as Present.

**Files:**
- Create: `apps/web/lib/register.ts`, `apps/web/lib/register.test.ts`
- Modify: `apps/web/components/AttendanceList.tsx` (`start`), `apps/api/src/attendance/attendance.service.ts` (`roster`), `apps/api/src/excuses/excuses.ts` (`applyApproved`)
- Test: `apps/api/test/excuses.e2e-spec.ts`

**Interfaces:**

```ts
/** What a child shows in the register before anyone touches them. `live`: the room's reader is working and the lesson is on. */
export function startingStatus(s: { status: Status | null; live: { inRoom: boolean } | null; excuse: { status: string } | null }, live: boolean): Status {
  if (s.status) return s.status;
  if (live && s.live?.inRoom) return 'PRESENT';
  if (s.excuse?.status === 'APPROVED') return 'EXCUSED';
  return live && s.live ? 'ABSENT' : 'PRESENT';
}
```

- [ ] **Step 1: Write the failing tests.**
  - Vitest: one test per line of that function, plus a PENDING excuse with no reader → PRESENT.
  - e2e, after the approval tests: create another student in the class with an excuse for `today` that the admin has approved, and no record. Their roster row has `status: null` and `excuse.status: 'APPROVED'`. After `mark(id, 'EXCUSED')`, the record's `excuseId` is that excuse's id.
- [ ] **Step 2:** Run both. Expected: the Vitest file can't import; `excuseId` is null. (The roster part may already pass, because other children in the class have records.)
- [ ] **Step 3: Implement.** `roster` always runs the excuse query. `applyApproved` updates records matching `OR: [{ status: ABSENT }, { status: EXCUSED, excuseId: null }]`. `AttendanceList` uses `startingStatus(s, !!live)` in `start`.
- [ ] **Step 4:** Run both, plus `npx tsc --noEmit -p .` in `apps/web`. Expected: PASS.
- [ ] **Step 5: Commit** `Start an excused child as Excused in the register`
- [ ] **Step 6:** Run all checks, push, open PR B. Wait for Ahmed to merge it.

---

# PR C: `fix/staff-and-parent-words`

### Task 7: Staff sentences in one place, in the school's words, in both languages (F-5, F-8, F-23)

**Cause:** the evaluator writes `${class} ${subject}`, and the Arabic pattern takes the first word as the class. Two sentences have no Arabic pattern, and the test that looks for missing Arabic reads only `new …Exception(` calls. Several sentences say "strap" or "gateway".

**Files:**
- Create: `apps/api/src/common/staff-text.ts`
- Modify: `apps/api/src/devices/evaluator.ts`, `apps/api/src/devices/devices.ts`, `apps/api/src/excuses/excuses.ts`, `apps/api/src/students/import.ts`, `apps/web/lib/i18n.tsx`, `apps/web/components/AttendanceList.tsx`
- Test: `apps/web/lib/i18n.test.ts`, `apps/api/test/automatic.e2e-spec.ts`, `apps/api/test/import.e2e-spec.ts`

**Interfaces:** `staff-text.ts` has **no imports**, so the dashboard's test can import it as `../../api/src/common/staff-text`. Only the test imports it, never dashboard code.

```ts
export interface LessonRef { cls: string; subject: string; period: number }
const lessonOf = (l: LessonRef) => `${l.subject} with ${l.cls}`;

/** Sentences the server writes for staff. Each has an Arabic pattern in apps/web/lib/i18n.tsx (SERVER_AR). */
export const staffText = {
  noReader: (room: string, l: LessonRef) => `${room} has no smart band reader. Please mark ${lessonOf(l)} (period ${l.period}) by hand.`,
  readerOffline: (room: string, l: LessonRef) => `The smart band reader in ${room} was offline. Please mark ${lessonOf(l)} (period ${l.period}) by hand.`,
  readerSilent: (name: string, room?: string | null) => `Smart band reader “${name}”${room ? ` in ${room}` : ''} isn’t reporting. Please mark lessons there by hand.`,
  lowBattery: (name: string, percent: number) => `${name}’s smart band battery is at ${percent}%. Please replace it soon.`,
  notJoined: (name: string, at: string, l: LessonRef, room: string) => `${name} came in at ${at} but hasn’t been in ${lessonOf(l)} in ${room} (period ${l.period}).`,
  missedLesson: (name: string, at: string, l: LessonRef) => `${name} arrived at ${at} but wasn’t in ${lessonOf(l)} (period ${l.period}).`,
  partOfLesson: (name: string, l: LessonRef, percent: number) => `${name} was in ${lessonOf(l)} (period ${l.period}) for only ${percent}% of the lesson.`,
  wentOut: (name: string, at: string) => `${name} went out through the gate at ${at} before the end of the school day.`,
  urgentTitle: (name: string, why: 'UNKNOWN' | 'NO_ANSWER') => `URGENT: ${name} isn’t at school and the parents ${why === 'UNKNOWN' ? 'don’t know where' : 'haven’t answered'}`,
};
```

`SERVER_AR`: these rows replace the ones for the same sentences. `wentOut` and the two `URGENT` rows already exist.

```ts
[/^(.+) has no smart band reader\. Please mark (.+) with (.+) \(period (\d+)\) by hand\.$/, (_, room, sub, c, p) => `لا يوجد جهاز قراءة أساور في ${room}. يُرجى تسجيل حضور حصة ${sub} لفصل ${c} (الحصة ${p}) يدويًا.`],
[/^The smart band reader in (.+) was offline\. Please mark (.+) with (.+) \(period (\d+)\) by hand\.$/, (_, room, sub, c, p) => `كان جهاز قراءة الأساور في ${room} غير متصل. يُرجى تسجيل حضور حصة ${sub} لفصل ${c} (الحصة ${p}) يدويًا.`],
[/^Smart band reader “(.+?)” in (.+) isn’t reporting\. Please mark lessons there by hand\.$/, (_, g, room) => `جهاز القراءة «${g}» في ${room} غير متصل. يُرجى تسجيل الحضور هناك يدويًا.`],
[/^Smart band reader “(.+?)” isn’t reporting\. Please mark lessons there by hand\.$/, (_, g) => `جهاز القراءة «${g}» غير متصل. يُرجى تسجيل الحضور هناك يدويًا.`],
[/^(.+)’s smart band battery is at (\d+)%\. Please replace it soon\.$/, (_, n, b) => `بطارية السوار الذكي لـ ${n} عند ${b}%. يُرجى استبدالها قريبًا.`],
[/^(.+) came in at (\d\d:\d\d) but hasn’t been in (.+) with (.+?) in (.+) \(period (\d+)\)\.$/, (_, n, at, sub, c, room, p) => `${n}: وصول إلى المدرسة الساعة ${at}، دون حضور حصة ${sub} لفصل ${c} في ${room} (الحصة ${p}).`],
[/^(.+) arrived at (\d\d:\d\d) but wasn’t in (.+) with (.+) \(period (\d+)\)\.$/, (_, n, at, sub, c, p) => `${n}: وصول الساعة ${at}، دون حضور حصة ${sub} لفصل ${c} (الحصة ${p}).`],
[/^(.+) was in (.+) with (.+) \(period (\d+)\) for only (\d+)% of the lesson\.$/, (_, n, sub, c, p, pct) => `${n}: حضور ${pct}% فقط من حصة ${sub} لفصل ${c} (الحصة ${p}).`],
```

Other sentences to reword. Change the English in the API and the key or pattern in `SERVER_AR`; keep the Arabic where a row exists:

| Now | New |
|---|---|
| `Gateway ${serial} is already registered.` | `Smart band reader ${serial} is already registered.` |
| `Gateway not found.` | `Smart band reader not found.` |
| `No gateway has this claim code. Check the label on the device.` | `No smart band reader has this activation code. Please check the label on the device.` |
| `This gateway belongs to another school.` | `This smart band reader belongs to another school.` |
| `That isn’t a valid strap address (…).` | `That isn’t a valid smart band address (…).` |
| `This strap is already registered, or the student already has a strap.` | `This smart band is already registered, or the student already has one.` |
| `Strap not found.` | `Smart band not found.` |
| `This student already has a strap. Unassign it first.` | `This student already has a smart band. Please unassign it first.` |
| import: `…leave the Strap column empty.` | `…leave the Smart band column empty.` |
| import: `Strap “X” isn’t a valid address.` | `Smart band “X” isn’t a valid address.` + Arabic `عنوان السوار «X» غير صالح.` |
| import: `Strap X appears twice in the sheet.` | `Smart band X appears twice in the sheet.` + Arabic `السوار X مكرر في الملف.` |
| import: `Strap X already belongs to another student.` | `Smart band X already belongs to another student.` + Arabic `السوار X مخصص لطالب آخر بالفعل.` |
| `AttendanceList` stored reasons | `Smart band reader not working`, `No smart band`, `Smart band forgotten` |

- [ ] **Step 1: Write the failing tests** in `i18n.test.ts`:
  - `staffText.missedLesson('Omar Ali', '09:45', { cls: 'Prep 1/2', subject: 'Islamic Studies', period: 2 })` → `Omar Ali: وصول الساعة 09:45، دون حضور حصة Islamic Studies لفصل Prep 1/2 (الحصة 2).`
  - `noReader('Science lab', { cls: '5/1', subject: 'Science', period: 5 })` and `readerOffline('Room 302', { cls: '5/2', subject: 'Math', period: 3 })` → the Arabic above, written out in full.
  - Call every key of `staffText` with sample values: `serverTextAr(text)` contains Arabic and differs from `text`.
  - No `staffText` output, and no `serverMessages()` text outside `GATEWAY_ONLY`, matches `/\b(strap|gateway)s?\b/i`.
  - Change the existing `Salma came in at 07:42…` example to the new English; its Arabic stays the same.
- [ ] **Step 2:** Run `npx vitest run lib/i18n.test.ts`. Expected: FAIL, can't import `staff-text`.
- [ ] **Step 3: Implement** all of the above. In `import.ts` the header becomes `Smart band`, and `read()` also accepts a column headed `Strap`, so sheets made from the old template still work.
- [ ] **Step 4:** Update e2e expectations that quote old wording, and only those: `automatic.e2e-spec.ts` expects `Lab 1 has no smart band reader. Please mark Math with 4-C (period 1) by hand.` In `import.e2e-spec.ts` keep the `Strap` header in the existing sheets (that proves old files work), expect `Smart band` in the downloaded template, and add one import with a `Smart band` header.
- [ ] **Step 5:** Run `npm test` and the whole e2e suite in `apps/api`, and `npx vitest run` in `apps/web`. Expected: PASS.
- [ ] **Step 6: Commit** `Say smart band and reader everywhere, and translate every follow-up`. In the PR, note that follow-ups stored before this change show in English on the Arabic dashboard.

### Task 8: A plain sentence when a room reader has no room (F-3)

**Cause:** the DTO's `@IsString()` answers before `checkRoom`.

**Files:** Modify `apps/api/src/devices/devices.ts`, `apps/web/lib/i18n.tsx`. Test: `apps/api/test/automatic.e2e-spec.ts`

- [ ] **Step 1:** On the existing claim marked `// needs a room`, also expect `JSON.stringify(res.body.message)` to contain `Please choose the room this reader is in.` Run e2e `automatic`. Expected: FAIL with `roomId must be a string`.
- [ ] **Step 2:** Use that sentence in `ClaimGatewayDto` (`@IsString({ message: … })`) and in `checkRoom`, replacing `A room gateway needs a room.` Arabic row: `يُرجى اختيار القاعة التي يوجد فيها جهاز القراءة.`
- [ ] **Step 3:** Run e2e `automatic` and `npx vitest run lib/i18n.test.ts`. Expected: PASS. **Commit** `Ask for the reader’s room in plain words`

### Task 9: Parent-app sentences (F-7, F-15, F-24)

**Cause:** `c2` ignores the child's gender; the "now in the lesson" sentence drops "disregard the earlier message"; English text at the end of an Arabic sentence has no direction marks, so its `?` jumps to the other end.

**Files:**
- Modify: `apps/parent/lib/strings.dart` (`c2`, `notification`), `apps/parent/lib/screens/consent.dart` (the `rows` line), `apps/api/src/notifications/push-text.ts`
- Test: `apps/parent/test/widget_test.dart`, `apps/api/src/notifications/push-text.spec.ts`

**Interfaces:** `String c2([String? gender])` replaces the getter.

| Gender | English | Arabic |
|---|---|---|
| FEMALE | `Which classroom she is in during school hours` | `الفصل الذي توجد فيه الطالبة خلال اليوم الدراسي` |
| MALE | `Which classroom he is in during school hours` | unchanged |
| not known | unchanged | unchanged |

- [ ] **Step 1: Write the failing tests** (app in `widget_test.dart`, push in `push-text.spec.ts`):
  - `c2` for FEMALE, MALE and none, in both languages.
  - `attendance.lessonPresent` with `Math`, `Room 204`, for any gender. English: `Salma is in Math, Room 204. Please disregard the earlier message.` Arabic: `سُجِّل حضور Salma في حصة Math بRoom 204. يُرجى تجاهل الرسالة السابقة.` This changes the expectations in `push-text.spec.ts` near lines 12 and 29.
  - `poll.new` in Arabic with `How happy are you?` → `تودّ المدرسة معرفة رأيكم: \u2068How happy are you?\u2069`. This changes `widget_test.dart` near line 606 (add the marks round `ما الغداء؟`). English stays without marks.
  - One test each in Arabic that the school's title is inside `\u2068…\u2069`: `announcement.new`, `announcement.emergency`, `marks.published` (title only), `trip.consent`, `trip.changed`, `trip.cancelled`, `event.new`.
- [ ] **Step 2:** Run `flutter test` and `npm test -- push-text`. Expected: FAIL.
- [ ] **Step 3: Implement.** In Dart wrap those titles and the question with the existing `written(…)`; it does nothing in English. In `push-text.ts` add `const written = (s: string) => String.fromCharCode(0x2068) + s + String.fromCharCode(0x2069);` beside `ltr`, and use it only in the Arabic branches.
- [ ] **Step 4:** Run both, plus `flutter analyze`. Other older expectations for these sentence types may change only by gaining the marks. Expected: PASS.
- [ ] **Step 5: Commit** `Word the parent messages clearly in both languages`
- [ ] **Step 6:** Run all checks, push, open PR C. Wait for the merge.

---

# PR D: `fix/dashboard-findings`

### Task 10: A taken mobile number doesn't use up the email code (F-4)

**Cause:** `signupPhone` spends the email code before checking that the mobile is free.

**Files:** Modify `apps/api/src/auth/auth.ts`. Test: `apps/api/test/parent-signup.e2e-spec.ts`

**Interfaces:** split `useCode`. Its other callers keep using `useCode`, which now calls both.

```ts
/** Checks a code without using it up. Each try is counted before comparing. Returns the code's row. */
private async checkCode(target: string, purpose: CodePurpose, code: string): Promise<string>
/** Uses a checked code up. Fails if it was used in the meantime. */
private async spendCode(id: string): Promise<void>
```

- [ ] **Step 1: Write the failing tests.**
  - In `refuses a mobile another account already uses`: send the same email code with the free number `+201600000778` → 201 with a ticket; the same code a third time → 401.
  - New test `a code can’t be used to try number after number`: a new parent, the taken number five times (400 each), then a free number → 401, because the code's 5 attempts are used.
- [ ] **Step 2:** Run e2e `parent-signup`. Expected: FAIL, 401 on the second try.
- [ ] **Step 3:** Order in `signupPhone`: `checkCode`, the user check, `phoneFree`, `sendPhoneCode`, `spendCode`, ticket.
- [ ] **Step 4:** Run again. Expected: PASS. **Commit** `Keep the email code when the mobile number is refused`

### Task 11: Today's headline and closed days (F-17, F-19)

**Cause:** Today uses the last period with any row, so a class marked away for period 6 wins during period 5. The closed-day sentence always says "today".

**Files:**
- Create: `apps/web/lib/day.ts`, `apps/web/lib/day.test.ts`
- Modify: `apps/web/app/(app)/today/page.tsx`, `apps/web/app/(app)/class/page.tsx`, `apps/web/app/(app)/attendance/page.tsx`, `apps/web/lib/strings.ts`

**Interfaces:**

```ts
type Period = { startTime: string; counts: Record<string, number> };
/** The lesson Today's headline is about: the latest one that has begun and whose register was taken. A class away doesn't count as a register, unless there is nothing else. */
export function headlinePeriod<P extends Period>(periods: P[], now: string): P | undefined {
  const begun = periods.filter((p) => p.startTime <= now).reverse();
  const has = (p: P, keys: string[]) => keys.some((k) => p.counts[k] > 0);
  return begun.find((p) => has(p, ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'])) ?? begun.find((p) => has(p, Object.keys(p.counts)));
}
export function closedText(t: Dict, day: { open: boolean; reason?: string; name?: string } | null | undefined, isToday: boolean): string | null
```

`closedText` uses `t.eg.closed` when `isToday`, else the new `t.eg.closedThen` (same shape):

| Reason | English | Arabic |
|---|---|---|
| WEEKEND | `The school is closed on this day for the weekend.` | `المدرسة مغلقة في هذا اليوم لعطلة نهاية الأسبوع.` |
| HOLIDAY | `The school is closed on this day: ${n}.` | `المدرسة مغلقة في هذا اليوم: ${n}.` |
| BREAK, OUTSIDE_YEAR | same text as `closed` | same text as `closed` |

- [ ] **Step 1: Write the failing tests.** Periods 4 (11:10), 5 (11:40) and 6 (12:10):
  - at 12:07, period 4 marked and period 6 with `ON_TRIP: 6` → period 4; at 12:15 → still period 4;
  - only `ON_TRIP` in period 4, at 12:07 → period 4; nothing begun → `undefined`;
  - `closedText` WEEKEND with `isToday` true and false in `en`; HOLIDAY with a name in `ar`; an open day → `null`.
- [ ] **Step 2:** Run `npx vitest run lib/day.test.ts`. Expected: FAIL, no such module.
- [ ] **Step 3:** Implement. Today: `const latest = headlinePeriod(periods, nowCairo())` (`nowCairo` is in `lib/api.ts`). Replace the three copies of the closed-day expression; the register passes `date === todayCairo()`, the other two pass `true`.
- [ ] **Step 4:** Run `npx vitest run && npx tsc --noEmit -p .`. Expected: PASS. **Commit** `Show the current lesson on Today, and the right day when closed`

### Task 12: Trip page for the social worker, and a clean exam print (F-20, F-21)

**Cause:** `TripDetail` always loads the answers, but the API allows only SCHOOL_ADMIN and TEACHER. Nothing hides the urgent banner in print.

**Files:** Modify `apps/web/components/TripDetail.tsx`, `apps/web/components/Shell.tsx`. Create `apps/web/components/TripDetail.test.tsx`

- [ ] **Step 1: Write the failing test.** Wrap in `LangProvider` as `CopyWeekModal.test.tsx` does. Mock `@/lib/session` (`useSession: () => ({ me })`, with `me` set per test) and `@/lib/hooks` (`useApi: (path) => { paths.push(path); return { data: { rows: [] }, reload: vi.fn() }; }`, plus `useAction` and `useEvery` stubs). The trip is CLOSED with `counts: { students: 9, given: 1, declined: 0, waiting: 6 }`.
  - SOCIAL_WORKER: the title and `en.act.consentsLine(1, 0, 6)` show, and `paths` has nothing ending `/consents`.
  - SCHOOL_ADMIN: `paths` includes `/trips/<id>/consents`.
- [ ] **Step 2:** Run it. Expected: the social worker case FAILS.
- [ ] **Step 3:** `const canSeeAnswers = isAdmin || me.role === 'TEACHER';` Render `<Consents>` only then, and nothing in its place. In `Shell.tsx`, the urgent link's class becomes `note error urgent no-print`; the print CSS already hides `.no-print`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: PASS. Then check in the running app (`/run-local`) with an urgent alert open: the banner shows on the exam timetable, and is hidden with print media emulated. If you can't run it, say so in the PR.
- [ ] **Step 5: Commit** `Hide the trip answers staff can’t read, and the alert on paper`

### Task 13: Part of a day isn't a day absent (F-22)

**Cause:** `absences` counts every day with one absent lesson.

**Files:** Modify `apps/api/src/excuses/excuses.ts` (`absences`), `apps/web/lib/strings.ts` (`absences.totals`, both languages), `docs/SYSTEM.md` section 5 (student's profile). Test: `apps/api/test/at-school.e2e-spec.ts`, `apps/api/test/excuses.e2e-spec.ts`, `apps/web/lib/strings.test.ts`

**Interfaces:** each day gains `partial: boolean`: the child has a PRESENT, LATE or ON_TRIP record, or a gate arrival, that day. `totals` gains `partDays: number`. Every other total counts only days that are not partial. The list of days does not change.

- [ ] **Step 1: Write the failing tests.**
  - `at-school` (it has two periods): a child ABSENT in period 1 and PRESENT in period 2 → that day has `partial: true`; `totals` is `{ days: 0, excused: 0, pending: 0, rejected: 0, noExcuse: 0, partDays: 1 }`.
  - `excuses`: the existing `totals` expectation gains `partDays: 0`.
  - `strings.test.ts`: with `partDays` 0 the text is as today. Otherwise it ends with:

| partDays | English | Arabic |
|---|---|---|
| 1 | ` · 1 day with missed lessons` | ` · يوم واحد به حصص فائتة` |
| 2 | ` · 2 days with missed lessons` | ` · يومان بهما حصص فائتة` |
| 3 | ` · 3 days with missed lessons` | ` · 3 أيام بها حصص فائتة` |
| 11 | ` · 11 days with missed lessons` | ` · 11 يومًا بها حصص فائتة` |

- [ ] **Step 2:** Run all three. Expected: FAIL. Implement (Arabic with `arN`), run again. Expected: PASS. Update SYSTEM.md.
- [ ] **Step 3: Commit** `Count only whole days as days absent`

### Task 14: Plain words in the Activity log (F-16)

**Cause:** the page prints the stored codes, and the class is stored only as an id.

**Files:**
- Create: `apps/web/lib/auditText.ts`, `apps/web/lib/auditText.test.ts`
- Modify: `apps/api/src/audit/audit.ts` (`list`), `apps/web/app/(app)/audit/page.tsx`, `apps/web/lib/strings.ts`
- Test: `apps/api/test/core.e2e-spec.ts` (beside the existing `/api/audit` checks)

**Interfaces:**
- API: each row gains `about: string | null`.
  - `attendance.mark`: `Prep 1/2 · period 3`, from `entityId` = `classId:periodId:date`.
  - `attendance.away`: `Prep 1/2`, from `data.classId`.
  - `null` for other actions, or when the class no longer exists.
  - One class query and one period query for the whole list, both limited to `schoolId`.
- Web: `words` and `detailsText` move from the page to `auditText.ts` as `detailsText(data: unknown, t: Dict): string`. For a string value:
  1. if the key is `role`, use `t.roles[value]`;
  2. else use `t.audit.values[value]` if there is one;
  3. else, if it matches `/^[A-Z]+(_[A-Z]+)+$/`, show it as words (`SOME_CODE` → `Some code`);
  4. else show it unchanged.
- `t.audit.values: Record<string, string>`, written out in `en` and `ar` with the labels already in `strings.ts`: `excuses.reason`, `eg.systems`, `exc.type`, the behaviour `kind` and `severity`, the assessment `kind`, the trip `status`, the trip answer `tabs` (GIVEN, DECLINED), the audience picker's four, the reader `kinds`, and `plans`. New labels:

| Code | English | Arabic |
|---|---|---|
| ENROLLED | `Enrolled` | `مشترك` |
| WAITLISTED | `Waiting list` | `قائمة الانتظار` |
| WITHDRAWN | `Withdrawn` | `منسحب` |

- [ ] **Step 1: Write the failing tests.**
  - `detailsText`, English: `{ reason: 'SICK' }` → `Reason: Illness`; `{ system: 'NATIONAL_LANGUAGES' }` → `System: National (Languages)`; `{ status: 'WAITLISTED' }` → `Status: Waiting list`; `{ decision: 'GIVEN' }` → `Decision: Agreed`; `{ audience: 'CLASSES' }` → `Audience: Classes`; `{ kind: 'PRAISE' }` → `Kind: Praise`; `{ role: 'CANTEEN' }` → `Role: ` + `en.roles.CANTEEN`; `{ x: 'SOME_CODE' }` → `X: Some code`; a name in capitals such as `{ name: 'KG' }` stays `Name: KG`.
  - Read `apps/api/prisma/schema.prisma` (as `serverMessages.ts` reads API files). Every value of `ExcuseReason`, `SchoolSystem`, `EnrolmentStatus`, `TripStatus`, `ConsentDecision`, `BehaviourKind`, `IncidentSeverity`, `AssessmentKind`, `ExceptionType`, `GatewayKind` and `Plan`, and `SCHOOL`, `GRADES`, `CLASSES`, `ACTIVITY`, has an entry in `en.audit.values` and `ar.audit.values`. Strip `//` comments from the enum body first, and assert that each enum gave at least two values.
  - API: mark a lesson and mark a class away → `about` as above. An `attendance.away` row with an unknown `classId` (create it with Prisma) → `about: null`, and the list still loads.
- [ ] **Step 2:** Run both. Expected: FAIL. Implement; the Details column shows `about` first, then ` · `, then the details. Run again, with `npx tsc --noEmit -p .`. Expected: PASS.
- [ ] **Step 3: Commit** `Use plain words in the activity log`
- [ ] **Step 4:** Run all checks, push, open PR D.

---

## After all four are merged

- [ ] With Ahmed's go-ahead, replay the checks that failed, using the simulator in `docs/test-runs/auto-2026-12-16/tools` and "Steps to see each one" in FINDINGS.md: A-WORDS-1, A-NOTICE-1, A-NOTICE-2, A-ALERT-1, A-ALERT-2, A-OFF-2, L-AR, the exam print, the social worker's trip.
- [ ] Add a "Fixed in" column with the PR numbers to `FINDINGS.md`.
- [ ] Report what is still open: the reader's unexplained broker reconnects (10:06 to 11:10), a real band being heard, TLS to a real broker, and range (HW-6).

## Coverage

F-1 T1 · F-2 T1 · F-3 T8 · F-4 T10 · F-5 T7 · F-6 T5 · F-7 T9 · F-8 T7 · F-9 T2 · F-10 T2 · F-11 T4 · F-12 T4 · F-13 T6 · F-14 T3 · F-15 T9 · F-16 T14 · F-17 T11 · F-18 T2 · F-19 T11 · F-20 T12 · F-21 T12 · F-22 T13 · F-23 T7 · F-24 T9 · F-25 T1
