import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VONTA_CONTACT_CHANNELS,
  VONTA_EMAIL_ADDRESS,
  VONTA_WHATSAPP_DISPLAY,
  buildMailtoDirectUrl,
  buildWhatsAppDirectUrl,
} from './contactChannels';

test('VONTA_CONTACT_CHANNELS includes only WhatsApp and Email (no secretariat)', () => {
  assert.equal(VONTA_CONTACT_CHANNELS.length, 2);
  assert.deepEqual(
    VONTA_CONTACT_CHANNELS.map((c) => c.id),
    ['whatsapp', 'email'],
  );
});

test('WhatsApp channel formats exact +62 877 8719 0755 display and wa.me direct link', () => {
  const wa = VONTA_CONTACT_CHANNELS.find((c) => c.id === 'whatsapp');
  assert.ok(wa);
  assert.equal(wa.displayValue, '+62 877 8719 0755');
  assert.ok(wa.href.startsWith('https://wa.me/6287787190755'));
  assert.equal(buildWhatsAppDirectUrl(VONTA_WHATSAPP_DISPLAY), 'https://wa.me/6287787190755');
});

test('Email channel formats exact vontamanagement@gmail.com display and mailto direct link', () => {
  const email = VONTA_CONTACT_CHANNELS.find((c) => c.id === 'email');
  assert.ok(email);
  assert.equal(email.displayValue, 'vontamanagement@gmail.com');
  assert.ok(email.href.startsWith('mailto:vontamanagement@gmail.com'));
  assert.equal(
    buildMailtoDirectUrl(VONTA_EMAIL_ADDRESS),
    'mailto:vontamanagement@gmail.com',
  );
});
