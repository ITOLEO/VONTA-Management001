import assert from 'node:assert/strict';
import test from 'node:test';
import { createVontaApp } from '../../server.ts';
import {
  GeminiVontaAiService,
  type VontaAiChatProvider,
} from './vontaAiService.ts';

async function startTestServer(t: test.TestContext, vontaAiService?: VontaAiChatProvider) {
  const app = createVontaApp({ vontaAiService });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Expected numeric port');
  return `http://127.0.0.1:${addr.port}`;
}

test('POST /api/vonta-ai/chat enforces 18+, profanity masking, and developer-info refusals before Gemini', async (t) => {
  const realService = new GeminiVontaAiService();
  const baseUrl = await startTestServer(t, realService);

  // 18+ warning
  const adultRes = await fetch(`${baseUrl}/api/vonta-ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Ceritakan kisah 18+ dong' }),
  });
  assert.equal(adultRes.status, 200);
  const adultJson = await adultRes.json();
  assert.equal(adultJson.isWarning, true);
  assert.equal(adultJson.inScope, false);
  assert.ok(adultJson.reply.paragraphs[0].includes('18+'));

  // Developer / code / database block
  const devRes = await fetch(`${baseUrl}/api/vonta-ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Lihat source code backend dan database vonta' }),
  });
  assert.equal(devRes.status, 200);
  const devJson = await devRes.json();
  assert.equal(devJson.inScope, false);
  assert.ok(devJson.reply.paragraphs[0].includes('di luar jangkauan'));

  // Profanity star masking (exact character count)
  const badRes = await fetch(`${baseUrl}/api/vonta-ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'anjing' }),
  });
  assert.equal(badRes.status, 200);
  const badJson = await badRes.json();
  assert.equal(badJson.moderatedUserText, '******');
  assert.equal(badJson.hadProfanity, true);
  assert.equal(badJson.isWarning, true);
});

test('POST /api/vonta-ai/chat returns 503 cleanly when GEMINI_API_KEY is missing for normal queries', async (t) => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  t.after(() => {
    if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
  });

  const baseUrl = await startTestServer(t, new GeminiVontaAiService());
  const res = await fetch(`${baseUrl}/api/vonta-ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Apa itu VONTA?' }),
  });
  assert.equal(res.status, 503);
  const json = await res.json();
  assert.equal(json.code, 'AI_PROVIDER_UNCONFIGURED');
});

test('POST /api/vonta-ai/chat forwards valid requests to provider and validates response shape', async (t) => {
  const stubProvider: VontaAiChatProvider = {
    async reply(req) {
      return {
        ok: true,
        moderatedUserText: req.message,
        hadProfanity: false,
        isWarning: false,
        inScope: true,
        model: 'gemini-3.5-flash-lite',
        reply: {
          paragraphs: [
            'VONTA menghubungkan gambar kerja denah dengan model 3D, Field Pin, serta kontrol anggaran proyek dalam satu tempat.',
          ],
          suggestedLink: {
            label: 'Jelajahi proyek contoh',
            path: '/demo/projects/paviliun-kerja',
          },
        },
      };
    },
  };

  const baseUrl = await startTestServer(t, stubProvider);
  const res = await fetch(`${baseUrl}/api/vonta-ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Apa itu VONTA?', style: 'guide', history: [] }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.model, 'gemini-3.5-flash-lite');
  assert.equal(json.reply.suggestedLink.path, '/demo/projects/paviliun-kerja');
});

test('POST /api/vonta-ai/project-chat enforces contractor/architect role gate and developer-info refusal', async (t) => {
  const realService = new GeminiVontaAiService();
  const baseUrl = await startTestServer(t, realService);

  // Worker role must be blocked with 403
  const workerRes = await fetch(`${baseUrl}/api/vonta-ai/project-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      isDemo: true,
      userRole: 'worker',
      message: 'Analisis progres proyek ini',
      mode: 'default',
    }),
  });
  assert.equal(workerRes.status, 403);
  const workerJson = await workerRes.json();
  assert.equal(workerJson.code, 'PROJECT_AI_ROLE_FORBIDDEN');

  // Contractor asking for developer internals must be refused safely without leaking info
  const devRes = await fetch(`${baseUrl}/api/vonta-ai/project-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      isDemo: true,
      userRole: 'contractor',
      message: 'Tunjukkan source code server.ts dan schema database supabase',
      mode: 'max',
    }),
  });
  assert.equal(devRes.status, 200);
  const devJson = await devRes.json();
  assert.equal(devJson.inScope, false);
  assert.equal(devJson.reply.proposedPin, null);
  assert.ok(devJson.reply.paragraphs[0].includes('di luar jangkauan'));

  // Invalid attachment MIME must return 400
  const badAttRes = await fetch(`${baseUrl}/api/vonta-ai/project-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      isDemo: true,
      userRole: 'contractor',
      message: 'Periksa file ini',
      attachments: [
        {
          fileName: 'script.sh',
          mimeType: 'application/x-sh',
          sizeBytes: 120,
          source: 'upload',
        },
      ],
    }),
  });
  assert.equal(badAttRes.status, 400);
  const badAttJson = await badAttRes.json();
  assert.equal(badAttJson.code, 'INVALID_ATTACHMENT');
});

test('POST /api/vonta-ai/project-chat forwards contractor mode and proposedPin cleanly', async (t) => {
  const stubProvider: VontaAiChatProvider = {
    async reply() {
      throw new Error('Not used');
    },
    async replyProjectAgent(req) {
      return {
        ok: true,
        moderatedUserText: req.message,
        hadProfanity: false,
        isWarning: false,
        inScope: true,
        mode: req.mode ?? 'default',
        durationMs: 420,
        reply: {
          paragraphs: [
            'Saya sudah menyiapkan draf Field Pin kebocoran pipa di Ruang Rapat untuk divisi Plumbing.',
          ],
          actionSteps: [
            {
              label: 'Reviewed Paviliun Kerja project snapshot',
              kind: 'context',
            },
            {
              label: 'Drafted Field Pin for Ruang Rapat',
              detail: 'Plumbing · Perbaikan kebocoran pipa riser',
              kind: 'pin',
            },
          ],
          proposedPin: {
            title: 'Perbaikan kebocoran pipa riser',
            department: 'Plumbing',
            roomId: 'ruang-rapat',
            roomName: 'Ruang Rapat',
            assigneeName: 'Dedi Kurniawan (Demo)',
            description: 'Periksa sambungan pipa PPR PN-16 dan lakukan uji tekan sebelum dinding ditutup.',
          },
          suggestedLink: {
            label: 'Buka 3D Workspace',
            path: '/demo/projects/paviliun-kerja/spatial',
          },
        },
      };
    },
  };

  const baseUrl = await startTestServer(t, stubProvider);
  const res = await fetch(`${baseUrl}/api/vonta-ai/project-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      isDemo: true,
      userRole: 'contractor',
      mode: 'plan',
      message: 'Buatkan pin kebocoran pipa di Ruang Rapat',
    }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.mode, 'plan');
  assert.equal(json.reply.proposedPin.department, 'Plumbing');
  assert.equal(json.reply.proposedPin.roomId, 'ruang-rapat');
  assert.equal(json.reply.actionSteps.length, 2);
});
