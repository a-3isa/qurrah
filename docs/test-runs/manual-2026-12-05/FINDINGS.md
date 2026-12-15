# Findings

| ID | Severity | Where | Expected | Actual |
|---|---|---|---|---|
| F-1 | minor | environment | Node 22 (docs/TESTING.md) | Node v25.2.1 on this machine; all tests still pass |
| F-2 | minor (coverage) | `apps/web/lib/strings.test.ts` | arN's "two" form («طالبان») is pinned by a test of the dashboard strings | Deleting the `n === 2` branch leaves strings.test.ts green (5/5). Only `i18n.test.ts` "counts minutes the Arabic way" catches it, so the «طالبان» students count is not directly pinned |
| F-3 | major (tooling) | `apps/api/scripts/demo-plain.ts` | script builds the no-straps demo school (documented as a demo tool) | Fails at the first timetable lesson: `POST /timetable: 400 "This subject isn’t one of this class’s subjects. Add it to the year group’s subjects first."` Commit 7608bc2 (year groups have subjects) updated `demo.ts` but not `demo-plain.ts`. Fix: add `PUT /grades/:id/subjects/:sid`, `PUT /timetable/assign`, drop `teacherId` from `/timetable` posts |
| F-4 | minor (docs) | plan | 25 e2e specs | 24 `*.e2e-spec.ts` files exist (340 tests). Plan counted helper files. No product problem |
| F-5 | minor (docs) | `apps/api/src/platform/registry.ts:50` | module called "behaviour" everywhere (SYSTEM.md, UI) | registry key is spelled `behavior` (American). Internal only; mention if scripts toggle modules by key |
| F-6 | minor | `POST /timetable` vs `POST /timetable/copy` (`apps/api/src/timetable/timetable.ts`) | A subject with no teacher yet can be put on the timetable (SYSTEM: Student Affairs marks such lessons) | By hand: `400 "Choose the teacher of this subject in this class."`. Copy week: creates the same lesson with `teacherId` null (`withoutTeacher: Science`). Only a detour (assign, add, unassign) gets it in by hand. Steps: L-SET-10/11 |
| F-7 | copy | password reset lock-out | After 5 wrong codes the parent/staff is told the code is used up and to ask for a new one | The 6th try with the **right** code returns the same `"That code is wrong or has expired. Ask for a new one."`. Works, but doesn't say why. Steps: L-SET-1 |
| F-8 | plan (no product fault) | plan Task 5 | a feasible timetable | Mona: 10 Arabic lessons in 6 periods; Sherif: 8 in 6. Ruled: new teacher Rasha, 4/2 Science to Hana (EVIDENCE Ruling 7). Also 29 ≠ 30 imported (Ruling 9); "guide gone" can't happen with a teacherless subject (L-SET-14); "consent first" applies only to strap schools (L-PAR-2); imp05 does get a Notification row (expectations table) |
| F-9 | minor (display) | gradebook / report: percent rounded with `round1`, band from the unrounded value | the number and the band agree | Omar 849.9/1000 = 84.99% shows as **85** next to **"Very good"**, while the Excellent band starts at 85. A parent sees "85 · Very good" and may ask why. Fix: band from the shown (rounded) value, or show 84.99. Steps: L-ACA-3 |
| F-10 | minor | parent calendar, club items | club sessions appear from the day the child joined | Layla's calendar shows Art club sessions from 2026-12-01, before she joined (2026-12-08). Steps: L-ACT-4 |
| F-11 | minor | `GET /attendance/classes/:c/periods/:p?date=<Saturday>` + dashboard register | a weekend opens as "No school today" and can't be edited | API returns `canEdit:true, readOnlyReason:null` for Saturday; only the save says `400 "That day isn’t a school day."`. Dashboard shows «لا توجد حصص في هذا اليوم» (no lessons), which is also what an ordinary day with no timetable shows; the weekend reason isn't given. Steps: L-ABS-11 |
| F-12 | minor (display, RTL) | parent app, Arabic, user-written English text (polls, announcements, notification bodies) | English text keeps its punctuation at its end | In RTL the trailing "?" or "." of English text jumps to the start: "?How happy are you with the new bus times", ".Because of the weather warning, school closes at 12:30 today. Please collect your children". Wrap school-written text in a direction isolate (or `TextDirection` from its content). Shot `L-AR-4-app-messages-ar.jpg` |
| F-14 | minor (UX) | parent app, session ended elsewhere (sign out of all devices) | the app returns to the sign-in screen | It keeps the old Today screen (with stale statuses) and shows only a red banner «يُرجى تسجيل الدخول أولًا.» A parent may keep reading out-of-date attendance. Steps: L-SEC-5, shot `L-SEC-5-app-after-signout.jpg` |
| F-15 | **important** | dashboard Activity log (`apps/web/app/(app)/audit/page.tsx:44`) + `GET /api/audit` | "Who changed what, and when": each entry names who did it (plan L-AUD-1; the page's own subtitle) | No "who" column. The API returns only `actorId`, not a name. Student Affairs can't see who marked, excused, restricted or forced a club place. The data is stored (`AuditLog.actorId`), so the fix is to return the actor's name and add the column. Shot `L-AUD-1-activity-log.jpg` |
| F-16 | minor (copy) | `apps/web/lib/strings.ts` `audit.actions` (en + ar) | every action in plain words | Raw keys shown for actions with no label: `announcement.send`, `announcement.create`, `trip.open`, `trip.create`, `assessment.publish`, `assessment.create`, `marks.save`, `behaviour.note`, `chat.thread` (and others such as `activity.*`, `poll.create`, `event.*`, `meeting.*`) |
| F-17 | minor (copy) | `apps/web/lib/strings.ts:491` / `:1033` | a class marked away reads as "Marked a class away" | `'attendance.away': 'Marked a trip'` / «سجّل رحلة». The entry is a class away for an exam, not a trip. Misleading in the log |
| F-18 | **important** | `apps/api/src/activities/trips.ts:119,277,287` (closing a trip) | A trip that leaves after school (13:00–15:00) touches no lessons; a trip never overwrites registers already taken | A trip with no periods counts as "the whole day" whatever its times. Closing the 13:00 "Book fair" trip set **all six** of Layla's lessons today to ON_TRIP, replacing the Present marks her teachers had saved (`marked 6`). Her day, the report card and the Today counts would all be wrong. Suggest deriving the periods from depart/return times, refusing "whole day" for a trip outside school hours, or not overwriting records saved by teachers. Steps: L-ACT-3 |
| F-19 | minor | report card attendance line (`academics/report-cards.ts` counts) | the day count matches the days that have records, or the card says from when | "Attendance: 62 days, absent 0 · Present 1 · Late 0 · Excused 0": every school day since term start is counted, though attendance began today. A school that starts mid-term gets cards with dozens of unexplained days |
| F-20 | minor (Arabic) | report card print, Arabic | the year group in Arabic («الصف الرابع الابتدائي») | Shows "Primary 4" in English on the Arabic card, though the Arabic grade name exists (L-SET-4). Shot `L-ACA-7-card-ar.jpg` |
| F-21 | minor (Arabic copy) | `apps/web/lib/strings.ts:854` urgent banner; settings «ضمن اشتراكك/باقتك» | polite plural forms («اتصلوا»، «اشتراككم») per CLAUDE.md | «اتصل بأولياء الأمور الآن» uses the singular imperative; «ليس ضمن اشتراكك» / «ضمن باقتك» the singular possessive |

## Fixed on branch `fix/manual-test-findings` (Tue 8 Dec 2026)

| ID | Outcome | Commit |
|---|---|---|
| F-18 | Fixed: a trip with no periods takes only the lessons its times overlap; Present/Late marks are kept | 55a5e7c |
| F-15 | Fixed: `GET /audit` returns the actor; the Activity log has a "Who" column | e755365 |
| F-16, F-17 | Fixed: every action has words in both languages (a test reads the API source); "Marked a class away" | 6bd15d7 |
| F-11 | Fixed: a register on a day without school is read-only and says why; the Take attendance page names the closure | a398504 |
| F-9 | Fixed: the shown percent never rounds into the next band (84.99 → 84.9) | d1edbe4 |
| F-19, F-20 | Fixed: report-card days count the days attendance was taken; the Arabic card shows the Arabic year group | 3a4b7f8 |
| F-10 | Fixed: club sessions appear from the day the child joined | 1df72a9 |
| F-7 | Fixed (copy): one message names all three causes, kept identical so it can't reveal accounts | 5e06c0c |
| F-21 | Fixed: «اتصلوا», «اشتراككم», «باقتكم»; a test scans for the singular forms | 9a8afda |
| F-12 | Fixed: school-written text is isolated line by line in the Arabic app | b7107ea |
| F-14 | Fixed: a session ended elsewhere returns the app to sign-in | 9ab172b |
| F-3, F-2, F-1 | Fixed: demo-plain builds the school again; arN's forms are pinned; Node 22 or newer | 4397cb5 |
| F-4, F-8 | Not product faults (the test plan's own errors) | — |
| F-5 | Left as is: the `behavior` key is stored in each school's settings; renaming needs a data migration for no visible gain | — |
| F-6 | Left as is: SYSTEM.md documents both behaviours on purpose, and `test/subjects.e2e-spec.ts` pins the hand-placement rule | — |
