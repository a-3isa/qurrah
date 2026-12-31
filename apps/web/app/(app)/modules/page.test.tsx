import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import ModulesPage from './page';

let school: () => Promise<unknown>;
vi.mock('@/lib/session', () => ({ has: () => false, useSession: () => ({ me: { id: 'a1', role: 'SCHOOL_ADMIN', modules: [] }, refresh: async () => {} }) }));
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<any>()), api: async (path: string) => (path === '/school' ? school() : []) }));
const open = () => render(<LangProvider><ModulesPage /></LangProvider>);

it('offers nothing to save when the school’s settings didn’t load, and says so', async () => {
  school = async () => { throw new Error('Something went wrong.'); };
  open();
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
  expect(screen.queryByRole('button', { name: 'Save settings' })).toBeNull();
});

it('shows the school’s own settings once they are there', async () => {
  school = async () => ({ absenceNoticeTime: '09:10', chatFrom: '08:00', chatTo: '15:00', principalName: null, schoolDays: [0, 1] });
  open();
  expect(await screen.findByRole('button', { name: 'Save settings' })).toBeInTheDocument();
  expect(screen.getByDisplayValue('09:10')).toBeInTheDocument();
});
