import { BadRequestException, Body, Controller, HttpCode, Injectable, Logger, OnModuleDestroy, OnModuleInit, Post, Req, UnauthorizedException } from '@nestjs/common';
import { AttendanceMode, Gateway, GatewayKind, Prisma } from '@prisma/client';
import { plainToInstance, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Max, Min, validate, ValidateNested } from 'class-validator';
import { randomUUID, timingSafeEqual } from 'crypto';
import { connect, MqttClient } from 'mqtt';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications';
import { Public } from '../auth/auth.decorators';
import { localParts } from '../common/time';
import { dbDate } from '../common/dates';
import { hashSecret } from './devices';
import { confirmsArrival, normaliseMac, rulesFor, SILENCE_MS } from './rules';

class SightingDto {
  @IsString() mac: string;
  @IsInt() @Min(-127) @Max(20) rssi: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) battery?: number;
  // When the gateway heard it (ms since epoch). Buffered reports can be hours old.
  @IsOptional() @IsInt() at?: number;
}

export class SightingsDto {
  @IsOptional() @IsString() firmware?: string;
  @IsArray() @ArrayMaxSize(2000) @ValidateNested({ each: true }) @Type(() => SightingDto) sightings: SightingDto[];
}

export class MqttAuthDto {
  @IsString() username: string;
  @IsOptional() @IsString() password?: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() action?: string;
}

const DAY = 86_400_000;
/** How soon messages the database couldn't save are tried again, and how much of them this server keeps. */
export const RETRY_MS = 2_000;
export const MAX_WAITING_BYTES = 50_000_000;

interface Message {
  topic: string;
  payload: Buffer;
  at: Date;
}

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * The broker's login and topic checks are public routes, so they must know who is asking:
 * the broker sends MQTT_HOOK_SECRET in the x-hook-secret header. Without a secret set they
 * work in development and refuse everyone in production.
 */
function fromBroker(req: { headers: Record<string, string | string[] | undefined> }) {
  const secret = process.env.MQTT_HOOK_SECRET;
  if (!secret) return process.env.NODE_ENV !== 'production';
  const given = req.headers['x-hook-secret'];
  return typeof given === 'string' && sameText(given, secret);
}

/** The API's own account on the broker, only if both its name and password are set. */
function isServiceAccount(username: string) {
  return !!process.env.MQTT_USERNAME && !!process.env.MQTT_PASSWORD && sameText(username, process.env.MQTT_USERNAME);
}

