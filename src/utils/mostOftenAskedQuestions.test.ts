import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOST_OFTEN_ASKED_ITEMS,
  FAQ_REACTION_META,
  computeFaqMarqueePauseState,
  formatReactionSummary,
} from './mostOftenAskedQuestions';

test('MOST_OFTEN_ASKED_ITEMS contains unique vivid colorful profile gradients and varied realistic reaction totals', () => {
  assert.ok(MOST_OFTEN_ASKED_ITEMS.length >= 6);
  const gradients = new Set(MOST_OFTEN_ASKED_ITEMS.map((item) => item.avatarGradient));
  assert.equal(gradients.size, MOST_OFTEN_ASKED_ITEMS.length);

  const totals = MOST_OFTEN_ASKED_ITEMS.map((item) => {
    assert.ok(item.question.trim().length > 10);
    assert.ok(item.answer.trim().length > 20);
    assert.ok(item.authorName.trim().length > 2);
    assert.ok(!/\b(database|backend|frontend|source code)\b/i.test(item.answer));
    return item.initialReactions.reduce((sum, r) => sum + r.count, 0);
  });

  assert.ok(totals.includes(0));
  assert.ok(totals.includes(1));
  assert.ok(new Set(totals).size >= 5);
});

test('formatReactionSummary aggregates totals and viewer reaction labels cleanly', () => {
  assert.equal(
    formatReactionSummary(
      [
        { id: 'celebrate', count: 12, reacted: false },
        { id: 'like', count: 9, reacted: false },
        { id: 'insightful', count: 4, reacted: true },
        { id: 'curious', count: 1, reacted: false },
      ],
      FAQ_REACTION_META
    ),
    '26 reactions · You reacted with Insightful'
  );

  assert.equal(
    formatReactionSummary(
      [
        { id: 'celebrate', count: 1, reacted: false },
      ],
      FAQ_REACTION_META
    ),
    '1 reaction'
  );

  assert.equal(formatReactionSummary([], FAQ_REACTION_META), '0 reactions');
});

test('computeFaqMarqueePauseState pauses on hover, focus, open picker, or reduced motion', () => {
  assert.equal(
    computeFaqMarqueePauseState({
      hoveredCardKey: null,
      focusedCardKey: null,
      openPickerCardKey: null,
      prefersReducedMotion: false,
    }),
    false
  );
  assert.equal(
    computeFaqMarqueePauseState({
      hoveredCardKey: '0-blueprint-calibration',
      focusedCardKey: null,
      openPickerCardKey: null,
      prefersReducedMotion: false,
    }),
    true
  );
  assert.equal(
    computeFaqMarqueePauseState({
      hoveredCardKey: null,
      focusedCardKey: null,
      openPickerCardKey: '1-field-pin-proof',
      prefersReducedMotion: false,
    }),
    true
  );
  assert.equal(
    computeFaqMarqueePauseState({
      hoveredCardKey: null,
      focusedCardKey: null,
      openPickerCardKey: null,
      prefersReducedMotion: true,
    }),
    true
  );
});
