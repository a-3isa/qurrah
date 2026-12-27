import { fireEvent, render, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { en } from '@/lib/strings';
import ReportCardPage from '@/app/(app)/academics/report-cards/[id]/page';

const card = (classTeacher: string | null, math?: string) => ({
  status: 'DRAFT',
  comments: { subjects: math ? { m: math } : {}, classTeacher, principal: null },
  canEdit: { subjects: ['m'], classTeacher: true, principal: false },
  snapshot: { student: { name: 'Ali Test', nameAr: null }, term: 1, year: { name: '2026/2027' }, subjects: [{ subjectId: 'm', name: 'Math', nameAr: null }] },
});
/** The Math comment a colleague saves while this page is open. */
let colleague: string | undefined;
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'card1' }) }));
vi.mock('@/lib/session', () => ({ useSession: () => ({ me: { id: 'u1', role: 'TEACHER' } }) }));
vi.mock('@/components/ReportCardSheet', () => ({ ReportCardSheet: () => null }));
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async () => card(null),
  patch: async (_path: string, body: any) => card(body.classTeacherComment.trim(), colleague), // the API trims too
}));

const box = (key: string) => document.getElementById(`rc-${key}`) as HTMLTextAreaElement;

it('keeps a comment being typed when another is saved', async () => {
  render(<LangProvider><ReportCardPage /></LangProvider>);
  await waitFor(() => expect(box('ct')).toBeTruthy());
  fireEvent.change(box('s:m'), { target: { value: 'Ali works hard.' } });
  fireEvent.change(box('ct'), { target: { value: 'A kind boy.' } });
  const save = box('ct').closest('.rc-edit')!.querySelector('button')!;
  expect(save.textContent).toBe(en.acad.saveComment);
  fireEvent.click(save);
  await waitFor(() => expect(save.disabled).toBe(true)); // saved: nothing left to save in this box
  await waitFor(() => expect(box('ct').disabled).toBe(false));
  expect(box('ct').value).toBe('A kind boy.');
  expect(box('s:m').value).toBe('Ali works hard.');
});

it('counts a comment as saved whatever spaces were typed after it, and shows a colleague’s newer one', async () => {
  colleague = 'Written by a colleague.';
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<LangProvider><ReportCardPage /></LangProvider>);
  await waitFor(() => expect(box('ct')).toBeTruthy());
  fireEvent.change(box('ct'), { target: { value: 'A kind boy. \n' } });
  const save = box('ct').closest('.rc-edit')!.querySelector('button')!;
  fireEvent.click(save);
  await waitFor(() => expect(box('s:m').value).toBe('Written by a colleague.'));
  await waitFor(() => expect(box('ct').disabled).toBe(false));
  expect(save.disabled).toBe(true);
  expect(box('ct').value).toBe('A kind boy.');
  fireEvent.click(document.querySelector('.crumb a')!);
  expect(ask).not.toHaveBeenCalled();
});
