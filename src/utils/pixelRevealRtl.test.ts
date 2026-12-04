import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRtlPixelGridSpec,
  computeRtlCoverCellOpacity,
  resolveRtlPixelResolution,
} from './pixelRevealRtl';

test('resolveRtlPixelResolution respects mobile breakpoint', () => {
  assert.equal(resolveRtlPixelResolution(1320, { resolution: 20, mobileResolution: 10 }), 20);
  assert.equal(resolveRtlPixelResolution(375, { resolution: 20, mobileResolution: 10 }), 10);
});

test('buildRtlPixelGridSpec builds square-proportioned grid and reveals right column before left column', () => {
  const spec = buildRtlPixelGridSpec(1320, 660, {
    resolution: 20,
    spread: 5,
    fillDuration: 0.05,
  });

  assert.equal(spec.cols, 20);
  assert.equal(spec.rows, 10);
  assert.equal(spec.cellCount, 200);

  // Average threshold of right-most column (c = cols - 1) must be strictly less than left-most column (c = 0)
  let rightSum = 0;
  let leftSum = 0;
  for (let r = 0; r < spec.rows; r++) {
    rightSum += spec.thresholds[r * spec.cols + (spec.cols - 1)];
    leftSum += spec.thresholds[r * spec.cols + 0];
  }
  const rightAvg = rightSum / spec.rows;
  const leftAvg = leftSum / spec.rows;
  assert.ok(rightAvg < leftAvg, `expected rightAvg (${rightAvg}) < leftAvg (${leftAvg})`);
  assert.ok(rightAvg < 0.25);
  assert.ok(leftAvg > 0.65);
});

test('computeRtlCoverCellOpacity clears right side first and left side last from 1 -> 0', () => {
  const spec = buildRtlPixelGridSpec(1320, 660, {
    resolution: 20,
    spread: 5,
    fillDuration: 0.05,
  });

  // At progress = 0: every tile is opaque cover (1)
  for (let i = 0; i < spec.cellCount; i++) {
    assert.equal(computeRtlCoverCellOpacity(0, spec.thresholds[i], spec.fillDuration), 1);
  }

  // At mid-sweep (0.42): right column has revealed (lower cover opacity) while left column stays opaque (1)
  let rightOpacitySum = 0;
  let leftOpacitySum = 0;
  for (let r = 0; r < spec.rows; r++) {
    rightOpacitySum += computeRtlCoverCellOpacity(
      0.42,
      spec.thresholds[r * spec.cols + (spec.cols - 1)],
      spec.fillDuration,
    );
    leftOpacitySum += computeRtlCoverCellOpacity(
      0.42,
      spec.thresholds[r * spec.cols + 0],
      spec.fillDuration,
    );
  }

  assert.equal(rightOpacitySum / spec.rows, 0);
  assert.equal(leftOpacitySum / spec.rows, 1);

  // At progress = 1: every tile cover is cleared (0)
  for (let i = 0; i < spec.cellCount; i++) {
    assert.equal(computeRtlCoverCellOpacity(1, spec.thresholds[i], spec.fillDuration), 0);
  }
});
