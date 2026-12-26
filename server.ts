import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const rootDir = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(rootDir, 'dist');
const distIndex = path.join(distDir, 'index.html');

function resolvePort(): number {
  const nginxPort = process.env.NGINX_PORT;
  const envPort = process.env.PORT;
  if (nginxPort && envPort && envPort === nginxPort) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  return Number(envPort) || 3000;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(distIndex);

  if (isProd && fs.existsSync(distIndex)) {
    app.use(
      express.static(distDir, {
        index: 'index.html',
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndex);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = resolvePort();
  const host = '0.0.0.0';

  const server = app.listen(port, host, () => {
    console.log(`MERCHGRID server listening on http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start MERCHGRID server:', err);
  process.exit(1);
});
