import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import SetupPage from '@/app/(app)/setup/page';

// Node has a localStorage of its own that hides jsdom's and can't be written to here.
vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'sp-lang' ? 'ar' : null), setItem: () => {}, removeItem: () => {} });
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async (path: string) => (path === '/school/years' ? [{ id: 'y1', name: '2026/2027', startsOn: '2026-09-13', endsOn: '2027-06-30' }] : []),
  del: async () => { throw new Error('This school year has marks, report cards or clubs, so it can’t be deleted.'); },
}));

it('says in Arabic why a school year can’t be deleted, where it stays on screen', async () => {
  vi.stubGlobal('confirm', () => true);
  render(<LangProvider><SetupPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'إزالة' }));
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('لهذا العام الدراسي درجات أو شهادات أو أندية، لذا لا يمكن حذفه.');
  expect(alert.parentElement).toHaveClass('pinned');
});
