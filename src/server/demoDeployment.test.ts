import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';

test('Vercel instances share sample sessions before Supabase is configured', {timeout: 15000}, async (t) => {
  async function startInstance() {
    const code = [
      "import app from './api/index.mjs';",
      "const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port));",
    ].join('\n');
    const child = fork('', [], {
      execArgv: ['--input-type=module', '--eval', code],
      env: {
        ...process.env, NODE_ENV: 'production', SUPABASE_URL: '', VITE_SUPABASE_URL: '',
        SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '',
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

  const [first, second] = await Promise.all([startInstance(), startInstance()]);
  const login = await fetch(first + '/api/demo/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'contractor-demo@demo.vonta.example', password: 'demo123123' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0]?.split(';')[0];
  assert.ok(cookie);
  const headers = { Cookie: cookie };
  const session = await fetch(second + '/api/demo/session', { headers });
  assert.deepEqual(await session.json(), {role: 'contractor'});
  const directory = await fetch(second + '/api/admin/directory', { headers });
  assert.equal(directory.status, 401);
});
