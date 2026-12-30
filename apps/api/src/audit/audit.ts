import { Controller, Get, Global, Injectable, Module, Query } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, Roles, SchoolId } from '../auth/auth.decorators';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Records who changed what. Call it after every write. */
  log(actor: AuthUser, action: string, entity: string, entityId?: string, data?: Prisma.InputJsonValue, schoolId?: string | null) {
    return this.prisma.auditLog.create({
      data: { schoolId: schoolId ?? actor.schoolId, actorId: actor.id, action, entity, entityId, data },
    });
  }
}

/** The kinds of change behind each tab of the Activity log, by the first part of their action; the rest is setup. */
const ATTENDANCE = ['attendance', 'exception', 'excuse'];
const PEOPLE = ['student', 'guardian', 'staff', 'parent'];

function inArea(area?: string): Prisma.AuditLogWhereInput {
  const of = (kinds: string[]) => ({ OR: kinds.map((k) => ({ action: { startsWith: `${k}.` } })) });
  if (area === 'attendance') return of(ATTENDANCE);
  if (area === 'people') return of(PEOPLE);
  if (area === 'setup') return { NOT: of([...ATTENDANCE, ...PEOPLE]) };
  return {};
}

@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(Role.SCHOOL_ADMIN)
  @Get()
  /** 200 changes, the latest first, each with who made it (`actor` is null when no one is recorded). `before` is the id of the last one shown. */
  async list(@SchoolId() schoolId: string, @Query('entity') entity?: string, @Query('area') area?: string, @Query('before') before?: string) {
    const rows = await this.prisma.auditLog.findMany({
      where: { schoolId, ...(entity ? { entity } : {}), ...inArea(area) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 200,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    });
    const ids = [...new Set(rows.map((r) => r.actorId).filter((id): id is string => !!id))];
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, honorific: true, role: true } });
    const byId = new Map(users.map(({ id, ...u }) => [id, u]));
    const about = await this.about(schoolId, rows);
    return rows.map((r) => ({ ...r, actor: (r.actorId && byId.get(r.actorId)) || null, about: about(r) }));
  }

  /**
   * What a row is about, in the school's words: the class (and period) of a marking, or of a class marked
   * away, which are stored only as ids. One query each for the whole list; null where there is nothing to
   * say, or the class or period no longer exists.
   */
  private async about(schoolId: string, rows: { action: string; entityId: string | null; data: Prisma.JsonValue }[]) {
    const ofMark = (r: { entityId: string | null }) => (r.entityId ?? '').split(':');
    const classOfAway = (r: { data: Prisma.JsonValue }) => (r.data && typeof r.data === 'object' && !Array.isArray(r.data) && typeof r.data.classId === 'string' ? r.data.classId : null);
    const marks = rows.filter((r) => r.action === 'attendance.mark');
    const aways = rows.filter((r) => r.action === 'attendance.away');
    const classIds = [...new Set([...marks.map((r) => ofMark(r)[0]), ...aways.map(classOfAway)].filter((id): id is string => !!id))];
    const periodIds = [...new Set(marks.map((r) => ofMark(r)[1]).filter(Boolean))];
    const [classes, periods] = await Promise.all([
      classIds.length ? this.prisma.class.findMany({ where: { schoolId, id: { in: classIds } }, select: { id: true, name: true } }) : [],
      periodIds.length ? this.prisma.period.findMany({ where: { schoolId, id: { in: periodIds } }, select: { id: true, number: true } }) : [],
    ]);
    const className = new Map(classes.map((c) => [c.id, c.name]));
    const periodNumber = new Map(periods.map((p) => [p.id, p.number]));
    return (r: { action: string; entityId: string | null; data: Prisma.JsonValue }): string | null => {
      if (r.action === 'attendance.away') return className.get(classOfAway(r) ?? '') ?? null;
      if (r.action !== 'attendance.mark') return null;
      const [classId, periodId] = ofMark(r);
      const name = className.get(classId);
      const number = periodNumber.get(periodId);
      return name ? (number != null ? `${name} · period ${number}` : name) : null;
    };
  }
}

@Global()
@Module({ controllers: [AuditController], providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
