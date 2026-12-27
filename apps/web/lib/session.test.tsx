import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { setToken } from '@/lib/api';
import { LangProvider } from '@/lib/i18n';
import { SessionProvider } from '@/lib/session';

// Node has a localStorage of its own that hides jsdom's and can't be written to here.
const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });

const replace = vi.fn();
const router = { replace };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/' }));
const me = { id: 'u1', role: 'SCHOOL_ADMIN', schoolName: 'Nile', modules: [], features: {} };
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const show = () => render(<LangProvider><SessionProvider><p>the dashboard</p></SessionProvider></LangProvider>);

beforeEach(() => { replace.mockReset(); setToken('t'); });

it.each([
  ['no connection', async () => { throw new TypeError('Failed to fetch'); }],
  ['a server error', async () => reply(500, { message: 'Internal server error' })],
])('stays signed in through %s, and tries again when asked', async (_name, broken) => {
  vi.stubGlobal('fetch', broken);
  show();
  const again = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.getByText('We couldn’t reach the school’s service. Please check your connection and try again.')).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
  expect(localStorage.getItem('sp-token')).toBe('t');
  vi.stubGlobal('fetch', async () => reply(200, me));
  fireEvent.click(again);
  await waitFor(() => expect(screen.getByText('the dashboard')).toBeTruthy());
});
