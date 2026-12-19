import { Logger } from '@nestjs/common';
import { AttendanceJobs } from './attendance';

/** The seven steps of the minute job, recorded in the order they run. */
function make(fail?: string, lease: { claims?: () => Promise<{ count: number }> } = {}) {
  const ran: string[] = [];
  const reports: string[][] = [];
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const step = (name: string, wait = false) => async () => {
    ran.push(name);
    if (wait) await gate;
    if (name === fail) throw new Error(`${name} broke`);
  };
  const jobs = new AttendanceJobs(
    { sendAbsenceNotices: step('absence') } as never,
    { flush: step('flush') } as never,
    { tick: step('evaluator', fail === 'wait') } as never,
    { applyApproved: step('approved'), checkAlerts: step('alerts') } as never,
    { remind: step('trips') } as never,
    { check: step('reminders') } as never,
    { report: async (failed: string[]) => void reports.push(failed) } as never,
    { jobLease: { createMany: async () => ({ count: 0 }), updateMany: lease.claims ?? (async () => ({ count: 1 })), deleteMany: async () => ({ count: 0 }) } } as never, // always holds the lease
  );
  return { jobs, ran, release, reports };
}

describe('AttendanceJobs', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });
  afterAll(() => jest.restoreAllMocks());

  it('runs every step in order', async () => {
    const { jobs, ran } = make();
    await jobs.tick();
    expect(ran).toEqual(['evaluator', 'reminders', 'absence', 'approved', 'alerts', 'trips', 'flush']);
  });

  it('runs the later steps when an earlier one fails', async () => {
    const { jobs, ran } = make('absence');
    await jobs.tick();
    expect(ran).toEqual(['evaluator', 'reminders', 'absence', 'approved', 'alerts', 'trips', 'flush']);
  });

  it('does not start a minute while the previous one is still running', async () => {
    const { jobs, ran, release } = make('wait');
    const first = jobs.tick();
    await new Promise((r) => setImmediate(r)); // the first minute has claimed the lease and started
    await jobs.tick(); // the next minute arrives while the evaluator is still busy
    expect(ran).toEqual(['evaluator']);
    release();
    await first;
    expect(ran).toEqual(['evaluator', 'reminders', 'absence', 'approved', 'alerts', 'trips', 'flush']);
    await jobs.tick();
    expect(ran.filter((s) => s === 'evaluator')).toHaveLength(2);
  });

  it('tells the heartbeat which steps failed, once per minute that ran', async () => {
    const ok = make();
    await ok.jobs.tick();
    expect(ok.reports).toEqual([[]]);
    const broken = make('absence');
    await broken.jobs.tick();
    expect(broken.reports).toEqual([['absence notices']]);
  });

  it('does not report a minute it skipped', async () => {
    const { jobs, reports, release } = make('wait');
    const first = jobs.tick();
    await jobs.tick();
    expect(reports).toEqual([]);
    release();
    await first;
    expect(reports).toEqual([[]]);
  });

  it('stays quiet when another server holds the lease', async () => {
    const { jobs, ran, reports } = make(undefined, { claims: async () => ({ count: 0 }) });
    await jobs.tick();
    expect(ran).toEqual([]);
    expect(reports).toEqual([]);
  });

  it('survives a database error while claiming, reports it, and runs the next minute', async () => {
    let down = true;
    const { jobs, ran, reports } = make(undefined, {
      claims: async () => {
        if (down) throw new Error('database is down');
        return { count: 1 };
      },
    });
    await expect(jobs.tick()).resolves.toBeUndefined(); // a rejection here would crash the process
    expect(ran).toEqual([]);
    expect(reports).toEqual([['job lease']]);
    down = false;
    await jobs.tick();
    expect(ran).toContain('evaluator');
  });

  it('keeps renewing the lease while a long minute is still running', async () => {
    let claims = 0;
    const { jobs, release } = make('wait', {
      claims: async () => {
        claims++;
        return { count: 1 };
      },
    });
    const first = jobs.tick();
    await new Promise((r) => setImmediate(r));
    await jobs.tick(); // skipped, but the lease is renewed so nobody takes it over
    expect(claims).toBe(2);
    release();
    await first;
  });
});
