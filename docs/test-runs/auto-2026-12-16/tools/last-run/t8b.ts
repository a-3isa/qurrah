// Task 8 academics (before T0): assessments at scale, marks, band boundary, publishing, access, exams, bands.
import { call, rec, login, sql, state, save, run, cairoDate } from './lib';
const list = (d: any) => (Array.isArray(d) ? d : d?.items ?? d?.notifications ?? d?.assessments ?? []);

run(async () => {
  const st = state();
  const today = cairoDate(0);
  const admin = await login('samia@live.test', 'Admin-live-2');
  const tok: Record<string, string> = {};
  for (const t of ['hana', 'mona', 'sherif', 'tarek', 'rasha']) tok[t] = await login(`${t}@live.test`, 'Staff-live-1');
  tok.karim = await login('karim@live.test', 'Staff-live-2');
  const dina = await login('dina@live.test', 'Parent-live-1');
  const kids = (cls: string) => sql(`select id from "Student" where "classId"='${st.cls[cls]}' and active order by code`).split('\n').filter(Boolean);
  const score = (i: number) => 10 + ((i * 3) % 11); // whole numbers 10..20, written in EVIDENCE before entry

  // L-ACA-1 Hana's quiz + midterm for 4/1 Math, and the out-of-year refusal
  let r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'QUIZ', title: 'Fractions quiz', date: '2027-08-01', maxScore: 20, weight: 1 });
  rec('L-ACA-1', `date outside school year ${r.status}`, r.data);
  r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'QUIZ', title: 'Fractions quiz', date: today, maxScore: 20, weight: 1 });
  rec('L-ACA-1', `Hana quiz 4/1 Math ${r.status}`, r.status < 300 ? r.data.id : r.data);
  const quiz = r.data.id;
  r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'MIDTERM', title: 'Term 1 midterm', date: today, maxScore: 50, weight: 3 });
  rec('L-ACA-1', `Hana midterm 4/1 Math ${r.status}`, r.status < 300 ? r.data.id : r.data);
  const mid = r.data.id;

  // at scale: one quiz per teacher pair
  const pairs: [string, string, string][] = [
    ['hana', '4/1', 'Science'], ['hana', '4/2', 'Math'], ['hana', '4/2', 'Science'],
    ['karim', '4/1', 'English'], ['karim', '4/2', 'English'], ['karim', '5/1', 'English'], ['karim', '5/2', 'English'],
    ['mona', '4/1', 'Arabic'], ['mona', '4/2', 'Arabic'], ['mona', '5/1', 'Arabic'], ['mona', '5/2', 'Arabic'],
    ['sherif', '5/1', 'Math'], ['sherif', '5/2', 'Math'], ['sherif', 'Prep 1/1', 'Math'],
    ['tarek', '5/1', 'Science'], ['tarek', 'Prep 1/1', 'English'], ['tarek', 'Prep 1/2', 'English'], ['tarek', 'Prep 1/1', 'Science'], ['tarek', 'Prep 1/2', 'Science'],
    ['rasha', 'Prep 1/1', 'Arabic'], ['rasha', 'Prep 1/2', 'Arabic'], ['rasha', 'Prep 1/2', 'Math'],
  ];
  const created: Record<string, string> = {};
  for (const [t, c, s] of pairs) {
    r = await call(tok[t], 'POST', '/academics/assessments', { classId: st.cls[c], subjectId: st.subj[s], kind: 'QUIZ', title: `${s} quiz 1`, date: today, maxScore: 20, weight: 1 });
    if (r.status >= 300) { rec('L-ACA-1', `${t} quiz ${c} ${s} ${r.status}`, r.data); continue; }
    created[`${c}|${s}`] = r.data.id;
    const ids = kids(c);
    const m = await call(tok[t], 'PUT', `/academics/assessments/${r.data.id}/marks`, { marks: ids.map((studentId, i) => ({ studentId, score: score(i) })) });
    if (m.status >= 300) rec('L-ACA-1', `${t} marks ${c} ${s} ${m.status}`, m.data);
  }
  rec('L-ACA-1', 'assessments created at scale', Object.keys(created).length);
  // a teacher writing to someone else's pair
  r = await call(tok.karim, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'QUIZ', title: 'Not mine', date: today, maxScore: 20 });
  rec('L-ACA-1', `Karim creates 4/1 Math quiz ${r.status}`, r.data);
  for (const t of ['mona', 'sherif']) {
    r = await call(tok[t], 'GET', '/academics/teaching');
    rec('L-ACA-1', `${t} /academics/teaching`, r.data, 900);
  }
  rec('L-ACA-1', 'SQL marks per assessment vs class size (mismatches only)', sql(`select a.title, c.name, count(m.*) marks, (select count(*) from "Student" s where s."classId"=c.id and s.active) size from "Assessment" a join "Class" c on c.id=a."classId" left join "Mark" m on m."assessmentId"=a.id where c."schoolId"='${st.sid}' group by a.id, a.title, c.id, c.name having count(m.*) <> (select count(*) from "Student" s where s."classId"=c.id and s.active)`) || 'none (every quiz has one mark per student)');
  rec('L-ACA-1', 'SQL assessments + marks totals', sql(`select count(distinct a.id), count(m.*) from "Assessment" a join "Class" c on c.id=a."classId" left join "Mark" m on m."assessmentId"=a.id where c."schoolId"='${st.sid}'`));

  // L-ACA-2 marks on Hana's quiz + midterm
  const k41 = kids('4/1');
  const imp01 = sql(`select id from "Student" where code='2026-0101' and "schoolId"='${st.sid}'`);
  const quizMarks = k41.map((studentId, i) => studentId === st.stu.layla ? { studentId, score: 17 } : studentId === st.stu.youssef ? { studentId, absent: true, score: null } : studentId === imp01 ? { studentId, absent: true, excused: true, score: null } : { studentId, score: score(i) });
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: quizMarks });
  rec('L-ACA-2', `quiz marks ${r.status}`, r.status < 300 ? 'saved' : r.data);
  const midMarks = k41.map((studentId, i) => studentId === st.stu.layla ? { studentId, score: 42.5 } : studentId === st.stu.youssef ? { studentId, score: 40 } : studentId === imp01 ? { studentId, score: 25 } : { studentId, score: 30 + i });
  r = await call(tok.hana, 'PUT', `/academics/assessments/${mid}/marks`, { marks: midMarks });
  rec('L-ACA-2', `midterm marks ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: st.stu.layla, score: 21 }] });
  rec('L-ACA-2', `21/20 ${r.status}`, r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: k41[k41.length - 1], score: 12.345 }] });
  rec('L-ACA-2', `12.345 ${r.status}`, r.status < 300 ? 'accepted' : r.data);
  rec('L-ACA-2', 'SQL stored 12.345 / Layla quiz', sql(`select s."firstName", m.score, m.absent, m.excused from "Mark" m join "Student" s on s.id=m."studentId" where m."assessmentId"='${quiz}' and s.id in ('${k41[k41.length - 1]}','${st.stu.layla}','${st.stu.youssef}','${imp01}')`));
  r = await call(tok.hana, 'GET', `/academics/gradebook?classId=${st.cls['4/1']}&subjectId=${st.subj.Math}`);
  const gb = r.data;
  rec('L-ACA-2', `gradebook 4/1 Math ${r.status} (raw head)`, gb, 2500);

  // L-ACA-3 84.99 boundary: admin project in 5/2 Science (no teacher), Omar only
  r = await call(admin, 'POST', '/academics/assessments', { classId: st.cls['5/2'], subjectId: st.subj.Science, kind: 'PROJECT', title: 'Boundary project', date: today, maxScore: 1000, weight: 1 });
  rec('L-ACA-3', `admin project 5/2 Science max 1000 ${r.status}`, r.status < 300 ? r.data.id : r.data);
  const proj = r.data.id;
  r = await call(admin, 'PUT', `/academics/assessments/${proj}/marks`, { marks: [{ studentId: st.stu.omar, score: 849.9 }] });
  rec('L-ACA-3', `Omar 849.9/1000 ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(admin, 'GET', `/academics/gradebook?classId=${st.cls['5/2']}&subjectId=${st.subj.Science}`);
  rec('L-ACA-3', 'gradebook 5/2 Science', r.data, 1500);

  // L-ACA-4 publishing
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades before publishing", r.data, 600);
  const nB = sql(`select count(*) from "Notification" n join "User" u on u.id=n."userId" where u.email in ('dina@live.test','amr@live.test') and n.type like 'grade%'`);
  r = await call(tok.hana, 'POST', `/academics/assessments/${quiz}/publish`);
  rec('L-ACA-4', `publish quiz ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(tok.hana, 'POST', `/academics/assessments/${mid}/publish`);
  rec('L-ACA-4', `publish midterm ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-ACA-4', 'SQL grade notifications to 4/1 parents (type, user, count)', sql(`select n.type, u.email, count(*) from "Notification" n join "User" u on u.id=n."userId" where n."createdAt" > (now() at time zone 'utc') - interval '2 minutes' and n.type not like 'announcement%' and n.type not like 'behaviour%' group by 1,2 order by 2`), 2000);
  rec('L-ACA-4', `Dina+Amr grade notification rows before ${nB}`, sql(`select n.type, n.title, n.body from "Notification" n join "User" u on u.id=n."userId" where u.email='dina@live.test' order by n."createdAt" desc limit 2`));
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades after publishing", r.data, 900);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: st.stu.layla, score: 18 }] });
  rec('L-ACA-4', `change published mark Layla 17->18 ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades after the change", r.data, 900);
  r = await call(tok.hana, 'POST', `/academics/assessments/${quiz}/unpublish`);
  rec('L-ACA-4', `Hana unpublish ${r.status}`, r.data);
  r = await call(tok.hana, 'DELETE', `/academics/assessments/${quiz}`);
  rec('L-ACA-4', `Hana delete published ${r.status}`, r.data);
  r = await call(admin, 'POST', `/academics/assessments/${quiz}/publish`);
  rec('L-ACA-4', `admin re-publish (safeguard) ${r.status}`, r.status < 300 ? 'ok' : r.data);

  // L-ACA-5 access
  r = await call(tok.karim, 'GET', `/academics/assessments/${mid}/marks`);
  rec('L-ACA-5', `Karim reads Hana's 4/1 Math marks ${r.status}`, r.status < 300 ? 'READ ALLOWED' : r.data);
  const eng41 = created['4/1|English'];
  r = await call(tok.hana, 'GET', `/academics/assessments/${eng41}/marks`);
  rec('L-ACA-5', `Hana (class teacher 4/1) reads 4/1 English marks ${r.status}`, r.status < 300 ? `read ${list(r.data).length || Object.keys(r.data).join(',')}` : r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${eng41}/marks`, { marks: [{ studentId: st.stu.layla, score: 5 }] });
  rec('L-ACA-5', `Hana writes 4/1 English marks ${r.status}`, r.data);

  // L-ACA-6 exams (future date)
  r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Science, kind: 'MIDTERM', title: 'Science midterm', date: '2026-12-15', maxScore: 50, weight: 3, startTime: '09:00', endTime: '10:00', roomId: st.rooms.lab });
  rec('L-ACA-6', `4/1 Science exam 2026-12-15 09:00-10:00 lab ${r.status}`, r.status < 300 ? 'created' : r.data);
  r = await call(tok.mona, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Arabic, kind: 'MIDTERM', title: 'Arabic midterm', date: '2026-12-15', maxScore: 50, weight: 3, startTime: '09:30', endTime: '10:30', roomId: st.rooms['204'] });
  rec('L-ACA-6', `4/1 Arabic exam overlapping 09:30-10:30 ${r.status}`, r.data);
  r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/2'], subjectId: st.subj.Math, kind: 'MIDTERM', title: 'Math midterm', date: '2026-12-15', maxScore: 50, weight: 3, startTime: '09:00', endTime: '10:00', roomId: st.rooms.lab });
  rec('L-ACA-6', `4/2 exam same room same time ${r.status}`, r.data);
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/exams`);
  rec('L-ACA-6', "Dina's Layla upcoming exams (unpublished)", r.data, 700);

  // L-ACA-8 bands
  r = await call(admin, 'GET', '/academics/bands');
  rec('L-ACA-8', 'bands before', r.data, 900);
  save({ quiz, mid, proj, created });
});
