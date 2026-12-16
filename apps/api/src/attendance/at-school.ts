import { AttendanceSource, AttendanceStatus } from '@prisma/client';
import { dbDate, isoDate } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';

export const atSchoolKey = (studentId: string, date: Date) => `${studentId}|${isoDate(date)}`;

/**
 * When each child was first known to be at school that day. A child missing from the map is not
 * known to be there. They are at school if they came through a gate, have a lesson marked Present
 * or Late, or were heard in their lesson's room during a lesson the readers decided. A teacher's
 * manual Absent overrides only the last of these.
 */
export async function atSchool(prisma: PrismaService, pairs: { studentId: string; date: Date }[]): Promise<Map<string, Date>> {
  const seen = new Map<string, Date>();
  const byDay = new Map<string, string[]>();
  for (const p of pairs) {
    const day = isoDate(p.date);
    const ids = byDay.get(day);
    if (ids) ids.push(p.studentId);
    else byDay.set(day, [p.studentId]);
  }
  for (const [day, ids] of byDay) {
    const date = dbDate(day);
    const [gate, records] = await Promise.all([
      prisma.gatePresence.findMany({ where: { studentId: { in: ids }, date, arrivedAt: { not: null } }, select: { studentId: true, arrivedAt: true } }),
      prisma.attendanceRecord.findMany({
        where: {
          studentId: { in: ids }, date,
          OR: [{ status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.LATE] } }, { source: AttendanceSource.AUTOMATIC, secondsSeen: { gt: 0 } }],
        },
        select: { studentId: true, firstSeenAt: true, updatedAt: true },
      }),
    ]);
    for (const r of records) {
      const key = atSchoolKey(r.studentId, date);
      const at = r.firstSeenAt ?? r.updatedAt;
      const earliest = seen.get(key);
      if (!earliest || at < earliest) seen.set(key, at);
    }
    // The gate is the better witness of when they arrived, so it replaces a lesson's time.
    for (const g of gate) seen.set(atSchoolKey(g.studentId, date), g.arrivedAt!);
  }
  return seen;
}
