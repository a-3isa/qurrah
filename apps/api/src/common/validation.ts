import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes since midnight for an HH:mm string. */
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** A mobile with its country code. After Egypt's +20 come 1 and nine more digits, so a slip is caught here and not by a WhatsApp code that never arrives. */
export const MOBILE_RE = /^\+(?!20(?!1\d{9}$))\d{8,15}$/;
export const MOBILE_MESSAGE = 'Enter the mobile number with its country code, like +201001234567.';

/**
 * A mobile as people write it in Egypt, with its country code: "٠١٠٠ ١٢٣ ٤٥٦٧", "0020 100 123 4567", "20100…" and
 * "100…" (Excel drops the first zero) are all +20100…. The dashboard and the parent app follow the same rule.
 */
export function fullMobile(typed: string): string {
  const t = typed.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (t.startsWith('+')) return t.replace(/^\+200(?=1)/, '+20');
  return /^20\d{10}$/.test(t) ? `+${t}` : `+20${t.replace(/^0+/, '')}`;
}

/**
 * Turns Prisma's constraint errors into messages people can act on.
 * `conflict` explains which unique rule was broken.
 */
export function mapPrismaError(err: unknown, conflict = 'This already exists.'): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') throw new ConflictException(conflict);
    if (err.code === 'P2025') throw new NotFoundException('Not found.');
    if (err.code === 'P2003') throw new BadRequestException('It’s still in use, or it refers to something that doesn’t exist.');
  }
  throw err;
}

/** The fields that were actually sent: a request's unset fields are left out, so they don't overwrite saved ones. */
export function defined<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined)) as Partial<T>;
}