@Injectable()
export class IngestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Checks a gateway's serial and secret. */
  async authenticate(serial: string, secret: string): Promise<Gateway | null> {
    const gw = await this.prisma.gateway.findUnique({ where: { serial } });
    if (!gw) return null;
    const a = Buffer.from(gw.secretHash, 'hex');
    const b = Buffer.from(hashSecret(secret), 'hex');
    return a.length === b.length && timingSafeEqual(a, b) ? gw : null;
  }

  /** Stores what a gateway heard and handles gate arrivals straight away: all of it or, if the database fails, none, so it can be tried again. */
  ingest(gw: Gateway, dto: SightingsDto, now = new Date()) {
    return this.prisma.$transaction((db) => this.store(db, gw, dto, now), { maxWait: 10_000, timeout: 30_000 });
  }

  private async store(db: Prisma.TransactionClient, gw: Gateway, dto: SightingsDto, now: Date) {
    // A report saved late must not make the reader look silent since.
    const lastSeenAt = gw.lastSeenAt && gw.lastSeenAt > now ? gw.lastSeenAt : now;
    await db.gateway.update({ where: { id: gw.id }, data: { lastSeenAt, firmware: dto.firmware ?? undefined } });
    // Remember the silence this report ends, so a lesson isn't judged on minutes nobody was listening.
    if (!gw.lastSeenAt || now.getTime() - gw.lastSeenAt.getTime() > SILENCE_MS) {
      await db.gatewaySilence.create({ data: { gatewayId: gw.id, from: gw.lastSeenAt ?? new Date(0), to: now } });
    }
    if (!gw.schoolId) return { stored: 0, unknown: dto.sightings.length, note: 'Gateway not claimed by a school yet.' };
    const schoolId = gw.schoolId;
    // No subscription, no tracking: don't keep readings for a school that didn't buy straps.
    const mod = await db.schoolModule.findUnique({ where: { schoolId_key: { schoolId, key: 'attendance' } } });
    if (!mod?.enabled || !(mod.features as Record<string, boolean> | null)?.automatic) {
      return { stored: 0, unknown: dto.sightings.length, note: 'Automatic attendance isn’t part of this school’s subscription.' };
    }

    const macs = [...new Set(dto.sightings.map((s) => normaliseMac(s.mac)).filter((m): m is string => !!m))];
    const straps = await db.strap.findMany({ where: { schoolId, mac: { in: macs } } });
    const byMac = new Map(straps.map((s) => [s.mac, s]));

    const rows: { schoolId: string; gatewayId: string; strapId: string; rssi: number; seenAt: Date }[] = [];
    const latest = new Map<string, { seenAt: Date; battery?: number }>();
    let unknown = 0;
    for (const s of dto.sightings) {
      const strap = byMac.get(normaliseMac(s.mac) ?? '');
      if (!strap) {
        unknown++;
        continue;
      }
      let seenAt = s.at ? new Date(s.at) : now;
      if (seenAt.getTime() > now.getTime() + 60_000 || seenAt.getTime() < now.getTime() - DAY) seenAt = now; // bad clock
      rows.push({ schoolId, gatewayId: gw.id, strapId: strap.id, rssi: s.rssi, seenAt });
      const prev = latest.get(strap.id);
      if (!prev || seenAt > prev.seenAt) latest.set(strap.id, { seenAt, battery: s.battery ?? prev?.battery });
    }
    if (rows.length) await db.sighting.createMany({ data: rows });
    if (latest.size) {
      const values = [...latest].map(([id, l]) => Prisma.sql`(${id}, ${l.seenAt}::timestamptz AT TIME ZONE 'UTC', ${l.battery ?? null}::int)`);
      await db.$executeRaw`
        UPDATE "Strap" AS s SET "lastSeenAt" = GREATEST(s."lastSeenAt", v.seen),
          "battery" = CASE WHEN v.seen < s."lastSeenAt" THEN COALESCE(s."battery", v.battery) ELSE COALESCE(v.battery, s."battery") END
        FROM (VALUES ${Prisma.join(values)}) AS v(id, seen, battery) WHERE s.id = v.id`;
    }
    if (gw.kind === GatewayKind.GATE && rows.length) await this.handleGate(db, gw, rows);
    return { stored: rows.length, unknown };
  }

  /**
   * At a gate: the first confirmed sighting of the day is the arrival (the
   * parent is told), later loud sightings may mean the child is going out.
   */
  private async handleGate(db: Prisma.TransactionClient, gw: Gateway, rows: { strapId: string; seenAt: Date }[]) {
    const school = await db.school.findUniqueOrThrow({ where: { id: gw.schoolId! } });
    if (school.attendanceMode !== AttendanceMode.AUTOMATIC) return;
    const rules = rulesFor(school.detection);
    const straps = await db.strap.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.strapId))] }, studentId: { not: null } },
      include: { student: { include: { guardians: { where: { restricted: false } } } } },
    });
    if (!straps.length) return;
    // Look around each strap's times in this batch (it may have been buffered for hours).
    const windows = new Map<string, { from: Date; to: Date }>();
    for (const strap of straps) {
      const times = rows.filter((r) => r.strapId === strap.id).map((r) => r.seenAt.getTime());
      windows.set(strap.id, { from: new Date(Math.min(...times) - 60_000), to: new Date(Math.max(...times) + 60_000) });
    }
    const heard = await db.sighting.findMany({
      where: { gatewayId: gw.id, OR: [...windows].map(([strapId, w]) => ({ strapId, seenAt: { gte: w.from, lte: w.to } })) },
      orderBy: { seenAt: 'asc' },
    });
    const recentOf = new Map<string, typeof heard>();
    for (const s of heard) {
      const list = recentOf.get(s.strapId);
      if (list) list.push(s);
      else recentOf.set(s.strapId, [s]);
    }

    const loudOf = new Map(straps.map((strap) => [strap.id, (recentOf.get(strap.id) ?? []).filter((s) => s.rssi >= rules.gate.minRssi)]));
    const dayOf = (strapId: string) => localParts(loudOf.get(strapId)![0].seenAt, school.timezone).date;
    const asked = straps.filter((s) => loudOf.get(s.id)!.length);
    const presences = asked.length
      ? await db.gatePresence.findMany({
          where: { OR: asked.map((s) => ({ studentId: s.studentId!, date: dbDate(dayOf(s.id)) })) },
        })
      : [];
    const presenceOf = new Map(presences.map((p) => [`${p.studentId}|${p.date.toISOString().slice(0, 10)}`, p]));

    for (const strap of asked) {
      const student = strap.student!;
      const recent = recentOf.get(strap.id)!;
      const loud = loudOf.get(strap.id)!;
      const date = dayOf(strap.id);
      const day = dbDate(date);
      const presence = presenceOf.get(`${student.id}|${date}`);

      if (!presence?.arrivedAt) {
        const arrivedAt = confirmsArrival(recent, rules.gate);
        if (!arrivedAt) continue;
        // The database decides who records the arrival: reports that race see the same empty row, and only one wins it.
        await db.gatePresence.createMany({ data: [{ studentId: student.id, date: day }], skipDuplicates: true });
        const { count } = await db.gatePresence.updateMany({ where: { studentId: student.id, date: day, arrivedAt: null }, data: { arrivedAt } });
        if (count !== 1) continue;
        const at = localParts(arrivedAt, school.timezone).time;
        await this.notifications.notify(
          student.guardians.map((g) => ({
            schoolId: school.id,
            userId: g.userId,
            type: 'attendance.arrived',
            title: `${student.firstName} has arrived at school`,
            body: `${student.firstName} came in through ${gw.name ?? 'the school gate'} at ${at}.`,
            data: { studentId: student.id, date, time: at },
          })),
          db,
        );
        continue;
      }
      // Already in school: a loud gate sighting well after arriving may be leaving.
      const last = loud[loud.length - 1].seenAt;
      if (last.getTime() - presence.arrivedAt.getTime() > 5 * 60_000 && !presence.leftAt) {
        await db.gatePresence.update({ where: { studentId_date: { studentId: student.id, date: day } }, data: { lastGateAt: last } });
      }
    }
  }
}

