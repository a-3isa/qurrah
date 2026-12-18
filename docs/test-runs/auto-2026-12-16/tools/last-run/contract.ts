// Live API contract pass (Task 4). Prints method, path, role, status and relevant body fields.
// Usage: npx ts-node <this file> http://localhost:3010
const base = (process.argv[2] ?? 'http://localhost:3010') + '/api';

async function call(token: string | null, method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* keep text */ }
  return { status: res.status, data };
}
const short = (v: unknown, n = 300) => JSON.stringify(v).slice(0, n);
const out: string[] = [];
function log(id: string, role: string, method: string, path: string, status: number, note: string) {
  const line = `${id} | ${role} | ${method} ${path} | ${status} | ${note}`;
  out.push(line);
  console.log(line);
}
const login = async (login: string, password: string) => (await call(null, 'POST', '/auth/login', { login, password })).data.token as string;

async function main() {
  const admin = await login('admin@ref3.school', 'demo-admin-1');
  const teacher = await login('hana@ref3.school', 'demo-teacher-1');
  const parent = await login('parent1@ref3.school', 'demo-parent-1');

  let r = await call(null, 'POST', '/auth/login', { login: 'admin@ref3.school', password: 'wrong-password' });
  log('I-API-1', 'none', 'POST', '/auth/login (wrong password)', r.status, `body=${short(r.data)} hasToken=${'token' in (r.data ?? {})}`);

  r = await call(admin, 'GET', '/auth/me');
  log('I-API-2', 'admin', 'GET', '/auth/me', r.status, `role=${r.data.role} schoolId=${!!r.data.schoolId} honorific=${r.data.honorific}`);

  r = await call(teacher, 'GET', '/students');
  log('I-API-3', 'teacher', 'GET', '/students', r.status, `body=${short(r.data)}`);

  r = await call(admin, 'GET', '/students');
  const students: any[] = Array.isArray(r.data) ? r.data : r.data.items ?? r.data.students ?? [];
  const codes = students.map((s) => s.code);
  log('I-API-4', 'admin', 'GET', '/students', r.status, `count=${students.length} firstCodes=${codes.slice(0, 3)} allMatch=${codes.every((c) => /^2026-\d{4}$/.test(c))}`);

  for (const p of ['/devices/gateways', '/devices/straps', '/devices/rules']) {
    r = await call(admin, 'GET', p);
    log('I-API-5', 'admin', 'GET', p, r.status, `body=${short(r.data)}`);
  }

  r = await call(admin, 'GET', '/school');
  log('I-API-6', 'admin', 'GET', '/school', r.status, `absenceNoticeTime=${r.data.absenceNoticeTime} keys=${Object.keys(r.data).filter((k) => /strap|automatic|tracking/i.test(k))} json=${short(r.data, 500)}`);

  r = await call(parent, 'GET', '/parent/children');
  const kids: any[] = Array.isArray(r.data) ? r.data : [];
  log('I-API-7', 'parent1', 'GET', '/parent/children', r.status, `count=${kids.length} names=${kids.map((k) => k.firstName ?? k.name).join(',')}`);

  const other = students.find((s) => !kids.some((k) => k.id === s.id));
  r = await call(parent, 'GET', `/parent/children/${other?.id}/today`);
  log('I-API-8', 'parent1', 'GET', `/parent/children/<other student>/today`, r.status, `body=${short(r.data)}`);
  r = await call(parent, 'GET', `/students/${other?.id}`);
  log('I-API-8b', 'parent1', 'GET', `/students/<other student>`, r.status, `body=${short(r.data)}`);

  const classes = await call(admin, 'GET', '/classes');
  const c41 = (classes.data as any[]).find((c) => c.name === '4/1');
  r = await call(admin, 'GET', `/timetable?classId=${c41.id}`);
  const sunday = (r.data as any[]).filter((e) => e.dayOfWeek === 0).sort((a, b) => a.period.number - b.period.number);
  log('I-API-9', 'admin', 'GET', `/timetable?classId=4/1`, r.status, `sundayEntries=${sunday.length} p1=${sunday[0]?.period?.startTime}-${sunday[0]?.period?.endTime}`);

  const before = await call(admin, 'GET', '/periods');
  r = await call(admin, 'POST', '/periods', { number: 9, startTime: '08:10', endTime: '08:40' });
  const after = await call(admin, 'GET', '/periods');
  log('I-API-10', 'admin', 'POST', '/periods (overlaps 08:00-08:45)', r.status, `body=${short(r.data)} periodsBefore=${(before.data as any[]).length} periodsAfter=${(after.data as any[]).length}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
