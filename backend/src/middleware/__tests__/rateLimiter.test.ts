import { AddressInfo } from 'net';
import { createServer, Server } from 'http';
import express from 'express';
import { loginLimiter, registerLimiter } from '../rateLimiter';

const startServer = async (app: express.Express): Promise<Server> =>
  new Promise((resolve) => {
    const server = createServer(app);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

const getPort = (server: Server): number =>
  (server.address() as AddressInfo).port;

const closeServer = (server: Server): Promise<void> =>
  new Promise((resolve) => server.close(() => resolve()));

describe('rate limiters', () => {
  it('loginLimiter returns 429 after 10 attempts within the window', async () => {
    const app = express();
    app.use(loginLimiter);
    app.get('/', (_req, res) => res.json({ ok: true }));

    const server = await startServer(app);
    const url = `http://127.0.0.1:${getPort(server)}/`;

    try {
      for (let i = 0; i < 10; i += 1) {
        const res = await fetch(url);
        expect(res.status).toBe(200);
      }
      const blocked = await fetch(url);
      expect(blocked.status).toBe(429);
      const body = (await blocked.json()) as { error_code: string };
      expect(body.error_code).toBe('RATE_LIMITED');
    } finally {
      await closeServer(server);
    }
  });

  it('registerLimiter returns 429 after 5 requests per hour per IP', async () => {
    const app = express();
    app.use(registerLimiter);
    app.get('/', (_req, res) => res.json({ ok: true }));

    const server = await startServer(app);
    const url = `http://127.0.0.1:${getPort(server)}/`;

    try {
      for (let i = 0; i < 5; i += 1) {
        const res = await fetch(url);
        expect(res.status).toBe(200);
      }
      const blocked = await fetch(url);
      expect(blocked.status).toBe(429);
    } finally {
      await closeServer(server);
    }
  });
});
