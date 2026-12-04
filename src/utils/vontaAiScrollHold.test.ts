import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeClampedWheelScrollTarget,
  computeVontaAiHoldScrollY,
  resolveVontaAiScrollHoldPhase,
} from './vontaAiScrollHold';

test('computeVontaAiHoldScrollY frames VONTA AI heading cleanly below fixed navbar', () => {
  const desktopHoldY = computeVontaAiHoldScrollY({
    scrollY: 5700,
    headTopPx: 410,
    viewportHeightPx: 900,
    isCompact: false,
  });
  // headTopDoc = 6110, clearance ~81px -> ~6029
  assert.ok(desktopHoldY >= 6020 && desktopHoldY <= 6040, `got ${desktopHoldY}`);

  const mobileHoldY = computeVontaAiHoldScrollY({
    scrollY: 7000,
    headTopPx: 200,
    viewportHeightPx: 844,
    isCompact: true,
  });
  assert.equal(mobileHoldY, 7128);
});

test('resolveVontaAiScrollHoldPhase holds once arrived until revealCompleted, then releases and resets on scroll-up', () => {
  const beforeArrival = resolveVontaAiScrollHoldPhase({
    currentPhase: 'idle',
    arrivedAtAiArea: false,
    stickyProgress: 0.7,
    revealCompleted: false,
    reducedMotion: false,
    bypassedFromBelow: false,
  });
  assert.equal(beforeArrival.phase, 'idle');

  const whileRevealing = resolveVontaAiScrollHoldPhase({
    currentPhase: 'idle',
    arrivedAtAiArea: true,
    stickyProgress: 0.98,
    revealCompleted: false,
    reducedMotion: false,
    bypassedFromBelow: false,
  });
  assert.equal(whileRevealing.phase, 'holding');

  const afterPixelReveal = resolveVontaAiScrollHoldPhase({
    currentPhase: 'holding',
    arrivedAtAiArea: true,
    stickyProgress: 1.0,
    revealCompleted: true,
    reducedMotion: false,
    bypassedFromBelow: false,
  });
  assert.equal(afterPixelReveal.phase, 'released');

  // Staying below stays released even if sticky stays at 1
  const staysReleased = resolveVontaAiScrollHoldPhase({
    currentPhase: 'released',
    arrivedAtAiArea: true,
    stickyProgress: 1.0,
    revealCompleted: true,
    reducedMotion: false,
    bypassedFromBelow: false,
  });
  assert.equal(staysReleased.phase, 'released');

  // Scrolling back up above 0.88 resets back to idle
  const resetOnUp = resolveVontaAiScrollHoldPhase({
    currentPhase: 'released',
    arrivedAtAiArea: false,
    stickyProgress: 0.82,
    revealCompleted: false,
    reducedMotion: false,
    bypassedFromBelow: false,
  });
  assert.equal(resetOnUp.phase, 'idle');
  assert.equal(resetOnUp.bypassedFromBelow, false);
});

test('resolveVontaAiScrollHoldPhase skips hold for reducedMotion or initial deep-link below section', () => {
  const reduced = resolveVontaAiScrollHoldPhase({
    currentPhase: 'idle',
    arrivedAtAiArea: true,
    stickyProgress: 1,
    revealCompleted: false,
    reducedMotion: true,
    bypassedFromBelow: false,
  });
  assert.equal(reduced.phase, 'released');

  const deepLinked = resolveVontaAiScrollHoldPhase({
    currentPhase: 'idle',
    arrivedAtAiArea: true,
    stickyProgress: 1,
    revealCompleted: false,
    reducedMotion: false,
    bypassedFromBelow: true,
  });
  assert.equal(deepLinked.phase, 'released');
});

test('computeClampedWheelScrollTarget allows upward scroll and pre-hold approach, clamps at holdScrollY', () => {
  // Upward wheel passes through freely
  assert.equal(computeClampedWheelScrollTarget(6030, -120, 6030, true), null);

  // Downward wheel while not holding passes through
  assert.equal(computeClampedWheelScrollTarget(6030, 120, 6030, false), null);

  // Downward approach well before holdScrollY passes through
  assert.equal(computeClampedWheelScrollTarget(5800, 100, 6030, true), null);

  // Downward flick that would cross holdScrollY clamps cleanly right onto holdScrollY
  assert.equal(computeClampedWheelScrollTarget(5950, 200, 6030, true), 6030);

  // Already at or past holdScrollY clamps right to holdScrollY
  assert.equal(computeClampedWheelScrollTarget(6030, 90, 6030, true), 6030);
});
