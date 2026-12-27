import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import { en } from '@/lib/strings';
import AnnouncementsPage from '@/app/(app)/announcements/page';

const calls: string[] = [];
let uploadFails = false;
vi.mock('@/lib/session', () => ({ useSession: () => ({ me: { id: 'u1', role: 'SCHOOL_ADMIN' } }) }));
vi.mock('@/lib/api', async (orig) => ({
  ...(await orig<any>()),
  api: async () => [],
  post: async (path: string) => {
    if (path === '/announcements/preview') return { parents: 4 };
    calls.push(`POST ${path}`);
    return path.endsWith('/send') ? { recipients: 4 } : { id: 'd1' };
  },
  patch: async (path: string) => { calls.push(`PATCH ${path}`); return { id: 'd1' }; },
  upload: async () => { if (uploadFails) throw new Error('offline'); return {}; },
}));

async function write() {
  render(<LangProvider><AnnouncementsPage /></LangProvider>);
  fireEvent.click(await screen.findByRole('button', { name: en.ann.new }));
  fireEvent.change(document.getElementById('ann-title')!, { target: { value: 'Sports day' } });
  fireEvent.change(document.getElementById('ann-body')!, { target: { value: 'Please send trainers.' } });
  await screen.findByText(en.ann.confirmSend(4)); // the number of parents has arrived
}
beforeEach(() => { calls.length = 0; uploadFails = false; });

it('saves nothing when sending is cancelled', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  await write();
  fireEvent.click(screen.getByRole('button', { name: en.ann.sendNow }));
  await new Promise((r) => setTimeout(r, 50));
  expect(calls).toEqual([]);
});

it('uses the same draft again after a failed upload', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await write();
  fireEvent.change(document.getElementById('ann-file')!, { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
  uploadFails = true;
  fireEvent.click(screen.getByRole('button', { name: en.ann.sendNow }));
  await screen.findByText('offline');
  uploadFails = false;
  fireEvent.click(screen.getByRole('button', { name: en.ann.sendNow }));
  await waitFor(() => expect(calls).toEqual(['POST /announcements', 'PATCH /announcements/d1', 'POST /announcements/d1/send']));
});
