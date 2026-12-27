import { ChatGateway } from './chat.gateway';

const DAY = 86_400_000;

describe('ChatGateway sign-in end', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const gateway = (claims: object) => {
    const jwt = { verifyAsync: async () => claims };
    const prisma = {
      user: { findUnique: async () => ({ id: 'u1', schoolId: 's1', role: 'PARENT', active: true, sessionVersion: 0 }) },
      schoolModule: { findUnique: async () => ({ enabled: true, features: { chat: true } }) },
    };
    return new ChatGateway(jwt as never, prisma as never);
  };
  const socket = (join: () => Promise<void> = async () => {}) => {
    const handlers: Record<string, () => void> = {};
    const state = { disconnected: false };
    const client = {
      handshake: { auth: { token: 't' } },
      get disconnected() {
        return state.disconnected;
      },
      set disconnected(v: boolean) {
        state.disconnected = v;
      },
      join: jest.fn(join),
      disconnect: jest.fn((): void => {
        state.disconnected = true;
        handlers.disconnect?.();
      }),
      once: jest.fn((event: string, fn: () => void) => void (handlers[event] = fn)),
    };
    return client;
  };
  const nowSeconds = () => Math.floor(Date.now() / 1000);

  it('sets no timer for a connection that closed while it was being checked', async () => {
    const client: ReturnType<typeof socket> = socket(async () => void (client.disconnected = true));
    await gateway({ sub: 'u1', iat: nowSeconds(), exp: nowSeconds() + 3600 }).handleConnection(client as never);
    expect(jest.getTimerCount()).toBe(0);
    expect(client.once).not.toHaveBeenCalled();
  });

  it('keeps waiting past the longest timer, and closes only when the sign-in ends', async () => {
    const client = socket();
    await gateway({ sub: 'u1', iat: nowSeconds(), exp: nowSeconds() + 30 * 86400 }).handleConnection(client as never);
    jest.advanceTimersByTime(25 * DAY); // beyond the 24.8 days a single timer can wait
    expect(client.disconnect).not.toHaveBeenCalled();
    jest.advanceTimersByTime(5.1 * DAY);
    expect(client.disconnect).toHaveBeenCalledTimes(1);
  });

  it('clears its timer when the connection closes on its own', async () => {
    const client = socket();
    await gateway({ sub: 'u1', iat: nowSeconds(), exp: nowSeconds() + 3600 }).handleConnection(client as never);
    expect(jest.getTimerCount()).toBe(1);
    client.disconnect();
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('ChatGateway.isOnline', () => {
  it('counts a person as away when another server doesn’t answer', async () => {
    const g = new ChatGateway({} as never, {} as never);
    g.server = { in: () => ({ fetchSockets: async () => { throw new Error('timeout reached'); } }) } as never;
    await expect(g.isOnline('u1')).resolves.toBe(false);
  });
});