/** HTTP endpoints for gateways, and for the MQTT broker to check gateways. */
@Public()
@Controller('gateway')
export class GatewayController {
  constructor(
    private readonly ingest: IngestService,
    private readonly prisma: PrismaService,
  ) {}

  private async gateway(req: { headers: Record<string, string | undefined> }) {
    const header = req.headers.authorization ?? '';
    if (!header.startsWith('Basic ')) throw new UnauthorizedException('Gateway credentials missing.');
    const [serial, ...rest] = Buffer.from(header.slice(6), 'base64').toString().split(':');
    const gw = await this.ingest.authenticate(serial, rest.join(':'));
    if (!gw) throw new UnauthorizedException('Unknown gateway or wrong secret.');
    return gw;
  }

  @Post('sightings')
  @HttpCode(200)
  async sightings(@Req() req: any, @Body() dto: SightingsDto) {
    return this.ingest.ingest(await this.gateway(req), dto);
  }

  /** MQTT broker hook (EMQX HTTP auth): lets a gateway connect with its serial and secret. */
  @Post('mqtt/auth')
  @HttpCode(200)
  async mqttAuth(@Req() req: any, @Body() dto: MqttAuthDto) {
    if (!fromBroker(req)) return { result: 'deny' };
    if (isServiceAccount(dto.username)) {
      return { result: sameText(dto.password ?? '', process.env.MQTT_PASSWORD!) ? 'allow' : 'deny' };
    }
    const gw = await this.ingest.authenticate(dto.username, dto.password ?? '');
    return { result: gw ? 'allow' : 'deny' };
  }

  /** MQTT broker hook (EMQX HTTP authorisation): a gateway may only publish to its own topics. */
  @Post('mqtt/acl')
  @HttpCode(200)
  async mqttAcl(@Req() req: any, @Body() dto: MqttAuthDto) {
    if (!fromBroker(req)) return { result: 'deny' };
    if (isServiceAccount(dto.username)) return { result: 'allow' };
    const ownTopic = dto.topic?.startsWith(`gw/${dto.username}/`);
    const exists = await this.prisma.gateway.findUnique({ where: { serial: dto.username } });
    return { result: exists && ownTopic && dto.action === 'publish' ? 'allow' : 'deny' };
  }
}

