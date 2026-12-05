import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePanelPlacement,
  extractAvatarInitials,
  formatProjectStatusBadgeLabel,
  motionTokens,
} from './userMenuMotion.ts';

test('computePanelPlacement aligns end panel beneath trigger and clamps to viewport', () => {
  const result = computePanelPlacement(
    { left: 1260, right: 1420, top: 12, bottom: 48, width: 160, height: 36 },
    { width: 280, height: 320 },
    { width: 1440, height: 900 },
    'end'
  );

  assert.equal(result.left, 1140);
  assert.equal(result.top, 56);
  assert.equal(result.flippedAbove, false);
  assert.equal(result.originY, 0);
  assert.equal(result.originX, 260);
});

test('computePanelPlacement flips above trigger when bottom space is insufficient', () => {
  const result = computePanelPlacement(
    { left: 1100, right: 1260, top: 720, bottom: 756, width: 160, height: 36 },
    { width: 260, height: 300 },
    { width: 1440, height: 800 },
    'end'
  );

  assert.equal(result.flippedAbove, true);
  assert.equal(result.top, 412);
  assert.equal(result.originY, 300);
});

test('computePanelPlacement clamps panel left edge when align start/end overflows narrow viewport', () => {
  const result = computePanelPlacement(
    { left: 4, right: 100, top: 10, bottom: 44, width: 96, height: 34 },
    { width: 280, height: 240 },
    { width: 400, height: 800 },
    'end'
  );

  assert.equal(result.left, 12);
  assert.equal(result.flippedAbove, false);
});

test('extractAvatarInitials handles multi-word and hyphenated names', () => {
  assert.equal(extractAvatarInitials('Emma Collins'), 'EC');
  assert.equal(extractAvatarInitials('architect-demo'), 'AD');
  assert.equal(extractAvatarInitials('  Budi   Santoso  '), 'BS');
  assert.equal(extractAvatarInitials('Vonta'), 'V');
});

test('formatProjectStatusBadgeLabel removes sheet codes and revision numbers', () => {
  assert.equal(formatProjectStatusBadgeLabel('Published · A-03 R00'), 'Published');
  assert.equal(formatProjectStatusBadgeLabel('published'), 'Published');
  assert.equal(formatProjectStatusBadgeLabel('Published A-03 R01'), 'Published');
  assert.equal(formatProjectStatusBadgeLabel('draft'), 'Draft');
  assert.equal(formatProjectStatusBadgeLabel('ready'), 'Ready');
  assert.equal(formatProjectStatusBadgeLabel('active'), 'Active');
  assert.equal(formatProjectStatusBadgeLabel('archived'), 'Archived');
  assert.equal(formatProjectStatusBadgeLabel(''), 'Published');
});

test('motionTokens exports expected timing and spring primitives', () => {
  assert.equal(motionTokens.ease.enter.length, 4);
  assert.equal(motionTokens.spring.snappy.type, 'spring');
  assert.equal(motionTokens.spring.morph.type, 'spring');
  assert.ok(motionTokens.blur.soft > 0);
  assert.ok(motionTokens.duration.instant < motionTokens.duration.fast);
  assert.ok(motionTokens.duration.fast < motionTokens.duration.standard);
});
