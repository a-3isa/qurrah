// Task 8: polls, chat with Student Affairs, clubs, trip (Wed), events, grade bands.
import { call, rec, login, sql, state, save, run, form, png, jpg } from './lib';
const list = (d: any) => (Array.isArray(d) ? d : d?.items ?? d?.notifications ?? d?.contacts ?? []);
const notes = (email: string) => sql(`select count(*) from "Notification" n join "User" u on u.id=n."userId" where u.email='${email}'`);
const lastNote = (email: string) => sql(`select n.type || ': ' || n.title || ' / ' || n.body from "Notification" n join "User" u on u.id=n."userId" where u.email='${email}' order by n."createdAt" desc limit 1`);
const webp = () => { const b = Buffer.alloc(40); b.write('RIFF', 0); b.writeUInt32LE(32, 4); b.write('WEBP', 8); b.write('VP8 ', 12); return b; };

run(async () => {
  const st = state();
  const admin = await login('samia@live.test', 'Admin-live-2');
  const hana = await login('hana@live.test', 'Staff-live-1');
  const karim = await login('karim@live.test', 'Staff-live-2');
  const dina = await login('dina@live.test', 'Parent-live-1');
  const amr = await login('amr@live.test', 'Parent-live-2');
  const heba = await login('heba@live.test', 'Parent-live-1');

  // second admin (for "any admin can answer" and "every admin notified")
  let r = await call(admin, 'POST', '/staff', { name: 'Laila Mourad', honorific: 'MS', role: 'SCHOOL_ADMIN', email: 'laila@live.test', password: 'Staff-live-1' });
  rec('L-MSG-6', `second Student Affairs account ${r.status}`, r.status < 300 ? 'created' : r.data);
  const laila = await login('laila@live.test', 'Staff-live-1');
  r = await call(dina, 'POST', `/parent/children/${st.stu.omar}/threads`, { staffId: (await call(admin, 'GET', '/auth/me')).data.id });
  rec('L-MSG-6', `Dina -> Student Affairs thread (Omar) ${r.status}`, r.status < 300 ? r.data.id : r.data);
  const saTh = r.data.id;
  await call(dina, 'POST', `/threads/${saTh}/messages`, { body: 'Could you tell me when the winter uniform shop opens?' });
  r = await call(laila, 'GET', '/threads');
  rec('L-MSG-6', "Laila (other admin) sees Dina's thread", list(r.data).map((t: any) => `${t.parent?.name ?? t.parentName} -> ${t.staff?.name ?? t.staffName} (${t.student?.firstName ?? ''})`), 600);
  r = await call(laila, 'POST', `/threads/${saTh}/messages`, { body: 'Good morning, the shop opens on Sunday at 08:00.' });
  rec('L-MSG-6', `Laila answers ${r.status}`, r.status < 300 ? 'sent' : r.data);
  r = await call(dina, 'GET', `/threads/${saTh}/messages`);
  rec('L-MSG-6', 'Dina reads the thread', list(r.data).map((m: any) => `${m.sender?.name ?? m.senderName ?? m.senderId}: ${m.body}`), 600);

  // L-MSG-5 polls closing 11:40 Cairo
  const closesAt = '2026-12-08T11:40:00+02:00';
  r = await call(admin, 'POST', '/polls', { question: 'Which day suits the parents’ evening?', options: ['Sunday', 'Monday', 'Wednesday'], multiple: true, anonymous: false, closesAt, audience: { kind: 'SCHOOL' } });
  rec('L-MSG-5', `named poll (multiple) ${r.status}`, r.status < 300 ? (r.data.options ?? []).map((o: any) => o.text ?? o.label) : r.data);
  const p1 = r.data;
  r = await call(admin, 'POST', '/polls', { question: 'How happy are you with the new bus times?', options: ['Happy', 'Neutral', 'Unhappy'], multiple: false, anonymous: true, closesAt, audience: { kind: 'SCHOOL' } });
  rec('L-MSG-5', `anonymous poll ${r.status}`, r.status < 300 ? 'created' : r.data);
  const p2 = r.data;
  r = await call(dina, 'POST', `/parent/polls/${p1.id}/vote`, { optionIds: [p1.options[0].id, p1.options[2].id] });
  rec('L-MSG-5', `Dina votes Sunday+Wednesday ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(dina, 'POST', `/parent/polls/${p1.id}/vote`, { optionIds: [p1.options[1].id] });
  rec('L-MSG-5', `Dina changes to Monday ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(dina, 'POST', `/parent/polls/${p2.id}/vote`, { optionIds: [p2.options[0].id] });
  rec('L-MSG-5', `Dina votes anonymous poll ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(admin, 'GET', `/polls/${p1.id}`);
  rec('L-MSG-5', 'admin named poll results', r.data, 900);
  r = await call(admin, 'GET', `/polls/${p2.id}`);
  rec('L-MSG-5', 'admin anonymous poll results', r.data, 900);
  save({ poll1: p1.id, poll2: p2.id, poll1opts: p1.options.map((o: any) => o.id) });

  // L-ACT-1 clubs
  r = await call(admin, 'POST', '/activities', { name: 'Chess club', supervisorId: st.staff.hana, days: [2], startTime: '13:00', endTime: '14:00', capacity: 1, gradeIds: [st.grades.g4], signupOpen: true });
  rec('L-ACT-1', `Chess (1 place, Primary 4, Hana) ${r.status}`, r.status < 300 ? 'created' : r.data);
  const chess = r.data.id;
  r = await call(admin, 'POST', '/activities', { name: 'Art studio', days: [2], startTime: '13:00', endTime: '14:00', capacity: 10, fee: 300, signupOpen: true });
  rec('L-ACT-1', `Art fee 300 ${r.status}`, r.status < 300 ? 'created' : r.data);
  const art = r.data.id;
  r = await call(dina, 'POST', `/parent/children/${st.stu.layla}/activities/${chess}/join`);
  rec('L-ACT-1', `Dina joins Layla to Chess ${r.status}`, r.data, 300);
  r = await call(heba, 'POST', `/parent/children/${st.stu.youssef}/activities/${chess}/join`);
  rec('L-ACT-1', `Heba joins Youssef ${r.status}`, r.data, 300);
  const hB = notes('heba@live.test');
  r = await call(dina, 'POST', `/parent/children/${st.stu.layla}/activities/${chess}/leave`);
  rec('L-ACT-1', `Dina takes Layla out ${r.status}`, r.data, 300);
  r = await call(admin, 'GET', `/activities/${chess}/roster`);
  rec('L-ACT-1', 'Chess roster after', r.data, 700);
  rec('L-ACT-1', `Heba told (rows ${hB} -> ${notes('heba@live.test')})`, lastNote('heba@live.test'));
  const imp01 = sql(`select id from "Student" where code='2026-0101' and "schoolId"='${st.sid}'`);
  r = await call(admin, 'POST', `/activities/${chess}/enrol`, { studentId: imp01 });
  rec('L-ACT-1', `admin adds imp01 to full Chess ${r.status}`, r.data, 400);
  r = await call(dina, 'POST', `/parent/children/${st.stu.layla}/activities/${art}/join`);
  rec('L-ACT-1', `Dina joins Layla to Art ${r.status}`, r.data, 300);
  r = await call(admin, 'POST', `/activities/${art}/students/${st.stu.layla}/paid`, { paid: true });
  rec('L-ACT-1', `Art fee marked paid ${r.status}`, r.data, 300);
  r = await call(hana, 'PUT', `/activities/${chess}/attendance`, { date: '2026-12-08', present: { [st.stu.youssef]: true, [imp01]: false } });
  rec('L-ACT-1', `Hana Chess attendance ${r.status}`, r.data, 300);
  r = await call(karim, 'GET', '/activities');
  rec('L-ACT-1', `Karim /activities ${r.status}`, list(r.data).map((a: any) => a.name));
  r = await call(karim, 'GET', `/activities/${chess}/roster`);
  rec('L-ACT-1', `Karim Chess roster ${r.status}`, r.data, 300);
  r = await call(karim, 'PUT', `/activities/${chess}/attendance`, { date: '2026-12-08', present: { [st.stu.youssef]: false } });
  rec('L-ACT-1', `Karim Chess attendance ${r.status}`, r.data, 300);
  save({ chess, art });

  // L-ACT-2 trip for 4/1 on Wed 2026-12-09 P1-P2, deadline today 12:10
  r = await call(admin, 'POST', '/trips', { title: 'Visit to the Egyptian Museum', destination: 'Egyptian Museum, Tahrir', date: '2026-12-09', departTime: '09:40', returnTime: '10:30', fromPeriod: 1, toPeriod: 2, fee: 150, consentBy: '2026-12-08T12:10:00+02:00', leaderId: st.staff.hana, classIds: [st.cls['4/1']] });
  rec('L-ACT-2', `trip draft ${r.status}`, r.status < 300 ? { id: r.data.id, status: r.data.status } : r.data);
  const trip = r.data.id;
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/trips`);
  rec('L-ACT-2', 'Dina sees trips while draft', r.data, 300);
  const before = sql(`select count(*) from "Notification" where type like 'trip%'`);
  r = await call(admin, 'POST', `/trips/${trip}/open`);
  rec('L-ACT-2', `open ${r.status}`, r.status < 300 ? 'opened' : r.data);
  rec('L-ACT-2', `SQL trip notifications (before ${before})`, sql(`select u.email, n.title from "Notification" n join "User" u on u.id=n."userId" where n.type like 'trip%' order by 1`));
  r = await call(dina, 'POST', `/parent/children/${st.stu.layla}/trips/${trip}/consent`, { decision: 'GIVEN', signedName: 'Dina Ahmed' });
  rec('L-ACT-2', `Dina signs Yes ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-ACT-2', "Amr's latest notification", lastNote('amr@live.test'));
  r = await call(amr, 'POST', `/parent/children/${st.stu.layla}/trips/${trip}/consent`, { decision: 'DECLINED', signedName: 'Amr Hassan' });
  rec('L-ACT-2', `Amr answers No ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-ACT-2', "Dina's latest notification", lastNote('dina@live.test'));
  r = await call(admin, 'GET', `/trips/${trip}/consents`);
  rec('L-ACT-2', 'admin consents list', r.data, 1500);
  r = await call(admin, 'GET', '/audit');
  rec('L-ACT-2', 'Activity log trip entries', list(r.data).filter((a: any) => /trip/.test(a.action)).map((a: any) => `${a.action} ${JSON.stringify(a.data)}`), 900);
  // Amr changes back to Yes so Layla goes (for the ON_TRIP check)
  r = await call(amr, 'POST', `/parent/children/${st.stu.layla}/trips/${trip}/consent`, { decision: 'GIVEN', signedName: 'Amr Hassan' });
  rec('L-ACT-2', `Amr changes to Yes ${r.status}`, r.status < 300 ? 'ok' : r.data);
  const imp02 = sql(`select id from "Student" where code='2026-0102' and "schoolId"='${st.sid}'`);
  const imp02t = await (async () => { const lr = await call(null, 'POST', '/auth/login', { login: 'imp02@live.test', password: 'x' }); return lr; })();
  rec('L-ACT-2', 'imp02 parent not signed up (cannot answer)', imp02t.status);
  const nb = sql(`select count(*) from "Notification" where type like 'trip%'`);
  r = await call(admin, 'PATCH', `/trips/${trip}`, { fee: 175 });
  rec('L-ACT-2', `change fee 150 -> 175 ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-ACT-2', `SQL notifications after fee change (trip rows ${nb} -> ...)`, sql(`select u.email, n.title, n.body from "Notification" n join "User" u on u.id=n."userId" where n.type like 'trip%' and n.body like '%175%'`));
  save({ trip });

  // L-ACT-4 events
  r = await call(admin, 'POST', '/events', { title: 'Primary 4 class assembly', description: '4/1 presents its science projects.', startsAt: '2026-12-17T10:00:00+02:00', endsAt: '2026-12-17T11:00:00+02:00', place: 'School theatre', audience: { kind: 'CLASSES', ids: [st.cls['4/1']] } });
  rec('L-ACT-4', `event ${r.status}`, r.status < 300 ? 'created' : r.data);
  const ev = r.data.id;
  for (const [name, buf, type] of [['a.jpg', jpg(), 'image/jpeg'], ['b.png', png(64, [200, 100, 50]), 'image/png'], ['c.webp', webp(), 'image/webp']] as [string, Buffer, string][]) {
    r = await form(admin, 'POST', `/events/${ev}/photos`, {}, { buf, name, type });
    rec('L-ACT-4', `photo ${name} ${r.status}`, r.status < 300 ? 'ok' : r.data);
  }
  r = await form(admin, 'POST', `/events/${ev}/photos`, {}, { buf: Buffer.concat([jpg(), Buffer.alloc(2.5 * 1024 * 1024)]), name: 'big.jpg', type: 'image/jpeg' });
  rec('L-ACT-4', `2.5 MB photo ${r.status}`, r.data);
  r = await form(admin, 'POST', `/events/${ev}/photos`, {}, { buf: Buffer.from('just some text, not a picture'), name: 'fake.jpg', type: 'image/jpeg' });
  rec('L-ACT-4', `text named .jpg ${r.status}`, r.data);
  const eb = sql(`select count(*) from "Notification" where type like 'event%'`);
  r = await call(admin, 'POST', `/events/${ev}/publish`);
  rec('L-ACT-4', `publish ${r.status}`, r.status < 300 ? 'ok' : r.data);
  rec('L-ACT-4', `SQL event notifications per user (before ${eb})`, sql(`select u.email, count(*) from "Notification" n join "User" u on u.id=n."userId" where n.type like 'event%' group by 1 order by 1`));
  r = await call(dina, 'GET', '/parent/calendar?from=2026-12-01&to=2027-02-10');
  rec('L-ACT-4', `Dina calendar ${r.status}`, list(r.data).length ? list(r.data).map((i: any) => `${i.date ?? i.startsAt ?? i.from} ${i.kind} ${i.title} [${i.childName ?? i.student?.firstName ?? (i.children ?? []).join?.(',') ?? ''}]`) : r.data, 2500);
  save({ event: ev });

  // L-ACA-8 grade bands
  const custom = [{ min: 90, label: 'Excellent', labelAr: 'ممتاز' }, { min: 80, label: 'Very good', labelAr: 'جيد جدًا' }, { min: 70, label: 'Good', labelAr: 'جيد' }, { min: 50, label: 'Pass', labelAr: 'مقبول' }, { min: 0, label: 'Below pass', labelAr: 'دون المستوى' }];
  r = await call(admin, 'PUT', '/academics/bands/NATIONAL_LANGUAGES', { bands: custom });
  rec('L-ACA-8', `edit national bands ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(admin, 'GET', '/academics/bands');
  rec('L-ACA-8', 'NATIONAL_LANGUAGES after edit', r.data.NATIONAL_LANGUAGES);
  r = await call(admin, 'DELETE', '/academics/bands/NATIONAL_LANGUAGES');
  rec('L-ACA-8', `reset to default ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(admin, 'GET', '/academics/bands');
  rec('L-ACA-8', 'NATIONAL_LANGUAGES after reset', r.data.NATIONAL_LANGUAGES);
});
