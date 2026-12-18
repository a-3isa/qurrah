import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../auth/auth.decorators';
import { AttendanceModule } from '../attendance/attendance';
import { Heartbeat } from '../attendance/heartbeat';

/** For an uptime monitor: is the server up, can it reach its database, and when did the minute jobs last run. */
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly heartbeat: Heartbeat,
  ) {}

  @Public()
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({ ok: false, db: false });
    }
    return { ok: true, db: true, lastTickAt: this.heartbeat.lastTickAt?.toISOString() ?? null };
  }
}

@Module({
  imports: [AttendanceModule],
  controllers: [HealthController],
})
export class HealthModule {}
