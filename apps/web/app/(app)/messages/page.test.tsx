import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import MessagesPage from './page';

const calls: string[] = [];
let messages: any[];
let setConnected: (up: boolean) => void;

vi.mock('@/lib/session', () => ({ useSession: () => ({ me: { id: 't1', role: 'TEACHER' } }) }));
vi.mock('@/lib/socket', async () => {
  const { useState } = await import('react');
  return {
    useChatConnected: () => {
      const [up, set] = useState(true);
      setConnected = set;
      return up;
    },
    useChatEvent: () => {},
  };
});
vi.mock('@/lib/api', async (original) => {
  const thread = { id: 'th1', parent: { id: 'p1', name: 'Dina' }, student: { firstName: 'Layla' }, staff: { name: 'Hana' }, unread: 1, last: null, canReply: true };
  return {
    ...(await original<typeof import('@/lib/api')>()),
    api: async (path: string) => {
      calls.push(path);
      if (path.endsWith('/messages')) return [...messages];
      return path.startsWith('/threads?') ? [{ ...thread }] : thread;
    },
    post: async (path: string) => void calls.push(path),
  };
});

const message = (id: string, body: string) => ({ id, body, senderId: 'p1', createdAt: `2026-10-01T07:0${id}:00.000Z`, readAt: null, hasFile: false });
const settle = () => act(() => new Promise((r) => setTimeout(r, 300)));

beforeEach(async () => {
  calls.length = 0;
  messages = [message('1', 'Good morning')];
  Element.prototype.scrollIntoView = vi.fn(); // jsdom has none
  render(
    <LangProvider>
      <MessagesPage />
    </LangProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Dina/ }));
  await screen.findByText(/Good morning/);
  await settle();
});

it('asks for nothing more while a conversation sits open', async () => {
  const before = calls.length;
  await settle();
  expect(calls.slice(before)).toEqual([]);
  expect(calls.filter((c) => c === '/threads/th1/messages')).toHaveLength(1);
});

it('shows a message sent while the connection was down once it is back', async () => {
  act(() => setConnected(false));
  await settle();
  messages.unshift(message('2', 'Are you there?'));
  act(() => setConnected(true));
  await waitFor(() => expect(screen.getByText(/Are you there/)).toBeTruthy());
});
