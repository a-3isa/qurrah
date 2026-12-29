import { AddressInfo, createServer, Server, Socket } from 'net';
import { Prisma } from '@prisma/client';
import { MAX_WAITING_BYTES, MqttBridge, RETRY_MS, SightingsDto } from './ingest';

describe('MqttBridge', () => {
  const url = process.env.MQTT_URL;
  const sockets: Socket[] = [];
  let broker: Server;
  let bridge: MqttBridge;

  afterEach(() => {
    if (url === undefined) delete process.env.MQTT_URL;
    else process.env.MQTT_URL = url;
    bridge.onModuleDestroy();
    sockets.forEach((s) => s.destroy());
    broker.close();
  });

  it('tries again after the broker refuses its login', async () => {
    // The broker asks this API to check the login, so it refuses while the API is still starting.
    let accept!: () => void;
    const accepted = new Promise<void>((done) => (accept = done));
    broker = createServer((socket) => {
      const first = sockets.push(socket) === 1;
      socket.on('error', () => {});
      socket.once('data', () => {
        socket.write(Buffer.from([0x20, 2, 0, first ? 5 : 0])); // the answer to a login: 5 = not authorised, 0 = welcome
        if (!first) accept();
      });
    });
    await new Promise<void>((done) => broker.listen(0, '127.0.0.1', done));
    process.env.MQTT_URL = `mqtt://127.0.0.1:${(broker.address() as AddressInfo).port}`;
    bridge = new MqttBridge(null as never, null as never);
    jest.spyOn((bridge as any).logger, 'error').mockImplementation(() => {});
    jest.spyOn((bridge as any).logger, 'log').mockImplementation(() => {});
    bridge.onModuleInit();
    await accepted;
  });
});

describe('MqttBridge when the database fails', () => {
  const report = (rssi: number) => Buffer.from(JSON.stringify({ sightings: [{ mac: 'DC:0D:30:00:00:01', rssi }] }));
  const at = (second: number) => new Date(Date.UTC(2026, 0, 5, 8, 0, second));
  const TOPIC = 'gw/R1/sightings';
  let working: boolean;
  let saved: { rssi: number; at: Date }[];
  let refuse: (rssi: number) => Error | undefined;
  let bridge: MqttBridge;

  beforeEach(() => {
    jest.useFakeTimers({ now: at(0) });
    working = true;
    saved = [];
    refuse = () => undefined;
    const needsDatabase = async <T>(value: T) => {
      if (!working) throw new Error("Can't reach database server");
      return value;
    };
    const ingest = {
      ingest: async (_: unknown, dto: SightingsDto, now: Date) => {
        await needsDatabase(null);
        const [{ rssi }] = dto.sightings;
        const error = refuse(rssi);
        if (error) throw error;
        saved.push({ rssi, at: now });
      },
    };
    bridge = new MqttBridge(ingest as never, { gateway: { findUnique: () => needsDatabase({ id: 'g1' }) }, $queryRaw: () => needsDatabase([]) } as never);
    for (const level of ['log', 'warn', 'error'] as const) jest.spyOn((bridge as any).logger, level).mockImplementation(() => {});
  });

  afterEach(() => {
    bridge.onModuleDestroy();
    jest.useRealTimers();
  });

  it('keeps the readings, saves them in order with the time they came, and then lets them go', async () => {
    working = false;
    await bridge.receive(TOPIC, report(-60), at(0));
    await bridge.receive(TOPIC, report(-61), at(5));
    await jest.advanceTimersByTimeAsync(60_000);
    expect(saved).toEqual([]);

    working = true;
    await bridge.receive(TOPIC, report(-62), at(10)); // waits its turn behind the older ones
    expect(saved).toEqual([]);
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    const all = [{ rssi: -60, at: at(0) }, { rssi: -61, at: at(5) }, { rssi: -62, at: at(10) }];
    expect(saved).toEqual(all);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(saved).toEqual(all);
    await bridge.receive(TOPIC, report(-63), at(15)); // nothing waiting: saved straight away
    expect(saved).toHaveLength(4);
  });

  it('keeps them through a failure of more than a day', async () => {
    working = false;
    await bridge.receive(TOPIC, report(-60), at(0));
    jest.setSystemTime(at(0).getTime() + 30 * 3600_000);
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    working = true;
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    expect(saved).toEqual([{ rssi: -60, at: at(0) }]);
  });

  it('does not keep a message that is itself wrong', async () => {
    refuse = () => new Prisma.PrismaClientValidationError('Invalid Date', { clientVersion: '6' });
    await bridge.receive(TOPIC, Buffer.from('not json'), at(0));
    await bridge.receive(TOPIC, Buffer.from('{"sightings":[{"mac":1}]}'), at(1));
    await bridge.receive(TOPIC, report(-60), at(2));
    refuse = () => undefined;
    await jest.advanceTimersByTimeAsync(60_000);
    expect(saved).toEqual([]);
  });

  it('one message the database keeps refusing does not hold up the others', async () => {
    refuse = (rssi) => (rssi === -60 ? new Error('refused') : undefined);
    await bridge.receive(TOPIC, report(-60), at(0));
    await bridge.receive(TOPIC, report(-61), at(5));
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    expect(saved).toEqual([{ rssi: -61, at: at(5) }]);
  });

  it('lets the oldest go when there is no more room', async () => {
    working = false;
    const big = (rssi: number) => Buffer.concat([report(rssi), Buffer.alloc(MAX_WAITING_BYTES / 2 - 100, ' ')]);
    for (const [i, rssi] of [-60, -61, -62].entries()) await bridge.receive(TOPIC, big(rssi), at(i));
    working = true;
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    expect(saved.map((s) => s.rssi)).toEqual([-61, -62]);
  });
});
