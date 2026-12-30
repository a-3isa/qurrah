import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { EmailService } from '../src/auth/email';
import { WhatsAppService } from '../src/auth/whatsapp';
import { Client, kid, login, ownerClient, startApp, wideYear } from './helpers';

// A child who leaves the school is switched off, not deleted, and can come back. A parent with no other child at the
// school can't sign in meanwhile. Also what Student Affairs corrects on the student's and the parent's page.
describe('Leaving the school, and corrections (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let owner: Client, admin: Client;
  let schoolId: string;
  const id: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const signIn = (n: number) => http().post('/api/auth/login').send({ login: `p${n}@leave.eg`, password: 'parent-pass' });
  const mother = (n: number, name: string) => ({ relation: 'MOTHER', name, email: `p${n}@leave.eg`, password: 'parent-pass' });
  const student = async (firstName: string, lastName: string, code: string, parent: object) =>
    (await admin.post('/api/students', { ...(await kid(admin)), code, firstName, lastName, classId: id.class, parent }).expect(201)).body.id as string;
  const names = async (q: string) => (await admin.get(`/api/students?${q}`).expect(200)).body.map((s: any) => s.firstName);

  beforeAll(async () => {
    app = await startApp();
    owner = await ownerClient(app, prisma, 'leave');
    schoolId = (await owner.post('/api/owner/schools', { name: 'Leaving School', plan: 'COMPLETE', admin: { name: 'Admin', email: 'admin@leave.eg', password: 'admin-pass' } }).expect(201)).body.id;
    admin = await login(app, 'admin@leave.eg', 'admin-pass');
    await admin.post('/api/school/years', wideYear()).expect(201);
    const grade = (await admin.post('/api/grades', { name: 'Grade 4', order: 4 })).body.id;
    id.class = (await admin.post('/api/classes', { name: '4-A', gradeId: grade })).body.id;
    id.omar = await student('Omar', 'Hassan', 'L1', mother(1, 'Rania'));
    id.salma = await student('Salma', 'Adel', 'L2', mother(2, 'Dina'));
    id.ziad = await student('Ziad', 'Adel', 'L3', mother(2, 'Dina'));
    id.ali = await student('Ali', 'Hassan', 'L4', mother(3, 'Heba'));
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('switches off a child who leaves, and the sign-in of a parent with no other child here', async () => {
    const parent = await login(app, 'p1@leave.eg', 'parent-pass');
    const parentId = (await prisma.user.findUniqueOrThrow({ where: { email: 'p1@leave.eg' } })).id;
    await parent.post('/api/notifications/devices', { token: 'leaving-phone-0123456789', platform: 'android', lang: 'en' }).expect(201);
    await prisma.strap.create({ data: { schoolId, mac: 'DC:0D:30:AA:4A:77', studentId: id.omar } });
    const club = (await admin.post('/api/activities', { name: 'Chess', days: [0], startTime: '14:30', endTime: '15:30', capacity: 1 }).expect(201)).body.id;
    await parent.post(`/api/parent/children/${id.omar}/activities/${club}/join`).expect(201);
    await (await login(app, 'p3@leave.eg', 'parent-pass')).post(`/api/parent/children/${id.ali}/activities/${club}/join`).expect(201); // on the waiting list

    await admin.patch(`/api/students/${id.omar}`, { active: false }).expect(200);

    // Their open sign-in ends, and signing in says why, but only to someone who knows the password.
    await parent.get('/api/parent/children').expect(401);
    expect((await signIn(1).expect(403)).body.message).toBe('No child on this account is at the school now, so the app is closed for you. If this is a mistake, please contact Student Affairs.');
    await http().post('/api/auth/login').send({ login: 'p1@leave.eg', password: 'not-this-one' }).expect(401);
    await http().post('/api/auth/password/forgot').send({ email: 'p1@leave.eg' }).expect(201);
    expect(app.get(EmailService).last('p1@leave.eg')).toBeUndefined();
    expect(await prisma.deviceToken.count({ where: { userId: parentId } })).toBe(0);

    // What others were waiting for is free, and the counts are of those who are here.
    expect((await prisma.strap.findFirstOrThrow({ where: { mac: 'DC:0D:30:AA:4A:77' } })).studentId).toBeNull();
    expect((await prisma.activityEnrolment.findMany({ where: { activityId: club }, orderBy: { joinedAt: 'asc' } })).map((e) => e.status)).toEqual(['WITHDRAWN', 'ENROLLED']);
    expect(await prisma.notification.count({ where: { type: 'activity.promoted', data: { path: ['studentId'], equals: id.ali } } })).toBe(1);
    expect((await admin.get('/api/classes').expect(200)).body[0]._count.students).toBe(3);
    expect((await owner.get('/api/owner/schools').expect(200)).body.find((s: any) => s.id === schoolId).students).toBe(3);

    // The record is still there, among those who have left.
    expect(await names('active=true')).not.toContain('Omar');
    expect(await names('active=false')).toEqual(['Omar']);
    expect(await prisma.auditLog.count({ where: { schoolId, action: 'student.leave' } })).toBe(1);
  });

  it('lets the parent in again when the child comes back', async () => {
    await admin.patch(`/api/students/${id.omar}`, { active: true }).expect(200);
    await signIn(1).expect(201);
    expect(await names('active=true')).toContain('Omar');
  });

  it('keeps the parent signed in for the child who stays, without the one who left', async () => {
    const parent = await login(app, 'p2@leave.eg', 'parent-pass');
    const pages = ['today', 'attendance', 'excuses', 'activities'].map((path) => `/api/parent/children/${id.salma}/${path}`);
    for (const page of pages) await parent.get(page).expect(200);
    await admin.patch(`/api/students/${id.salma}`, { active: false }).expect(200);
    expect((await parent.get('/api/parent/children').expect(200)).body.map((c: any) => c.firstName)).toEqual(['Ziad']);
    for (const page of pages) await parent.get(page).expect(404);

    // The last one leaves: out. Another child is added for them: in again.
    await admin.patch(`/api/students/${id.ziad}`, { active: false }).expect(200);
    await signIn(2).expect(403);
    const { password: _password, ...known } = mother(2, 'Dina');
    id.nour = await student('Nour', 'Adel', 'L5', known);
    await signIn(2).expect(201);
  });

  it('two children of one family leaving at the same moment still close the parent’s sign-in', async () => {
    await admin.patch(`/api/students/${id.salma}`, { active: true }).expect(200);
    await Promise.all([id.salma, id.nour].map((s) => admin.patch(`/api/students/${s}`, { active: false }).expect(200)));
    await signIn(2).expect(403);
  });

  it('closes the sign-in of a parent removed from their only child', async () => {
    await admin.post(`/api/students/${id.ali}/guardians`, { ...mother(4, 'Amr'), relation: 'FATHER' }).expect(201);
    await signIn(4).expect(201);
    const father = (await prisma.user.findUniqueOrThrow({ where: { email: 'p4@leave.eg' } })).id;
    await admin.delete(`/api/students/${id.ali}/guardians/${father}`).expect(200);
    await signIn(4).expect(403);
  });

  it('finds a student or a parent by the child’s full name', async () => {
    expect(await names('active=true&q=Omar%20Hassan')).toEqual(['Omar']);
    expect(await names('active=true&q=hassan%20%20ali')).toEqual(['Ali']);
    expect(await names('active=true&q=Omar%20Adel')).toEqual([]);
    expect((await admin.get('/api/parents?q=Omar%20Hassan').expect(200)).body.map((p: any) => p.name)).toEqual(['Rania']);
  });

  it('saves the edit form of a student whose enrolment date isn’t known', async () => {
    await prisma.student.update({ where: { id: id.ali }, data: { enrolledOn: null } });
    await admin.patch(`/api/students/${id.ali}`, { firstName: 'Aly', enrolledOn: '' }).expect(200);
    await admin.patch(`/api/students/${id.ali}`, { enrolledOn: 'soon' }).expect(400);
    expect(await prisma.student.findUniqueOrThrow({ where: { id: id.ali } })).toEqual(expect.objectContaining({ firstName: 'Aly', enrolledOn: null }));
  });

  it('corrects a parent’s email until they join, and nobody joins with the old one', async () => {
    id.hana = await student('Hana', 'Samir', 'L6', { relation: 'MOTHER', name: 'Mona', email: 'wrong@leave.eg' });
    const parentId = (await prisma.user.findUniqueOrThrow({ where: { email: 'wrong@leave.eg' } })).id;
    const code = (to: string) => app.get(EmailService).last(to)!.text.match(/\b(\d{6})\b/)![1];
    const begin = async (email: string, phone: string) => {
      await http().post('/api/auth/signup').send({ email }).expect(201);
      return (await http().post('/api/auth/signup/phone').send({ email, emailCode: code(email), phone }).expect(201)).body.ticket as string;
    };
    const finish = (ticket: string, phone: string) => http().post('/api/auth/signup/complete').send({ ticket, phoneCode: app.get(WhatsAppService).outbox.get(phone), password: 'joined-pass' });
    const strangers = await begin('wrong@leave.eg', '+201900000071'); // whoever owns the wrong address is half way through

    await admin.patch(`/api/parents/${parentId}`, { email: 'admin@leave.eg' }).expect(409);
    await admin.patch(`/api/parents/${parentId}`, { phone: '+2010' }).expect(400);
    const fixed = (await admin.patch(`/api/parents/${parentId}`, { name: 'Mona Samir', email: ' Right@Leave.eg ', phone: '+201900000072' }).expect(400)).body;
    expect(fixed.message).toBeTruthy(); // spaces aren't an email; the dashboard sends it trimmed
    expect((await admin.patch(`/api/parents/${parentId}`, { name: 'Mona Samir', email: 'Right@Leave.eg', phone: '+201900000072' }).expect(200)).body).toEqual(expect.objectContaining({ name: 'Mona Samir', email: 'right@leave.eg', phone: '+201900000072' }));

    await finish(strangers, '+201900000071').expect(400);
    await finish(await begin('right@leave.eg', '+201900000073'), '+201900000073').expect(201);
    const late = await admin.patch(`/api/parents/${parentId}`, { email: 'other@leave.eg' }).expect(400);
    expect(late.body.message).toBe('This parent has already joined the app, so their details can’t be changed here.');
  });
});
