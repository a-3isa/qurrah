import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { LangProvider } from '@/lib/i18n';
import MessagesPage from './page';

const calls: string[] = [];
let messages: any[];
let sending: Promise<void>;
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
    post: async (path: string, body?: any) => {
      calls.push(path);
      if (!path.endsWith('/messages')) return;
      await sending;
      return { ...message('9', body.body), senderId: 't1' };
    },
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

it('sends a message once when Enter is pressed twice', async () => {
  let done = () => {};
  sending = new Promise((r) => { done = r; });
  const box = (await screen.findByRole('textbox')) as HTMLTextAreaElement;
  fireEvent.change(box, { target: { value: 'She did well today.' } });
  const before = calls.length;
  fireEvent.keyDown(box, { key: 'Enter' });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(box.readOnly).toBe(true); // what is typed now would be cleared with the message
  done();
  await waitFor(() => expect(box.value).toBe(''));
  expect(calls.slice(before).filter((c) => c === '/threads/th1/messages')).toHaveLength(1);
});
