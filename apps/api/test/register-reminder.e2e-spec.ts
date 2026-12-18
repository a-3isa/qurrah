import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Client, cairoAt, kid, login, ownerClient, pastSunday, startApp, wideYear } from './helpers';
import { RegisterReminders } from '../src/attendance/register-reminders';

/**
 * A manual-mode lesson whose register isn't complete ten minutes in raises one
 * follow-up for Student Affairs, and taking the full register resolves it.
 * Every check passes an explicit time, so the suite never depends on the clock.
 */
describe('Register not taken (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let admin: Client;
  let reminders: RegisterReminders;
  let schoolId: string, periodId: string, classA: string, classB: string, classC: string;
  const a: string[] = [];
  const date = pastSunday(); // a school day in the past, so the admin may mark it
  const at = (hhmm: string) => new Date(cairoAt(date, hhmm));
  const rows = () => prisma.attendanceException.findMany({ where: { schoolId, type: 'REGISTER_NOT_TAKEN' }, orderBy: { message: 'asc' } });
  const keyOf = (classId: string) => `REGISTER_NOT_TAKEN:${classId}:${periodId}:${date}`;

  beforeAll(async () => {
    app = await startApp();
    reminders = app.get(RegisterReminders);
    const owner = await ownerClient(app, prisma, 'register');
    schoolId = (await owner.post('/api/owner/schools', { name: 'Register School', plan: 'ESSENTIALS', admin: { name: 'Admin', email: 'admin@register.eg', password: 'admin-pass' } }).expect(201)).body.id;
    admin = await login(app, 'admin@register.eg', 'admin-pass');
    await admin.post('/api/school/years', wideYear()).expect(201);

    const grade = (await admin.post('/api/grades', { name: 'Grade 4', order: 4 })).body;
    const hana = (await admin.post('/api/staff', { name: 'Hana', role: 'TEACHER', email: 'hana@register.eg', password: 'teacher-pass' })).body;
    const subject = (await admin.post('/api/subjects', { name: 'Math' })).body.id;
    await admin.put(`/api/grades/${grade.id}/subjects/${subject}`, {}).expect(200);
    periodId = (await admin.post('/api/periods', { number: 1, startTime: '09:00', endTime: '09:45' })).body.id;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const lesson = async (name: string, teacherId: string) => {
      const classId = (await admin.post('/api/classes', { name, gradeId: grade.id })).body.id;
      const roomId = (await admin.post('/api/rooms', { name: `Room ${name}` })).body.id;
      await admin.post('/api/timetable', { classId, dayOfWeek: dow, periodId, roomId, subjectId: subject, teacherId }).expect(201);
      return classId;
    };
    const teacher = async (name: string) => (await admin.post('/api/staff', { name, role: 'TEACHER', email: `${name.toLowerCase()}@register.eg`, password: 'teacher-pass' })).body.id;
    classA = await lesson('4-A', hana.id);
    classB = await lesson('4-B', await teacher('Karim'));
    classC = await lesson('4-C', await teacher('Mona')); // no active students
    // A lesson loses its teacher when that teacher's account goes (the relation is SET NULL).
    await prisma.timetableEntry.updateMany({ where: { classId: classB }, data: { teacherId: null } });
    const student = async (classId: string, code: string) =>
      (await admin.post('/api/students', { ...(await kid(admin)), code, firstName: `Kid${code}`, lastName: 'Test', classId, parent: { relation: 'GUARDIAN', name: 'Guardian', email: `g-${code}@register.test.eg` } }).expect(201)).body.id;
    a.push(await student(classA, 'RA1'), await student(classA, 'RA2'));
    await student(classB, 'RB1');
    await student(classB, 'RB2');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('raises nothing before ten minutes into the lesson', async () => {
    await reminders.check(at('09:09'));
    expect(await rows()).toEqual([]);
  });

  it('raises one follow-up per unmarked lesson ten minutes in, naming the teacher if there is one', async () => {
    await reminders.check(at('09:10'));
    const found = await rows();
    expect(found.map((r) => r.message)).toEqual([
      'The register for Math with 4-A (period 1) hasn’t been taken yet. Teacher: Hana.',
      'The register for Math with 4-B (period 1) hasn’t been taken yet.',
    ]);
    expect(found.every((r) => r.status === 'OPEN' && r.periodId === periodId)).toBe(true);
    expect(found.map((r) => r.classId).sort()).toEqual([classA, classB].sort());
  });

  it('never raises the same lesson twice', async () => {
    await reminders.check(at('09:20'));
    expect(await rows()).toHaveLength(2);
  });

  it('skips a class with no active students', async () => {
    expect((await rows()).some((r) => r.classId === classC)).toBe(false);
  });

  it('still counts a partly marked register as not taken', async () => {
    await admin.put(`/api/attendance/classes/${classA}/periods/${periodId}`, { date, marks: [{ studentId: a[0], status: 'PRESENT' }] }).expect(200);
    await reminders.check(at('09:30'));
    const row = await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: keyOf(classA) } });
    expect(row.status).toBe('OPEN');
  });

  it('resolves the follow-up when the full register is taken', async () => {
    await admin.put(`/api/attendance/classes/${classA}/periods/${periodId}`, { date, marks: [{ studentId: a[1], status: 'ABSENT' }] }).expect(200);
    const row = await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: keyOf(classA) } });
    expect(row.status).toBe('RESOLVED');
    expect(row.note).toBe('Register taken');
    expect(row.resolvedById).not.toBeNull();
    // The other lesson is still waiting.
    expect((await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: keyOf(classB) } })).status).toBe('OPEN');
  });

  it('closes the follow-up when the class is marked away', async () => {
    await admin.post('/api/attendance/aways', { classId: classB, date, fromPeriod: 1, toPeriod: 1, reason: 'Museum visit' }).expect(201);
    await reminders.check(at('09:35'));
    const row = await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: keyOf(classB) } });
    expect(row.status).toBe('RESOLVED');
    expect(row.note).toBe('Register taken');
  });

  it('closes the follow-up when the missing child leaves the class', async () => {
    // A fresh lesson in period 2: one child marked, the other then deactivated.
    const p2 = (await admin.post('/api/periods', { number: 2, startTime: '10:00', endTime: '10:45' })).body.id;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const room = (await admin.post('/api/rooms', { name: 'Room 4-A P2' })).body.id;
    const subject = (await prisma.subject.findFirstOrThrow({ where: { schoolId } })).id;
    await admin.post('/api/timetable', { classId: classA, dayOfWeek: dow, periodId: p2, roomId: room, subjectId: subject }).expect(201);
    await admin.put(`/api/attendance/classes/${classA}/periods/${p2}`, { date, marks: [{ studentId: a[0], status: 'PRESENT' }] }).expect(200);
    await reminders.check(at('10:10'));
    const key = `REGISTER_NOT_TAKEN:${classA}:${p2}:${date}`;
    expect((await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: key } })).status).toBe('OPEN');
    await prisma.student.update({ where: { id: a[1] }, data: { active: false } });
    await reminders.check(at('10:11'));
    expect((await prisma.attendanceException.findUniqueOrThrow({ where: { dedupeKey: key } })).status).toBe('RESOLVED');
    await prisma.student.update({ where: { id: a[1] }, data: { active: true } });
  });

  it('skips automatic schools', async () => {
    await prisma.attendanceException.deleteMany({ where: { schoolId, type: 'REGISTER_NOT_TAKEN' } });
    await prisma.school.update({ where: { id: schoolId }, data: { attendanceMode: 'AUTOMATIC' } });
    await reminders.check(at('09:40'));
    expect(await rows()).toEqual([]);
    await prisma.school.update({ where: { id: schoolId }, data: { attendanceMode: 'MANUAL' } });
  });

  it('skips a closed day', async () => {
    await admin.post('/api/school/holidays', { name: 'Closed', fromDate: date, toDate: date }).expect(201);
    await reminders.check(at('09:40'));
    expect(await rows()).toEqual([]);
  });
});
