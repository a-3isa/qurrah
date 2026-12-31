import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { en } from '@/lib/strings';
import MyClassNowPage from '@/app/(app)/class/page';

const DATE = '2030-03-05';
let now: { classId: string; periodId: string } | null;
let fail: boolean;
let saved: Record<string, string>;
let saving: Promise<void> | undefined;
const CLASS: Record<string, string> = { c1: '4-A', c2: '4-B' };
const roster = (classId: string) => ({
  mode: 'MANUAL', lessonState: 'now', gatewayWorking: false, canEdit: true, schoolDay: true, readOnlyReason: null,
  class: { name: CLASS[classId] }, lesson: { subject: 'Math', room: { name: 'Room 1' } }, period: { id: 'p1', number: 1, startTime: '08:00', endTime: '08:45' },
  students: ['Ali', 'Layla'].map((name) => ({ id: `${classId}-${name}`, name, status: saved[`${classId}-${name}`] ?? null, source: null, markedBy: null, excuse: null, live: null })),
});

vi.mock('@/lib/session', async (orig) => ({ ...(await orig<any>()), useSession: () => ({ me: { id: 'u1', role: 'TEACHER', modules: [], features: {} } }) }));
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async (path: string) => {
    if (path === '/attendance/now') {
      if (fail) throw new Error('offline');
      return { date: DATE, now, next: null };
    }
    const roll = path.match(/^\/attendance\/classes\/(\w+)\//);
    return roll ? roster(roll[1]) : { open: true };
  },
  put: async (path: string, body: any) => {
    await saving;
    for (const m of body.marks) saved[m.studentId] = m.status;
    return roster(path.split('/')[3]);
  },
}));

const mark = (name: string, status: 'ABSENT' | 'PRESENT' = 'ABSENT') => within(screen.getByRole('radiogroup', { name })).getByRole('radio', { name: new RegExp(en.status[status]) });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const minute = () => act(async () => { await vi.advanceTimersByTimeAsync(61_000); });
async function open(tap = true) {
  render(<LangProvider><MyClassNowPage /></LangProvider>);
  await waitFor(() => expect(heading()).toContain('4-A'));
  if (tap) for (const name of ['Ali', 'Layla']) fireEvent.click(mark(name));
}
const expectTaps = () => {
  expect(heading()).toContain('4-A');
  for (const name of ['Ali', 'Layla']) expect(mark(name).getAttribute('aria-checked')).toBe('true');
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  now = { classId: 'c1', periodId: 'p1' };
  fail = false;
  saved = {};
  saving = undefined;
});
afterEach(() => vi.useRealTimers());

it('keeps the taps when one check fails', async () => {
  await open();
  fail = true;
  await minute();
  fail = false;
  await minute();
  expectTaps();
});

it('keeps the taps when the bell goes, and says the lesson has ended', async () => {
  await open();
  now = { classId: 'c2', periodId: 'p2' };
  await minute();
  expectTaps();
  expect(screen.getByText('This lesson has ended. Please save the register to move on.')).toBeTruthy();
});

it('moves on to the next lesson after saving', async () => {
  await open();
  now = { classId: 'c2', periodId: 'p2' };
  await minute();
  fireEvent.click(screen.getByRole('button', { name: en.att.saveN(2) }));
  await waitFor(() => expect(heading()).toContain('4-B'));
  expect(saved).toEqual({ 'c1-Ali': 'ABSENT', 'c1-Layla': 'ABSENT' });
});

it('moves on by itself when nothing was tapped', async () => {
  await open(false);
  now = { classId: 'c2', periodId: 'p2' };
  await minute();
  await waitFor(() => expect(heading()).toContain('4-B'));
});

it('moves on when a tap on a saved register was undone, as there is nothing to save', async () => {
  saved = { 'c1-Ali': 'PRESENT', 'c1-Layla': 'PRESENT' };
  await open(false);
  fireEvent.click(mark('Ali'));
  now = { classId: 'c2', periodId: 'p2' };
  await minute();
  expect(heading()).toContain('4-A'); // a real change is still kept
  fireEvent.click(mark('Ali', 'PRESENT'));
  await waitFor(() => expect(heading()).toContain('4-B'));
});

it('takes no taps while the register is saving, as they would be lost', async () => {
  await open(false);
  let done = () => {};
  saving = new Promise((r) => { done = r; });
  fireEvent.click(screen.getByRole('button', { name: en.att.saveN(2) }));
  await waitFor(() => expect((mark('Ali') as HTMLButtonElement).disabled).toBe(true));
  done();
  await waitFor(() => expect((mark('Ali') as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(mark('Ali'));
  expect(mark('Ali').getAttribute('aria-checked')).toBe('true');
});
