// Task 6: parents join (API), mobile change, forgot password, code limits, planned excuse.
import { call, rec, login, sql, state, save, run, codeFor, logSize, form, pdf, cairoDate } from './lib';
const wait = (ms: number) => new Promise((s) => setTimeout(s, ms));

async function signup(email: string, phone: string, password = 'Parent-live-1') {
  let since = logSize();
  let r = await call(null, 'POST', '/auth/signup', { email });
  await wait(700);
  const emailCode = codeFor(email, since);
  since = logSize();
  r = await call(null, 'POST', '/auth/signup/phone', { email, emailCode, phone });
  if (r.status >= 300) return r;
  const ticket = r.data.ticket;
  await wait(700);
  const phoneCode = codeFor(phone, since);
  return call(null, 'POST', '/auth/signup/complete', { ticket, phoneCode, password });
}

run(async () => {
  const st = state();
  const admin = await login('samia@live.test', 'Admin-live-2');
  let r = await call(admin, 'GET', '/notifications');
  const list = (d: any) => (Array.isArray(d) ? d : d.items ?? d.notifications ?? []);
  rec('L-PAR-2', "admin notifications after Dina's sign-up", list(r.data).slice(0, 3).map((n: any) => `${n.type}: ${n.title} — ${n.body}`), 1200);

  // Amr tries Dina's mobile
  r = await signup('amr@live.test', '+201009998877');
  rec('L-PAR-3', `Amr signs up with Dina's mobile ${r.status}`, r.data);
  for (const [who, phone] of [['amr', '+201005550001'], ['heba', '+201005550002'], ['rania', '+201005550003'], ['fatma', '+201005550004'], ['sami', '+201005550005']]) {
    r = await signup(`${who}@live.test`, phone);
    rec('L-PAR-3', `${who} sign-up ${r.status}`, r.status < 300 ? 'token received' : r.data);
  }
  for (const who of ['amr', 'heba', 'rania', 'fatma', 'sami']) {
    const t = await login(`${who}@live.test`, 'Parent-live-1');
    r = await call(t, 'GET', '/parent/children');
    rec('L-PAR-3', `${who} /parent/children`, (r.data as any[]).map((c: any) => `${c.firstName} (${c.class?.name ?? c.className ?? '?'})`));
  }
  rec('L-PAR-3', 'SQL parents signed up', sql(`select email, phone, "phoneVerifiedAt" is not null from "User" where email in ('dina@live.test','amr@live.test','heba@live.test','rania@live.test','fatma@live.test','sami@live.test') order by 1`));

  // L-PAR-5 Dina changes mobile
  const dina = await login('dina@live.test', 'Parent-live-1');
  let since = logSize();
  r = await call(dina, 'POST', '/auth/phone', { phone: '+201009998866' });
  rec('L-PAR-5', `Dina asks to change mobile ${r.status}`, r.data);
  await wait(700);
  r = await call(dina, 'POST', '/auth/phone/verify', { phone: '+201009998866', code: codeFor('+201009998866', since) });
  rec('L-PAR-5', `verify ${r.status}`, r.data);
  r = await call(admin, 'GET', '/notifications');
  rec('L-PAR-5', 'admin notifications (latest 3)', list(r.data).slice(0, 3).map((n: any) => `${n.type}: ${n.title} — ${n.body}`), 1500);
  rec('L-PAR-5', 'SQL Dina phone', sql(`select phone from "User" where email='dina@live.test'`));

  // L-PAR-6 Amr forgot password
  since = logSize();
  r = await call(null, 'POST', '/auth/password/forgot', { email: 'amr@live.test' });
  await wait(700);
  r = await call(null, 'POST', '/auth/password/reset', { email: 'amr@live.test', code: codeFor('amr@live.test', since), password: 'Parent-live-2' });
  rec('L-PAR-6', `Amr reset ${r.status}`, r.status < 300 ? 'token received' : r.data);
  r = await call(null, 'POST', '/auth/login', { login: 'amr@live.test', password: 'Parent-live-2' });
  rec('L-PAR-6', `Amr signs in with new password ${r.status}`, r.status < 300 ? 'token received' : r.data);

  // L-PAR-7 code limits
  for (let i = 1; i <= 6; i++) {
    r = await call(null, 'POST', '/auth/signup', { email: 'imp01@live.test' });
    rec('L-PAR-7', `imp01 code request #${i} ${r.status}`, r.data);
  }

  // L-PAR-8 planned excuse: Fatma for Adam, today + tomorrow, PDF
  const fatma = await login('fatma@live.test', 'Parent-live-1');
  const today = cairoDate(0), tomorrow = cairoDate(1);
  r = await form(fatma, 'POST', `/parent/children/${st.stu.adam}/excuses`, { fromDate: today, toDate: tomorrow, reason: 'APPOINTMENT', note: 'Hospital appointment in Alexandria.' }, { buf: pdf('Appointment letter'), name: 'appointment.pdf', type: 'application/pdf' });
  rec('L-PAR-8', `Fatma sends excuse ${today}..${tomorrow} ${r.status}`, r.data, 500);
  const exId = r.data.id;
  r = await call(admin, 'GET', '/excuses?status=PENDING');
  rec('L-PAR-8', 'admin pending excuses', (r.data as any[]).map((e: any) => `${e.student?.firstName} ${String(e.fromDate).slice(0, 10)}..${String(e.toDate).slice(0, 10)} ${e.reason} file=${!!(e.hasFile ?? e.fileName ?? e.fileMime)}`));
  r = await call(admin, 'POST', `/excuses/${exId}/decision`, { approve: true });
  rec('L-PAR-8', `admin accepts ${r.status}`, r.status < 300 ? r.data?.status ?? 'ok' : r.data);
  rec('L-PAR-8', 'SQL Excuse', sql(`select status, "fromDate", "toDate", reason, "decidedAt" is not null from "Excuse" where id='${exId}'`));
  r = await call(fatma, 'GET', `/parent/children/${st.stu.adam}/today`);
  rec('L-PAR-8', "Fatma's Adam today", r.data, 800);
  r = await call(fatma, 'GET', '/notifications');
  rec('L-PAR-8', 'Fatma notifications', list(r.data).slice(0, 3).map((n: any) => `${n.type}: ${n.title} — ${n.body}`), 800);
  save({ adamExcuse: exId });
});
