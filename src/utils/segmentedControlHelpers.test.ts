import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOverflowFadeState,
  resolveSegmentKeyboardIndex,
} from './segmentedControlHelpers';

test('resolveSegmentKeyboardIndex handles ArrowRight/ArrowLeft wrapping and Home/End', () => {
  assert.equal(resolveSegmentKeyboardIndex(0, 'ArrowRight', 3), 1);
  assert.equal(resolveSegmentKeyboardIndex(2, 'ArrowRight', 3), 0);
  assert.equal(resolveSegmentKeyboardIndex(0, 'ArrowLeft', 3), 2);
  assert.equal(resolveSegmentKeyboardIndex(1, 'ArrowUp', 3), 0);
  assert.equal(resolveSegmentKeyboardIndex(1, 'ArrowDown', 3), 2);
  assert.equal(resolveSegmentKeyboardIndex(2, 'Home', 3), 0);
  assert.equal(resolveSegmentKeyboardIndex(0, 'End', 3), 2);
  assert.equal(resolveSegmentKeyboardIndex(1, 'Enter', 3), null);
  assert.equal(resolveSegmentKeyboardIndex(0, 'ArrowRight', 0), null);
});

test('computeOverflowFadeState detects scrolled start/end edges cleanly', () => {
  assert.deepEqual(computeOverflowFadeState(0, 200, 200), {
    fadeStart: false,
    fadeEnd: false,
  });
  assert.deepEqual(computeOverflowFadeState(0, 320, 200), {
    fadeStart: false,
    fadeEnd: true,
  });
  assert.deepEqual(computeOverflowFadeState(40, 320, 200), {
    fadeStart: true,
    fadeEnd: true,
  });
  assert.deepEqual(computeOverflowFadeState(120, 320, 200), {
    fadeStart: true,
    fadeEnd: false,
  });
});
