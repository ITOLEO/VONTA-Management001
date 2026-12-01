import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WHEEL_ARC_LAUNCH_OFFSET,
  computeCardSwapLayerEntry,
  computeWheelArcEntry,
  getCardSwapEntranceTotalMs,
  getWheelEntranceTotalMs,
} from './projectControlsEntrance';

test('computeWheelArcEntry launches all items from bottom-left arc and chases single-file without overtaking', () => {
  const targets = [-2, -1, 0, 1, 2];

  // At t = 0, every item starts at bottom-left launch offset and hidden
  for (let i = 0; i < targets.length; i += 1) {
    const s = computeWheelArcEntry(i, targets[i], 0, targets.length);
    assert.equal(s.offset, WHEEL_ARC_LAUNCH_OFFSET);
    assert.equal(s.opacityFactor, 0);
    assert.equal(s.done, false);
  }

  // Throughout mid-flight, items strictly chase in order without crossing (offset[i+1] >= offset[i])
  for (const elapsed of [60, 150, 260, 420, 620]) {
    const frame = targets.map((target, idx) => computeWheelArcEntry(idx, target, elapsed, targets.length));
    for (let i = 1; i < frame.length; i += 1) {
      assert.ok(
        frame[i].offset >= frame[i - 1].offset - 1e-6,
        `item ${i} must stay behind item ${i - 1} at ${elapsed}ms`,
      );
    }
  }

  // At completion, every item settles on its exact targetOffset with full opacity
  const totalMs = getWheelEntranceTotalMs(targets.length);
  targets.forEach((target, idx) => {
    const end = computeWheelArcEntry(idx, target, totalMs, targets.length);
    assert.equal(end.offset, target);
    assert.equal(end.opacityFactor, 1);
    assert.equal(end.done, true);
  });
});

test('computeCardSwapLayerEntry chases layers sequentially from top-right (+X, -Y, -Z) into formation', () => {
  const visibleCount = 4;

  // At t = 0, every layer starts off to top-right and hidden
  const start0 = computeCardSwapLayerEntry(0, visibleCount, 0);
  assert.ok(start0.extraX > 200, 'starts to the right (+X)');
  assert.ok(start0.extraY < -180, 'starts above (-Y)');
  assert.ok(start0.extraZ < -180, 'starts deeper (-Z)');
  assert.equal(start0.opacityFactor, 0);

  // Mid-flight at 200ms: layer 0 has moved further than layer 1, which has moved further than layer 2
  const mid0 = computeCardSwapLayerEntry(0, visibleCount, 200);
  const mid1 = computeCardSwapLayerEntry(1, visibleCount, 200);
  const mid2 = computeCardSwapLayerEntry(2, visibleCount, 200);
  assert.ok(mid0.extraX < mid1.extraX, 'layer 0 leads layer 1');
  assert.ok(mid1.extraX < mid2.extraX, 'layer 1 leads layer 2');
  assert.ok(mid0.opacityFactor > mid2.opacityFactor, 'front layers fade in ahead of trailing layers');

  // At completion, all offsets return to 0 and scale/opacity to 1
  const totalMs = getCardSwapEntranceTotalMs(visibleCount);
  for (let slot = 0; slot < visibleCount; slot += 1) {
    const end = computeCardSwapLayerEntry(slot, visibleCount, totalMs);
    assert.equal(end.extraX, 0);
    assert.equal(end.extraY, 0);
    assert.equal(end.extraZ, 0);
    assert.equal(end.scaleFactor, 1);
    assert.equal(end.opacityFactor, 1);
    assert.equal(end.done, true);
  }
});
