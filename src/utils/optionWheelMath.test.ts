import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTicketPosition,
  clampWheelIndex,
  computeCardSwapSlot,
  computeCardSwapTransform,
  computeCircularOffset,
  computeTearDragState,
  computeTicketDragPosition,
  computeWheelItemTransform,
} from './optionWheelMath';

test('clampWheelIndex clamps bounds when loop is false and wraps when loop is true', () => {
  assert.equal(clampWheelIndex(-1, 5, false), 0);
  assert.equal(clampWheelIndex(8, 5, false), 4);
  assert.equal(clampWheelIndex(-1, 5, true), 4);
  assert.equal(clampWheelIndex(5, 5, true), 0);
});

test('computeCircularOffset returns shortest signed distance when looping', () => {
  assert.equal(computeCircularOffset(0, 4, 5, true), 1);
  assert.equal(computeCircularOffset(4, 0, 5, true), -1);
  assert.equal(computeCircularOffset(0, 4, 5, false), -4);
});

test('computeWheelItemTransform keeps active item crisp, unblurred, and horizontal while curving neighbors', () => {
  const cfg = {
    fontSizeRem: 2.35,
    spacing: 1.4,
    curve: 1,
    tilt: 6,
    blur: 2,
    fade: 0.25,
    inset: 40,
    side: 'left' as const,
  };

  const active = computeWheelItemTransform(0, cfg);
  assert.equal(active.isActive, true);
  assert.equal(active.blurPx, 0);
  assert.equal(active.rotateDeg, 0);
  assert.equal(active.opacity, 1);
  assert.equal(active.x, 40);

  const above = computeWheelItemTransform(-1, cfg);
  const below = computeWheelItemTransform(1, cfg);
  assert.equal(above.isActive, false);
  assert.equal(above.rotateDeg, -6);
  assert.equal(below.rotateDeg, 6);
  assert.ok(above.blurPx > 0);
  assert.ok(above.x < active.x);
  assert.ok(below.opacity < 1);
});

test('computeTearDragState resists small pulls and detaches once threshold is crossed', () => {
  const lightPull = computeTearDragState(4, 10, 30, 0.45, 30);
  assert.equal(lightPull.shouldDetach, false);
  assert.ok(lightPull.progress > 0 && lightPull.progress < 0.5);

  const strongPull = computeTearDragState(30, 85, 30, 0.45, 30);
  assert.equal(strongPull.shouldDetach, true);
  assert.equal(strongPull.progress, 1);
  assert.ok(strongPull.rotateDeg > 15);
});

test('computeTicketDragPosition applies soft rubber-band resistance and velocity tilt while clampTicketPosition settles within bounds', () => {
  const bounds = { maxX: 150, maxY: 95 };
  const inside = computeTicketDragPosition(60, -30, 10, bounds);
  assert.equal(inside.x, 60);
  assert.equal(inside.y, -30);
  assert.ok(inside.tiltDeg > 0 && inside.tiltDeg <= 8);

  const over = computeTicketDragPosition(250, -195, 40, bounds);
  assert.ok(over.x > 150 && over.x < 250);
  assert.ok(over.y < -95 && over.y > -195);
  assert.equal(over.tiltDeg, 8);

  const settled = clampTicketPosition(over.x, over.y, bounds);
  assert.deepEqual(settled, { x: 150, y: -95 });
});

test('computeCardSwapSlot cycles circularly around the active index', () => {
  assert.equal(computeCardSwapSlot(2, 2, 5), 0);
  assert.equal(computeCardSwapSlot(3, 2, 5), 1);
  assert.equal(computeCardSwapSlot(4, 2, 5), 2);
  assert.equal(computeCardSwapSlot(0, 2, 5), 3);
  assert.equal(computeCardSwapSlot(1, 2, 5), 4);
});

test('computeCardSwapTransform places front card at origin, stacks back cards diagonally with dim, and spreads on hover', () => {
  const baseCfg = {
    cardDistance: 60,
    verticalDistance: 70,
    depth: 90,
    skewAmount: 6,
    visibleCards: 4,
    hoverSpread: 0.12,
    dim: 0.5,
    blur: 1.8,
    isHovered: false,
  };

  const front = computeCardSwapTransform(0, 5, baseCfg);
  assert.equal(front.visible, true);
  assert.equal(front.x, 0);
  assert.equal(front.y, 0);
  assert.equal(front.z, 0);
  assert.equal(front.dimOverlay, 0);
  assert.equal(front.blurPx, 0);
  assert.equal(front.opacity, 1);

  const third = computeCardSwapTransform(2, 5, baseCfg);
  assert.equal(third.visible, true);
  assert.equal(third.x, 120);
  assert.equal(third.y, -140);
  assert.equal(third.z, -180);
  assert.ok(third.dimOverlay > 0);
  assert.ok(third.blurPx > 0);
  assert.ok(third.zIndex < front.zIndex);

  const hoveredThird = computeCardSwapTransform(2, 5, { ...baseCfg, isHovered: true });
  assert.ok(hoveredThird.x > third.x);
  assert.ok(hoveredThird.y < third.y);

  const hiddenFifth = computeCardSwapTransform(4, 5, baseCfg);
  assert.equal(hiddenFifth.visible, false);
  assert.equal(hiddenFifth.opacity, 0);
  assert.ok(hiddenFifth.blurPx > third.blurPx);
});

