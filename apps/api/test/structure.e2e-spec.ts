import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Client, kid, login, ownerClient, PNG, startApp } from './helpers';

// How an Egyptian school is organised: stages and grades, class details, and
// the school year with its terms, mid-year break and holidays.
describe('Egyptian school structure (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let admin: Client, worker: Client, owner: Client;
  let yearId: string;

  beforeAll(async () => {
    app = await startApp();
    owner = await ownerClient(app, prisma, 'eg');
    await owner.post('/api/owner/schools', { name: 'Egypt School', plan: 'ESSENTIALS', admin: { name: 'Admin', email: 'admin@eg.eg', password: 'admin-pass' } }).expect(201);
    admin = await login(app, 'admin@eg.eg', 'admin-pass');
    // Sunday to Thursday, as most Egyptian schools.
    await admin.patch('/api/school', { schoolDays: [0, 1, 2, 3, 4] }).expect(200);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('sets up the Egyptian grades for the stages the school has', async () => {
    const grades = (await admin.post('/api/grades/egypt', { stages: ['PRIMARY', 'SECONDARY'] }).expect(201)).body;
    expect(grades.map((g: any) => g.name)).toEqual(['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'Secondary 1', 'Secondary 2', 'Secondary 3']);
    expect(grades[3]).toEqual(expect.objectContaining({ stage: 'PRIMARY', nameAr: 'الصف الرابع الابتدائي' }));
    // Again, with KG added: only the missing ones are created.
    const again = (await admin.post('/api/grades/egypt', { stages: ['KG', 'PRIMARY'] }).expect(201)).body;
    expect(again).toHaveLength(11);
    expect(again[0]).toEqual(expect.objectContaining({ name: 'KG 1', stage: 'KG', nameAr: 'الروضة الأولى' }));
    await admin.post('/api/grades/egypt', { stages: ['UNI'] }).expect(400);
  });

  it('keeps a class’s section, system, boys or girls, stream and capacity', async () => {
    const grades = (await admin.get('/api/grades').expect(200)).body;
    const p4 = grades.find((g: any) => g.name === 'Primary 4').id;
    const s2 = grades.find((g: any) => g.name === 'Secondary 2').id;
    const cls = (await admin.post('/api/classes', { name: '4/1', gradeId: p4, section: '1', system: 'NATIONAL_LANGUAGES', capacity: 30 }).expect(201)).body;
    expect(cls).toEqual(expect.objectContaining({ section: '1', system: 'NATIONAL_LANGUAGES', gender: 'MIXED', capacity: 30, stream: null }));
    // Only secondary classes have a stream.
    expect((await admin.post('/api/classes', { name: '4/2', gradeId: p4, stream: 'SCIENCE' }).expect(400)).body.message).toContain('Only secondary');
    const sci = (await admin.post('/api/classes', { name: 'Sec 2/1', gradeId: s2, gender: 'GIRLS', stream: 'SCIENCE' }).expect(201)).body;
    expect(sci).toEqual(expect.objectContaining({ gender: 'GIRLS', stream: 'SCIENCE' }));
    await admin.patch(`/api/classes/${cls.id}`, { stream: 'LITERARY' }).expect(400);
    const edited = (await admin.patch(`/api/classes/${cls.id}`, { capacity: 32, system: null, homeroomTeacherId: '' }).expect(200)).body;
    expect(edited).toEqual(expect.objectContaining({ capacity: 32, system: null, homeroomTeacherId: null, name: '4/1' }));
    await admin.post('/api/classes', { name: 'X', gradeId: p4, capacity: 0 }).expect(400);
    const list = (await admin.get('/api/classes').expect(200)).body;
    expect(list[0].grade.stage).toBe('PRIMARY');
  });

  it('knows the school year: terms, the mid-year break and holidays', async () => {
    const year = { name: '2026/2027', startsOn: '2026-09-13', endsOn: '2027-06-30', term2StartsOn: '2027-02-07', breakFrom: '2027-01-24', breakTo: '2027-02-04' };
    await admin.post('/api/school/years', { ...year, endsOn: '2026-09-01' }).expect(400);
    await admin.post('/api/school/years', { ...year, breakTo: undefined }).expect(400);
    await admin.post('/api/school/years', { ...year, breakFrom: '2026-08-01' }).expect(400);
    await admin.post('/api/school/years', { ...year, name: '2026-27' }).expect(400);
    yearId = (await admin.post('/api/school/years', year).expect(201)).body.id;
    expect((await admin.post('/api/school/years', { name: '2027/2028', startsOn: '2027-06-01', endsOn: '2028-06-30' }).expect(400)).body.message).toContain('2026/2027');

    const day = async (date: string) => (await admin.get(`/api/school/day?date=${date}`).expect(200)).body;
    expect(await day('2026-10-04')).toEqual(expect.objectContaining({ open: true, term: 1, year: '2026/2027' })); // a Sunday
    expect(await day('2026-10-09')).toEqual(expect.objectContaining({ open: false, reason: 'WEEKEND' })); // a Friday
    expect(await day('2026-09-10')).toEqual(expect.objectContaining({ open: false, reason: 'OUTSIDE_YEAR' }));
    expect(await day('2027-01-26')).toEqual(expect.objectContaining({ open: false, reason: 'BREAK' }));
    expect(await day('2027-02-08')).toEqual(expect.objectContaining({ open: true, term: 2 }));

    // Egypt's fixed public holidays that fall on a school day of this year.
    const added = (await admin.post('/api/school/holidays/egypt', { yearId, lang: 'en' }).expect(201)).body;
    expect(added.map((h: any) => `${h.fromDate.slice(0, 10)} ${h.name}`)).toEqual([
      '2026-10-06 Armed Forces Day', '2027-01-07 Coptic Christmas', '2027-04-25 Sinai Liberation Day', '2027-06-30 June 30 Revolution',
    ]); // 25 January 2027 falls in the mid-year break, and 1 May 2027 is a Saturday.
    expect((await admin.post('/api/school/holidays/egypt', { yearId, lang: 'en' }).expect(201)).body).toEqual([]); // not twice
    expect(await day('2026-10-06')).toEqual(expect.objectContaining({ open: false, reason: 'HOLIDAY', name: 'Armed Forces Day' }));
    // Eid moves with the moon: the school adds it.
    await admin.post('/api/school/holidays', { name: 'Eid al-Fitr', fromDate: '2027-03-09', toDate: '2027-03-11' }).expect(201);
    await admin.post('/api/school/holidays', { name: 'Bad', fromDate: '2027-03-11', toDate: '2027-03-09' }).expect(400);
    expect(await day('2027-03-10')).toEqual(expect.objectContaining({ open: false, name: 'Eid al-Fitr' }));
    expect((await admin.get('/api/school/holidays').expect(200)).body).toHaveLength(5);
  });

  it('keeps the school’s crest', async () => {
    await admin.post('/api/staff', { name: 'Hoda', role: 'SOCIAL_WORKER', email: 'hoda@eg.eg', password: 'worker-pass-1' }).expect(201);
    worker = await login(app, 'hoda@eg.eg', 'worker-pass-1');
    expect((await admin.get('/api/auth/me').expect(200)).body.schoolLogo).toBe(false);
    await admin.get('/api/school/logo').expect(404);
    await admin.upload('/api/school/logo', {}, Buffer.from('<svg onload="alert(1)"/>'), 'crest.svg', 'put').expect(400);
    await worker.upload('/api/school/logo', {}, PNG, 'crest.png', 'put').expect(403);
    await admin.upload('/api/school/logo', {}, PNG, 'crest.png', 'put').expect(200);
    expect((await admin.get('/api/auth/me').expect(200)).body.schoolLogo).toBe(true);
    const crest = await worker.get('/api/school/logo').expect(200);
    expect(crest.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(crest.body, PNG)).toBe(0);
  });

  it('never sends the crest’s bytes with the school’s details', async () => {
    const school = (await admin.get('/api/school').expect(200)).body;
    expect(school).not.toHaveProperty('logo');
    expect(school.logoMime).toBe('image/png');
    const rows = (await owner.get('/api/owner/schools').expect(200)).body;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).not.toHaveProperty('logo');
    const created = await owner.post('/api/owner/schools', { name: 'No Crest', plan: 'ESSENTIALS', admin: { name: 'A', email: 'nocrest@eg.eg', password: 'admin-pass' } }).expect(201);
    expect(created.body).not.toHaveProperty('logo');
  });

  it('addresses staff by their title', async () => {
    const staff = (await admin.get('/api/staff').expect(200)).body;
    const hoda = staff.find((u: any) => u.email === 'hoda@eg.eg');
    expect(hoda.honorific).toBeNull();
    await admin.patch(`/api/staff/${hoda.id}`, { honorific: 'SIR' }).expect(400);
    expect((await admin.patch(`/api/staff/${hoda.id}`, { honorific: 'MRS' }).expect(200)).body.honorific).toBe('MRS');
    expect((await worker.get('/api/auth/me').expect(200)).body.honorific).toBe('MRS');
    // Leaving it out keeps it; null clears it.
    expect((await admin.patch(`/api/staff/${hoda.id}`, { name: 'Hoda Samir' }).expect(200)).body.honorific).toBe('MRS');
    expect((await admin.patch(`/api/staff/${hoda.id}`, { honorific: null }).expect(200)).body.honorific).toBeNull();
    const teacher = (await admin.post('/api/staff', { name: 'Karim Adel', honorific: 'MR', role: 'TEACHER', email: 'karim@eg.eg', password: 'teacher-pass-1' }).expect(201)).body;
    expect(teacher.honorific).toBe('MR');
  });

  it('has a social worker who follows up absences', async () => {
    await worker.get('/api/students').expect(200);
    await worker.get('/api/attendance/exceptions').expect(200);
    await worker.post('/api/grades/egypt', { stages: ['KG'] }).expect(403);
    const grade = (await admin.get('/api/grades')).body[0].id;
    const cls = (await admin.post('/api/classes', { name: 'KG1/1', gradeId: grade }).expect(201)).body;
    await admin.post('/api/students', { ...(await kid(admin)), code: 'K1', firstName: 'Nour', lastName: 'Ali', classId: cls.id, parent: { relation: 'MOTHER', name: 'Mona', email: 'mona@eg.eg' } }).expect(201);
  });

  it('changes a school year, and clears a date that is left out', async () => {
    const saved = (await admin.get('/api/school/years').expect(200)).body.find((y: any) => y.id === yearId);
    const body = { name: '2026/2027', startsOn: '2026-09-20', endsOn: '2027-06-17', breakFrom: '2027-01-30', breakTo: '2027-02-11' };
    const changed = (await admin.patch(`/api/school/years/${yearId}`, body).expect(200)).body;
    expect(changed).toMatchObject({ id: yearId, startsOn: '2026-09-20T00:00:00.000Z', endsOn: '2027-06-17T00:00:00.000Z', term2StartsOn: null, breakTo: '2027-02-11T00:00:00.000Z' });
    await admin.patch(`/api/school/years/${yearId}`, { ...body, endsOn: '2026-09-01' }).expect(400);
    await worker.patch(`/api/school/years/${yearId}`, body).expect(403);
    const day = (d: string) => d.slice(0, 10);
    await admin.patch(`/api/school/years/${yearId}`, { name: saved.name, startsOn: day(saved.startsOn), endsOn: day(saved.endsOn), term2StartsOn: day(saved.term2StartsOn), breakFrom: day(saved.breakFrom), breakTo: day(saved.breakTo) }).expect(200);
  });

  it('moves the whole day at once, as for Ramadan, and refuses times that overlap', async () => {
    const made = [];
    for (const [number, startTime, endTime] of [[21, '08:00', '08:45'], [22, '08:45', '09:30'], [23, '09:50', '10:35']] as const) made.push((await admin.post('/api/periods', { number, startTime, endTime }).expect(201)).body);
    const [a, b, c] = made.map((p) => p.id);
    const times = async () => (await admin.get('/api/periods').expect(200)).body.filter((p: any) => [a, b, c].includes(p.id)).map((p: any) => `${p.startTime}-${p.endTime}`);
    // Each new time overlaps the old time of the next period, so one by one this would be refused.
    await admin.put('/api/periods', { periods: [{ id: a, startTime: '08:30', endTime: '09:05' }, { id: b, startTime: '09:05', endTime: '09:40' }, { id: c, startTime: '09:55', endTime: '10:30' }] }).expect(200);
    expect(await times()).toEqual(['08:30-09:05', '09:05-09:40', '09:55-10:30']);

    const refused = async (periods: object[], message: string) => expect((await admin.put('/api/periods', { periods }).expect(400)).body.message).toBe(message);
    await refused([{ id: a, startTime: '08:00', endTime: '08:30' }, { id: b, startTime: '09:20', endTime: '10:00' }], 'Period 23 overlaps period 22 (09:20–10:00).');
    await refused([{ id: a, startTime: '08:30', endTime: '08:30' }], 'A period must end after it starts.');
    await admin.put('/api/periods', { periods: [{ id: a, startTime: '8.30', endTime: '09:00' }] }).expect(400);
    await admin.put('/api/periods', { periods: [{ id: 'another-schools', startTime: '06:00', endTime: '06:30' }] }).expect(404);
    await worker.put('/api/periods', { periods: [{ id: a, startTime: '08:00', endTime: '08:30' }] }).expect(403);
    expect(await times()).toEqual(['08:30-09:05', '09:05-09:40', '09:55-10:30']);
    for (const id of [a, b, c]) await admin.delete(`/api/periods/${id}`).expect(200);
  });

  it('refuses to delete a class, a period or a school year that has records, and deletes empty ones', async () => {
    const schoolId = (await prisma.school.findFirstOrThrow({ where: { name: 'Egypt School' } })).id;
    const date = new Date('2090-10-01T00:00:00Z');
    const gradeId = (await admin.get('/api/grades').expect(200)).body[0].id;
    const cls = async (name: string) => (await admin.post('/api/classes', { name, gradeId }).expect(201)).body.id as string;
    const year = async (from: number) => (await admin.post('/api/school/years', { name: `${from}/${from + 1}`, startsOn: `${from}-09-10`, endsOn: `${from + 1}-06-20` }).expect(201)).body.id as string;
    const period = async (number: number, startTime: string, endTime: string) => (await admin.post('/api/periods', { number, startTime, endTime }).expect(201)).body.id as string;
    const [attended, marked, carded, emptyClass] = [await cls('D-1'), await cls('D-2'), await cls('D-3'), await cls('D-4')];
    const [markedYear, cardedYear, emptyYear] = [await year(2090), await year(2092), await year(2094)];
    const [clubYear, pastClubYear] = [await year(2096), await year(2098)];
    const [usedPeriod, emptyPeriod] = [await period(11, '20:00', '20:20'), await period(12, '20:20', '20:40')];
    const studentId = (await admin.post('/api/students', { ...(await kid(admin)), code: 'D1', firstName: 'Adam', lastName: 'Ali', classId: attended, parent: { relation: 'MOTHER', name: 'Hala', email: 'hala@eg.eg' } }).expect(201)).body.id;
    const subjectId = (await admin.post('/api/subjects', { name: 'Deleting' }).expect(201)).body.id;
    await prisma.attendanceRecord.create({ data: { schoolId, studentId, classId: attended, periodId: usedPeriod, date, status: 'PRESENT', source: 'MANUAL' } });
    await prisma.assessment.create({ data: { schoolId, yearId: markedYear, term: 1, classId: marked, subjectId, kind: 'QUIZ', title: 'Quiz', date, maxScore: 10 } });
    await prisma.reportCard.create({ data: { schoolId, studentId, yearId: cardedYear, term: 1, classId: carded } });
    const club = (yearId: string, more: object = {}) => prisma.activity.create({ data: { schoolId, yearId, name: 'Chess', days: [1], startTime: '15:00', endTime: '16:00', capacity: 10, ...more } });
    await club(clubYear);
    await club(pastClubYear, { archivedAt: date, enrolments: { create: { studentId, status: 'WITHDRAWN' } } });
    await club(emptyYear, { archivedAt: date }); // added by mistake: nobody joined, and a club can only be archived

    const refused = async (url: string, message: string) => expect((await admin.delete(url).expect(400)).body.message).toBe(message);
    for (const id of [attended, marked, carded]) await refused(`/api/classes/${id}`, 'This class has attendance or marks, so it can’t be deleted.');
    await refused(`/api/periods/${usedPeriod}`, 'This period has attendance, so it can’t be deleted.');
    for (const id of [markedYear, cardedYear, clubYear, pastClubYear]) await refused(`/api/school/years/${id}`, 'This school year has marks, report cards or clubs, so it can’t be deleted.');
    expect(await prisma.activity.count({ where: { yearId: { in: [clubYear, pastClubYear] } } })).toBe(2);
    expect(await prisma.attendanceRecord.count({ where: { studentId } })).toBe(1);

    // Nothing recorded yet, but a student or a lesson would be lost with them.
    await prisma.student.update({ where: { id: studentId }, data: { classId: emptyClass } });
    const inUse = 'This class has students or lessons in the timetable, so it can’t be deleted.';
    await refused(`/api/classes/${emptyClass}`, inUse);
    await prisma.student.update({ where: { id: studentId }, data: { classId: attended } });
    const roomId = (await admin.post('/api/rooms', { name: 'Deleting room' }).expect(201)).body.id;
    const lesson = await prisma.timetableEntry.create({ data: { schoolId, classId: emptyClass, periodId: emptyPeriod, dayOfWeek: 0, roomId, subjectId } });
    await refused(`/api/classes/${emptyClass}`, inUse);
    await refused(`/api/periods/${emptyPeriod}`, 'This period has lessons in the timetable, so it can’t be deleted.');
    await prisma.timetableEntry.delete({ where: { id: lesson.id } });

    await admin.delete(`/api/classes/${emptyClass}`).expect(200);
    await admin.delete(`/api/periods/${emptyPeriod}`).expect(200);
    await admin.delete(`/api/school/years/${emptyYear}`).expect(200);
  });
});
