import { Injectable, Logger } from '@nestjs/common';

/** A monitor that doesn't answer within this long is left alone until the next minute. */
const TIMEOUT_MS = 5000;

/**
 * Tells an outside monitor (a Healthchecks.io-style ping address) after every minute the
 * jobs ran: a plain request when every step worked, `/fail` with the broken steps' names
 * when one didn't. The monitor raises the alarm when the pings stop or fail, so a dead
 * 08:15 run is noticed. Monitoring never breaks the jobs: every error here is swallowed.
 */
@Injectable()
export class Heartbeat {
  private readonly logger = new Logger('Heartbeat');
  private readonly url = process.env.JOBS_HEARTBEAT_URL?.trim() || null;
  /** When the jobs last finished a minute, for the health check. */
  lastTickAt: Date | null = null;

  async report(failed: string[]) {
    this.lastTickAt = new Date();
    if (!this.url) return;
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      if (failed.length) await fetch(`${this.url}/fail`, { method: 'POST', body: failed.join(', '), signal });
      else await fetch(this.url, { method: 'GET', signal });
    } catch (e) {
      this.logger.warn(`The monitor couldn't be reached: ${(e as Error).message}`);
    }
  }
}
