import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { allowedOrigins } from './common/cors';
import { SocketAdapter } from './messaging/socket-adapter';

export function configureApp(app: INestApplication) {
  // Behind a reverse proxy every request comes from the proxy: trust its forwarded address, or all callers share one.
  const proxies = process.env.TRUST_PROXY;
  if (proxies) app.getHttpAdapter().getInstance().set('trust proxy', /^\d+$/.test(proxies) ? Number(proxies) : proxies);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  // Crests and photos are fetched by the dashboard from another origin, so they stay readable cross-origin.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // Lists are JSON and shrink about twentyfold; photos and PDFs are left as they are.
  app.use(compression());
  app.enableCors({ origin: allowedOrigins() });
  // Live chat: the socket server shares the HTTP server and the origin rule.
  app.useWebSocketAdapter(new SocketAdapter(app));
  return app;
}

/** What a production start must not be missing. The broker's login checks are public routes: without the secret they can't tell the broker from anyone else. */
export function productionProblems(env: NodeJS.ProcessEnv): string[] {
  if (env.NODE_ENV !== 'production') return [];
  const problems: string[] = [];
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) problems.push('Set JWT_SECRET to a random value of at least 32 characters before running in production.');
  if (env.MQTT_URL && !env.MQTT_HOOK_SECRET) problems.push('Set MQTT_HOOK_SECRET so the broker’s login checks can be trusted before running in production with MQTT_URL.');
  if (!env.SMTP_URL) problems.push('Set SMTP_URL so sign-up and password codes can be emailed before running in production.');
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_ID) problems.push('Set WHATSAPP_TOKEN and WHATSAPP_PHONE_ID so mobile codes can be sent before running in production.');
  return problems;
}

async function bootstrap() {
  // Settings from apps/api/.env (WhatsApp, JWT secret, MQTT…); real environment variables win.
  try {
    process.loadEnvFile('.env');
  } catch {
    /* no .env file: use the environment as it is */
  }
  const problems = productionProblems(process.env);
  if (problems.length) throw new Error(problems.join(' '));
  const app = configureApp(await NestFactory.create(AppModule));
  app.enableShutdownHooks(); // a deploy's SIGTERM then gives up the job lease at once
  await app.listen(Number(process.env.PORT ?? 3000));
}

if (require.main === module) {
  void bootstrap();
}
