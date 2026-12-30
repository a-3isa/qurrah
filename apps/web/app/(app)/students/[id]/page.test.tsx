import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import StudentPage from './page';

const sent: [string, unknown][] = [];
let role: string;
const student = { id: 's1', code: 'L1', firstName: 'Omar', lastName: 'Hassan', active: true, class: null, files: [], guardians: [] };

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 's1' }) }));
vi.mock('@/lib/session', () => ({ has: () => false, useSession: () => ({ me: { id: 'a1', role, modules: [], straps: false } }) }));
vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  api: async () => student,
  patch: async (path: string, body: any) => {
    sent.push([path, body]);
    return { ...student, ...body };
  },
}));
const open = () => render(<LangProvider><StudentPage /></LangProvider>);

beforeEach(() => {
  sent.length = 0;
  role = 'SCHOOL_ADMIN';
});

it('records that a student has left, once confirmed, and that they are back', async () => {
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Has left the school' }));
  expect(ask).toHaveBeenCalledWith(expect.stringContaining('Omar Hassan'));
  expect(sent).toEqual([]);

  ask.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Has left the school' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Back at the school' }));
  await waitFor(() => expect(sent).toEqual([['/students/s1', { active: false }], ['/students/s1', { active: true }]]));
  expect(await screen.findByRole('button', { name: 'Has left the school' })).toBeTruthy();
});

it('is for Student Affairs only', async () => {
  role = 'NURSE';
  open();
  await screen.findByRole('heading', { name: 'Omar Hassan' });
  expect(screen.queryByRole('button', { name: 'Has left the school' })).toBeNull();
});
