import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';

test('Vercel bundle fails closed for Architect demo before Supabase and SQL migration are configured', { timeout: 15000 }, async (t) => {
  async function startInstance() {
    const code = [
      "import app from './api/index.mjs';",
      "const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port));",
    ].join('\n');
    const child = fork('', [], {
      execArgv: ['--input-type=module', '--eval', code],
      env: {
        ...process.env,
        NODE_ENV: 'production',
        SUPABASE_URL: '',
        VITE_SUPABASE_URL: '',
        SUPABASE_SECRET_KEY: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
      },
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    });
    t.after(async () => {
      if (child.exitCode === null && child.signalCode === null) {
        const exit = once(child, 'exit');
        child.kill();
        await exit;
      }
    });
    const [port] = await once(child, 'message');
    return 'http://127.0.0.1:' + port;
  }

  const baseUrl = await startInstance();

  const statusRes = await fetch(baseUrl + '/api/demo/status');
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.configured, false);
  assert.equal(statusJson.migrationReady, false);
  assert.equal(statusJson.architectActive, false);

  const enterArchitect = await fetch(baseUrl + '/api/demo/enter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'architect' }),
  });
  assert.equal(enterArchitect.status, 503);
  const enterJson = await enterArchitect.json();
  assert.equal(enterJson.code, 'SUPABASE_NOT_CONFIGURED');

  const enterWorker = await fetch(baseUrl + '/api/demo/enter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'worker' }),
  });
  assert.equal(enterWorker.status, 403);

  const enterRemovedAdmin = await fetch(baseUrl + '/api/demo/enter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(enterRemovedAdmin.status, 400);
});
