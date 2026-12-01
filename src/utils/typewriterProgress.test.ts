import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTypedCharCount,
  countTotalCharacters,
  sliceSegmentedText,
} from './typewriterProgress';

test('countTotalCharacters sums lengths across all segments', () => {
  assert.equal(countTotalCharacters(['Hello', 'World!']), 11);
  assert.equal(countTotalCharacters([]), 0);
});

test('computeTypedCharCount clamps start, midpoint, and completion', () => {
  assert.equal(computeTypedCharCount(0, 100, 1800), 0);
  assert.equal(computeTypedCharCount(-50, 100, 1800), 0);
  assert.equal(computeTypedCharCount(900, 100, 1800), 50);
  assert.equal(computeTypedCharCount(1800, 100, 1800), 100);
  assert.equal(computeTypedCharCount(2500, 100, 1800), 100);
  assert.equal(computeTypedCharCount(10, 0, 1800), 0);
  assert.equal(computeTypedCharCount(10, 50, 0), 50);
});

test('sliceSegmentedText streams sequentially across title and paragraphs', () => {
  const segments = ['Sheet', 'Anchor every sheet.', 'Second paragraph.'];

  const atZero = sliceSegmentedText(segments, 0);
  assert.deepEqual(atZero.texts, ['', '', '']);
  assert.equal(atZero.activeSegmentIndex, 0);
  assert.equal(atZero.done, false);

  const midFirst = sliceSegmentedText(segments, 3);
  assert.deepEqual(midFirst.texts, ['She', '', '']);
  assert.equal(midFirst.activeSegmentIndex, 0);
  assert.equal(midFirst.done, false);

  const midSecond = sliceSegmentedText(segments, 11);
  assert.deepEqual(midSecond.texts, ['Sheet', 'Anchor', '']);
  assert.equal(midSecond.activeSegmentIndex, 1);
  assert.equal(midSecond.done, false);

  const atEnd = sliceSegmentedText(segments, 999);
  assert.deepEqual(atEnd.texts, segments);
  assert.equal(atEnd.activeSegmentIndex, -1);
  assert.equal(atEnd.done, true);
});