/**
 * Gateways publish JSON to gw/<serial>/sightings (same body as the HTTP
 * endpoint). The broker has already checked who they are, so here the
 * serial in the topic identifies the gateway. Only runs when MQTT_URL is set.
 *
 * Gateways don't send a message again, so the ones the database can't save wait here and are
 * tried until they are saved.
 */
@Injectable()
export class MqttBridge implements OnModuleInit, OnModuleDestroy {
  private client?: MqttClient;
  // Oldest first. shortcut: kept in memory, so a restart during a database failure loses them; keep them on disk if that happens in practice.
  private waiting: Message[] = [];
  private retryTimer?: NodeJS.Timeout;
  private readonly logger = new Logger('MQTT');

  constructor(
    private readonly ingest: IngestService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const url = process.env.MQTT_URL;
    if (!url) return;
    // Two servers in containers can share a process number, and the broker drops the first of two clients with one name.
    // The broker asks this API to check the login, so it refuses while the API is starting; mqtt.js would not try again.
    this.client = connect(url, { username: process.env.MQTT_USERNAME, password: process.env.MQTT_PASSWORD, clientId: `api-${randomUUID()}`, reconnectOnConnackError: true });
    this.client.on('connect', () => {
      this.logger.log(`Connected to ${url}`);
      this.client!.subscribe('$share/api/gw/+/sightings', { qos: 1 });
    });
    this.client.on('error', (e) => this.logger.error(e.message));
    this.client.on('message', (topic, payload) => void this.receive(topic, payload));
  }

  onModuleDestroy() {
    this.client?.end(true);
    clearTimeout(this.retryTimer);
    if (this.waiting.length) this.logger.error(`Stopped with ${this.waiting.length} messages from readers not saved.`);
  }

  async receive(topic: string, payload: Buffer, at = new Date()) {
    const message = { topic, payload, at };
    // Behind the ones already waiting, so a gateway's reports are saved in the order they came.
    if (this.waiting.length || !(await this.handle(message))) this.keep(message);
  }

  /** False when the message couldn't be saved and should be tried again. */
  private async handle({ topic, payload, at }: Message) {
    const serial = topic.split('/')[1];
    let body: SightingsDto;
    try {
      body = plainToInstance(SightingsDto, JSON.parse(payload.toString()));
      const errors = await validate(body);
      if (errors.length) throw new BadRequestException(errors.map((e) => e.property).join(', '));
    } catch (e) {
      this.logger.warn(`Bad message from ${serial}: ${(e as Error).message}`);
      return true;
    }
    try {
      const gw = await this.prisma.gateway.findUnique({ where: { serial } });
      if (gw) await this.ingest.ingest(gw, body, at);
      return true;
    } catch (e) {
      const bad = e instanceof Prisma.PrismaClientValidationError; // a value no database would take, such as an impossible date
      this.logger.warn(`${bad ? 'Bad message' : 'Could not save a message'} from ${serial}: ${(e as Error).message}`);
      return bad;
    }
  }

  private keep(message: Message) {
    this.waiting.push(message);
    this.waiting.sort((a, b) => a.at.getTime() - b.at.getTime()); // several can fail at once, in any order
    let bytes = this.waiting.reduce((sum, m) => sum + m.payload.length, 0);
    while (bytes > MAX_WAITING_BYTES) {
      const oldest = this.waiting.shift()!;
      bytes -= oldest.payload.length;
      this.logger.error(`No room to keep a message from ${oldest.topic.split('/')[1]} of ${oldest.at.toISOString()}.`);
    }
    this.retryTimer ??= setTimeout(() => void this.retry(), RETRY_MS);
  }

  private async retry() {
    for (const message of [...this.waiting]) {
      if (!(await this.handle(message))) {
        // Go on to the next only if the database answers: then it was this message it refused, and after a day of that it goes.
        if (!(await this.prisma.$queryRaw`SELECT 1`.then(() => true, () => false))) break;
        if (Date.now() - message.at.getTime() < DAY) continue;
        this.logger.error(`Gave up on a message from ${message.topic.split('/')[1]} of ${message.at.toISOString()}.`);
      }
      this.waiting = this.waiting.filter((m) => m !== message);
    }
    this.retryTimer = this.waiting.length ? setTimeout(() => void this.retry(), RETRY_MS) : undefined;
    if (!this.waiting.length) this.logger.log('The messages that were waiting are saved.');
  }
}
