import { describe, expect, it } from 'vitest';
import { closedText, headlinePeriod } from './day';
import { ar, en } from './strings';

const p = (n: number, startTime: string, counts: Record<string, number>) => ({ number: n, startTime, counts });

describe('headlinePeriod', () => {
  const marked = { PRESENT: 20, ABSENT: 2 };
  it('is the latest lesson whose register was taken, not one only a class away has a row for', () => {
    const periods = [p(4, '11:10', marked), p(5, '11:40', {}), p(6, '12:10', { ON_TRIP: 6 })];
    expect(headlinePeriod(periods, '12:07')?.number).toBe(4);
    expect(headlinePeriod(periods, '12:15')?.number).toBe(4);
  });

  it('takes the latest marked lesson once there is a later register', () => {
    const periods = [p(4, '11:10', marked), p(5, '11:40', { PRESENT: 18 })];
    expect(headlinePeriod(periods, '12:00')?.number).toBe(5);
  });

  it('falls back to a lesson with only a class away when nothing else was marked', () => {
    expect(headlinePeriod([p(4, '11:10', { ON_TRIP: 6 })], '12:07')?.number).toBe(4);
  });

  it('is nothing before any lesson has begun', () => {
    expect(headlinePeriod([p(4, '11:10', marked)], '08:00')).toBeUndefined();
  });
});

describe('closedText', () => {
  it('says “today” only for today', () => {
    expect(closedText(en, { open: false, reason: 'WEEKEND' }, true)).toBe('The school is closed today for the weekend.');
    expect(closedText(en, { open: false, reason: 'WEEKEND' }, false)).toBe('The school is closed on this day for the weekend.');
  });

  it('names the holiday, in Arabic too', () => {
    expect(closedText(ar, { open: false, reason: 'HOLIDAY', name: 'عيد الفطر' }, false)).toBe('المدرسة مغلقة في هذا اليوم: عيد الفطر.');
    expect(closedText(en, { open: false, reason: 'HOLIDAY', name: 'Eid' }, true)).toBe('The school is closed today: Eid.');
  });

  it('keeps the break and out-of-year sentences, which never said “today”', () => {
    expect(closedText(en, { open: false, reason: 'BREAK' }, false)).toBe(en.eg.closed.BREAK);
    expect(closedText(en, { open: false, reason: 'OUTSIDE_YEAR' }, false)).toBe(en.eg.closed.OUTSIDE_YEAR);
  });

  it('is nothing on an open day or while still loading', () => {
    expect(closedText(en, { open: true }, true)).toBeNull();
    expect(closedText(en, undefined, true)).toBeNull();
  });
});
