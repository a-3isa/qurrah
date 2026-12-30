import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import SetupPage from './page';

const sent: [string, string, unknown?][] = [];
const saved: Record<string, unknown[]> = {
  '/school/years': [{ id: 'y1', name: '2026/2027', startsOn: '2026-09-13T00:00:00.000Z', endsOn: '2027-06-30T00:00:00.000Z', term2StartsOn: '2027-02-07T00:00:00.000Z', breakFrom: null, breakTo: null }],
  '/periods': [{ id: 'p1', number: 1, startTime: '08:00', endTime: '08:45' }, { id: 'p2', number: 2, startTime: '08:45', endTime: '09:30' }],
  '/grades': [{ id: 'g4', name: 'Grade 4', stage: 'PRIMARY', order: 4 }],
  '/classes': [1, 2].map((n) => ({ id: `c${n}`, name: `4/${n}`, gradeId: 'g4', grade: { name: 'Grade 4', stage: 'PRIMARY' }, gender: 'MIXED', _count: { students: 0 } })),
  '/subjects': [{ id: 's1', name: 'Maths' }],
  '/curriculum': [{ gradeId: 'g4', subjectId: 's1', lessonsPerWeek: 5 }],
};
vi.mock('@/lib/api', async (orig) => {
  const send = (method: string) => async (path: string, body?: unknown) => { sent.push([method, path, body]); return {}; };
  return { ...(await orig<any>()), api: async (path: string) => saved[path] ?? [], post: send('POST'), patch: send('PATCH'), put: send('PUT'), del: send('DELETE') };
});
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

beforeEach(() => {
  sent.length = 0;
  render(<LangProvider><SetupPage /></LangProvider>);
});

it('changes a saved school year, and leaves out the dates that are empty', async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit 2026/2027' }));
  const year = within(document.getElementById('year')!);
  expect(year.getByLabelText('Mid-year break from')).toHaveValue('');
  type(year.getByLabelText('Last day'), '2027-06-17');
  type(year.getByLabelText('Second term begins'), '');
  fireEvent.click(year.getByRole('button', { name: 'Save' }));
  const body = { name: '2026/2027', startsOn: '2026-09-13', endsOn: '2027-06-17', term2StartsOn: undefined, breakFrom: undefined, breakTo: undefined };
  await waitFor(() => expect(sent).toEqual([['PATCH', '/school/years/y1', body]]));
  expect(await year.findByRole('button', { name: 'Add academic year' })).toBeInTheDocument();
});

it('adds a school year that has no second term or break yet', async () => {
  const year = within(document.getElementById('year')!);
  for (const label of ['Second term begins', 'Mid-year break from', 'to']) type(year.getByLabelText(label), '');
  fireEvent.click(year.getByRole('button', { name: 'Add academic year' }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0][2]).toEqual({ name: '2026/2027', startsOn: '2026-09-13', endsOn: '2027-06-30', term2StartsOn: undefined, breakFrom: undefined, breakTo: undefined });
});

it('saves the times of the whole day together', async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Change the lesson times' }));
  type(screen.getByLabelText('Period 1: Starts'), '0930');
  type(screen.getByLabelText('Period 1: Ends'), '1000');
  type(screen.getByLabelText('Period 2: Starts'), '1000');
  type(screen.getByLabelText('Period 2: Ends'), '1030');
  fireEvent.click(within(document.getElementById('periods')!).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(sent).toEqual([['PUT', '/periods', { periods: [{ id: 'p1', startTime: '09:30', endTime: '10:00' }, { id: 'p2', startTime: '10:00', endTime: '10:30' }] }]]));
  expect(await screen.findByRole('button', { name: 'Change the lesson times' })).toBeInTheDocument();
});

it('asks before taking a subject out of a year group, saying how many classes lose it', async () => {
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  const chip = await screen.findByRole('button', { name: '✓ Maths' });
  fireEvent.click(chip);
  expect(ask).toHaveBeenCalledWith(expect.stringMatching(/Maths.*2 classes/));
  expect(sent).toEqual([]);
  ask.mockReturnValue(true);
  fireEvent.click(chip);
  await waitFor(() => expect(sent).toEqual([['DELETE', '/grades/g4/subjects/s1', undefined]]));
});
