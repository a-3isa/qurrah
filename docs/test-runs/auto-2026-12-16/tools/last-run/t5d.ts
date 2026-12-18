// Task 5 part D: L-SET-12 enrolment, L-SET-13 import, L-SET-15 links, L-SET-16 deactivate.
import ExcelJS from 'exceljs';
import { writeFileSync } from 'fs';
import { call, must, rec, login, sql, state, save, run, png, pdf, form, RUN } from './lib';

run(async () => {
  const st = state();
  const admin = await login('samia@live.test', 'Admin-live-2');
  const up = async (kind: string) => {
    const r = kind === 'PHOTO'
      ? await form(admin, 'POST', '/students/files', { kind }, { buf: png(96, [90, 120, 160]), name: 'photo.png', type: 'image/png' })
      : await form(admin, 'POST', '/students/files', { kind }, { buf: pdf('Birth certificate'), name: 'bc.pdf', type: 'application/pdf' });
    if (r.status >= 300) throw new Error(`upload ${kind} ${r.status} ${JSON.stringify(r.data)}`);
    return r.data.id as string;
  };
  const files = async () => [await up('PHOTO'), await up('BIRTH_CERTIFICATE')];
  const count = () => sql(`select count(*) from "Student" where "schoolId"='${st.sid}'`);

  const layla = { code: '2026-0001', firstName: 'Layla', lastName: 'Hassan', nameAr: 'ليلى حسن', classId: st.cls['4/1'], gender: 'FEMALE', dateOfBirth: '2016-03-15', nationality: 'EG', nationalId: '31603150101225',
    parent: { relation: 'MOTHER', name: 'Dina Ahmed', email: 'dina@live.test' }, moreParents: [{ relation: 'FATHER', name: 'Amr Hassan', email: 'amr@live.test' }] };

  // L-SET-12.1 refusals
  let before = count();
  const { parent, ...noParent } = layla as any;
  let r = await call(admin, 'POST', '/students', { ...noParent, files: await files() });
  rec('L-SET-12', `no parent ${r.status}`, r.data);
  const { ...noFiles } = layla as any;
  r = await call(admin, 'POST', '/students', noFiles);
  rec('L-SET-12', `no files field ${r.status}`, r.data);
  r = await call(admin, 'POST', '/students', { ...layla, files: [] });
  rec('L-SET-12', `files [] (no photo, no birth certificate) ${r.status}`, r.data);
  r = await call(admin, 'POST', '/students', { ...layla, files: [await up('PHOTO')] });
  rec('L-SET-12', `photo only, no birth certificate ${r.status}`, r.data);
  // 12.2 changed birth digit
  r = await call(admin, 'POST', '/students', { ...layla, nationalId: '31603160101225', files: await files() });
  rec('L-SET-12', `national number with birth day 16 vs DOB 15 ${r.status}`, r.data);
  r = await call(admin, 'POST', '/students', { ...layla, gender: 'MALE', files: await files() });
  rec('L-SET-12', `national number girl but gender boy ${r.status}`, r.data);
  rec('L-SET-12', 'Student count unchanged by refusals (before / after)', `${before} / ${count()}`);

  const ids: Record<string, string> = {};
  const add = async (key: string, body: any) => {
    const r = await call(admin, 'POST', '/students', { ...body, files: await files() });
    rec('L-SET-12', `create ${body.firstName} ${r.status}`, r.status < 300 ? `id=${r.data.id} code=${r.data.code} class=${r.data.class?.name ?? ''}` : r.data);
    if (r.status < 300) ids[key] = r.data.id;
    return r;
  };
  // which students exist already (if the script is re-run)
  await add('layla', layla);
  await add('omar', { code: '2026-0002', firstName: 'Omar', lastName: 'Hassan', nameAr: 'عمر حسن', classId: st.cls['5/2'], gender: 'MALE', dateOfBirth: '2015-06-10', nationality: 'EG', nationalId: '31506100101317', parent: { relation: 'MOTHER', name: 'Dina Ahmed', email: 'dina@live.test' } });
  await add('youssef', { code: '2026-0003', firstName: 'Youssef', lastName: 'Ramadan', nameAr: 'يوسف رمضان', classId: st.cls['4/1'], gender: 'MALE', dateOfBirth: '2016-05-20', nationality: 'EG', nationalId: '31605200101413', parent: { relation: 'MOTHER', name: 'Heba Mostafa', email: 'heba@live.test' } });
  await add('mariam', { code: '2026-0004', firstName: 'Mariam', lastName: 'Fathy', nameAr: 'مريم فتحي', classId: st.cls['Prep 1/1'], gender: 'FEMALE', dateOfBirth: '2013-02-11', nationality: 'EG', nationalId: '31302110101521', parent: { relation: 'MOTHER', name: 'Rania Adel', email: 'rania@live.test' } });
  await add('ziad', { code: '2026-0005', firstName: 'Ziad', lastName: 'Fathy', nameAr: 'زياد فتحي', classId: st.cls['4/2'], gender: 'MALE', dateOfBirth: '2016-08-08', nationality: 'EG', nationalId: '31608080101639', parent: { relation: 'MOTHER', name: 'Rania Adel', email: 'rania@live.test' } });
  await add('adam', { code: '2026-0006', firstName: 'Adam', lastName: 'Gamal', nameAr: 'آدم جمال', classId: st.cls['5/1'], gender: 'MALE', dateOfBirth: '2015-01-30', nationality: 'EG', nationalId: '31501300101752', parent: { relation: 'GUARDIAN', name: 'Fatma Gamal', email: 'fatma@live.test' } });
  await add('nour', { code: '2026-0007', firstName: 'Nour', lastName: 'Haddad', nameAr: 'نور حداد', classId: st.cls['Prep 1/2'], gender: 'FEMALE', dateOfBirth: '2013-07-04', nationality: 'SD', passportNo: 'P01234567', parent: { relation: 'FATHER', name: 'Sami Haddad', email: 'sami@live.test' } });
  rec('L-SET-12', 'SQL Nour identity', sql(`select "firstName", nationality, "nationalId", "passportNo" from "Student" where code='2026-0007' and "schoolId"='${st.sid}'`));
  // 12.5 reuse Layla's national number
  r = await call(admin, 'POST', '/students', { code: '2026-0099', firstName: 'Copy', lastName: 'Cat', classId: st.cls['4/2'], gender: 'FEMALE', dateOfBirth: '2016-03-15', nationality: 'EG', nationalId: '31603150101225', parent: { relation: 'MOTHER', name: 'X Y', email: 'xy@live.test' }, files: await files() });
  rec('L-SET-12', `reuse Layla's national number ${r.status}`, r.data);
  // 12.3 Dina has two children
  r = await call(admin, 'GET', '/parents?q=Dina');
  rec('L-SET-12', 'GET /parents?q=Dina', r.data, 1200);
  rec('L-SET-12', 'SQL Dina children', sql(`select u.email, count(*), string_agg(s."firstName" || ' ' || c.name, ', ') from "StudentGuardian" g join "User" u on u.id=g."userId" join "Student" s on s.id=g."studentId" left join "Class" c on c.id=s."classId" where u.email='dina@live.test' group by u.email`));
  save({ stu: ids });

  // L-SET-13 template
  const tr = await fetch('http://localhost:3010/api/students/import/template', { headers: { authorization: `Bearer ${admin}` } });
  const tbuf = Buffer.from(await tr.arrayBuffer());
  const twb = new ExcelJS.Workbook(); await twb.xlsx.load(tbuf as any);
  rec('L-SET-13', `template headers (${tr.status})`, (twb.worksheets[0].getRow(1).values as any[]).filter(Boolean));

  const FIRST_B = ['Ali', 'Hamza', 'Karim', 'Mostafa', 'Seif', 'Tamer', 'Hassan', 'Ahmed'];
  const FIRST_G = ['Salma', 'Yara', 'Farida', 'Malak', 'Jana', 'Habiba', 'Lina'];
  const LAST = ['Mansour', 'Saleh', 'Ibrahim', 'Naguib', 'Shawky', 'Fouad', 'Zaki', 'Badawi'];
  const MOTH = ['Amal', 'Doaa', 'Eman', 'Ghada', 'Hala', 'Inas', 'Lamia', 'Mai', 'Nermeen', 'Reem'];
  const classOf = (n: number) => (n <= 4 ? '4/1' : n <= 10 ? '4/2' : n <= 15 ? '5/1' : n <= 20 ? '5/2' : n <= 25 ? 'Prep 1/1' : 'Prep 1/2');
  const rowsFor = (bad: boolean, rename = false) => Array.from({ length: 30 }, (_, i) => {
    const n = i + 1; const nn = String(n).padStart(2, '0');
    const first = n % 2 ? FIRST_B[n % FIRST_B.length] : FIRST_G[n % FIRST_G.length];
    const row: any = { code: `2026-01${nn}`, firstName: rename && n === 7 ? 'Renamed' : first, lastName: LAST[n % LAST.length], class: classOf(n), motherName: `${MOTH[n % MOTH.length]} ${LAST[(n + 3) % LAST.length]}`, motherEmail: `imp${nn}@live.test`, motherPhone: `+2010100000${nn}` };
    if (bad) {
      const line = n + 1; // header is row 1
      if (line === 3) row.motherEmail = '';
      if (line === 9) row.motherPhone = '01010000008';
      if (line === 17) row.class = '4/9';
      if (line === 22) row.code = `2026-01${String(n - 1).padStart(2, '0')}`;
    }
    return row;
  });
  const sheet = async (rows: any[], name: string) => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Students');
    ws.columns = [['code', 'Student code'], ['firstName', 'First name'], ['lastName', 'Last name'], ['class', 'Class'], ['motherName', 'Mother name'], ['motherEmail', 'Mother email'], ['motherPhone', 'Mother mobile']].map(([key, header]) => ({ key, header, width: 18 }));
    rows.forEach((r) => ws.addRow(r));
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    writeFileSync(`${RUN}/logs/${name}`, buf);
    return buf;
  };
  const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  before = count();
  let buf = await sheet(rowsFor(true), 'import-1-bad.xlsx');
  r = await form(admin, 'POST', '/students/import', {}, { buf, name: 'import-1-bad.xlsx', type: xlsx });
  rec('L-SET-13', `import with 4 bad rows ${r.status}`, r.data, 1500);
  rec('L-SET-13', 'Student count before / after bad import', `${before} / ${count()}`);
  buf = await sheet(rowsFor(false), 'import-2-good.xlsx');
  r = await form(admin, 'POST', '/students/import?preview=true', {}, { buf, name: 'import-2-good.xlsx', type: xlsx });
  rec('L-SET-13', `preview good file ${r.status}`, r.data, 800);
  r = await form(admin, 'POST', '/students/import', {}, { buf, name: 'import-2-good.xlsx', type: xlsx });
  rec('L-SET-13', `import good file ${r.status}`, r.data, 800);
  rec('L-SET-13', 'Student count after good import', count());
  buf = await sheet(rowsFor(false, true), 'import-3-rename.xlsx');
  r = await form(admin, 'POST', '/students/import', {}, { buf, name: 'import-3-rename.xlsx', type: xlsx });
  rec('L-SET-13', `re-import with row 8 renamed ${r.status}`, r.data, 800);
  rec('L-SET-13', 'SQL count + renamed student', `${count()} / ${sql(`select "firstName" from "Student" where code='2026-0107' and "schoolId"='${st.sid}'`)}`);
  rec('L-SET-13', 'SQL per-class size', sql(`select c.name, c.capacity, count(s.id) from "Class" c left join "Student" s on s."classId"=c.id where c."schoolId"='${st.sid}' group by 1,2 order by 1`));

  // L-SET-15
  r = await call(admin, 'POST', '/students', { code: '2026-0008', firstName: 'Hana', lastName: 'Extra', classId: st.cls['4/1'], gender: 'FEMALE', dateOfBirth: '2016-11-02', nationality: 'EG', nationalId: '31611020101824', parent: { relation: 'MOTHER', name: 'Extra Mother', email: 'extra@live.test' }, files: await files() });
  rec('L-SET-15', `API add 7th student to 4/1 (cap 6) ${r.status}`, r.status < 300 ? `created ${r.data.code}` : r.data);
  rec('L-SET-15', 'SQL 4/1 size', sql(`select count(*) from "Student" s join "Class" c on c.id=s."classId" where c.name='4/1' and c."schoolId"='${st.sid}'`));
  r = await call(admin, 'POST', `/students/${ids.youssef}/guardians`, { relation: 'GUARDIAN', name: 'Mahmoud Ramadan', email: 'mahmoud@live.test' });
  rec('L-SET-15', `add guardian to Youssef ${r.status}`, r.status < 300 ? 'ok' : r.data, 300);
  const adam = await must(admin, 'GET', `/students/${ids.adam}`);
  const fatmaId = (adam.guardians ?? [])[0]?.userId ?? (adam.guardians ?? [])[0]?.user?.id ?? (adam.guardians ?? [])[0]?.id;
  r = await call(admin, 'DELETE', `/students/${ids.adam}/guardians/${fatmaId}`);
  rec('L-SET-15', `remove Adam's only guardian ${r.status}`, r.data);
  r = await call(admin, 'GET', '/parents?q=Rania');
  rec('L-SET-15', 'GET /parents?q=Rania', r.data, 1000);

  // L-SET-16
  const temp = await login('temp@live.test', 'Staff-live-1');
  r = await call(temp, 'GET', '/auth/me');
  rec('L-SET-16', `temp /auth/me before ${r.status}`, r.data?.name);
  r = await call(admin, 'PATCH', `/staff/${st.staff.temp}`, { active: false });
  rec('L-SET-16', `deactivate temp ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(temp, 'GET', '/auth/me');
  rec('L-SET-16', `temp /auth/me right after ${r.status}`, r.data);
  r = await call(temp, 'GET', '/attendance/my-lessons');
  rec('L-SET-16', `temp my-lessons right after ${r.status}`, r.data);

  r = await call(admin, 'GET', '/school/setup');
  rec('L-SET-2', 'setup guide at end of build', r.data, 800);
});
