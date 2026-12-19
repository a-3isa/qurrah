import { Body, Controller, Get, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit, Param, Post, Put, Query } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AttendanceStatus, Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsString, Matches, Min, MinLength, ValidateNested } from 'class-validator';
import { AuthUser, CurrentUser, RequiresModule, Roles, SchoolId, SCHOOL_WIDE, STAFF } from '../auth/auth.decorators';
import { DATE_RE } from '../common/dates';
import { NotificationsService } from '../notifications/notifications';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceService } from './attendance.service';
import { AttendanceEvaluator } from '../devices/evaluator';
import { DevicesModule } from '../devices/exceptions';
import { ExcusesModule, ExcusesService } from '../excuses/excuses';
import { ActivitiesModule } from '../activities/activities.module';
import { TripsService } from '../activities/trips';
import { RegisterReminders } from './register-reminders';
import { Heartbeat } from './heartbeat';

class MarkDto {
  @IsString() studentId: string;
  @IsEnum(AttendanceStatus) status: AttendanceStatus;
  @IsOptional() @IsString() reason?: string;
}

export class MarkLessonDto {
  @Matches(DATE_RE, { message: 'date must look like 2026-09-30' }) date: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => MarkDto) marks: MarkDto[];
}

export class AwayDto {
  @IsString() classId: string;
  @Matches(DATE_RE, { message: 'date must look like 2026-09-30' }) date: string;
  @IsOptional() @IsInt() @Min(1) fromPeriod?: number;
  @IsOptional() @IsInt() @Min(1) toPeriod?: number;
  @IsString() @MinLength(2) reason: string;
}

@RequiresModule('attendance')
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  /** The caller's lesson right now and their next one: where a teacher starts. */
  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  @Get('now')
  current(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string) {
    return this.attendance.current(user, schoolId);
  }

  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  @Get('my-lessons')
  async myLessons(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Query('date') date?: string) {
    return this.attendance.myLessons(user, schoolId, date ?? (await this.attendance.today(schoolId)));
  }

  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  @Get('classes/:classId/periods/:periodId')
  async roster(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Param('classId') classId: string, @Param('periodId') periodId: string, @Query('date') date?: string) {
    return this.attendance.roster(user, schoolId, classId, periodId, date ?? (await this.attendance.today(schoolId)));
  }

  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  @Put('classes/:classId/periods/:periodId')
  mark(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Param('classId') classId: string, @Param('periodId') periodId: string, @Body() dto: MarkLessonDto) {
    return this.attendance.mark(user, schoolId, classId, periodId, dto.date, dto.marks);
  }

  @Roles(...SCHOOL_WIDE)
  @Get('summary')
  async summary(@SchoolId() schoolId: string, @Query('date') date?: string) {
    return this.attendance.summary(schoolId, date ?? (await this.attendance.today(schoolId)));
  }

  @Roles(...SCHOOL_WIDE)
  @Get('students/:id')
  history(@SchoolId() schoolId: string, @Param('id') id: string, @Query('from') from: string, @Query('to') to: string) {
    return this.attendance.studentHistory(schoolId, id, from, to);
  }

  @Roles(Role.SCHOOL_ADMIN, Role.TEACHER)
  @Post('aways')
  away(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Body() dto: AwayDto) {
    return this.attendance.markAway(user, schoolId, dto);
  }

  @Roles(...SCHOOL_WIDE)
  @Get('aways')
  async aways(@SchoolId() schoolId: string, @Query('date') date?: string) {
    return this.attendance.aways(schoolId, date ?? (await this.attendance.today(schoolId)));
  }
}

@RequiresModule('attendance')
@Roles(Role.PARENT)
@Controller('parent/children')
export class ParentAttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get(':id/attendance')
  async day(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Param('id') id: string, @Query('date') date?: string) {
    return this.attendance.childDay(user.id, id, date ?? (await this.attendance.today(schoolId)));
  }

  /** The child's whole day: arrival, where they are now, and every lesson (taken or still to come). */
  @Get(':id/today')
  async today(@CurrentUser() user: AuthUser, @SchoolId() schoolId: string, @Param('id') id: string, @Query('date') date?: string) {
    return this.attendance.childToday(user.id, id, date ?? (await this.attendance.today(schoolId)));
  }
}

