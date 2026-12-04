import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPixelGridSpec,
  computePixelCellOpacity,
  computePixelCoverProgress,
  isOpaqueCssColor,
  resolvePixelResolution,
} from './pixelTransition03';

test('resolvePixelResolution uses desktop resolution on >= 768px and mobileResolution below 768px', () => {
  assert.equal(resolvePixelResolution(1440, { resolution: 20, mobileResolution: 10 }), 20);
  assert.equal(resolvePixelResolution(768, { resolution: 20, mobileResolution: 10 }), 20);
  assert.equal(resolvePixelResolution(390, { resolution: 20, mobileResolution: 10 }), 10);
});

test('buildPixelGridSpec creates roughly square cells across 64vh layerHeight', () => {
  const spec = buildPixelGridSpec(1440, 900, {
    resolution: 20,
    spread: 5,
    fillDuration: 0.03,
    layerHeightRatio: 0.64,
  });
  assert.equal(spec.cols, 20);
  assert.equal(spec.cellWidthPx, 72);
  assert.equal(spec.rows, 8);
  assert.equal(spec.cellCount, 160);
});

test('buildPixelGridSpec populates bottom-to-top staggered thresholds that complete by progress=1', () => {
  const spec = buildPixelGridSpec(1440, 900, {
    resolution: 20,
    spread: 5,
    fillDuration: 0.03,
    layerHeightRatio: 0.64,
  });

  // At progress = 0 all cells must be 0
  for (let i = 0; i < spec.cellCount; i++) {
    assert.equal(computePixelCellOpacity(0, spec.thresholds[i], spec.fillDuration), 0);
  }

  // At progress = 0.5 bottom rows must be more opaque on average than top row
  let bottomSum = 0;
  let topSum = 0;
  for (let c = 0; c < spec.cols; c++) {
    topSum += computePixelCellOpacity(0.5, spec.thresholds[c], spec.fillDuration);
    const bottomIdx = (spec.rows - 1) * spec.cols + c;
    bottomSum += computePixelCellOpacity(0.5, spec.thresholds[bottomIdx], spec.fillDuration);
  }
  assert.ok(bottomSum > topSum);

  // At progress = 1 all cells must be fully opaque (1)
  for (let i = 0; i < spec.cellCount; i++) {
    assert.equal(computePixelCellOpacity(1, spec.thresholds[i], spec.fillDuration), 1);
  }
});

test('computePixelCoverProgress stays 0 during full-screen hold and completes smoothly as section exits', () => {
  assert.equal(computePixelCoverProgress(1215, 900), 0);
  assert.equal(computePixelCoverProgress(900, 900), 0);
  const mid = computePixelCoverProgress(540, 900);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(computePixelCoverProgress(180, 900), 1);
  assert.equal(computePixelCoverProgress(-100, 900), 1);
});

test('computePixelCoverProgress completes before max page scroll when incoming footer is shorter than viewport', () => {
  const cfg = { incomingHeightPx: 526, layerHeightRatio: 0.64 };
  // Max scroll stops around trackBottom = 900 - 526 = 374px; wave must already be 1.0 there
  assert.equal(computePixelCoverProgress(374, 900, cfg), 1);
  assert.ok(computePixelCoverProgress(650, 900, cfg) > 0.4 && computePixelCoverProgress(650, 900, cfg) < 0.6);
});

test('isOpaqueCssColor filters out transparent colors cleanly', () => {
  assert.equal(isOpaqueCssColor('transparent'), false);
  assert.equal(isOpaqueCssColor('rgba(0, 0, 0, 0)'), false);
  assert.equal(isOpaqueCssColor('rgb(255, 255, 255)'), true);
  assert.equal(isOpaqueCssColor('#ffffff'), true);
});
