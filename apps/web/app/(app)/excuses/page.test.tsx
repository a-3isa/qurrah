import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import ExcusesPage from '@/app/(app)/excuses/page';

const sent: [string, unknown][] = [];
const excuse = (id: string, firstName: string) => ({
  id, status: 'PENDING', reason: 'SICK', note: null, hasFile: false, fromDate: '2030-03-05', toDate: '2030-03-05', createdAt: '2030-03-05T08:00:00.000Z',
  student: { id: `s-${id}`, firstName, lastName: 'Test', class: null }, submittedBy: { name: 'A Parent', phone: null },
});
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async () => [excuse('ali', 'Ali'), excuse('salma', 'Salma')],
  post: async (path: string, body: unknown) => void sent.push([path, body]),
}));

it('never sends a reason typed for one child with the decision on another', async () => {
  render(<LangProvider><ExcusesPage /></LangProvider>);
  fireEvent.click((await screen.findAllByRole('button', { name: 'Reject' }))[0]);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'The note looks altered' } });
  // Ali's box is still open, so the only Accept left is Salma's.
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0][0]).toBe('/excuses/salma/decision');
  expect(JSON.stringify(sent[0][1])).toBe('{"approve":true}');
});
