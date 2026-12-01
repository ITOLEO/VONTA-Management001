import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeScrollExpandProgress,
  computeScrollExpandState,
  type ScrollExpandConfig,
} from './scrollExpandMath';

const DEFAULT_CFG: ScrollExpandConfig = {
  startWidth: 44,
  startHeight: 54,
  startRadius: 24,
  endRadius: 0,
  mediaZoom: 1.35,
  overlayScrim: 0.45,
};

test('computeScrollExpandProgress clamps scroll range and honors disabled state', () => {
  assert.equal(computeScrollExpandProgress(200, 900, 1.2, true), 0);
  assert.equal(computeScrollExpandProgress(0, 900, 1.2, true), 0);
  assert.ok(Math.abs(computeScrollExpandProgress(-540, 900, 1.2, true) - 0.5) < 1e-6);
  assert.equal(computeScrollExpandProgress(-1080, 900, 1.2, true), 1);
  assert.equal(computeScrollExpandProgress(-2400, 900, 1.2, true), 1);
  assert.equal(computeScrollExpandProgress(400, 900, 1.2, false), 1);
});

test('computeScrollExpandState starts framed with visible title, hint, and marquees at p=0', () => {
  const s = computeScrollExpandState(0, DEFAULT_CFG);
  assert.equal(s.widthPct, 44);
  assert.equal(s.heightPct, 54);
  assert.equal(s.insetXPct, 28);
  assert.equal(s.insetYPct, 23);
  assert.equal(s.radiusPx, 24);
  assert.equal(s.mediaScale, 1.35);
  assert.equal(s.titleOpacity, 1);
  assert.equal(s.hintOpacity, 1);
  assert.equal(s.overlayOpacity, 0);
  assert.equal(s.marqueeOpacity, 1);
});

test('computeScrollExpandState opens partway at p=0.5 and expands full-bleed edge-to-edge at p=1', () => {
  const mid = computeScrollExpandState(0.5, DEFAULT_CFG);
  assert.ok(mid.widthPct > 65 && mid.widthPct < 80);
  assert.ok(mid.heightPct > 70 && mid.heightPct < 85);
  assert.ok(mid.mediaScale > 1.1 && mid.mediaScale < 1.25);
  assert.equal(mid.hintOpacity, 0);
  assert.ok(mid.titleOpacity > 0.7 && mid.titleOpacity < 1);
  assert.equal(mid.overlayOpacity, 0);

  const end = computeScrollExpandState(1, DEFAULT_CFG);
  assert.equal(end.widthPct, 100);
  assert.equal(end.heightPct, 100);
  assert.equal(end.insetXPct, 0);
  assert.equal(end.insetYPct, 0);
  assert.equal(end.radiusPx, 0);
  assert.equal(end.mediaScale, 1);
  assert.equal(end.scrimOpacity, 0.45);
  assert.equal(end.titleOpacity, 0);
  assert.equal(end.overlayOpacity, 1);
  assert.equal(end.marqueeOpacity, 0);
});