/** Runs the timed work every minute: automatic attendance, register reminders, absence notices, then pushing notifications. */
@Injectable()
export class AttendanceJobs implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private readonly logger = new Logger('Jobs');

  constructor(
    private readonly attendance: AttendanceService,
    private readonly notifications: NotificationsService,
    private readonly evaluator: AttendanceEvaluator,
    private readonly excuses: ExcusesService,
    private readonly trips: TripsService,
    private readonly reminders: RegisterReminders,
    private readonly heartbeat: Heartbeat,
    private readonly prisma: PrismaService,
  ) {}

  /** Names this server in the lease. */
  private readonly holder = randomUUID();
  // shortcut: a minute job longer than 2 minutes lets a second server start beside it; a log warning shows such runs. Upgrade to renewing from inside the run if that ever happens. (Ticks skipped while a run is going still renew the lease.)
  private static readonly LEASE_MS = 2 * 60_000;

  onModuleInit() {
    if (process.env.DISABLE_JOBS === '1') return;
    this.timer = setInterval(() => void this.tick(), 60_000);
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    // Let another server carry on at once instead of waiting for the lease to run out.
    // A failure here must not stop the rest of shutdown; the lease runs out by itself anyway.
    await this.prisma.jobLease.deleteMany({ where: { name: 'minute', holder: this.holder } }).catch(() => {});
  }

  /**
   * Only one API server runs the minute jobs: the one holding the lease, which it renews every minute.
   * A server that stops (or crashes) loses it after LEASE_MS. The holder is sticky on purpose: the
   * evaluator's "already settled" memory is per process, so hopping between servers would lose it.
   * Uses the wall clock, never the test time passed to tick().
   */
  private async claim() {
    const now = new Date();
    const until = new Date(now.getTime() + AttendanceJobs.LEASE_MS);
    await this.prisma.jobLease.createMany({ data: [{ name: 'minute', holder: this.holder, until }], skipDuplicates: true });
    const { count } = await this.prisma.jobLease.updateMany({
      where: { name: 'minute', OR: [{ holder: this.holder }, { until: { lt: now } }] },
      data: { holder: this.holder, until },
    });
    return count === 1;
  }

  private running = false;

  /**
   * One run at a time: a minute that runs long is not joined by the next one, which would send the
   * same messages twice. Each step runs even if an earlier one failed.
   */
  async tick(now = new Date()) {
    if (this.running) {
      this.logger.warn('The previous minute is still running; skipping this one.');
      await this.claim().catch(() => {}); // keep the lease alive while a long minute runs, so nobody takes it over
      return;
    }
    this.running = true; // before the first await, so a second tick cannot slip in while we claim
    try {
      if (!(await this.claim())) {
        this.running = false;
        return; // another server runs the jobs; stay quiet so only it reports
      }
    } catch (e) {
      // A database error must not escape: the timer's promise has no handler, and Node would exit.
      this.running = false;
      this.logger.error('job lease failed', e instanceof Error ? e.stack : String(e));
      await this.heartbeat.report(['job lease']);
      return;
    }
    const steps: [string, () => Promise<unknown>][] = [
      ['evaluator', () => this.evaluator.tick(now)],
      ['register reminders', () => this.reminders.check(now)],
      ['absence notices', () => this.attendance.sendAbsenceNotices(now)],
      ['approved excuses', () => this.excuses.applyApproved()],
      ['follow-up alerts', () => this.excuses.checkAlerts(now)],
      ['trip reminders', () => this.trips.remind(now)],
      ['push messages', () => this.notifications.flush()],
    ];
    const failed: string[] = [];
    try {
      for (const [name, run] of steps) {
        try {
          await run();
        } catch (e) {
          failed.push(name);
          this.logger.error(`${name} failed`, e instanceof Error ? e.stack : String(e));
        }
      }
    } finally {
      this.running = false;
      await this.heartbeat.report(failed);
    }
  }
}

@Module({
  imports: [DevicesModule, ExcusesModule, ActivitiesModule],
  controllers: [AttendanceController, ParentAttendanceController],
  providers: [AttendanceService, AttendanceJobs, RegisterReminders, Heartbeat],
  exports: [AttendanceService, Heartbeat],
})
export class AttendanceModule {}
