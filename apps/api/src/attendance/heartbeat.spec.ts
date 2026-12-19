import { Heartbeat } from './heartbeat';

describe('Heartbeat', () => {
  const URL = 'https://hc.example.com/ping/abc';
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('OK'));
  });
  afterEach(() => {
    delete process.env.JOBS_HEARTBEAT_URL;
    jest.restoreAllMocks();
  });

  it('pings the address when every step succeeded', async () => {
    process.env.JOBS_HEARTBEAT_URL = URL;
    await new Heartbeat().report([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(URL);
    expect(fetchMock.mock.calls[0][1]?.method ?? 'GET').toBe('GET');
  });

  it('reports failure with the step names', async () => {
    process.env.JOBS_HEARTBEAT_URL = URL;
    await new Heartbeat().report(['absence notices', 'push messages']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/fail`);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: 'absence notices, push messages' });
  });

  it('does nothing but record the time when no address is set', async () => {
    const beat = new Heartbeat();
    expect(beat.lastTickAt).toBeNull();
    await beat.report([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(beat.lastTickAt).toBeInstanceOf(Date);
  });

  it('never throws when the monitor is down', async () => {
    process.env.JOBS_HEARTBEAT_URL = URL;
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));
    const beat = new Heartbeat();
    await expect(beat.report([])).resolves.toBeUndefined();
    expect(beat.lastTickAt).toBeInstanceOf(Date);
  });

  it('gives up on a monitor that does not answer', async () => {
    process.env.JOBS_HEARTBEAT_URL = URL;
    await new Heartbeat().report([]);
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });
});
