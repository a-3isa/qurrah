import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import AuditPage from '@/app/(app)/audit/page';

const asked: string[] = [];
const entry = (id: string, name: string) => ({ id, action: 'staff.update', createdAt: '2030-03-05T08:00:00.000Z', data: null, about: null, actor: { name, role: 'SCHOOL_ADMIN', honorific: null } });
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async (path: string) => {
    asked.push(path);
    if (path.includes('area=')) return [entry('p1', 'People Person')];
    return path.includes('before=') ? [entry('old', 'Older Person')] : Array.from({ length: 200 }, (_, i) => entry(`n${i}`, 'Newer Person'));
  },
}));

it('goes back to older entries, and asks the API for each tab', async () => {
  render(<LangProvider><AuditPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Show older entries' }));
  expect(await screen.findByText('Older Person')).toBeInTheDocument();
  expect(asked[asked.length - 1]).toBe('/audit?before=n199'); // from the last one shown
  expect(screen.getAllByText('Newer Person')).toHaveLength(200); // added under the others
  expect(screen.queryByRole('button', { name: 'Show older entries' })).toBeNull(); // that was the end

  fireEvent.click(screen.getByRole('tab', { name: 'People' }));
  expect(await screen.findByText('People Person')).toBeInTheDocument();
  expect(asked[asked.length - 1]).toBe('/audit?area=people&');
  expect(screen.queryByText('Older Person')).toBeNull();
});
