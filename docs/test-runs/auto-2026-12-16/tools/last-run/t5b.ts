// Task 5 part B: structure, year, rooms, periods, subjects, staff, assignments, timetable.
import { readFileSync } from 'fs';
import { call, must, rec, login, sql, save, state, run, SCR } from './lib';

const TIMES: [string, string][] = [['09:40', '10:05'], ['10:05', '10:30'], ['10:40', '11:05'], ['11:05', '11:30'], ['11:40', '12:05'], ['12:05', '12:30']];
const DAY = 2; // Tuesday (ruling 1)
const WED = 3;

run(async () => {
  const { sid } = state();
  const admin = await login('samia@live.test', 'Admin-live-2');
  const A = (m: string, p: string, b?: unknown) => must(admin, m, p, b);

  // L-SET-4 grades
  let r = await call(admin, 'POST', '/grades/egypt', { stages: ['PRIMARY', 'PREPARATORY'] });
  rec('L-SET-4', `POST /grades/egypt ${r.status}`, (r.data as any[]).map((g: any) => `${g.order}. ${g.name} / ${g.nameAr} [${g.stage}]`), 1200);
  const grades: any[] = r.data;
  const g4 = grades.find((g) => /Primary 4/.test(g.name));
  const g5 = grades.find((g) => /Primary 5/.test(g.name));
  const gp1 = grades.find((g) => g.stage === 'PREPARATORY' && /1/.test(g.name));
  rec('L-SET-4', 'grades used', [g4?.name, g5?.name, gp1?.name]);

  // staff first (class teachers need ids) — L-SET-8
  const staffDef: [string, string, string, string][] = [
    ['hana', 'Hana Nabil', 'MS', 'TEACHER'], ['karim', 'Karim Fawzy', 'MR', 'TEACHER'], ['mona', 'Mona Saeed', 'MS', 'TEACHER'],
    ['sherif', 'Sherif Kamal', 'MR', 'TEACHER'], ['tarek', 'Tarek Lotfy', 'MR', 'TEACHER'], ['rasha', 'Rasha Fouad', 'MS', 'TEACHER'],
    ['nada', 'Nada Ali', 'MS', 'SOCIAL_WORKER'], ['temp', 'Temp Teacher', 'MR', 'TEACHER'],
  ];
  const staff: Record<string, any> = {};
  for (const [k, name, honorific, role] of staffDef) {
    r = await call(admin, 'POST', '/staff', { name, honorific, role, email: `${k}@live.test`, password: 'Staff-live-1' });
    staff[k] = r.data;
    if (r.status >= 300) rec('L-SET-8', `create ${k} ${r.status}`, r.data);
  }
  r = await call(admin, 'GET', '/staff');
  rec('L-SET-8', 'GET /staff', (r.data as any[]).map((u: any) => `${u.honorific ?? ''} ${u.name} (${u.role})`), 1200);
  // Karim password reset
  r = await call(admin, 'PATCH', `/staff/${staff.karim.id}`, { password: 'Staff-live-2' });
  rec('L-SET-8', `reset Karim password ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(null, 'POST', '/auth/login', { login: 'karim@live.test', password: 'Staff-live-1' });
  rec('L-SET-8', `Karim old password ${r.status}`, r.data);
  r = await call(null, 'POST', '/auth/login', { login: 'karim@live.test', password: 'Staff-live-2' });
  rec('L-SET-8', `Karim new password ${r.status}`, r.status < 300 ? 'token received' : r.data);

  // classes
  const classDef: [string, any, string | null, number][] = [
    ['4/1', g4, 'hana', 6], ['4/2', g4, 'karim', 30], ['5/1', g5, 'mona', 30], ['5/2', g5, 'sherif', 30], ['Prep 1/1', gp1, 'tarek', 30], ['Prep 1/2', gp1, null, 30],
  ];
  const cls: Record<string, any> = {};
  for (const [name, g, ht, capacity] of classDef) {
    cls[name] = await A('POST', '/classes', { name, gradeId: g.id, homeroomTeacherId: ht ? staff[ht].id : undefined, system: 'NATIONAL_LANGUAGES', capacity });
  }
  r = await call(admin, 'GET', '/classes');
  rec('L-SET-4', 'GET /classes', (r.data as any[]).map((c: any) => `${c.name} grade=${c.grade?.name ?? c.gradeId} stage=${c.grade?.stage ?? ''} cap=${c.capacity} n=${c._count?.students ?? c.studentCount ?? '?'} ht=${c.homeroomTeacher?.name ?? '-'}`), 1500);

  // L-SET-5 year + holidays
  const year = await A('POST', '/school/years', { name: '2026/2027', startsOn: '2026-09-13', endsOn: '2027-06-30', term2StartsOn: '2027-02-07', breakFrom: '2027-01-24', breakTo: '2027-02-04' });
  r = await call(admin, 'POST', '/school/holidays/egypt', { yearId: year.id, lang: 'en' });
  rec('L-SET-5', `holidays/egypt ${r.status}`, r.data, 300);
  r = await call(admin, 'GET', '/school/holidays');
  rec('L-SET-5', 'GET /school/holidays', (r.data as any[]).map((h: any) => `${String(h.fromDate).slice(0, 10)}..${String(h.toDate).slice(0, 10)} ${h.name}`), 1500);

  // L-SET-6 rooms + periods
  const rooms: Record<string, any> = {};
  for (const n of ['204', '205', '301', '302', '401', '402']) rooms[n] = await A('POST', '/rooms', { name: `Room ${n}` });
  rooms.lab = await A('POST', '/rooms', { name: 'Science lab', kind: 'LAB' });
  rooms.lab2 = await A('POST', '/rooms', { name: 'Lab 2', kind: 'LAB' });
  const periods: any[] = [];
  for (const [i, [startTime, endTime]] of TIMES.entries()) periods.push(await A('POST', '/periods', { number: i + 1, startTime, endTime }));
  rec('L-SET-6', 'SQL Period', sql(`select number, "startTime", "endTime" from "Period" where "schoolId"='${sid}' order by number`));
  r = await call(admin, 'POST', '/periods', { number: 7, startTime: '09:50', endTime: '10:00' });
  rec('L-SET-6', `overlapping period ${r.status}`, r.data);
  rec('L-SET-6', 'SQL Period count after refusal', sql(`select count(*) from "Period" where "schoolId"='${sid}'`));

  // L-SET-7 subjects
  const subj: Record<string, any> = {};
  const subjDef: [string, string, number][] = [['Math', 'الرياضيات', 5], ['Arabic', 'اللغة العربية', 5], ['English', 'اللغة الإنجليزية', 4], ['Science', 'العلوم', 3]];
  for (const [name, nameAr, per] of subjDef) {
    subj[name] = await A('POST', '/subjects', { name, nameAr });
    for (const g of [g4, g5, gp1]) await A('PUT', `/grades/${g.id}/subjects/${subj[name].id}`, { lessonsPerWeek: per });
  }
  subj.French = await A('POST', '/subjects', { name: 'French', nameAr: 'اللغة الفرنسية' });
  await A('PUT', `/grades/${gp1.id}/subjects/${subj.French.id}`, { lessonsPerWeek: 2 });
  r = await call(admin, 'GET', '/subjects');
  rec('L-SET-7', 'GET /subjects', r.data, 2500);
  for (const c of ['4/1', 'Prep 1/1', 'Prep 1/2']) {
    r = await call(admin, 'GET', `/classes/${cls[c].id}/subjects`);
    rec('L-SET-7', `subjects of ${c}`, (r.data as any[]).map((s: any) => s.subject?.name ?? s.name), 400);
  }
  const drama = await A('POST', '/subjects', { name: 'Drama' });
  await A('PUT', `/grades/${g4.id}/subjects/${drama.id}`, {});
  r = await call(admin, 'GET', `/subjects/${drama.id}`);
  rec('L-SET-7', 'Drama before delete (counts)', r.data, 600);
  r = await call(admin, 'DELETE', `/subjects/${drama.id}`);
  rec('L-SET-7', `DELETE Drama ${r.status}`, r.data);
  rec('L-SET-7', 'SQL Drama gone', sql(`select count(*) from "Subject" where "schoolId"='${sid}' and name='Drama'`));

  // L-SET-9 assignments (ruled teacher map)
  const { T } = JSON.parse(readFileSync(`${SCR}/grid.json`, 'utf8'));
  for (const c of Object.keys(T)) for (const s of Object.keys(T[c])) {
    const t = T[c][s];
    if (!t) continue;
    r = await call(admin, 'PUT', '/timetable/assign', { classId: cls[c].id, subjectId: subj[s].id, teacherId: staff[t].id });
    if (r.status >= 300) rec('L-SET-9', `assign ${c} ${s} ${t} ${r.status}`, r.data);
  }
  r = await call(admin, 'GET', `/staff/${staff.hana.id}`);
  rec('L-SET-9', "Hana's profile", r.data, 2000);

  save({ staff: Object.fromEntries(Object.entries(staff).map(([k, v]) => [k, v.id])), cls: Object.fromEntries(Object.entries(cls).map(([k, v]) => [k, v.id])), subj: Object.fromEntries(Object.entries(subj).map(([k, v]) => [k, v.id])), rooms: Object.fromEntries(Object.entries(rooms).map(([k, v]) => [k, v.id])), periods: periods.map((p) => p.id), yearId: year.id, grades: { g4: g4.id, g5: g5.id, gp1: gp1.id } });
  r = await call(admin, 'GET', '/school/setup');
  rec('L-SET-2', 'setup guide after structure', r.data, 800);
});
