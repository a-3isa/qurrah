import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { en } from '@/lib/strings';
import { TripDetail } from './TripDetail';

const sent: unknown[] = [];
vi.mock('@/lib/session', () => ({ useSession: () => ({ me: { id: 'u1', role: 'SCHOOL_ADMIN' } }) }));
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  todayCairo: () => '2030-03-05',
  api: async (path: string) => (path.endsWith('/headcount') ? { going: 1, left: 1, back: 1, rows: [{ studentId: 's1', name: 'Salma Test', leftAt: '2030-03-05T06:10:00Z', backAt: '2030-03-05T11:40:00Z' }] } : { rows: [] }),
  post: async (_path: string, body: unknown) => { sent.push(body); return {}; },
}));
const trip = { id: 't1', title: 'Pyramids', status: 'CLOSED', date: '2030-03-05', departTime: '08:00', returnTime: '14:00', destination: 'Giza', classes: [], leader: null, fee: null, counts: { students: 1, given: 1, declined: 0, waiting: 0 } };

async function tapSalma(yes: boolean) {
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(yes);
  render(<LangProvider><TripDetail trip={trip} onBack={vi.fn()} onEdit={vi.fn()} onChanged={vi.fn()} /></LangProvider>);
  fireEvent.click(screen.getByRole('button', { name: en.act.headcountToday }));
  fireEvent.click(await screen.findByRole('button', { name: /Salma Test/ }));
  expect(ask).toHaveBeenCalledWith('Mark Salma Test as not back yet?');
}
beforeEach(() => { sent.length = 0; });

it('lets the leader undo a child marked as back', async () => {
  await tapSalma(true);
  await waitFor(() => expect(sent).toEqual([{ studentId: 's1', leg: 'LEFT' }]));
});

it('changes nothing when the leader says no', async () => {
  await tapSalma(false);
  await new Promise((r) => setTimeout(r, 50));
  expect(sent).toEqual([]);
});
