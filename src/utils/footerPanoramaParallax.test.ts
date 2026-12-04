import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFooterPanoramaParallax } from './footerPanoramaParallax';

test('computeFooterPanoramaParallax starts at progress 0 when canopy enters bottom of viewport', () => {
  const state = computeFooterPanoramaParallax({
    rectTop: 900,
    rectHeight: 320,
    viewportHeight: 900,
  });

  assert.equal(state.progress, 0);
  assert.equal(state.translateYPercent, -11);
  assert.equal(state.translateXPercent, -0.85);
  assert.equal(state.scale, 1.075);
});

test('computeFooterPanoramaParallax centers cleanly at viewport midpoint', () => {
  const state = computeFooterPanoramaParallax({
    rectTop: 450,
    rectHeight: 320,
    viewportHeight: 900,
  });

  assert.equal(state.progress, 0.5);
  assert.equal(state.translateYPercent, 0);
  assert.equal(state.translateXPercent, 0);
  assert.equal(state.scale, 1.045);
});

test('computeFooterPanoramaParallax clamps safely within bleed bounds at and past top arrival', () => {
  const state = computeFooterPanoramaParallax({
    rectTop: -120,
    rectHeight: 320,
    viewportHeight: 900,
  });

  assert.equal(state.progress, 1);
  assert.equal(state.translateYPercent, 11);
  assert.equal(state.translateXPercent, 0.85);
  assert.equal(state.scale, 1.015);
  assert.ok(Math.abs(state.translateYPercent) < 16, 'Y travel stays safely inside ±16% bleed');
  assert.ok(Math.abs(state.translateXPercent) < 3, 'X travel stays safely inside ±3% bleed');
});

test('computeFooterPanoramaParallax disables motion cleanly under reducedMotion', () => {
  const state = computeFooterPanoramaParallax({
    rectTop: 120,
    rectHeight: 320,
    viewportHeight: 900,
    reducedMotion: true,
  });

  assert.equal(state.translateYPercent, 0);
  assert.equal(state.translateXPercent, 0);
  assert.equal(state.scale, 1);
  assert.equal(state.sheenXPercent, 0);
});
