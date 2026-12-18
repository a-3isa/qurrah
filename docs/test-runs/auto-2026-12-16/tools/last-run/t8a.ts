// Task 8 messaging + behaviour (before T0).
import { call, rec, login, sql, state, save, run, form, pdf, cairoDate } from './lib';
const list = (d: any) => (Array.isArray(d) ? d : d?.items ?? d?.notifications ?? []);
const notes = (email: string) => sql(`select count(*) from "Notification" n join "User" u on u.id=n."userId" where u.email='${email}'`);

run(async () => {
  const st = state();
  const today = cairoDate(0);
  const admin = await login('samia@live.test', 'Admin-live-2');
  const hana = await login('hana@live.test', 'Staff-live-1');
  const karim = await login('karim@live.test', 'Staff-live-2');
  const dina = await login('dina@live.test', 'Parent-live-1');
  const amr = await login('amr@live.test', 'Parent-live-2');
  const heba = await login('heba@live.test', 'Parent-live-1');

  // L-MSG-1
  const expected = sql(`select count(distinct g."userId") from "StudentGuardian" g join "Student" s on s.id=g."studentId" join "Class" c on c.id=s."classId" where c.id='${st.cls['4/1']}' and not g.restricted`);
  rec('L-MSG-1', 'EXPECTED distinct unrestricted parents of 4/1 (SQL, before sending)', expected);
  let r = await call(hana, 'POST', '/announcements', { title: 'Science fair on Thursday', body: 'Please send a shoebox with your child.', audience: { kind: 'CLASSES', ids: [st.cls['4/1']] } });
  rec('L-MSG-1', `Hana draft ${r.status}`, r.status < 300 ? { id: r.data.id, status: r.data.status ?? r.data.sentAt } : r.data);
  const ann = r.data.id;
  r = await form(hana, 'PUT', `/announcements/${ann}/file`, {}, { buf: pdf('Science fair letter'), name: 'letter.pdf', type: 'application/pdf' });
  rec('L-MSG-1', `attach PDF ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(hana, 'PATCH', `/announcements/${ann}`, { body: 'Please send a shoebox and glue with your child.' });
  rec('L-MSG-1', `edit ${r.status}`, r.status < 300 ? r.data.body : r.data);
  r = await call(hana, 'POST', '/announcements/preview', { audience: { kind: 'CLASSES', ids: [st.cls['4/1']] } });
  rec('L-MSG-1', `preview count ${r.status}`, r.data);
  const dinaBefore = notes('dina@live.test');
  r = await call(hana, 'POST', `/announcements/${ann}/send`);
  rec('L-MSG-1', `send ${r.status}`, r.status < 300 ? { recipients: r.data.recipients ?? r.data.recipientCount ?? r.data.sentTo, sentAt: r.data.sentAt } : r.data);
  rec('L-MSG-1', 'SQL notifications for this announcement per user', sql(`select u.email, count(*) from "Notification" n join "User" u on u.id=n."userId" where n.data->>'announcementId'='${ann}' group by 1 order by 1`));
  rec('L-MSG-1', 'Dina notification rows before/after', `${dinaBefore} / ${notes('dina@live.test')}`);
  r = await call(dina, 'GET', '/notifications');
  rec('L-MSG-1', 'Dina latest notification', list(r.data).slice(0, 1).map((n: any) => `${n.type}: ${n.title} — ${n.body}`));

  // L-MSG-2
  r = await call(hana, 'POST', '/announcements', { title: 'x', body: 'y', audience: { kind: 'CLASSES', ids: [st.cls['4/2']] } });
  rec('L-MSG-2', `Hana -> 4/2 (Hana teaches Math there) ${r.status}`, r.data, 300);
  r = await call(hana, 'POST', '/announcements', { title: 'x', body: 'y', audience: { kind: 'CLASSES', ids: [st.cls['5/2']] } });
  rec('L-MSG-2', `Hana -> 5/2 (not her class) ${r.status}`, r.data, 300);
  r = await call(hana, 'POST', '/announcements', { title: 'x', body: 'y', audience: { kind: 'SCHOOL' } });
  rec('L-MSG-2', `Hana -> whole school ${r.status}`, r.data, 300);

  // L-MSG-3
  r = await call(admin, 'POST', '/announcements', { title: 'Winter uniform from Sunday', body: 'Pupils wear the winter uniform from Sunday.', audience: { kind: 'SCHOOL' } });
  const ann3 = r.data.id;
  r = await call(admin, 'POST', `/announcements/${ann3}/send`);
  rec('L-MSG-3', `admin school announcement send ${r.status}`, r.status < 300 ? 'sent' : r.data);
  r = await call(dina, 'POST', `/parent/announcements/${ann3}/read`);
  rec('L-MSG-3', `Dina opens it ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(admin, 'GET', `/announcements/${ann3}`);
  rec('L-MSG-3', 'admin read receipts', { reads: r.data.reads ?? r.data.readBy ?? r.data.readCount, recipients: r.data.recipients ?? r.data.recipientCount, keys: Object.keys(r.data) }, 1500);

  // L-MSG-4
  r = await call(hana, 'POST', '/announcements/emergency', { title: 'Test', body: 'Test' });
  rec('L-MSG-4', `teacher emergency ${r.status}`, r.data);
  r = await call(admin, 'POST', '/announcements/emergency', { title: 'Early dismissal at 12:30', body: 'Because of the weather warning, school closes at 12:30 today. Please collect your children.' });
  rec('L-MSG-4', `admin emergency ${r.status}`, r.status < 300 ? { id: r.data.id, recipients: r.data.recipients ?? r.data.recipientCount } : r.data, 600);
  const em = r.data.id;
  const ack = async () => { const a = await call(admin, 'GET', `/announcements/${em}`); return a.data.acknowledged ?? a.data.acknowledgedCount ?? a.data.acks ?? a.data.confirmed ?? JSON.stringify(a.data).slice(0, 300); };
  rec('L-MSG-4', 'confirmed count 0', await ack());
  r = await call(dina, 'GET', '/parent/announcements/emergency');
  rec('L-MSG-4', "Dina's emergency banner data", r.data, 500);
  await call(dina, 'POST', `/parent/announcements/${em}/acknowledge`);
  rec('L-MSG-4', 'confirmed count after Dina', await ack());
  await call(amr, 'POST', `/parent/announcements/${em}/acknowledge`);
  rec('L-MSG-4', 'confirmed count after Amr', await ack());
  r = await call(dina, 'GET', '/parent/announcements/emergency');
  rec('L-MSG-4', "Dina's emergency banner after 'I have read this'", r.data, 300);

  // L-MSG-6 chat
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/contacts`);
  rec('L-MSG-6', "Dina's contacts for Layla", list(r.data).map((c: any) => `${c.honorific ?? ''} ${c.name} ${c.role ?? ''} ${(c.subjects ?? []).join?.('/') ?? ''}`), 800);
  const contacts = list(r.data);
  const hanaC = contacts.find((c: any) => /Hana/.test(c.name));
  r = await call(dina, 'POST', `/parent/children/${st.stu.layla}/threads`, { staffId: hanaC?.id ?? st.staff.hana });
  rec('L-MSG-6', `Dina starts thread with Hana ${r.status}`, r.status < 300 ? r.data.id : r.data);
  const th = r.data.id;
  r = await call(dina, 'POST', `/threads/${th}/messages`, { body: 'Good morning Ms. Hana, Layla left her maths book at school.' });
  rec('L-MSG-6', `Dina message ${r.status}`, r.status < 300 ? 'sent' : r.data);
  r = await call(dina, 'POST', `/threads/${th}/messages`, { body: 'a'.repeat(2000) });
  rec('L-MSG-6', `2000 chars ${r.status}`, r.status < 300 ? 'accepted' : r.data);
  r = await call(dina, 'POST', `/threads/${th}/messages`, { body: 'a'.repeat(2001) });
  rec('L-MSG-6', `2001 chars ${r.status}`, r.data);
  save({ thread: th, ann, ann3, em });
  const saC = contacts.find((c: any) => /Student Affairs|SCHOOL_ADMIN|office/i.test(`${c.name} ${c.role}`));
  rec('L-MSG-6', 'Student Affairs contact entry', saC ?? 'none found in contacts');

  // L-MSG-7 meetings
  r = await call(hana, 'POST', '/meetings/windows', { date: today, fromTime: '12:40', toTime: '13:40', slotMinutes: 15, place: 'Room 204' });
  rec('L-MSG-7', `Hana window 12:40-13:40 ${r.status}`, r.status < 300 ? { id: r.data.id, slots: (r.data.slots ?? []).map((s: any) => s.startTime ?? s.startsAt) } : r.data, 600);
  const win = r.data.id;
  const slots = r.data.slots ?? [];
  const [b1, b2] = await Promise.all([
    call(dina, 'POST', `/parent/children/${st.stu.layla}/meetings/${slots[0]?.id}/book`, {}),
    call(amr, 'POST', `/parent/children/${st.stu.layla}/meetings/${slots[0]?.id}/book`, {}),
  ]);
  rec('L-MSG-7', `same slot together: Dina ${b1.status}`, b1.status < 300 ? 'booked' : b1.data);
  rec('L-MSG-7', `same slot together: Amr ${b2.status}`, b2.status < 300 ? 'booked' : b2.data);
  const winner = b1.status < 300 ? dina : amr, loser = b1.status < 300 ? amr : dina;
  r = await call(winner, 'POST', `/parent/children/${st.stu.layla}/meetings/${slots[1]?.id}/book`, {});
  rec('L-MSG-7', `winner books a 2nd slot with Hana today ${r.status}`, r.data, 300);
  r = await call(loser, 'POST', `/parent/children/${st.stu.layla}/meetings/${slots[2]?.id}/book`, {});
  rec('L-MSG-7', `other parent books another slot ${r.status}`, r.status < 300 ? 'booked' : r.data, 300);
  rec('L-MSG-7', 'SQL slots booked', sql(`select s."startsAt", u.email from "MeetingSlot" s left join "User" u on u.id=s."bookedById" where s."windowId"='${win}' and s."bookedById" is not null order by 1`));
  r = await call(dina, 'POST', `/parent/meetings/${(b1.status < 300 ? slots[0] : slots[2])?.id}/cancel`, {});
  rec('L-MSG-7', `Dina cancels (>2 h ahead) ${r.status}`, r.status < 300 ? 'cancelled' : r.data);
  const amrBefore = notes('amr@live.test');
  r = await call(hana, 'DELETE', `/meetings/windows/${win}`);
  rec('L-MSG-7', `Hana deletes window ${r.status}`, r.status < 300 ? 'deleted' : r.data);
  r = await call(amr, 'GET', '/notifications');
  rec('L-MSG-7', `Amr notified (rows ${amrBefore} -> ${notes('amr@live.test')})`, list(r.data).slice(0, 1).map((n: any) => `${n.type}: ${n.title} — ${n.body}`));
  // a slot < 2 h ahead
  r = await call(hana, 'POST', '/meetings/windows', { date: today, fromTime: '09:50', toTime: '10:20', slotMinutes: 15, place: 'Room 204' });
  rec('L-MSG-7', `Hana window 09:50-10:20 ${r.status}`, r.status < 300 ? 'created' : r.data, 300);
  if (r.status < 300) {
    const s0 = r.data.slots[0];
    let b = await call(dina, 'POST', `/parent/children/${st.stu.layla}/meetings/${s0.id}/book`, {});
    rec('L-MSG-7', `Dina books 09:50 ${b.status}`, b.status < 300 ? 'booked' : b.data, 300);
    b = await call(dina, 'POST', `/parent/meetings/${s0.id}/cancel`, {});
    rec('L-MSG-7', `Dina cancels a slot < 2 h ahead ${b.status}`, b.data, 300);
  }

  // L-BEH-1
  const dB = notes('dina@live.test'), aB = notes('amr@live.test');
  r = await call(hana, 'POST', '/behaviour', { studentId: st.stu.layla, kind: 'PRAISE', category: 'KINDNESS', text: 'Layla helped a classmate who was upset.', points: 3, visibleToParents: true });
  rec('L-BEH-1', `Hana praise Layla +3 ${r.status}`, r.status < 300 ? { id: r.data.id } : r.data);
  const praise = r.data.id;
  rec('L-BEH-1', 'Dina / Amr notification rows before -> after', `${dB}->${notes('dina@live.test')} / ${aB}->${notes('amr@live.test')}`);
  r = await call(dina, 'GET', `/parent/children/${st.stu.layla}/behaviour`);
  rec('L-BEH-1', "Dina's Layla behaviour", r.data, 700);
  // L-BEH-2
  r = await call(hana, 'POST', '/behaviour', { studentId: st.stu.youssef, kind: 'INCIDENT', category: 'FIGHT', text: 'Pushed a classmate.', points: -5, severity: 'MODERATE' });
  rec('L-BEH-2', `Hana incident ${r.status}`, r.data);
  const hB = notes('heba@live.test');
  r = await call(admin, 'POST', '/behaviour', { studentId: st.stu.youssef, kind: 'INCIDENT', category: 'FIGHT', text: 'Youssef pushed a classmate in the queue.', points: -5, severity: 'MODERATE', place: 'Playground', actionTaken: 'Spoke with Youssef; apology made.', visibleToParents: false });
  rec('L-BEH-2', `admin incident (not shared) ${r.status}`, r.status < 300 ? 'ok' : r.data);
  const inc = r.data.id;
  r = await call(heba, 'GET', `/parent/children/${st.stu.youssef}/behaviour`);
  rec('L-BEH-2', `Heba sees before sharing (notif rows ${hB} -> ${notes('heba@live.test')})`, r.data, 400);
  r = await call(admin, 'PATCH', `/behaviour/${inc}`, { visibleToParents: true });
  rec('L-BEH-2', `admin shares ${r.status}`, r.status < 300 ? 'ok' : r.data);
  r = await call(heba, 'GET', `/parent/children/${st.stu.youssef}/behaviour`);
  rec('L-BEH-2', `Heba after sharing (notif rows now ${notes('heba@live.test')})`, r.data, 500);
  // L-BEH-3
  r = await call(hana, 'POST', '/behaviour', { studentId: st.stu.layla, kind: 'PRAISE', category: 'EFFORT', text: 'Future note.', points: 1, occurredAt: new Date(Date.now() + 86400000).toISOString() });
  rec('L-BEH-3', `note dated tomorrow ${r.status}`, r.data);
  r = await call(hana, 'POST', '/behaviour', { studentId: st.stu.layla, kind: 'PRAISE', category: 'EFFORT', text: 'Old note.', points: 1, occurredAt: new Date(Date.now() - 31 * 86400000).toISOString() });
  rec('L-BEH-3', `note dated 31 days back ${r.status}`, r.data);
  // L-BEH-4
  r = await call(hana, 'PATCH', `/behaviour/${praise}`, { text: 'Layla kindly helped a classmate who was upset.' });
  rec('L-BEH-4', `Hana edits now ${r.status}`, r.status < 300 ? 'allowed' : r.data);
  const q = `UPDATE "BehaviourNote" SET "createdAt" = now() - interval '25 hours' WHERE id = '${praise}'`;
  sql(q);
  rec('L-BEH-4', 'SQL run (the one permitted clock shortcut)', q);
  r = await call(hana, 'PATCH', `/behaviour/${praise}`, { text: 'Edited after 25 hours.' });
  rec('L-BEH-4', `Hana edits after 25 h ${r.status}`, r.data);
  r = await call(admin, 'PATCH', `/behaviour/${praise}`, { text: 'Layla kindly helped a classmate who was upset (checked by Student Affairs).' });
  rec('L-BEH-4', `admin edits after 25 h ${r.status}`, r.status < 300 ? 'allowed' : r.data);
  r = await call(admin, 'GET', '/audit');
  rec('L-BEH-4', 'Activity log (behaviour entries)', list(r.data).filter((a: any) => /behav/i.test(a.action)).slice(0, 6).map((a: any) => `${a.at ?? a.createdAt} ${a.user?.name ?? a.userName} ${a.action}`), 1200);
  save({ praise, inc });
});
