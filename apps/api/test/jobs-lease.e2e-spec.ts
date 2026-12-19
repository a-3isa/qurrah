import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { ownerClient, startApp } from './helpers';
import { AttendanceJobs } from '../src/attendance/attendance';

// Two API servers on one database: only one of them runs the minute jobs.
describe('Minute jobs: one server at a time (e2e)', () => {
  let a: INestApplication;
  let b: INestApplication | null;
  const prisma = new PrismaClient();
  let schoolId: string;
  let userId: string;

  const pending = async () => {
    await prisma.notification.updateMany({ where: { sentAt: null }, data: { sentAt: new Date() } }); // flush takes the oldest 500; earlier suites may leave some
    const row = await prisma.notification.create({ data: { schoolId, userId, type: 'TEST', title: 'Hello', body: 'Hello' } });
    return async () => !!(await prisma.notification.findUniqueOrThrow({ where: { id: row.id } })).sentAt;
  };

  beforeAll(async () => {
    a = await startApp();
    b = await startApp();
    const owner = await ownerClient(a, prisma, 'lease');
    schoolId = (await owner.post('/api/owner/schools', { name: 'Lease School', plan: 'COMPLETE', admin: { name: 'Admin', email: 'admin@lease.eg', password: 'admin-pass' } }).expect(201)).body.id;
    userId = (await prisma.user.findFirstOrThrow({ where: { email: 'admin@lease.eg' } })).id;
  });

  afterAll(async () => {
    await prisma.jobLease.deleteMany();
    if (a) await a.close().catch(() => {});
    await b?.close();
    await prisma.$disconnect();
  });

  it('runs the jobs on one server only', async () => {
    const sent = await pending();
    await a.get(AttendanceJobs).tick();
    expect(await sent()).toBe(true); // A took the lease and flushed whatever was waiting
    const later = await pending();
    await b!.get(AttendanceJobs).tick();
    expect(await later()).toBe(false); // B is refused
    await a.get(AttendanceJobs).tick();
    expect(await later()).toBe(true);
  });

  it('hands the jobs over as soon as the holder shuts down', async () => {
    const sent = await pending();
    await a.close();
    await b!.get(AttendanceJobs).tick();
    expect(await sent()).toBe(true);
  });

  it('takes over a lease that ran out', async () => {
    const other = await startApp();
    try {
      await prisma.jobLease.upsert({ where: { name: 'minute' }, create: { name: 'minute', holder: 'crashed-server', until: new Date() }, update: {} });
      await prisma.jobLease.update({ where: { name: 'minute' }, data: { holder: 'crashed-server', until: new Date(Date.now() - 60_000) } });
      const sent = await pending();
      await other.get(AttendanceJobs).tick();
      expect(await sent()).toBe(true);
    } finally {
      await other.close();
    }
  });
});
