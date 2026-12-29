import { AddressInfo, createServer, Server, Socket } from 'net';
import { MqttBridge } from './ingest';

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
