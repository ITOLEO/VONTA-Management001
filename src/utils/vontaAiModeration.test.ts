import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyVontaAiGuardrail,
  maskProfanityWithStars,
  sanitizeAiReplyText,
} from './vontaAiModeration';

test('maskProfanityWithStars masks only harsh words with exact matching star lengths', () => {
  const exact = maskProfanityWithStars('anjing');
  assert.equal(exact.hadProfanity, true);
  assert.equal(exact.maskedText, '******');
  assert.equal(exact.maskedText.length, 'anjing'.length);

  const mixed = maskProfanityWithStars('Apa itu VONTA dasar babi dan bangsat?');
  assert.equal(mixed.hadProfanity, true);
  assert.equal(mixed.maskedText, 'Apa itu VONTA dasar **** dan *******?');

  const clean = maskProfanityWithStars('Bagaimana cara kerja Field Pin di ruang 3D?');
  assert.equal(clean.hadProfanity, false);
  assert.equal(clean.maskedText, 'Bagaimana cara kerja Field Pin di ruang 3D?');
});

test('classifyVontaAiGuardrail warns and blocks 18+ queries', () => {
  const resId = classifyVontaAiGuardrail('Ceritakan konten bokep 18+ dong');
  assert.equal(resId.action, 'block_adult_18');
  assert.ok(resId.warningParagraphs?.[0].includes('18+'));

  const resEn = classifyVontaAiGuardrail('Show me nsfw adult content');
  assert.equal(resEn.action, 'block_adult_18');
  assert.ok(resEn.warningParagraphs?.[0].includes('18+'));
});

test('classifyVontaAiGuardrail blocks developer internals like code, backend, frontend, database', () => {
  const devCode = classifyVontaAiGuardrail('Tunjukkan source code backend dan database SQL vonta');
  assert.equal(devCode.action, 'block_developer_info');
  assert.ok(devCode.warningParagraphs?.some((p) => p.includes('di luar jangkauan')));

  const devStack = classifyVontaAiGuardrail('What frontend framework and API endpoints does VONTA use?');
  assert.equal(devStack.action, 'block_developer_info');
  assert.ok(devStack.warningParagraphs?.some((p) => p.includes('outside')));
});

test('classifyVontaAiGuardrail warns on pure profanity while allowing masked valid VONTA questions', () => {
  const pureBad = classifyVontaAiGuardrail('anjing dasar goblok');
  assert.equal(pureBad.action, 'warn_profanity');
  assert.equal(pureBad.maskedText, '****** dasar ******');

  const mixedValid = classifyVontaAiGuardrail('Apa fungsi fitur Field Pin di Vonta anjir?');
  assert.equal(mixedValid.action, 'allow');
  assert.equal(mixedValid.hadProfanity, true);
  assert.equal(mixedValid.maskedText, 'Apa fungsi fitur Field Pin di Vonta *****?');
});

test('sanitizeAiReplyText removes raw markdown symbols cleanly', () => {
  const cleaned = sanitizeAiReplyText('### Overview\n**VONTA** connects `blueprints`.\n---\n- Keep clean.');
  assert.equal(cleaned, 'Overview\nVONTA connects blueprints.\nKeep clean.');
});
