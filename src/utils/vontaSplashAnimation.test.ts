import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPLASH_TIMING,
  computeSplashFrameState,
  computeSplashResponsiveMetrics,
} from './vontaSplashAnimation';

test('shade-in phase starts shaded out and settles solidly without transparent bleed-through', () => {
  const start = computeSplashFrameState(0);
  assert.equal(start.phase, 'shade-in');
  assert.equal(start.solidOpacity, 0);
  assert.equal(start.cutoutOpacity, 0);
  assert.ok(start.shadeBlurPx > 5);
  assert.ok(start.scale < 1);
  assert.equal(start.curtainOpacity, 1);

  const settled = computeSplashFrameState(SPLASH_TIMING.shadeInEndMs);
  assert.equal(settled.phase, 'shade-in');
  assert.equal(settled.solidOpacity, 1);
  assert.equal(settled.cutoutOpacity, 0);
  assert.equal(settled.shadeBlurPx, 0);
  assert.equal(settled.scale, 1);
  assert.equal(settled.shiftProgress, 0);
});

test('transparent phase dissolves solid VONTA fill into a cutout portal', () => {
  const mid = computeSplashFrameState(
    (SPLASH_TIMING.holdEndMs + SPLASH_TIMING.transparentEndMs) / 2
  );
  assert.equal(mid.phase, 'transparent');
  assert.ok(mid.solidOpacity > 0 && mid.solidOpacity < 1);
  assert.ok(mid.cutoutOpacity > 0 && mid.cutoutOpacity < 1);
  assert.ok(mid.outlineOpacity > 0);
  assert.ok(mid.scale > 1);
  assert.ok(mid.shiftProgress > 0);

  const end = computeSplashFrameState(SPLASH_TIMING.transparentEndMs);
  assert.equal(end.phase, 'zoom-through');
  assert.equal(end.solidOpacity, 0);
  assert.equal(end.cutoutOpacity, 1);
});

test('zoom-through phase scales dramatically with slight shift before clearing curtain', () => {
  const midZoom = computeSplashFrameState(
    (SPLASH_TIMING.transparentEndMs + SPLASH_TIMING.totalMs) / 2
  );
  assert.equal(midZoom.phase, 'zoom-through');
  assert.equal(midZoom.solidOpacity, 0);
  assert.equal(midZoom.cutoutOpacity, 1);
  assert.ok(midZoom.scale > 4);
  assert.ok(midZoom.shiftProgress > 0.5 && midZoom.shiftProgress <= 1);
  assert.equal(midZoom.curtainOpacity, 1);

  const done = computeSplashFrameState(SPLASH_TIMING.totalMs);
  assert.equal(done.phase, 'done');
  assert.equal(done.curtainOpacity, 0);
  assert.equal(done.shiftProgress, 1);
  assert.ok(done.scale >= 60);
});

test('reducedMotion skips zoom and shift and finishes swiftly', () => {
  const active = computeSplashFrameState(200, { reducedMotion: true });
  assert.equal(active.scale, 1);
  assert.equal(active.shiftProgress, 0);
  assert.equal(active.cutoutOpacity, 0);

  const done = computeSplashFrameState(SPLASH_TIMING.reducedTotalMs, { reducedMotion: true });
  assert.equal(done.phase, 'done');
  assert.equal(done.curtainOpacity, 0);
});

test('responsive metrics fit mobile and desktop viewports cleanly', () => {
  const desktop = computeSplashResponsiveMetrics(1440, 900);
  assert.equal(desktop.cx, 720);
  assert.equal(desktop.cy, 450);
  assert.ok(desktop.fontSize >= 140 && desktop.fontSize <= 178);
  assert.ok(desktop.targetOffsetX !== 0 && desktop.targetOffsetY !== 0);

  const mobile = computeSplashResponsiveMetrics(390, 844);
  assert.equal(mobile.cx, 195);
  assert.equal(mobile.cy, 422);
  assert.ok(mobile.fontSize >= 56 && mobile.fontSize <= 72);
});
