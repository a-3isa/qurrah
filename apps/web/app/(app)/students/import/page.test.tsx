import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { ar } from '@/lib/strings';
import ImportPage from './page';

const problem = { rows: 1, create: 1, update: 0, parents: 0, straps: 0, errors: [{ row: 2, message: 'Mother name is missing.' }], imported: false };
const answers: object[] = [];
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<any>()), upload: async () => answers.shift() }));
const choose = (container: HTMLElement) => {
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 's.xlsx')] } });
  fireEvent.click(screen.getByRole('button', { name: ar.imp.s2Check }));
};
vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'sp-lang' ? 'ar' : null) });

it('says in Arabic what is wrong with a row', async () => {
  answers.push(problem);
  const { container } = render(<LangProvider><ImportPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: ar.imp.haveFile }));
  choose(container);
  expect(await screen.findByText('لم يُكتب اسم الأم.')).toBeTruthy();
});

it('never says “imported” when nothing was, and starts afresh with a corrected file', async () => {
  answers.push({ ...problem, errors: [] }, problem, { ...problem, errors: [] }, { ...problem, errors: [], imported: true });
  const { container } = render(<LangProvider><ImportPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: ar.imp.haveFile }));
  choose(container);
  fireEvent.click(await screen.findByRole('button', { name: ar.imp.importN(1) }));
  // The class was renamed since the check, say: the import is refused.
  expect(await screen.findByText('لم يُكتب اسم الأم.')).toBeTruthy();
  expect(screen.queryByText(ar.imp.s4Title(1))).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: ar.imp.uploadFixed }));
  expect(screen.getByRole('button', { name: ar.imp.s2Check })).toBeDisabled(); // the old file is gone
  choose(container);
  fireEvent.click(await screen.findByRole('button', { name: ar.imp.importN(1) }));
  expect(await screen.findByText(ar.imp.s4Title(1))).toBeTruthy();
});
