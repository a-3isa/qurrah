// Task 8 academics, second pass after fixing the CR bug in sql(): marks at scale, Hana quiz+midterm, publishing, access.
import { call, rec, login, sql, state, save, run, cairoDate } from './lib';
const list = (d: any) => (Array.isArray(d) ? d : d?.items ?? []);

run(async () => {
  const st = state();
  const today = cairoDate(0);
  const admin = await login('samia@live.test', 'Admin-live-2');
  const tok: Record<string, string> = {};
  for (const t of ['hana', 'mona', 'sherif', 'tarek', 'rasha']) tok[t] = await login(`${t}@live.test`, 'Staff-live-1');
  tok.karim = await login('karim@live.test', 'Staff-live-2');
  const dina = await login('dina@live.test', 'Parent-live-1');
  const kids = (classId: string) => sql(`select id from "Student" where "classId"='${classId}' and active order by code`).split('\n').filter(Boolean);
  const score = (i: number) => 10 + ((i * 3) % 11);
  const teacherOf: Record<string, string> = {};
  for (const [k, v] of Object.entries(st.staff as Record<string, string>)) teacherOf[v] = k;

  // marks for every quiz 1 at scale, entered by the teacher of the pair
  const rows = sql(`select a.id, a."classId", t."teacherId", c.name, s.name from "Assessment" a join "Class" c on c.id=a."classId" join "Subject" s on s.id=a."subjectId" left join "ClassSubject" t on t."classId"=a."classId" and t."subjectId"=a."subjectId" where c."schoolId"='${st.sid}' and a.title like '% quiz 1'`).split('\n').filter(Boolean).map((l) => l.split(' | '));
  let saved = 0;
  for (const [id, classId, teacherId, cname, sname] of rows) {
    const who = teacherOf[teacherId];
    const r = await call(tok[who], 'PUT', `/academics/assessments/${id}/marks`, { marks: kids(classId).map((studentId, i) => ({ studentId, score: score(i) })) });
    if (r.status >= 300) rec('L-ACA-1', `${who} marks ${cname} ${sname} ${r.status}`, r.data); else saved++;
  }
  rec('L-ACA-1', 'quizzes given marks by their own teacher', `${saved} of ${rows.length}`);
  rec('L-ACA-1', 'SQL mismatches marks vs class size', sql(`select a.title, c.name, count(m.*), (select count(*) from "Student" s where s."classId"=c.id and s.active) from "Assessment" a join "Class" c on c.id=a."classId" left join "Mark" m on m."assessmentId"=a.id where c."schoolId"='${st.sid}' and a.title like '% quiz 1' group by a.id, a.title, c.id, c.name having count(m.*) <> (select count(*) from "Student" s where s."classId"=c.id and s.active)`) || 'none: every quiz has exactly one mark per student');
  rec('L-ACA-1', 'SQL quiz-1 count + mark count', sql(`select count(distinct a.id), count(m.*) from "Assessment" a join "Class" c on c.id=a."classId" join "Mark" m on m."assessmentId"=a.id where c."schoolId"='${st.sid}' and a.title like '% quiz 1'`));

  // Hana's quiz + midterm (midterm needs times: 08:00-09:00 today, Room 204, before P1)
  let r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'QUIZ', title: 'Fractions quiz', date: today, maxScore: 20, weight: 1 });
  rec('L-ACA-1', `Hana quiz 4/1 Math (again) ${r.status}`, r.status < 300 ? 'created' : r.data);
  const quiz = r.data.id;
  r = await call(tok.hana, 'POST', '/academics/assessments', { classId: st.cls['4/1'], subjectId: st.subj.Math, kind: 'MIDTERM', title: 'Term 1 midterm', date: today, maxScore: 50, weight: 3, startTime: '08:00', endTime: '09:00', roomId: st.rooms['204'] });
  rec('L-ACA-1', `Hana midterm 4/1 Math 08:00-09:00 Room 204 ${r.status}`, r.status < 300 ? 'created' : r.data);
  const mid = r.data.id;
  const k41 = kids(st.cls['4/1']);
  const imp01 = sql(`select id from "Student" where code='2026-0101' and "schoolId"='${st.sid}'`);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: k41.map((studentId, i) => studentId === st.stu.layla ? { studentId, score: 17 } : studentId === st.stu.youssef ? { studentId, absent: true, excused: false, score: null } : studentId === imp01 ? { studentId, absent: true, excused: true, score: null } : { studentId, score: score(i) }) });
  rec('L-ACA-2', `quiz marks ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${mid}/marks`, { marks: k41.map((studentId, i) => studentId === st.stu.layla ? { studentId, score: 42.5 } : studentId === st.stu.youssef ? { studentId, score: 40 } : studentId === imp01 ? { studentId, score: 25 } : { studentId, score: 30 + i }) });
  rec('L-ACA-2', `midterm marks ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: st.stu.layla, score: 21 }] });
  rec('L-ACA-2', `21/20 ${r.status}`, r.data);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: k41[k41.length - 1], score: 12.345 }] });
  rec('L-ACA-2', `12.345 ${r.status}`, r.data);
  rec('L-ACA-2', 'SQL quiz marks Layla/Youssef/imp01', sql(`select s."firstName", m.score, m.absent, m.excused from "Mark" m join "Student" s on s.id=m."studentId" where m."assessmentId"='${quiz}' and s.id in ('${st.stu.layla}','${st.stu.youssef}','${imp01}') order by 1`));
  r = await call(tok.hana, 'GET', `/academics/gradebook?classId=${st.cls['4/1']}&subjectId=${st.subj.Math}`);
  rec('L-ACA-2', 'gradebook 4/1 Math: name percent band', (r.data.students ?? []).map((s: any) => `${s.name} ${s.percent} ${s.band?.label ?? '-'}`));

  // L-ACA-4 publishing
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades before publishing", r.data, 500);
  const since = sql(`select to_char(now() at time zone 'utc','YYYY-MM-DD HH24:MI:SS.MS')`);
  for (const a of [quiz, mid]) { r = await call(tok.hana, 'POST', `/academics/assessments/${a}/publish`); rec('L-ACA-4', `publish ${a === quiz ? 'quiz' : 'midterm'} ${r.status}`, r.status < 300 ? 'ok' : r.data); }
  rec('L-ACA-4', 'SQL notifications created by publishing (user, type, count)', sql(`select u.email, n.type, count(*) from "Notification" n join "User" u on u.id=n."userId" where n."createdAt" >= '${since}' group by 1,2 order by 1`));
  rec('L-ACA-4', "Dina's grade notification text", sql(`select n.title || ' — ' || n.body from "Notification" n join "User" u on u.id=n."userId" where u.email='dina@live.test' and n."createdAt" >= '${since}'`));
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades after publishing", r.data, 900);
  r = await call(tok.hana, 'PUT', `/academics/assessments/${quiz}/marks`, { marks: [{ studentId: st.stu.layla, score: 18 }] });
  rec('L-ACA-4', `change published mark Layla 17->18 ${r.status}`, r.status < 300 ? 'saved' : r.data);
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/grades`);
  rec('L-ACA-4', "Dina's Layla grades after the change", r.data, 900);
  r = await call(tok.hana, 'POST', `/academics/assessments/${quiz}/unpublish`);
  rec('L-ACA-4', `Hana unpublish ${r.status}`, r.data);
  r = await call(tok.hana, 'DELETE', `/academics/assessments/${quiz}`);
  rec('L-ACA-4', `Hana deletes the published quiz ${r.status}`, r.data);
  rec('L-ACA-4', 'SQL quiz still there + published', sql(`select title, "publishedAt" is not null from "Assessment" where id='${quiz}'`));

  // L-ACA-5
  r = await call(tok.karim, 'GET', `/academics/assessments/${mid}/marks`);
  rec('L-ACA-5', `Karim reads Hana's 4/1 Math midterm marks ${r.status}`, r.status < 300 ? 'READ ALLOWED' : r.data);
  r = await call(tok.karim, 'PUT', `/academics/assessments/${mid}/marks`, { marks: [{ studentId: st.stu.layla, score: 1 }] });
  rec('L-ACA-5', `Karim writes Hana's midterm ${r.status}`, r.data);
  save({ quiz, mid });
});
