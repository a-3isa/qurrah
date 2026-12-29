import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { ar } from '@/lib/strings';
import ImportPage from './page';

vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  upload: async () => ({ rows: 1, create: 1, update: 0, parents: 0, straps: 0, errors: [{ row: 2, message: 'Mother name is missing.' }], imported: false }),
}));
vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'sp-lang' ? 'ar' : null) });

it('says in Arabic what is wrong with a row', async () => {
  const { container } = render(<LangProvider><ImportPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: ar.imp.haveFile }));
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 's.xlsx')] } });
  fireEvent.click(screen.getByRole('button', { name: ar.imp.s2Check }));
  expect(await screen.findByText('لم يُكتب اسم الأم.')).toBeTruthy();
});
