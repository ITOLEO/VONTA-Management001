import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createVontaApp, defaultAddendumService } from './server.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  defaultAddendumService.startCutoffScheduler(30_000);
  const app = createVontaApp();
  const portFlag = process.argv.indexOf('--port');
  const PORT = Number(portFlag >= 0 ? process.argv[portFlag + 1] : process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VONTA server running on http://localhost:${PORT}`);
  });
}

void startServer();
