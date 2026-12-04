import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_REVEAL_SNAPSHOT,
  computeChaseCardEntry,
  evaluateDownwardReveal,
} from './downwardScrollReveal';

test('evaluateDownwardReveal animates on downward entry, stays visible scrolling up, and re-triggers after scrolling back above', () => {
  const vh = 900;

  // 1. Starts below viewport: hidden & armed
  let state = evaluateDownwardReveal(INITIAL_REVEAL_SNAPSHOT, {
    top: 1200,
    bottom: 1600,
    viewportHeight: vh,
  });
  assert.deepEqual(state, { visible: false, runId: 0, animate: false });

  // 2. Scrolls DOWN into viewport: triggers animation (runId 1)
  state = evaluateDownwardReveal(state, {
    top: 680,
    bottom: 1080,
    viewportHeight: vh,
  });
  assert.deepEqual(state, { visible: true, runId: 1, animate: true });

  // 3. Scrolls DOWN past element (completely above viewport): stays visible
  state = evaluateDownwardReveal(state, {
    top: -500,
    bottom: -100,
    viewportHeight: vh,
  });
  assert.equal(state.visible, true);
  assert.equal(state.runId, 1);

  // 4. Scrolls UP back into viewport from top: stays visible, does NOT re-trigger
  state = evaluateDownwardReveal(state, {
    top: 120,
    bottom: 520,
    viewportHeight: vh,
  });
  assert.equal(state.visible, true);
  assert.equal(state.runId, 1);

  // Still visible while near bottom edge while scrolling up (hysteresis)
  state = evaluateDownwardReveal(state, {
    top: 860,
    bottom: 1260,
    viewportHeight: vh,
  });
  assert.equal(state.visible, true);
  assert.equal(state.runId, 1);

  // 5. Scrolls UP completely above element (element exits below viewport): silently re-arms
  state = evaluateDownwardReveal(state, {
    top: 940,
    bottom: 1340,
    viewportHeight: vh,
  });
  assert.deepEqual(state, { visible: false, runId: 1, animate: false });

  // 6. Scrolls DOWN again into viewport: re-triggers freshly (runId 2)
  state = evaluateDownwardReveal(state, {
    top: 700,
    bottom: 1100,
    viewportHeight: vh,
  });
  assert.deepEqual(state, { visible: true, runId: 2, animate: true });
});

test('evaluateDownwardReveal snaps visible without animation when initially mounted already above viewport', () => {
  const state = evaluateDownwardReveal(INITIAL_REVEAL_SNAPSHOT, {
    top: -400,
    bottom: -40,
    viewportHeight: 900,
  });
  assert.deepEqual(state, { visible: true, runId: 0, animate: false });
});

test('computeChaseCardEntry creates one-by-one sequential chasing delays from right to left', () => {
  const cards = [0, 1, 2, 3, 4].map((i) => computeChaseCardEntry(i, 5, 0.11));

  // Delays strictly increase from card 0 (lead) to card 4 (tail)
  for (let i = 1; i < cards.length; i += 1) {
    assert.ok(cards[i].delaySec > cards[i - 1].delaySec, `card ${i} should chase after card ${i - 1}`);
    assert.ok(cards[i].startX > 0, `card ${i} must enter from the right (+X)`);
    assert.ok(cards[i].startX < cards[i - 1].startX, `leading cards sweep further from the right`);
  }
  assert.equal(cards[0].delaySec, 0);
  assert.equal(cards[4].delaySec, 0.44);
});

test('evaluateDownwardReveal suppresses entrance animation when scrolling up from bottom to head', () => {
  const vh = 900;

  // Even if element was not yet revealed, upward scroll snaps visible without animation
  const upState = evaluateDownwardReveal(INITIAL_REVEAL_SNAPSHOT, {
    top: 400,
    bottom: 520,
    viewportHeight: vh,
    scrollDirection: 'up',
  });
  assert.deepEqual(upState, { visible: true, runId: 0, animate: false });

  // Once user returns to head (element exits below viewport), it re-arms cleanly
  const rearmed = evaluateDownwardReveal(upState, {
    top: 940,
    bottom: 1060,
    viewportHeight: vh,
    scrollDirection: 'up',
  });
  assert.deepEqual(rearmed, { visible: false, runId: 0, animate: false });

  // Next downward scroll from head to bottom triggers animation cleanly
  const downState = evaluateDownwardReveal(rearmed, {
    top: 660,
    bottom: 780,
    viewportHeight: vh,
    scrollDirection: 'down',
  });
  assert.deepEqual(downState, { visible: true, runId: 1, animate: true });
});

test('evaluateDownwardReveal snaps visible without animation on initial mid-page mount', () => {
  const deepLinked = evaluateDownwardReveal(INITIAL_REVEAL_SNAPSHOT, {
    top: 320,
    bottom: 420,
    viewportHeight: 900,
    scrollDirection: 'init',
    initialScrollY: 1200,
  });
  assert.deepEqual(deepLinked, { visible: true, runId: 0, animate: false });
});
