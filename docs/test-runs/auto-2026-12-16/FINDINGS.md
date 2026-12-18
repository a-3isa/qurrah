# Findings

| ID | Severity | Where | Expected | Actual | Fixed in |
|---|---|---|---|---|---|
| F-1 | **blocker** | `firmware/gateway/platformio.ini`, `-D CONFIG_BT_NIMBLE_MAX_CONNECTIONS=0` (on `main`, every build) | The reader starts and listens | It restarts for ever: `esp_bt_controller_init` → `ESP_ERR_INVALID_ARG`, `abort()`. The ESP32's Bluetooth controller refuses 0 connections. With `1` it starts. CI only compiles the firmware, so it never saw this. Fixed on the bench branch only (8a73b63) | A #58 |
| F-2 | minor | `firmware/gateway/src/main.cpp`, `connectWifi()` | The installer sees why Wi-Fi doesn't connect | Nothing is printed when a try fails, so a wrong password looks like a dead board | A #58 |
| F-3 | minor | `POST /devices/gateways/claim`, room reader with no room (A-DEV-2) | A plain sentence, such as "A room gateway needs a room." | `"roomId must be a string"` (the DTO check answers before `checkRoom`) | C #60 |
| F-4 | minor | Parent sign-up, step 2 (L-PAR-3, screen) | After "This mobile number is already used by another account", the parent corrects the number and goes on | The email code is already spent: the next try says "That code is wrong, has expired or was tried too many times". The parent must go back and ask for a new code | D #62 |
| F-5 | minor | Follow-ups and Today, both the text of exceptions (A-WORDS-1, review focus 5) | No "strap" or "gateway" on screen (CLAUDE.md) | "Farida Mansour’s strap battery is at 15%. Replace the battery soon."; the Excel template has a "Strap" column; also "Science lab has no gateway. Mark Prep 1/1 Science (period 1) manually." (10:27). In Arabic these lesson items are not translated at all (F-23) | C #60 |
| F-6 | minor | "On campus now" (A-GATE-2), `devices/locations.ts` state `left` | A child who came in through the gate and isn't in a room yet is not shown as gone | imp11, arrived 09:45, is listed under "Left through the gate 09:46" at 09:56, before the first lesson, and is left out of "Please check on". Seen again 11:20: Youssef, who came IN by the side gate at 10:56 and is in the science lab (no reader), shows "Left through the gate 10:57" | B #59 |
| F-7 | minor | Parent app, tracking consent, one-daughter parent (A-CONSENT-1) | One way of speaking about the child | "When she enters and leaves through the school gate" beside "Which classroom your child is in" | C #60 |
| F-8 | major | Arabic dashboard, follow-up "missed a lesson" (`apps/web/lib/i18n.tsx:35`, `SERVER_AR`) | «دون حضور حصة Math لفصل Prep 1/2» | «دون حضور حصة 1/2 Math لفصل Prep»: the pattern `(\S+) (.+)` takes only the first word as the class, so every class with a space in its name is split wrongly | C #60 |
| F-9 | major | 10:40 absence question (`sendAbsenceNotices`), A-NOTICE-2, review focus 1 | SYSTEM §5: sent only for a child "absent and not accounted for". A child who came through the gate is accounted for | 10:40:20: imp11's parent ("Mostafa didn’t come to school today"; arrived by the gate 09:45:04) and imp06's parent ("Lina didn’t come to school today"; in Room 205 for 48% of period 1) were both asked. Only lesson marks are looked at | B #59 |
| F-10 | **critical** | 10:55 follow-up of the 10:40 question (A-ALERT-1, same root as F-9) | No urgent "missing child" alert for a child who is at school | 10:55:20 both admins got "URGENT: Lina Zaki isn’t at school and the parents don’t know where" and the same for Mostafa Naguib. Lina had come in at 09:42 and was already recorded PRESENT in period 2 (25 of 25 min, decided 10:52). Both items closed themselves in the same second ("Closed automatically: the student arrived at school at 09:42."), but the urgent notifications had gone. Their parents were then told at 10:55 that the child "arrived at school at 09:42" | B #59 |
| F-11 | minor | Arrival after an urgent alert (A-ALERT-2, review focus 4) | One arrival message to the parent | Two, 15 seconds apart. Heba: "Youssef came in through Side gate at 10:56." (10:56:05) and "Youssef arrived at school at 10:56." (10:56:20). Rania: the same pair for Ziad (10:57:05, 10:57:20). Mahmoud also got both | B #59 |
| F-12 | minor | Title of the urgent alert when the parents didn't answer (A-ALERT-1) | The title says they haven't answered | Title: "URGENT: Ziad Fathy isn’t at school and the parents don’t know where". Body: "the parents didn’t answer within 15 minutes". Nobody said they don't know | B #59 |
| F-13 | minor | Teacher's register for a room with no reader, a child with an accepted excuse (A-OFF-1) | The excused child shows as Excused before saving | Omar (excuse accepted this morning) starts as "✓ Present", heading "6 present". After Save he turns "Excused" with "Illness", whatever was marked: the teacher marked Absent | B #59 |
| F-14 | **critical** | Room reader silent for most of a lesson and back just before the bell (A-OFF-2, review focus 2; `devices/evaluator.ts`) | SYSTEM §6: the lesson can't be decided by bands; the school is asked to mark it by hand; nobody is called absent because the reader was off | Room 301 silent about 11:10 to 11:26. At 11:27:20 the lesson was decided from bands: Mostafa Naguib, Habiba Shawky, Tamer Fouad, Salma Zaki and Ahmed Badawi ABSENT, 600 s each, and five "was in 5/1 English for only 40% of the lesson" items. No offline or mark-by-hand item for the lesson. All five were in the room; Karim corrected by hand | B #59 |
| F-15 | minor | Arabic app, the message after a teacher marks present a child reported missing (A-FORGOT-1, `apps/parent/lib/strings.dart:180`) | It corrects the earlier message, as the English body does ("Please disregard the earlier message.") | The Arabic parent sees only «عادت Mariam إلى حصة Arabic بـRoom 401» ("returned"), though she never left; nothing tells them to disregard the 11:35 message | C #60 |
| F-16 | minor | Activity log, "Details" column (R-2) | Plain words | Raw codes: "Reason: SICK", "System: NATIONAL_LANGUAGES", "Status: ENROLLED" / "WAITLISTED", "Decision: GIVEN" / "DECLINED", "Audience: CLASSES", "Kind: PRAISE". "Marked a class away" and "Marked attendance" don't name the class | D #62 |
| F-17 | minor | Attendance register on another date that is a weekend (R-3) | "The school is closed on this day" | "The school is closed today for the weekend." while showing 12 December | D #62 |
| F-18 | major | Parent app, Today, after a child arrives late (A-ALERT-2) | The "didn't come to school today" question goes once the child has arrived | 12:04, Rania's screen for Ziad: «لم يحضر Ziad إلى المدرسة اليوم… هل تعلمون السبب؟» with Yes / No buttons, directly above «وصل المدرسة بالسلامة 10:57». His follow-up was closed at 10:57. What pressing "No" does now was not tried | B #59 |
| F-19 | major | Today page headline after a class is marked away for later periods (L-ATT-8) | Present and Absent for the current lesson | 12:07, during period 5: "Present · period 6: 0 of 38", "Absent 0, Period 6". The only period 6 rows were Prep 1/2's six "on a trip", entered at 11:56. The headline then says nobody is in school until period 6 is taken. shots/F-19-today-period6.jpg. Cause seen in `apps/web/app/(app)/today/page.tsx:35`: the headline takes the last period with any row | D #62 |
| F-20 | minor | A social worker opens a trip (what last run missed: Nada's refused screens) | Either the trip's answers, or no way in | "Your role can't do this.", then tabs "All · 0 … Waiting · 0" and "No student has permission yet." under a header that says "1 agreed · 0 declined · 6 waiting". shots/F-20-social-worker-trip.jpg | D #62 |
| F-21 | minor | Printing the exam timetable while an urgent alert is open | Only the timetable on paper | The urgent banner is not hidden in print: the page would print "a student isn't at school and nobody knows where … Tamer Fouad". Checked from the page's print rules (nothing hides `.note.urgent`); no paper printed | D #62 |
| F-22 | minor | Student page, "Absences and excuses" for a child who came late | A day with two missed lessons isn't called a day absent | "1 day absent · … 1 with no excuse" for Ziad, who was at school from 10:57 and attended. The row itself says "2 lessons" | D #62 |
| F-23 | major | Arabic dashboard, Follow-ups: "mark by hand" items (A-WORDS-1, L-AR; `apps/web/lib/i18n.tsx`, `SERVER_AR`) | Arabic sentences | Shown in English inside the Arabic page: "Science lab has no gateway. Mark 5/1 Science (period 5) manually." and "The gateway in Room 302 was offline. Mark 5/2 Math (period 3) manually." (`devices/evaluator.ts:145-146` have no pattern). These are the items a school must act on. shots/F-23-arabic-followups.jpg | C #60 |
| F-24 | minor | Arabic app, a notification title that ends in English text (R-7; Rania's list) | The question mark at the end of the English question | Shown at the wrong end: «تودّ المدرسة معرفة رأيكم: ?How happy are you with the new bus times». Full stops in English body text are placed correctly. shots/A-FORGOT-1-arabic.jpg | C #60 |
| F-25 | minor | Reader serial `show` on the school build, with a stored "TLS off" from the plain build (B-10) | It says what it will really do | "mqtt 192.168.1.10:1883 tls=off", although the school build always uses TLS | A #58 |

## Failed checks and their findings

A-WORDS-1: F-5. A-NOTICE-1, A-NOTICE-2: F-9. A-ALERT-1: F-10. A-ALERT-2: F-11. A-OFF-2: F-14. Exam timetable print: F-21. Social worker opening a trip: F-20. L-AR: F-23. No check was BLOCKED on the run day. B-4 and B-5 failed the evening before: B-4 is the strap board itself (not a product fault), B-5 was F-1 and then a wrong Wi-Fi password.

## Steps to see each one

Run on the test school in EVIDENCE.md, automatic attendance on.

| ID | Steps |
|---|---|
| F-1 | Flash any reader build from `main` and watch the serial port |
| F-2 | Give the reader a wrong Wi-Fi password and watch the serial port |
| F-3 | Claim a room reader without choosing a room |
| F-4 | Sign up as a parent with a mobile another account uses, then correct it and continue |
| F-5 | Let a band report 15% battery, or a lesson in a room with no reader end; read Follow-ups |
| F-6 | A child comes in through a gate and is in no room with a reader; open "On campus now" |
| F-7 | Open the parent app as a parent of one daughter who has not yet agreed to tracking |
| F-8 | Switch the dashboard to Arabic with a "missed a lesson" item for Prep 1/2 |
| F-9 | A child enters by the gate and is absent from period 1; wait for the absence time |
| F-10 | As F-9, do not answer the question, wait 15 minutes |
| F-11 | A child with an open urgent alert arrives through a gate; read the parent's notifications |
| F-12 | Leave the absence question unanswered for 15 minutes; read the alert's title |
| F-13 | Accept an excuse, then open that lesson's register in a room with no reader |
| F-14 | Stop a room's reader for most of a lesson and start it shortly before the bell |
| F-15 | Child reported missing from a lesson; teacher marks present; read the Arabic app |
| F-16 | Open the Activity log after marking attendance, a class away and an excuse |
| F-17 | Open the Attendance register on a past Saturday |
| F-18 | Leave the question unanswered, bring the child in, reopen the parent's Today |
| F-19 | Mark one class away for later periods; open Today during an earlier period |
| F-20 | Sign in as the social worker and open a trip |
| F-21 | With an urgent alert open, open the exam timetable's print view |
| F-22 | Child absent for two lessons then arrives; open the student's page |
| F-23 | Switch the dashboard to Arabic with a "mark by hand" item open |
| F-24 | Send a poll with an English question to a parent using the Arabic app |
| F-25 | On a reader with "TLS off" stored, flash the school build and type `show` |

