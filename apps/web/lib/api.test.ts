import { afterEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';

const reply = (status: number, body: string) => vi.stubGlobal('fetch', async () => new Response(body, { status }));
afterEach(() => vi.unstubAllGlobals());

it('reads an error page that is not JSON as an error with its status', async () => {
  reply(502, '<html>Bad gateway</html>');
  await expect(api('/x')).rejects.toMatchObject({ status: 502, message: 'Request failed (502).' });
});

it('still refuses a good reply that is not JSON', async () => {
  reply(200, '<html>Sign in to the Wi-Fi</html>');
  await expect(api('/x')).rejects.toThrow();
});
