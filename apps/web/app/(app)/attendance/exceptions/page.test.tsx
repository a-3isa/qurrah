import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import ExceptionsPage from '@/app/(app)/attendance/exceptions/page';

const old = (id: string, date: string) => ({ id, type: 'LEFT_EARLY', status: 'OPEN', message: `Follow up ${id}`, date: `${date}T00:00:00.000Z`, createdAt: `${date}T08:00:00.000Z`, student: null });
vi.mock('@/lib/session', () => ({ useSession: () => ({ me: { id: 'u1', role: 'SCHOOL_ADMIN' } }) }));
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  todayCairo: () => '2030-03-05',
  // Without a date the API returns every open item.
  api: async (path: string) => (path === '/attendance/exceptions?status=OPEN' ? [old('today', '2030-03-05'), old('monday', '2030-03-04'), old('sunday', '2030-03-03')] : []),
}));

it('shows follow-ups still open from earlier days, with their dates', async () => {
  render(<LangProvider><ExceptionsPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: '2 still open from earlier days' }));
  expect(await screen.findByText('Follow up monday')).toBeTruthy();
  expect(screen.getByText('Follow up sunday')).toBeTruthy();
  expect(screen.queryByText('Follow up today')).toBeNull();
  expect(screen.getByText(/4 Mar/)).toBeTruthy();
  // The page no longer reads as today's list, and one press goes back to it.
  expect(screen.getByRole('heading', { name: '2 still open from earlier days' })).toBeTruthy();
  expect(screen.queryByLabelText('Date')).toBeNull();
  expect(screen.queryByRole('tab', { selected: true })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByText('Follow up monday')).toBeNull();
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2030-03-05');
});
