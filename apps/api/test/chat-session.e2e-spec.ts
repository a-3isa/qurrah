import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import { ownerClient, startApp } from './helpers';

const closed = (socket: Socket, ms: number) =>
  new Promise<boolean>((resolve) => {
    const t = setTimeout(() => resolve(false), ms);
    socket.once('disconnect', () => {
      clearTimeout(t);
      resolve(true);
    });
  });

// A chat connection is checked once, when it opens. It must not outlive the sign-in it was opened with.
describe('Live chat ends with the sign-in (e2e)', () => {
  const prisma = new PrismaClient();
  let app: INestApplication;
  let port: number;
  let userId: string;
  const open: Socket[] = [];

  const connect = async (expiresIn: number) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const token = await app.get(JwtService).signAsync({ sub: user.id, schoolId: user.schoolId, role: user.role, sv: user.sessionVersion }, { expiresIn });
    const socket = io(`http://127.0.0.1:${port}`, { path: '/api/socket.io', auth: { token }, transports: ['websocket'], reconnection: false });
    open.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return socket;
  };

  beforeAll(async () => {
    app = await startApp();
    await app.listen(0);
    port = (app.getHttpServer().address() as AddressInfo).port;
    const owner = await ownerClient(app, prisma, 'chatsession');
    await owner.post('/api/owner/schools', { name: 'Session School', plan: 'COMPLETE', admin: { name: 'Admin', email: 'admin@session.eg', password: 'admin-pass' } }).expect(201);
    userId = (await prisma.user.findFirstOrThrow({ where: { email: 'admin@session.eg' } })).id;
  });

  afterAll(async () => {
    open.forEach((s) => s.close());
    await prisma.$disconnect();
    await app.close();
  });

  it('closes a chat connection when its sign-in runs out', async () => {
    const socket = await connect(2);
    expect(await closed(socket, 5000)).toBe(true);
  }, 15000);

  it('keeps a connection whose sign-in has time left', async () => {
    const socket = await connect(3600);
    expect(await closed(socket, 3000)).toBe(false);
  }, 15000);
});
