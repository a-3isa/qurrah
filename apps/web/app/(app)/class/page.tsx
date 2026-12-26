'use client';
import { useState } from 'react';
import { closedText } from '@/lib/day';
import { useApi, useEvery } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
import { ErrorNote, Note } from '@/components/ui';
import { AttendanceList } from '@/components/AttendanceList';

/** Where a teacher lands, and their only screen: the class in front of them right now. */
export default function MyClassNowPage() {
  const { t, x } = useI18n();
  const current = useApi<{ date: string; now: any; next: any }>('/attendance/now');
  const status = useApi<any>(current.data ? `/school/day?date=${current.data.date}` : null);
  /** The lesson being marked, kept on screen while it has taps that aren't saved. */
  const [held, setHeld] = useState<{ now: any; date: string } | null>(null);
  const closed = closedText(t, status.data, true);

  // Move on to the next lesson by itself when the bell goes.
  useEvery(60_000, current.reload);

  if (current.error && !current.data) return <ErrorNote error={current.error} />;
  if (!current.data) return null;
  const { now, next, date } = current.data;

  const lesson = held ?? (now && { now, date });
  if (lesson) {
    const { classId, periodId } = lesson.now;
    const ended = now?.classId !== classId || now?.periodId !== periodId;
    return (
      <>
        {ended && <Note tone="warn">{t.att.lessonEnded}</Note>}
        <AttendanceList key={`${classId}:${periodId}`} classId={classId} periodId={periodId} date={lesson.date} onUnsaved={(on) => setHeld(on ? lesson : null)} />
      </>
    );
  }

  return (
    <section className="between-lessons">
      <span>{t.att.betweenLessons}</span>
      <h1>{x(closed ?? (next ? t.att.nextLesson(next.className, next.subject, next.room, next.startTime) : t.att.noMoreLessons))}</h1>
      {next && <span className="num">{x(`${t.att.period(next.period)} · ${next.startTime}–${next.endTime}`)}</span>}
    </section>
  );
}
