import { Injectable } from '@nestjs/common';
import { AttendanceMode, ExceptionStatus, ExceptionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { localParts } from '../common/time';
import { dbDate } from '../common/dates';
import { toMinutes } from '../common/validation';
import { staffText } from '../common/staff-text';
import { SchoolCalendar } from '../setup/calendar';

/** How long into a lesson its register may stay incomplete before Student Affairs is told. */
export const REGISTER_GRACE_MINUTES = 10;

/**
 * Manual attendance only tells parents about a child who was marked absent, so a register
 * nobody took tells nobody anything. This raises one follow-up for each lesson whose
 * register isn't complete ten minutes in. Automatic schools already get "reader offline"
 * follow-ups for the lessons they can't decide.
 */
@Injectable()
export class RegisterReminders {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calendar: SchoolCalendar,
  ) {}

  /** Returns the number of follow-ups raised. */
  async check(now = new Date()) {
    const schools = await this.prisma.school.findMany({
      where: { attendanceMode: AttendanceMode.MANUAL, modules: { some: { key: 'attendance', enabled: true } } },
    });
    let raised = 0;
    for (const school of schools) {
      const { date, time, dayOfWeek } = localParts(now, school.timezone);
      if (!school.schoolDays.includes(dayOfWeek) || !(await this.calendar.isOpen(school, date))) continue;
      const nowMin = toMinutes(time);
      const lessons = (
        await this.prisma.timetableEntry.findMany({
          where: { schoolId: school.id, dayOfWeek },
          include: { class: { select: { name: true } }, period: true, subject: { select: { name: true } }, teacher: { select: { name: true } } },
        })
      ).filter((l) => toMinutes(l.period.startTime) + REGISTER_GRACE_MINUTES <= nowMin);
      if (!lessons.length) continue;

      const day = dbDate(date);
      // "Taken" means every active child in the class has a mark: the dashboard's "Done".
      const [sizes, counts] = await Promise.all([
        this.prisma.student.groupBy({ by: ['classId'], where: { schoolId: school.id, active: true }, _count: { _all: true } }),
        this.prisma.attendanceRecord.groupBy({ by: ['classId', 'periodId'], where: { schoolId: school.id, date: day }, _count: { _all: true } }),
      ]);
      const size = new Map(sizes.map((s) => [s.classId, s._count._all]));
      const marked = new Map(counts.map((c) => [`${c.classId}:${c.periodId}`, c._count._all]));

      const isMissing = (l: { classId: string; periodId: string }) => {
        const students = size.get(l.classId) ?? 0;
        return students > 0 && (marked.get(`${l.classId}:${l.periodId}`) ?? 0) < students;
      };
      const missing = lessons.filter(isMissing);

      // A register can also become complete without a teacher's save: the class marked away,
      // or the missing child leaving the class. Close those follow-ups here.
      const done = lessons.filter((l) => !isMissing(l));
      if (done.length) {
        await this.prisma.attendanceException.updateMany({
          where: {
            schoolId: school.id,
            type: ExceptionType.REGISTER_NOT_TAKEN,
            status: ExceptionStatus.OPEN,
            date: day,
            OR: done.map((l) => ({ classId: l.classId, periodId: l.periodId })),
          },
          data: { status: ExceptionStatus.RESOLVED, resolvedAt: now, note: 'Register taken' },
        });
      }
      if (!missing.length) continue;
      const { count } = await this.prisma.attendanceException.createMany({
        data: missing.map((l) => ({
          schoolId: school.id,
          type: ExceptionType.REGISTER_NOT_TAKEN,
          date: day,
          classId: l.classId,
          periodId: l.periodId,
          message: staffText.registerNotTaken({ cls: l.class.name, subject: l.subject.name, period: l.period.number }, l.teacher?.name ?? null),
          dedupeKey: `REGISTER_NOT_TAKEN:${l.classId}:${l.periodId}:${date}`,
        })),
        skipDuplicates: true,
      });
      raised += count;
    }
    return raised;
  }
}
