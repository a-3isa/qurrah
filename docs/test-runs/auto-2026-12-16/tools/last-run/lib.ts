// Shared helpers for the Phase 3 live-day scripts. Run with: npx ts-node --transpile-only <script> (cwd apps/api).
import { appendFileSync, readFileSync, writeFileSync, existsSync } from 'fs';
import { deflateSync } from 'zlib';
import { execFileSync } from 'child_process';

export const ROOT = 'd:/school-system/school-system';
export const RUN = `${ROOT}/docs/test-runs/manual-2026-12-05`;
export const SCR = 'C:/Users/user/AppData/Local/Temp/claude/s/964171445384/scratchpad';
export const API = 'http://localhost:3010/api';
const LIVE = `${RUN}/logs/live.jsonl`;
const STATE = `${SCR}/state.json`;

export type R = { status: number; data: any };

export async function call(token: string | null, method: string, path: string, body?: unknown): Promise<R> {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* keep text */ }
  return { status: res.status, data };
}

export async function form(token: string | null, method: string, path: string, fields: Record<string, string>, file?: { field?: string; buf: Buffer; name: string; type: string }): Promise<R> {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  if (file) f.append(file.field ?? 'file', new Blob([new Uint8Array(file.buf)], { type: file.type }), file.name);
  const res = await fetch(API + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: f });
  const text = await res.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* keep */ }
  return { status: res.status, data };
}

/** Throws on non-2xx: for setup steps that are not themselves checks. */
export async function must(token: string | null, method: string, path: string, body?: unknown): Promise<any> {
  const r = await call(token, method, path, body);
  if (r.status >= 300) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}

export const short = (v: unknown, n = 400) => (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, n);

/** Records one observed output against a check ID (to logs/live.jsonl and stdout). */
export function rec(id: string, what: string, actual: unknown, n = 600) {
  const at = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour12: false });
  const line = `${at} ${id} | ${what} | ${short(actual, n)}`;
  appendFileSync(LIVE, JSON.stringify({ at, id, what, actual }) + '\n');
  console.log(line);
}

export async function login(email: string, password: string): Promise<string> {
  const r = await call(null, 'POST', '/auth/login', { login: email, password });
  if (r.status >= 300) throw new Error(`login ${email}: ${r.status} ${short(r.data)}`);
  return r.data.token;
}

export function sql(q: string): string {
  return execFileSync('C:/Program Files/PostgreSQL/18/bin/psql.exe', ['-h', '127.0.0.1', '-p', '55432', '-U', 'school', '-d', 'school_live', '-At', '-F', ' | ', '-c', q], { encoding: 'utf8' }).replace(/\r/g, '').trim();
}

export function state(): any { return existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {}; }
export function save(patch: any) { writeFileSync(STATE, JSON.stringify({ ...state(), ...patch }, null, 1)); }

/** Latest 6-digit code the API log printed for this email or phone (after `since` bytes of the log). */
export function codeFor(who: string, since = 0): string | null {
  const log = readFileSync(`${RUN}/logs/api.log`, 'utf8').slice(since).replace(/\x1b\[[0-9;]*m/g, '');
  const parts = log.split(/\n(?=.*\[Nest\])/);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].includes(who)) { const m = parts[i].match(/\b(\d{6})\b/g); if (m) return m[m.length - 1]; }
  }
  return null;
}
export const logSize = () => readFileSync(`${RUN}/logs/api.log`, "utf8").length;

export function png(size: number, [r, g, b]: [number, number, number]): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Buffer) => { let c = 0xffffffff; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type, 'latin1'), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3).fill(Buffer.from([r, g, b]))]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: size }, () => row)));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', pixels), chunk('IEND', Buffer.alloc(0))]);
}
export const pdf = (t: string) => Buffer.from(`%PDF-1.4\n% ${t}\n%%EOF\n`);
/** Minimal valid JPEG header bytes (SOI + JFIF APP0 + EOI) — enough for byte sniffing. */
export const jpg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9]);

export function cairoDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
}
export const run = (f: () => Promise<void>) => f().catch((e) => { console.error('SCRIPT ERROR:', e.message); process.exit(1); });
