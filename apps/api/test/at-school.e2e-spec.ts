import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Client, cairoAt, kid, login, ownerClient, pastSunday, startApp } from './helpers';
import { AttendanceService } from '../src/attendance/attendance.service';
import { ExcusesService } from '../src/excuses/excuses';
import { IngestService } from '../src/devices/ingest';
import { dbDate } from '../src/common/dates';

describe('A child who is at school is never reported missing (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let owner: Client, admin: Client;
  let schoolId: string, classId: string, periodId: string;
  const ids: Record<string, string> = {};
  const parents: Record<string, Client> = {};
  const gw: Record<string, { serial: string; claimCode: string }> = {};
  const day = pastSunday();
  const t = (hhmm: string) => new Date(cairoAt(day, hhmm));

  const arrive = (name: string, hhmm: string) => prisma.gatePresence.create({ data: { studentId: ids[name], date: dbDate(day), arrivedAt: t(hhmm) } });
  const absent = (name: string, extra: object = {}) =>
    prisma.attendanceRecord.create({ data: { schoolId, classId, periodId, date: dbDate(day), studentId: ids[name], status: 'ABSENT', source: 'AUTOMATIC', ...extra } });
  const notice = (name: string) => prisma.absenceNotice.findUnique({ where: { studentId_date: { studentId: ids[name], date: dbDate(day) } } });
  const sentTo = async (name: string, type: string) =>
    (await prisma.notification.findMany({ where: { schoolId, type } })).filter((n) => (n.data as { studentId?: string }).studentId === ids[name]);

  beforeAll(async () => {
    app = await startApp();
    owner = await ownerClient(app, prisma, 'ats');
    schoolId = (await owner.post('/api/owner/schools', { name: 'At School', plan: 'SMART', admin: { name: 'Admin', email: 'admin@ats.eg', password: 'admin-pass' } }).expect(201)).body.id;
    admin = await login(app, 'admin@ats.eg', 'admin-pass');
    await admin.patch('/api/school', { schoolDays: [0, 1, 2, 3, 4, 5, 6], absenceNoticeTime: '10:40' }).expect(200);
    await owner.patch(`/api/owner/schools/${schoolId}/modules/attendance/features`, { features: { automatic: true } }).expect(200);
    await admin.patch('/api/school', { attendanceMode: 'AUTOMATIC' }).expect(200);

    const grade = (await admin.post('/api/grades', { name: 'Grade 4', order: 4 })).body;
    classId = (await admin.post('/api/classes', { name: '4-A', gradeId: grade.id })).body.id;
    const room = (await admin.post('/api/rooms', { name: 'Room 204' })).body.id;
    periodId = (await admin.post('/api/periods', { number: 1, startTime: '10:00', endTime: '10:45' }).expect(201)).body.id;
    await admin.post('/api/periods', { number: 2, startTime: '10:50', endTime: '11:35' }).expect(201);
    for (const [key, kind] of [['GATE', 'GATE'], ['R204', 'ROOM']]) {
      gw[key] = (await owner.post('/api/owner/gateways', { serial: `ATS-${key}` }).expect(201)).body;
      await admin.post('/api/devices/gateways/claim', { claimCode: gw[key].claimCode, name: key, kind, roomId: kind === 'ROOM' ? room : undefined }).expect(201);
    }

    for (const [i, name] of ['Lina', 'Mostafa', 'Omar', 'Ziad', 'Heba', 'Nada'].entries()) {
      const phone = `+20121900000${i + 1}`;
      const email = `p20121900000${i + 1}@test.eg`;
      ids[name] = (await admin.post('/api/students', { ...(await kid(admin)), code: `AT${i}`, firstName: name, lastName: 'Test', classId, parent: { relation: 'MOTHER', name: `${name} Mum`, email, phone, password: 'parent-pass' } }).expect(201)).body.id;
      parents[name] = await login(app, email, 'parent-pass');
      await admin.post('/api/devices/straps', { mac: `DC:0D:30:19:00:0${i + 1}`, studentId: ids[name] }).expect(201);
    }

    // Everyone is Absent in period 1.
    await arrive('Mostafa', '09:45');
    await absent('Mostafa');
    await absent('Lina', { secondsSeen: 720, firstSeenAt: t('10:05') });
    await absent('Omar', { secondsSeen: 720, firstSeenAt: t('10:05'), source: 'MANUAL' });
    await absent('Ziad');
    await absent('Heba');
    await absent('Nada');
    await app.get(AttendanceService).sendAbsenceNotices(t('10:40'));
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('does not ask about a child who came through the gate but missed the lesson', async () => {
    expect(await notice('Mostafa')).toBeNull();
    expect(await sentTo('Mostafa', 'attendance.absentCheck')).toHaveLength(0);
  });

  it('does not ask about a child heard in the room for part of the lesson', async () => {
    expect(await notice('Lina')).toBeNull();
    expect(await sentTo('Lina', 'attendance.absentCheck')).toHaveLength(0);
  });

  it('still asks when the teacher marked the child absent by hand', async () => {
    expect(await notice('Omar')).not.toBeNull();
    expect(await sentTo('Omar', 'attendance.absentCheck')).toHaveLength(1);
  });

  it('the question leaves the parent’s day once the child has arrived', async () => {
    const today = async () => (await parents.Heba.get(`/api/parent/children/${ids.Heba}/today?date=${day}`).expect(200)).body;
    expect((await today()).check).toEqual(expect.objectContaining({ answer: null }));
    await arrive('Heba', '10:50');
    expect((await today()).check).toBeNull();
  });

  it('raises no urgent alert for a child who arrived after the question', async () => {
    expect(await notice('Ziad')).not.toBeNull();
    await arrive('Ziad', '10:50');
    await app.get(ExcusesService).checkAlerts(t('10:56'));
    expect(await prisma.attendanceException.count({ where: { studentId: ids.Ziad, type: 'ABSENT_UNKNOWN' } })).toBe(0);
    expect(await sentTo('Ziad', 'attendance.urgentAbsence')).toHaveLength(0);
    expect((await notice('Ziad'))!.alertedAt).toBeNull();
    // Omar was not seen anywhere: his alert still goes.
    expect(await prisma.attendanceException.count({ where: { studentId: ids.Omar, type: 'ABSENT_UNKNOWN' } })).toBe(1);
  });

  it('a late No about a child who has arrived alerts nobody', async () => {
    const res = await parents.Ziad.post(`/api/parent/children/${ids.Ziad}/absence-check`, { date: day, knows: false }).expect(201);
    expect(res.body).toEqual({ answer: 'DOESNT_KNOW', alerted: false });
    expect(await prisma.attendanceException.count({ where: { studentId: ids.Ziad, type: 'ABSENT_UNKNOWN' } })).toBe(0);
  });

  it('counts a day with only some lessons missed as a day with missed lessons, not a day absent', async () => {
    const period2 = await prisma.period.findFirstOrThrow({ where: { schoolId, number: 2 } });
    const student = await admin.post('/api/students', { ...(await kid(admin)), code: 'AT9', firstName: 'Part', lastName: 'Day', classId, parent: { relation: 'MOTHER', name: 'Part Mum', email: 'p201219000099@test.eg', phone: '+201219000099', password: 'parent-pass' } }).expect(201);
    const studentId = student.body.id;
    const base = { schoolId, classId, date: dbDate(day), studentId, source: 'MANUAL' as const };
    await prisma.attendanceRecord.create({ data: { ...base, periodId, status: 'ABSENT' } });
    await prisma.attendanceRecord.create({ data: { ...base, periodId: period2.id, status: 'PRESENT' } });
    const res = (await admin.get(`/api/students/${studentId}/absences?from=${day}&to=${day}`).expect(200)).body;
    expect(res.days).toEqual([expect.objectContaining({ date: day, partial: true, absentLessons: 1 })]);
    expect(res.totals).toEqual({ days: 0, excused: 0, pending: 0, rejected: 0, noExcuse: 0, partDays: 1 });
  });

  it('counts a child who came through the gate but missed the lesson as a day with missed lessons', async () => {
    const res = (await admin.get(`/api/students/${ids.Mostafa}/absences?from=${day}&to=${day}`).expect(200)).body;
    expect(res.days).toEqual([expect.objectContaining({ date: day, partial: true })]);
    expect(res.totals).toEqual({ days: 0, excused: 0, pending: 0, rejected: 0, noExcuse: 0, partDays: 1 });
  });

  it('still counts a day with no sign of the child at school as a day absent', async () => {
    const res = (await admin.get(`/api/students/${ids.Omar}/absences?from=${day}&to=${day}`).expect(200)).body;
    expect(res.days).toEqual([expect.objectContaining({ date: day, partial: false })]);
    expect(res.totals).toEqual(expect.objectContaining({ days: 1, partDays: 0 }));
  });

  it('tells the parents once that a child has arrived after the alert', async () => {
    expect((await notice('Nada'))!.alertedAt).not.toBeNull();
    const reader = await prisma.gateway.findUniqueOrThrow({ where: { serial: gw.GATE.serial } });
    const sightings = [0, 4].map((sec) => ({ mac: 'DC:0D:30:19:00:06', rssi: -50, at: t('10:57').getTime() + sec * 1000 }));
    await app.get(IngestService).ingest(reader, { sightings }, new Date(t('10:57').getTime() + 5000));
    await app.get(ExcusesService).checkAlerts(t('10:58'));
    const item = await prisma.attendanceException.findFirstOrThrow({ where: { studentId: ids.Nada, type: 'ABSENT_UNKNOWN' } });
    expect(item.status).toBe('RESOLVED');
    expect(await sentTo('Nada', 'attendance.arrived')).toHaveLength(1);
  });
});
