import type { Dict } from './strings';

type Period = { startTime: string; counts: Record<string, number> };

/**
 * The lesson Today's headline is about: the latest one that has begun and whose register was taken.
 * A class away doesn't count as a register, unless there is nothing else.
 */
export function headlinePeriod<P extends Period>(periods: P[], now: string): P | undefined {
  const begun = periods.filter((p) => p.startTime <= now).reverse();
  const has = (p: P, keys: string[]) => keys.some((k) => p.counts[k] > 0);
  return begun.find((p) => has(p, ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'])) ?? begun.find((p) => has(p, Object.keys(p.counts)));
}

type Reason = 'WEEKEND' | 'HOLIDAY' | 'BREAK' | 'OUTSIDE_YEAR';

/** Why the school is closed, in words; "today" only when the day is today. Null on an open day. */
export function closedText(t: Dict, day: { open: boolean; reason?: string; name?: string } | null | undefined, isToday: boolean): string | null {
  if (!day || day.open) return null;
  const words = isToday ? t.eg.closed : t.eg.closedThen;
  if (day.reason === 'HOLIDAY') return words.HOLIDAY(day.name ?? '');
  return words[(day.reason ?? 'WEEKEND') as Exclude<Reason, 'HOLIDAY'>];
}
