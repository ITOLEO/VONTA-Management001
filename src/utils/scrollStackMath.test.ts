import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScrollStackCardStates, resolveStackOffset } from './scrollStackMath';

test('resolveStackOffset parses pixel numbers, pixel strings, and percentages', () => {
  assert.equal(resolveStackOffset(68, 900), 68);
  assert.equal(resolveStackOffset('72px', 900), 72);
  assert.equal(resolveStackOffset('15%', 1000), 150);
  assert.equal(resolveStackOffset('invalid', 900), 0);
});

test('computeScrollStackCardStates keeps all layers neutral before stacking begins', () => {
  const result = computeScrollStackCardStates({
    slotTops: [68, 920, 1780],
    slotHeights: [720, 720, 720],
    viewTop: 0,
    stackTop: 68,
    itemStackDistance: 20,
    itemScale: 0.045,
    baseScale: 0.88,
    dimAmount: 0.18,
    blurAmount: 0,
    tiltAmount: 1.5,
    rotationAmount: 0,
  });

  assert.equal(result.complete, false);
  assert.equal(result.cards[0].depth, 0);
  assert.equal(result.cards[0].scale, 1);
  assert.equal(result.cards[0].transform, '');
  assert.equal(result.cards[1].depth, 0);
  assert.equal(result.cards[2].depth, 0);
});

test('computeScrollStackCardStates stacks Layer 1 over Layer 0, then Layer 2 over Layer 1', () => {
  // Layer 1 has arrived at its pinned position (68 + 20 = 88), Layer 2 still below
  const layer1Stacked = computeScrollStackCardStates({
    slotTops: [68, 88, 960],
    slotHeights: [720, 720, 720],
    viewTop: 0,
    stackTop: 68,
    itemStackDistance: 20,
    itemScale: 0.045,
    baseScale: 0.88,
    dimAmount: 0.18,
    blurAmount: 0,
    tiltAmount: 1.5,
    rotationAmount: 0,
  });

  assert.equal(layer1Stacked.complete, false);
  assert.equal(layer1Stacked.cards[0].depth, 1);
  assert.equal(layer1Stacked.cards[0].scale, 0.955);
  assert.equal(layer1Stacked.cards[0].dim, 0.18);
  assert.equal(layer1Stacked.cards[1].depth, 0);
  assert.equal(layer1Stacked.cards[1].scale, 1);

  // Layer 2 has also arrived at its pinned position (68 + 40 = 108)
  const layer2Stacked = computeScrollStackCardStates({
    slotTops: [68, 88, 108],
    slotHeights: [720, 720, 720],
    viewTop: 0,
    stackTop: 68,
    itemStackDistance: 20,
    itemScale: 0.045,
    baseScale: 0.88,
    dimAmount: 0.18,
    blurAmount: 0,
    tiltAmount: 1.5,
    rotationAmount: 0,
  });

  assert.equal(layer2Stacked.complete, true);
  assert.equal(layer2Stacked.cards[0].depth, 2);
  assert.equal(layer2Stacked.cards[0].scale, 0.91);
  assert.equal(layer2Stacked.cards[1].depth, 1);
  assert.equal(layer2Stacked.cards[1].scale, 0.955);
  assert.equal(layer2Stacked.cards[2].depth, 0);
  assert.equal(layer2Stacked.cards[2].scale, 1);
});
