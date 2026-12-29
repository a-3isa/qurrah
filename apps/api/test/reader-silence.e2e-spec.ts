import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Client, addDays, cairoAt, kid, login, ownerClient, pastSunday, startApp } from './helpers';
import { AttendanceEvaluator } from '../src/devices/evaluator';
import { IngestService } from '../src/devices/ingest';
import { rulesFor } from '../src/devices/rules';
import { NotificationsService } from '../src/notifications/notifications';
import { dbDate } from '../src/common/dates';

describe('A lesson the reader mostly missed (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let owner: Client, admin: Client;
  let schoolId: string, classId: string, periodId: string, studentId: string;
  const MAC = 'DC:0D:30:19:10:01';
  const GATE = 'SIL-GATE';
  const ROOM = 'SIL-R204';
  // A day each, so the tests don't share records.
  const [sunday, monday, tuesday, wednesday, thursday] = [0, 1, 2, 3, 4].map((n) => addDays(pastSunday(), n));

  const t = (day: string, hhmm: string, sec = 0) => new Date(new Date(cairoAt(day, hhmm)).getTime() + sec * 1000);
  const hhmm = (min: number) => (min < 0 ? `09:${String(60 + min).padStart(2, '0')}` : `10:${String(min).padStart(2, '0')}`);
  const heard = (day: string, min: number) => ({ mac: MAC, rssi: -60, at: t(day, hhmm(min), 15).getTime() });
  // The reader is read again each time, because ingest goes by when it was last heard.
  const report = async (serial: string, at: Date, sightings: { mac: string; rssi: number; at: number }[] = []) =>
    app.get(IngestService).ingest(await prisma.gateway.findUniqueOrThrow({ where: { serial } }), { sightings }, at);

  /** The room's reader reports every minute from 09:55, except in the silent minutes; the child is in the room from 10:00. */
  const lesson = async (day: string, silentFrom: number, silentTo: number, sendLateAt?: number) => {
    for (let min = -5; min < 45; min++) {
      if (min >= silentFrom && min < silentTo) continue;
      const kept = min === sendLateAt ? Array.from({ length: silentTo - silentFrom }, (_, i) => heard(day, silentFrom + i)) : [];
      await report(ROOM, t(day, hhmm(min), 15), min >= 0 ? [...kept, heard(day, min)] : []);
    }
  };

  const decide = async (day: string) => {
    const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId } });
    const period = await prisma.period.findUniqueOrThrow({ where: { id: periodId } });
    await app.get(AttendanceEvaluator).evaluatePeriod(school, rulesFor(school.detection), day, period);
    return {
      record: await prisma.attendanceRecord.findFirst({ where: { studentId, date: dbDate(day) } }),
      items: await prisma.attendanceException.findMany({ where: { schoolId, date: dbDate(day) } }),
    };
  };

  beforeAll(async () => {
    app = await startApp();
    owner = await ownerClient(app, prisma, 'sil');
    schoolId = (await owner.post('/api/owner/schools', { name: 'Silent School', plan: 'SMART', admin: { name: 'Admin', email: 'admin@sil.eg', password: 'admin-pass' } }).expect(201)).body.id;
    admin = await login(app, 'admin@sil.eg', 'admin-pass');
    await admin.patch('/api/school', { schoolDays: [0, 1, 2, 3, 4, 5, 6] }).expect(200);
    await owner.patch(`/api/owner/schools/${schoolId}/modules/attendance/features`, { features: { automatic: true } }).expect(200);
    await admin.patch('/api/school', { attendanceMode: 'AUTOMATIC' }).expect(200);

    const grade = (await admin.post('/api/grades', { name: 'Grade 4', order: 4 })).body;
    const teacher = (await admin.post('/api/staff', { name: 'Hana', role: 'TEACHER', email: 'hana@sil.eg', password: 'teacher-pass' })).body;
    classId = (await admin.post('/api/classes', { name: '4-A', gradeId: grade.id })).body.id;
    const room = (await admin.post('/api/rooms', { name: 'Room 204' })).body.id;
    const subject = (await admin.post('/api/subjects', { name: 'Math' })).body.id;
    periodId = (await admin.post('/api/periods', { number: 1, startTime: '10:00', endTime: '10:45' }).expect(201)).body.id;
    await admin.put(`/api/grades/${grade.id}/subjects/${subject}`, {}).expect(200);
    for (const dayOfWeek of [0, 1, 2, 3]) {
      await admin.post('/api/timetable', { classId, dayOfWeek, periodId, roomId: room, subjectId: subject, teacherId: teacher.id }).expect(201);
    }
    for (const [serial, kind] of [[GATE, 'GATE'], [ROOM, 'ROOM']]) {
      const gw = (await owner.post('/api/owner/gateways', { serial }).expect(201)).body;
      await admin.post('/api/devices/gateways/claim', { claimCode: gw.claimCode, name: serial, kind, roomId: kind === 'ROOM' ? room : undefined }).expect(201);
    }
    studentId = (await admin.post('/api/students', { ...(await kid(admin)), code: 'SIL1', firstName: 'Nour', lastName: 'Test', classId, parent: { relation: 'MOTHER', name: 'Mum', email: 'p201219100001@test.eg', phone: '+201219100001', password: 'parent-pass' } }).expect(201)).body.id;
    await admin.post('/api/devices/straps', { mac: MAC, studentId }).expect(201);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('a reader silent for 15 minutes and back before the bell marks nobody', async () => {
    await lesson(sunday, 20, 35);
    const { record, items } = await decide(sunday);
    expect(record).toBeNull();
    expect(items.filter((i) => i.type === 'LEFT_LESSON')).toHaveLength(0);
    expect(items.filter((i) => i.type === 'GATEWAY_OFFLINE')).toEqual([expect.objectContaining({ classId, periodId })]);
  });

  it('readings kept during a silence and sent afterwards still count', async () => {
    await lesson(monday, 20, 35, 36);
    const { record, items } = await decide(monday);
    expect(record?.status).toBe('PRESENT');
    expect(items).toHaveLength(0);
  });

  it('a silence of 4 minutes still decides the lesson', async () => {
    await lesson(tuesday, 20, 24);
    const { record } = await decide(tuesday);
    expect(record?.status).toBe('PRESENT');
  });

  it('tells no parent a child is missing while the reader was mostly silent', async () => {
    const day = wednesday;
    const arrival = [0, 4].map((sec) => ({ mac: MAC, rssi: -50, at: t(day, '09:40', sec).getTime() }));
    await report(GATE, t(day, '09:40', 5), arrival);
    await report(ROOM, t(day, '09:55', 15));
    await report(ROOM, t(day, '10:11', 15));
    const school = await prisma.school.findUniqueOrThrow({ where: { id: schoolId } });
    const told = () => prisma.notification.count({ where: { schoolId, type: 'attendance.lessonAbsent' } });
    await app.get(AttendanceEvaluator).evaluateSchool(school, t(day, '10:12'));
    expect(await told()).toBe(0);
    await report(ROOM, t(day, '10:12', 15), [heard(day, 12)]);
    await app.get(AttendanceEvaluator).evaluateSchool(school, t(day, '10:13'));
    expect(await told()).toBe(0);
  });

  it('a report the database fails halfway through is stored once when it is tried again', async () => {
    const day = thursday;
    const arrival = [0, 4].map((sec) => ({ mac: MAC, rssi: -50, at: t(day, '09:40', sec).getTime() }));
    const from = t(day, '09:00');
    const stored = async () => ({
      readings: await prisma.sighting.count({ where: { schoolId, seenAt: { gte: from } } }),
      arrivals: await prisma.gatePresence.count({ where: { studentId, date: dbDate(day), arrivedAt: { not: null } } }),
      heard: (await prisma.gateway.findUniqueOrThrow({ where: { serial: GATE } })).lastSeenAt!.getTime() >= from.getTime(),
    });
    const told = () => prisma.notification.count({ where: { schoolId, type: 'attendance.arrived' } });
    const before = await told();
    const notify = jest.spyOn(app.get(NotificationsService), 'notify').mockRejectedValueOnce(new Error('the database went away'));
    await expect(report(GATE, t(day, '09:40', 5), arrival)).rejects.toThrow('the database went away');
    notify.mockRestore();
    expect(await stored()).toEqual({ readings: 0, arrivals: 0, heard: false });

    await report(GATE, t(day, '09:40', 5), arrival);
    expect(await stored()).toEqual({ readings: 2, arrivals: 1, heard: true });
    expect(await told()).toBe(before + 1);
  });

  it('a report saved late does not make the reader look silent since', async () => {
    const lastSeen = async () => (await prisma.gateway.findUniqueOrThrow({ where: { serial: GATE } })).lastSeenAt;
    const latest = t(thursday, '11:00');
    await report(GATE, latest);
    await report(GATE, t(thursday, '10:50'));
    expect(await lastSeen()).toEqual(latest);
  });
});
