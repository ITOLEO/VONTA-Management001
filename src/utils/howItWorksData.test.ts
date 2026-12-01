import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOW_IT_WORKS_STEPS,
  getAdjacentHowItWorksIndex,
  resolveHowItWorksStep,
} from './howItWorksData';

test('HOW_IT_WORKS_STEPS provides 5 complete VONTA workflow items with unique IDs and demo routes', () => {
  assert.equal(HOW_IT_WORKS_STEPS.length, 5);
  const ids = new Set(HOW_IT_WORKS_STEPS.map((item) => item.id));
  assert.equal(ids.size, 5);

  for (const item of HOW_IT_WORKS_STEPS) {
    assert.ok(item.tabLabel.length > 0);
    assert.ok(item.overviewParagraphs.length >= 2);
    assert.ok(item.workflowSteps.length >= 3);
    assert.ok(item.expectPoints.length >= 3);
    assert.ok(item.path.startsWith('/demo/projects/paviliun-kerja/'));
  }
});

test('getAdjacentHowItWorksIndex wraps cleanly across tab boundaries', () => {
  assert.equal(getAdjacentHowItWorksIndex(0, 'prev', 5), 4);
  assert.equal(getAdjacentHowItWorksIndex(4, 'next', 5), 0);
  assert.equal(getAdjacentHowItWorksIndex(2, 'next', 5), 3);
  assert.equal(getAdjacentHowItWorksIndex(2, 'prev', 5), 1);
});

test('resolveHowItWorksStep clamps out-of-range indices safely', () => {
  assert.equal(resolveHowItWorksStep(-4).id, HOW_IT_WORKS_STEPS[0].id);
  assert.equal(resolveHowItWorksStep(99).id, HOW_IT_WORKS_STEPS[4].id);
  assert.equal(resolveHowItWorksStep(1).id, HOW_IT_WORKS_STEPS[1].id);
});
