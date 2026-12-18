// Task 5 part A: owner, modules, admin password reset, settings, crest.
import { call, must, rec, login, sql, save, codeFor, logSize, png, form, run } from './lib';

run(async () => {
  const owner = await login('owner@live.test', 'Owner-live-2026');
  let r = await call(owner, 'GET', '/owner/schools');
  rec('L-OWN-1', 'GET /owner/schools names', (r.data as any[]).map((s) => s.name));

  r = await call(owner, 'POST', '/owner/schools', { name: 'Live Test School', nameAr: 'مدرسة الاختبار الحي', plan: 'ESSENTIALS', admin: { name: 'Samia Adel', email: 'samia@live.test', password: 'Admin-live-1' } });
  rec('L-OWN-2', `POST /owner/schools ${r.status}`, r.data);
  const sid = r.data.id ?? r.data.school?.id;
  save({ sid });
  r = await call(owner, 'GET', `/owner/schools/${sid}/modules`);
  rec('L-OWN-2', 'GET modules (Essentials)', (r.data as any[]).map((m: any) => `${m.key}:${m.enabled ? 'on' : 'off'}${m.features ? ' ' + JSON.stringify(m.features) : ''}`), 1500);
  rec('L-OWN-2', 'SQL SchoolModule', sql(`select "key", enabled, features::text from "SchoolModule" where "schoolId"='${sid}' order by 1`));

  r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/core`, { enabled: false });
  rec('L-OWN-3', `switch off core ${r.status}`, r.data);
  r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/attendance`, { enabled: false });
  rec('L-OWN-3', `switch off attendance ${r.status}`, r.data);
  r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/attendance`, { enabled: true });
  rec('L-OWN-3', `switch attendance back on ${r.status}`, r.data);
  r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/transport`, { enabled: true });
  rec('L-OWN-4', `switch on transport ${r.status}`, r.data);
  r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/canteen`, { enabled: true });
  rec('L-OWN-4', `switch on canteen ${r.status}`, r.data);

  r = await call(owner, 'PUT', `/owner/schools/${sid}/plan`, { plan: 'COMPLETE' });
  rec('L-OWN-5', `PUT plan COMPLETE ${r.status}`, r.data, 300);
  for (const k of ['activities', 'academics', 'behavior']) {
    r = await call(owner, 'PUT', `/owner/schools/${sid}/modules/${k}`, { enabled: true });
    rec('L-OWN-5', `module ${k} on ${r.status}`, r.status < 300 ? 'ok' : r.data);
  }
  r = await call(owner, 'PATCH', `/owner/schools/${sid}/modules/activities/features`, { features: { paidActivities: true, trips: true, events: true } });
  rec('L-OWN-5', `activities features ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(owner, 'PATCH', `/owner/schools/${sid}/modules/behavior/features`, { features: { merits: true } });
  rec('L-OWN-5', `behaviour merits ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(owner, 'PATCH', `/owner/schools/${sid}/modules/academics/features`, { features: { reportCards: true } });
  rec('L-OWN-5', `academics reportCards ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(owner, 'GET', `/owner/schools/${sid}/modules`);
  rec('L-OWN-5', 'GET modules (Complete)', (r.data as any[]).map((m: any) => `${m.key}:${m.enabled ? 'on' : 'off'}${m.features ? ' ' + JSON.stringify(m.features) : ''}`), 2000);
  rec('L-OWN-5', 'SQL attendance module', sql(`select enabled, features::text from "SchoolModule" where "schoolId"='${sid}' and "key"='attendance'`));
  rec('L-OWN-5', 'SQL school attendanceMode', sql(`select "attendanceMode", plan from "School" where id='${sid}'`));

  // L-SET-1 forgot password
  let since = logSize();
  r = await call(null, 'POST', '/auth/password/forgot', { email: 'samia@live.test' });
  rec('L-SET-1', `forgot ${r.status}`, r.data);
  await new Promise((s) => setTimeout(s, 800));
  const code = codeFor('samia@live.test', since);
  rec('L-SET-1', 'code found in api.log', code);
  r = await call(null, 'POST', '/auth/password/reset', { email: 'samia@live.test', code, password: 'Admin-live-2' });
  rec('L-SET-1', `reset ${r.status}`, r.data);
  r = await call(null, 'POST', '/auth/login', { login: 'samia@live.test', password: 'Admin-live-2' });
  rec('L-SET-1', `login new password ${r.status}`, r.status < 300 ? 'token received' : r.data);
  r = await call(null, 'POST', '/auth/login', { login: 'samia@live.test', password: 'Admin-live-1' });
  rec('L-SET-1', `login old password ${r.status}`, r.data);
  since = logSize();
  await call(null, 'POST', '/auth/password/forgot', { email: 'samia@live.test' });
  await new Promise((s) => setTimeout(s, 800));
  const good = codeFor('samia@live.test', since);
  const wrong = good === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 6; i++) {
    r = await call(null, 'POST', '/auth/password/reset', { email: 'samia@live.test', code: i === 6 ? good : wrong, password: 'Admin-live-3' });
    rec('L-SET-1', `${i === 6 ? 'RIGHT code after 5 wrong' : 'wrong code #' + i} ${r.status}`, r.data);
  }
  r = await call(null, 'POST', '/auth/login', { login: 'samia@live.test', password: 'Admin-live-2' });
  rec('L-SET-1', `password still Admin-live-2 ${r.status}`, r.status < 300 ? 'token received' : r.data);

  const admin = await login('samia@live.test', 'Admin-live-2');
  r = await call(admin, 'GET', '/school/setup');
  rec('L-SET-2', 'setup guide (start)', r.data, 1500);

  r = await call(admin, 'GET', '/school');
  rec('L-SET-3', 'GET /school before', { schoolDays: r.data.schoolDays, absenceNoticeTime: r.data.absenceNoticeTime, attendanceMode: r.data.attendanceMode });
  r = await call(admin, 'PATCH', '/school', { absenceNoticeTime: '10:20', chatFrom: '08:00', chatTo: '14:00', principalName: 'Dr. Magdy Wahba' });
  rec('L-SET-3', `PATCH /school ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-SET-3', 'SQL School', sql(`select "schoolDays", "absenceNoticeTime", "chatFrom", "chatTo", "principalName" from "School" where id='${sid}'`));
  const me = await must(admin, 'GET', '/auth/me');
  await must(admin, 'PATCH', `/staff/${me.id}`, { honorific: 'MS' });

  r = await form(admin, 'PUT', '/school/logo', {}, { buf: png(128, [122, 31, 46]), name: 'crest.png', type: 'image/png' });
  rec('L-SET-3', `crest PNG ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-SET-3', 'SQL logo after PNG', sql(`select "logoMime", length(logo) from "School" where id='${sid}'`));
  r = await form(admin, 'PUT', '/school/logo', {}, { buf: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), name: 'crest.svg', type: 'image/svg+xml' });
  rec('L-SET-3', `crest SVG ${r.status}`, r.data);
  r = await form(admin, 'PUT', '/school/logo', {}, { buf: Buffer.from('this is plain text pretending to be a png'), name: 'fake.png', type: 'image/png' });
  rec('L-SET-3', `crest text-as-png ${r.status}`, r.data);
  rec('L-SET-3', 'SQL logo after refusals (unchanged)', sql(`select "logoMime", length(logo) from "School" where id='${sid}'`));
});
