import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { Client, login, ownerClient, startApp, KID, kid } from './helpers';
import { EmailService } from '../src/auth/email';
import { WhatsAppService } from '../src/auth/whatsapp';

// The school registers a parent's email. The parent signs up in the app:
// a code to that email, then their mobile with a code by WhatsApp, then a
// password. The checked mobile is saved and the school is told if it changed.
describe('Parents sign up in the app (e2e)', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();
  let admin: Client;
  let studentId: string;
  const http = () => request(app.getHttpServer());
  const emailCode = (to: string) => app.get(EmailService).last(to)?.text.match(/\b(\d{6})\b/)?.[1];
  const whatsappCode = (to: string) => app.get(WhatsAppService).outbox.get(to);
  const guardian = async () => (await admin.get(`/api/students/${studentId}`)).body.guardians.find((g: any) => g.relation === 'MOTHER').user;

  beforeAll(async () => {
    app = await startApp();
    const owner = await ownerClient(app, prisma, 'signup');
    await owner.post('/api/owner/schools', { name: 'Signup School', plan: 'ESSENTIALS', admin: { name: 'A', email: 'admin@signup.eg', password: 'admin-pass' } }).expect(201);
    admin = await login(app, 'admin@signup.eg', 'admin-pass');
    studentId = (await admin.post('/api/students', { ...(await kid(admin)), code: 'S1', firstName: 'Mona', lastName: 'Ali', parent: { relation: 'GUARDIAN', name: 'Guardian', email: `g-S1@su.test.eg` } }).expect(201)).body.id;
    // Another account has this mobile.
    const other = (await admin.post('/api/students', { ...(await kid(admin)), code: 'S2', firstName: 'Ziad', lastName: 'Omar', parent: { relation: 'GUARDIAN', name: 'Guardian', email: `g-S2@su.test.eg` } }).expect(201)).body.id;
    await admin.post(`/api/students/${other}/guardians`, { relation: 'MOTHER', name: 'Dina', email: 'dina@x.eg', phone: '+201600000777' }).expect(201);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('registers a parent by email; the mobile is optional', async () => {
    await admin.post(`/api/students/${studentId}/guardians`, { relation: 'MOTHER', name: 'Heba', phone: '+201600000001' }).expect(400);
    await admin.post(`/api/students/${studentId}/guardians`, { relation: 'MOTHER', name: 'Heba', email: 'heba@x.eg', phone: '01600000001' }).expect(400);
    await admin.post(`/api/students/${studentId}/guardians`, { relation: 'MOTHER', name: 'Heba', email: 'Heba@X.eg', phone: '+201600000001' }).expect(201);
    expect(await guardian()).toEqual(expect.objectContaining({ email: 'heba@x.eg', phone: '+201600000001', phoneVerifiedAt: null, emailVerifiedAt: null }));
  });

  it('answers the same for an email the school didn’t register, and sends nothing', async () => {
    const res = await http().post('/api/auth/signup').send({ email: 'stranger@x.eg' }).expect(201);
    expect(res.body.sent).toBe(true);
    expect(app.get(EmailService).last('stranger@x.eg')).toBeUndefined();
    await http().post('/api/auth/password/forgot').send({ email: 'heba@x.eg' }).expect(201); // not signed up yet: nothing
    expect(app.get(EmailService).last('heba@x.eg')).toBeUndefined();
  });

  it('signs a parent up: email code, then a WhatsApp code to their mobile, then a password', async () => {
    await http().post('/api/auth/signup').send({ email: 'heba@x.eg' }).expect(201);
    const code = emailCode('heba@x.eg')!;
    const wrong = code === '000000' ? '111111' : '000000';
    await http().post('/api/auth/signup/phone').send({ email: 'heba@x.eg', emailCode: wrong, phone: '+201600000099' }).expect(400);
    await http().post('/api/auth/signup/phone').send({ email: 'heba@x.eg', emailCode: code, phone: '01600000099' }).expect(400);
    const step2 = await http().post('/api/auth/signup/phone').send({ email: 'heba@x.eg', emailCode: code, phone: '+201600000099' }).expect(201);
    await http().get('/api/auth/me').set('Authorization', `Bearer ${step2.body.ticket}`).expect(401); // a ticket isn't a sign-in
    // Wrong number typed: send the WhatsApp code again to the right one.
    const step2b = await http().post('/api/auth/signup/resend').send({ ticket: step2.body.ticket, phone: '+201600000099' }).expect(201);
    const ticket = step2b.body.ticket;
    await http().post('/api/auth/signup/resend').send({ ticket: 'forged', phone: '+201600000099' }).expect(401);

    const phoneCode = whatsappCode('+201600000099')!;
    expect(phoneCode).toMatch(/^\d{6}$/);
    await http().post('/api/auth/signup/complete').send({ ticket, phoneCode: phoneCode === '000000' ? '111111' : '000000', password: 'heba-pass-1' }).expect(400);
    const done = await http().post('/api/auth/signup/complete').send({ ticket, phoneCode, password: 'heba-pass-1' }).expect(201);
    expect(done.body.user.role).toBe('PARENT');
    await http().post('/api/auth/signup/complete').send({ ticket, phoneCode, password: 'heba-pass-2' }).expect(400); // once only

    // The checked mobile replaced the school's, and the school was told.
    expect(await guardian()).toEqual(expect.objectContaining({ phone: '+201600000099', phoneVerifiedAt: expect.any(String), emailVerifiedAt: expect.any(String) }));
    const notes = (await admin.get('/api/notifications').expect(200)).body;
    expect(notes[0]).toEqual(expect.objectContaining({ type: 'parent.phoneChanged', title: 'Heba updated their mobile number' }));
    expect(notes[0].body).toContain('+201600000001');

    const parent = await login(app, 'heba@x.eg', 'heba-pass-1');
    expect((await parent.get('/api/parent/children').expect(200)).body.map((c: any) => c.firstName)).toEqual(['Mona']);
    // The app shows the school's name and crest; a parent may read it (no crest uploaded yet).
    expect((await parent.get('/api/auth/me').expect(200)).body).toEqual(expect.objectContaining({ schoolName: expect.any(String), schoolLogo: false }));
    await parent.get('/api/school/logo').expect(404);
  });

  it('keeps the first deadline however many times a ticket is resent', async () => {
    await admin.post('/api/students', { ...(await kid(admin)), code: 'S9', firstName: 'Omar', lastName: 'Resend', parent: { relation: 'GUARDIAN', name: 'Resender', email: 'resend@x.eg' } }).expect(201);
    await http().post('/api/auth/signup').send({ email: 'resend@x.eg' }).expect(201);
    const first = await http().post('/api/auth/signup/phone').send({ email: 'resend@x.eg', emailCode: emailCode('resend@x.eg')!, phone: '+201600001000' }).expect(201);
    const exp = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).exp as number;
    const next = await http().post('/api/auth/signup/resend').send({ ticket: first.body.ticket, phone: '+201600001001' }).expect(201);
    expect(Math.abs(exp(next.body.ticket) - exp(first.body.ticket))).toBeLessThanOrEqual(2);
    // A resend never lives past half an hour from when step 2 began, whatever the ticket it came from says.
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'resend@x.eg' } });
    const started = Math.floor(Date.now() / 1000) - 25 * 60;
    const old = await app.get(JwtService).signAsync({ sub: user.id, phone: '+201600001000', started }, { secret: 'test-secret:signup-ticket', expiresIn: '1h' });
    const renewed = await http().post('/api/auth/signup/resend').send({ ticket: old, phone: '+201600001002' }).expect(201);
    expect(Math.abs(exp(renewed.body.ticket) - (started + 30 * 60))).toBeLessThanOrEqual(2);
    const late = await app.get(JwtService).signAsync({ sub: user.id, phone: '+201600001000', started: started - 10 * 60 }, { secret: 'test-secret:signup-ticket', expiresIn: '1h' });
    await http().post('/api/auth/signup/resend').send({ ticket: late, phone: '+201600001003' }).expect(401);
  });

  it('stops texting new numbers after five resends, even with the same ticket sent again', async () => {
    await admin.post('/api/students', { ...(await kid(admin)), code: 'S10', firstName: 'Laila', lastName: 'Resend', parent: { relation: 'GUARDIAN', name: 'Repeater', email: 'repeat@x.eg' } }).expect(201);
    await http().post('/api/auth/signup').send({ email: 'repeat@x.eg' }).expect(201);
    const first = await http().post('/api/auth/signup/phone').send({ email: 'repeat@x.eg', emailCode: emailCode('repeat@x.eg')!, phone: '+201600002000' }).expect(201);
    for (let i = 1; i <= 5; i++) await http().post('/api/auth/signup/resend').send({ ticket: first.body.ticket, phone: `+20160000200${i}` }).expect(201);
    const sixth = await http().post('/api/auth/signup/resend').send({ ticket: first.body.ticket, phone: '+201600002006' }).expect(429);
    expect(sixth.body.message).toBe('Too many codes. Try again in an hour.');
  });

  it('lets a mobile be on several accounts: two parents, and a teacher who is also a parent', async () => {
    await admin.post('/api/staff', { name: 'Teacher and mother', role: 'TEACHER', email: 'teacher@su.eg', phone: '+201600000777', password: 'teacher-pass' }).expect(201);
    await admin.post('/api/students', { ...(await kid(admin)), code: 'S4', firstName: 'Nour', lastName: 'Ali', parent: { relation: 'MOTHER', name: 'Shared', email: 'shared@x.eg', phone: '+201600000777' } }).expect(201);
    await http().post('/api/auth/signup').send({ email: 'shared@x.eg' }).expect(201);
    const { ticket } = (await http().post('/api/auth/signup/phone').send({ email: 'shared@x.eg', emailCode: emailCode('shared@x.eg'), phone: '+201600000777' }).expect(201)).body;
    await http().post('/api/auth/signup/complete').send({ ticket, phoneCode: whatsappCode('+201600000777'), password: 'shared-pass-1' }).expect(201);
    // Only the account that proved the number counts as checked.
    const accounts = await prisma.user.findMany({ where: { phone: '+201600000777' }, select: { email: true, phoneVerifiedAt: true }, orderBy: { email: 'asc' } });
    expect(accounts.map((a) => [a.email, !!a.phoneVerifiedAt])).toEqual([['dina@x.eg', false], ['shared@x.eg', true], ['teacher@su.eg', false]]);
  });

  /** A mobile that has had its five codes this hour, so the next one is refused. */
  const busyMobile = async (phone: string) => {
    await prisma.verificationCode.createMany({ data: Array.from({ length: 5 }, () => ({ target: phone, purpose: 'PHONE' as const, codeHash: 'none', expiresAt: new Date() })) });
    return phone;
  };

  it('keeps the emailed code when the mobile can’t be texted', async () => {
    await admin.post(`/api/students/${studentId}/guardians`, { relation: 'FATHER', name: 'Amr', email: 'amr@x.eg' }).expect(201);
    await http().post('/api/auth/signup').send({ email: 'amr@x.eg' }).expect(201);
    await http().post('/api/auth/signup/phone').send({ email: 'amr@x.eg', emailCode: emailCode('amr@x.eg'), phone: await busyMobile('+201600000770') }).expect(429);
    // The refusal didn’t use up the emailed code: the same code works with another number, once.
    const code = emailCode('amr@x.eg');
    const ok = await http().post('/api/auth/signup/phone').send({ email: 'amr@x.eg', emailCode: code, phone: '+201600000778' }).expect(201);
    expect(ok.body.ticket).toBeDefined();
    await http().post('/api/auth/signup/phone').send({ email: 'amr@x.eg', emailCode: code, phone: '+201600000778' }).expect(400);
  });

  it('a code can’t be used to try number after number', async () => {
    await admin.post('/api/students', { ...(await kid(admin)), code: 'S3', firstName: 'Karim', lastName: 'Said', parent: { relation: 'MOTHER', name: 'Zeina', email: 'zeina@x.eg' } }).expect(201);
    await http().post('/api/auth/signup').send({ email: 'zeina@x.eg' }).expect(201);
    const code = emailCode('zeina@x.eg');
    const busy = await busyMobile('+201600000771');
    for (let i = 0; i < 5; i++) await http().post('/api/auth/signup/phone').send({ email: 'zeina@x.eg', emailCode: code, phone: busy }).expect(429);
    await http().post('/api/auth/signup/phone').send({ email: 'zeina@x.eg', emailCode: code, phone: '+201600000779' }).expect(400);
  });

  it('signs in with email only, not the mobile number', async () => {
    await http().post('/api/auth/login').send({ login: '+201600000099', password: 'heba-pass-1' }).expect(401);
    await http().post('/api/auth/login').send({ login: 'HEBA@x.eg', password: 'heba-pass-1' }).expect(201);
  });

  it('tells a parent who already signed up to sign in instead', async () => {
    await http().post('/api/auth/signup').send({ email: 'heba@x.eg' }).expect(201);
    expect(app.get(EmailService).last('heba@x.eg')!.subject).toContain('you already have an account');
  });

  it('lets a parent change their mobile with a WhatsApp code, and tells the school', async () => {
    const parent = await login(app, 'heba@x.eg', 'heba-pass-1');
    await parent.post('/api/auth/phone', { phone: '+201600000123' }).expect(201);
    const code = whatsappCode('+201600000123')!;
    await parent.post('/api/auth/phone/verify', { phone: '+201600000123', code: code === '000000' ? '111111' : '000000' }).expect(400); // not 401: the app would sign them out
    const res = await parent.post('/api/auth/phone/verify', { phone: '+201600000123', code }).expect(201);
    expect(res.body.phone).toBe('+201600000123');
    expect((await guardian()).phone).toBe('+201600000123');
    const notes = (await admin.get('/api/notifications').expect(200)).body;
    expect(notes[0].body).toContain('+201600000123');
    await admin.post('/api/auth/phone', { phone: '+201600000124' }).expect(403); // parents only
  });

  it('stops texting new numbers after five changes asked for by one parent', async () => {
    await admin.post('/api/students', { ...(await kid(admin)), code: 'S11', firstName: 'Taha', lastName: 'Change', parent: { relation: 'GUARDIAN', name: 'Changer', email: 'changer@x.eg', password: 'parent-pass' } }).expect(201);
    const parent = await login(app, 'changer@x.eg', 'parent-pass');
    for (let i = 1; i <= 5; i++) await parent.post('/api/auth/phone', { phone: `+20160000300${i}` }).expect(201);
    const sixth = await parent.post('/api/auth/phone', { phone: '+201600003006' }).expect(429);
    expect(sixth.body.message).toBe('Too many codes. Try again in an hour.');
    expect(whatsappCode('+201600003006')).toBeUndefined();
  });

  it('resets a forgotten password with an emailed code', async () => {
    await http().post('/api/auth/password/forgot').send({ email: 'heba@x.eg' }).expect(201);
    const code = emailCode('heba@x.eg')!;
    await http().post('/api/auth/password/reset').send({ email: 'heba@x.eg', code, password: 'heba-new-pass' }).expect(201);
    await http().post('/api/auth/login').send({ login: 'heba@x.eg', password: 'heba-pass-1' }).expect(401);
    await login(app, 'heba@x.eg', 'heba-new-pass');
  });

  it('counts every guess, even when many arrive at once', async () => {
    await http().post('/api/auth/password/forgot').send({ email: 'admin@signup.eg' }).expect(201);
    const code = emailCode('admin@signup.eg')!;
    const guesses = Array.from({ length: 20 }, (_, i) => String((Number(code) + 1 + i) % 1_000_000).padStart(6, '0'));
    const results = await Promise.all(guesses.map((g) => http().post('/api/auth/password/reset').send({ email: 'admin@signup.eg', code: g, password: 'whatever-1' })));
    expect(results.every((r) => r.status === 400)).toBe(true);
    // The right code after the tries ran out: the answer says that might be why, and is the same
    // as for an unknown email, so it doesn't tell anyone whether an account exists.
    const spent = await http().post('/api/auth/password/reset').send({ email: 'admin@signup.eg', code, password: 'whatever-1' }).expect(400);
    expect(spent.body.message).toBe('That code is wrong, has expired or was tried too many times. Ask for a new one.');
    const unknown = await http().post('/api/auth/password/reset').send({ email: 'nobody@signup.eg', code: '123456', password: 'whatever-1' }).expect(400);
    expect(unknown.body.message).toBe(spent.body.message);
  });

  it('limits how many codes one email can ask for', async () => {
    for (let i = 0; i < 4; i++) await http().post('/api/auth/password/forgot').send({ email: 'admin@signup.eg' }).expect(201);
    await http().post('/api/auth/password/forgot').send({ email: 'admin@signup.eg' }).expect(429);
    await http().post('/api/auth/signup').send({ email: 'not-an-email' }).expect(400);
  });

  it('forgets codes older than an hour', async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 3600_000);
    await prisma.verificationCode.create({ data: { target: 'stale@x.eg', purpose: 'SIGNUP', codeHash: 'none', createdAt: twoHoursAgo, expiresAt: twoHoursAgo } });
    await http().post('/api/auth/signup').send({ email: 'fresh-prune@x.eg' }).expect(201);
    expect(await prisma.verificationCode.count({ where: { target: 'stale@x.eg' } })).toBe(0);
    expect(await prisma.verificationCode.count({ where: { target: 'fresh-prune@x.eg' } })).toBe(1);
  });
});
