// Task 5 part C: timetable for Tuesday (ruling 1) + Wednesday 4/1, clash refusal, copy week.
import { readFileSync } from 'fs';
import { call, must, rec, login, sql, state, run, SCR } from './lib';

const DAY = 2, WED = 3;
const ROOM: Record<string, string> = { '4/1': '204', '4/2': '205', '5/1': '301', '5/2': '302', 'Prep 1/1': '401', 'Prep 1/2': '402' };

run(async () => {
  const st = state();
  const { grid } = JSON.parse(readFileSync(`${SCR}/grid.json`, 'utf8'));
  const admin = await login('samia@live.test', 'Admin-live-2');
  const room = (c: string, s: string) => st.rooms[s === 'Science' ? (c.startsWith('Prep') ? 'lab2' : 'lab') : ROOM[c]];
  const post = (c: string, day: number, p: number, s: string) => call(admin, 'POST', '/timetable', { classId: st.cls[c], dayOfWeek: day, periodId: st.periods[p], roomId: room(c, s), subjectId: st.subj[s] });

  for (const c of ['4/1', '5/1', 'Prep 1/1']) {
    for (let p = 0; p < 6; p++) {
      const r = await post(c, DAY, p, grid[c][p]);
      rec('L-SET-10', `${c} P${p + 1} ${grid[c][p]} ${r.status}`, r.status < 300 ? `teacher=${r.data.teacher?.name ?? r.data.teacherId ?? 'none'} room=${r.data.room?.name ?? r.data.roomId}` : r.data);
    }
  }
  // L-SET-10b clash: 4/2 P1 Math needs Hana, who teaches 4/1 P1 Math.
  let r = await post('4/2', DAY, 0, 'Math');
  rec('L-SET-10b', `4/2 P1 Math (Hana busy in 4/1) ${r.status}`, r.data);
  // Mona: 5/2 P1 Arabic while she is in 5/1 P1 Arabic
  r = await post('5/2', DAY, 0, 'Arabic');
  rec('L-SET-10b', `5/2 P1 Arabic (Mona busy in 5/1) ${r.status}`, r.data);
  // room clash: 5/2 P5 Science in Science lab while 5/1 P5 Science is there
  r = await call(admin, 'POST', '/timetable', { classId: st.cls['5/2'], dayOfWeek: DAY, periodId: st.periods[4], roomId: st.rooms.lab, subjectId: st.subj.Science });
  rec('L-SET-10b', `5/2 P5 Science in busy Science lab ${r.status}`, r.data);
  rec('L-SET-10b', 'SQL 5/2 lessons after refusals', sql(`select count(*) from "TimetableEntry" where "classId"='${st.cls['5/2']}'`));

  // 4/1 Wednesday (for the trip)
  const wed41 = ['Math', 'English', 'Arabic', 'Science', 'Math', 'Arabic'];
  for (let p = 0; p < 6; p++) { r = await post('4/1', WED, p, wed41[p]); if (r.status >= 300) rec('L-SET-10', `4/1 WED P${p + 1} ${r.status}`, r.data); }

  // L-SET-11 copy week
  for (const [from, to] of [['4/1', '4/2'], ['5/1', '5/2'], ['Prep 1/1', 'Prep 1/2']]) {
    r = await call(admin, 'POST', '/timetable/copy', { fromClassId: st.cls[from], toClassId: st.cls[to], roomId: st.rooms[ROOM[to]] });
    rec('L-SET-11', `copy ${from} -> ${to} ${r.status}`, r.data, 1500);
  }
  rec('L-SET-11', 'SQL after copy: lessons per class/day with teacher', sql(`select c.name, t."dayOfWeek", count(*), count(t."teacherId") from "TimetableEntry" t join "Class" c on c.id=t."classId" where c."schoolId"='${st.sid}' group by 1,2 order by 1,2`));
  rec('L-SET-11', 'SQL copied lessons take target teacher (4/2,5/2,Prep 1/2)', sql(`select c.name, p.number, s.name, u.name from "TimetableEntry" t join "Class" c on c.id=t."classId" join "Period" p on p.id=t."periodId" join "Subject" s on s.id=t."subjectId" left join "User" u on u.id=t."teacherId" where c.name in ('4/2','5/2','Prep 1/2') and c."schoolId"='${st.sid}' and t."dayOfWeek"=2 order by 1,2`), 3000);

  // fix: remove the copied Tuesday lessons of the target classes, then build the planned grid.
  for (const to of ['4/2', '5/2', 'Prep 1/2']) {
    const tt: any[] = await must(admin, 'GET', `/timetable?classId=${st.cls[to]}`);
    for (const e of tt.filter((e) => e.dayOfWeek === DAY)) await must(admin, 'DELETE', `/timetable/${e.id}`);
    for (let p = 0; p < 6; p++) { r = await post(to, DAY, p, grid[to][p]); if (r.status >= 300) rec('L-SET-11', `fix ${to} P${p + 1} ${grid[to][p]} ${r.status}`, r.data); }
  }
  rec('L-SET-11', 'SQL Tuesday TimetableEntry count', sql(`select count(*) from "TimetableEntry" t join "Class" c on c.id=t."classId" where c."schoolId"='${st.sid}' and t."dayOfWeek"=2`));
  rec('L-SET-11', 'SQL final Tuesday grid', sql(`select c.name, string_agg(s.name || '(' || coalesce(split_part(u.name,' ',1),'-') || ')', ' | ' order by p.number) from "TimetableEntry" t join "Class" c on c.id=t."classId" join "Period" p on p.id=t."periodId" join "Subject" s on s.id=t."subjectId" left join "User" u on u.id=t."teacherId" where c."schoolId"='${st.sid}' and t."dayOfWeek"=2 group by c.name order by 1`), 3000);
  r = await call(admin, 'GET', `/staff/${st.staff.hana}`);
  rec('L-SET-9', "Hana's profile after timetable", { lessonsPerWeek: r.data.teaching?.lessonsPerWeek, homerooms: r.data.teaching?.homerooms?.map((h: any) => h.name), assignments: r.data.teaching?.assignments?.map((a: any) => `${a.className} ${a.subjectName} ${a.lessons}/wk`) });
  r = await call(admin, 'GET', '/school/setup');
  rec('L-SET-2', 'setup guide after timetable', r.data, 800);
});
