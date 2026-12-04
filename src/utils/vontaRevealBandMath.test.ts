import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeVontaBandProgress,
  computeVontaBandState,
} from './vontaRevealBandMath';

test('computeVontaBandProgress stays at 0 on lower entry and reaches 1 near upper-mid viewport', () => {
  assert.equal(computeVontaBandProgress(700, 900), 0);
  assert.equal(computeVontaBandProgress(558, 900), 0);
  const mid = computeVontaBandProgress(378, 900);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(computeVontaBandProgress(198, 900), 1);
  assert.equal(computeVontaBandProgress(-120, 900), 1);
});

test('computeVontaBandState starts as a 144px rounded-30px square in center at p=0', () => {
  const s = computeVontaBandState(0, 1440, 380, {
    startBoxSizePx: 144,
    startRadiusPx: 30,
  });
  assert.equal(s.progress, 0);
  assert.equal(Math.round(s.boxWidthPx), 144);
  assert.equal(Math.round(s.boxHeightPx), 144);
  assert.equal(Math.round(s.radiusPx), 30);
  assert.equal(s.logoTranslateYPx, 0);
  assert.equal(s.copyOpacity, 0);
  assert.ok(s.clipPath.includes('round 30.00px'));
});

test('computeVontaBandState widens horizontally while keeping rounded corners mid-scroll', () => {
  const s = computeVontaBandState(0.5, 1440, 380, {
    startBoxSizePx: 144,
    startRadiusPx: 30,
  });
  assert.ok(s.boxWidthPx > 700 && s.boxWidthPx < 1440);
  assert.ok(s.boxHeightPx > 144 && s.boxHeightPx <= 380);
  assert.equal(Math.round(s.radiusPx), 30);
  assert.ok(s.copyOpacity > 0 && s.copyOpacity < 1);
  assert.ok(s.logoTranslateYPx < 0);
});

test('computeVontaBandState expands edge-to-edge to match full band dimensions at p=1', () => {
  const s = computeVontaBandState(1, 1440, 380, {
    startBoxSizePx: 144,
    startRadiusPx: 30,
    endRadiusPx: 0,
    logoEndTranslateYPx: -68,
  });
  assert.equal(s.progress, 1);
  assert.equal(Math.round(s.boxWidthPx), 1440);
  assert.equal(Math.round(s.boxHeightPx), 380);
  assert.equal(s.insetXPx, 0);
  assert.equal(s.insetYPx, 0);
  assert.equal(s.radiusPx, 0);
  assert.equal(s.copyOpacity, 1);
  assert.equal(s.copyTranslateYPx, 0);
  assert.equal(s.logoTranslateYPx, -68);
  assert.equal(s.clipPath, 'inset(0.00px 0.00px round 0.00px)');
});

test('computeVontaBandState jumps directly to full expanded band when reducedMotion is enabled', () => {
  const s = computeVontaBandState(0.1, 1440, 380, { reducedMotion: true });
  assert.equal(s.progress, 1);
  assert.equal(s.insetXPx, 0);
  assert.equal(s.insetYPx, 0);
  assert.equal(s.copyOpacity, 1);
});

test('computeVontaBandState caps expansion with framed insets and rounded corners when endInsets are configured', () => {
  const s = computeVontaBandState(1, 1440, 396, {
    startBoxSizePx: 156,
    startRadiusPx: 30,
    endRadiusPx: 24,
    endInsetXPx: 20,
    endInsetYPx: 14,
  });
  assert.equal(Math.round(s.boxWidthPx), 1400);
  assert.equal(Math.round(s.boxHeightPx), 368);
  assert.equal(Math.round(s.insetXPx), 20);
  assert.equal(Math.round(s.insetYPx), 14);
  assert.equal(Math.round(s.radiusPx), 24);
  assert.equal(s.clipPath, 'inset(14.00px 20.00px round 24.00px)');
});

test('computeVontaBandState closes from bottom to top while keeping top edge anchored when collapseProgress progresses', () => {
  const half = computeVontaBandState(1, 1440, 420, {
    startBoxSizePx: 156,
    startRadiusPx: 30,
    endRadiusPx: 26,
    endInsetXPx: 36,
    endInsetYPx: 14,
    collapseProgress: 0.5,
  });
  assert.equal(Math.round(half.boxWidthPx), 1368);
  assert.equal(Math.round(half.boxHeightPx), 196);
  assert.equal(Math.round(half.insetXPx), 36);
  assert.equal(Math.round(half.insetYPx), 14);
  assert.equal(Math.round(half.bottomInsetPx), 210);
  assert.equal(half.panelOpacity, 1);

  const gone = computeVontaBandState(1, 1440, 420, {
    startBoxSizePx: 156,
    startRadiusPx: 30,
    endRadiusPx: 26,
    endInsetXPx: 36,
    endInsetYPx: 14,
    collapseProgress: 1,
  });
  assert.equal(Math.round(gone.boxHeightPx), 0);
  assert.equal(Math.round(gone.insetYPx), 14);
  assert.equal(Math.round(gone.bottomInsetPx), 406);
  assert.equal(gone.panelOpacity, 0);
});
