import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDays,
  clampDateToBounds,
  dayDiff,
  formatIsoDateLocal,
  formatIsoRangePair,
  orderedDateRange,
  parseIsoDateLocal,
  parseIsoRangePair,
  sameDay,
  shiftMonthsClamped,
} from './datePickerHelpers.ts';

test('parseIsoDateLocal and formatIsoDateLocal round-trip valid local dates without UTC drift', () => {
  const parsed = parseIsoDateLocal('2026-11-20');
  assert.ok(parsed);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 10);
  assert.equal(parsed.getDate(), 20);
  assert.equal(formatIsoDateLocal(parsed), '2026-11-20');

  assert.equal(parseIsoDateLocal('2026-02-30'), undefined);
  assert.equal(parseIsoDateLocal('not-a-date'), undefined);
  assert.equal(parseIsoDateLocal(''), undefined);
});

test('parseIsoRangePair normalizes reversed or partial ISO bounds cleanly', () => {
  const reversed = parseIsoRangePair('2026-12-06', '2026-11-30');
  assert.ok(reversed);
  assert.deepEqual(formatIsoRangePair(reversed), {
    from: '2026-11-30',
    to: '2026-12-06',
  });

  const singleFrom = parseIsoRangePair('2026-12-01', '');
  assert.ok(singleFrom);
  assert.deepEqual(formatIsoRangePair(singleFrom), {
    from: '2026-12-01',
    to: '2026-12-01',
  });

  assert.equal(parseIsoRangePair('', ''), null);
  assert.deepEqual(formatIsoRangePair(null), { from: '', to: '' });
});

test('dayDiff, sameDay, shiftMonthsClamped, and clampDateToBounds handle edge dates', () => {
  const start = new Date(2026, 0, 31);
  const feb = shiftMonthsClamped(start, 1);
  assert.equal(formatIsoDateLocal(feb), '2026-02-28');

  const d1 = new Date(2026, 10, 30);
  const d2 = addDays(d1, 6);
  assert.equal(dayDiff(d2, d1), 6);
  assert.equal(sameDay(d1, new Date(2026, 10, 30, 18, 30)), true);

  const clamped = clampDateToBounds(
    new Date(2026, 10, 1),
    new Date(2026, 10, 10),
    new Date(2026, 10, 20)
  );
  assert.equal(formatIsoDateLocal(clamped), '2026-11-10');

  const ordered = orderedDateRange(d2, d1);
  assert.equal(formatIsoDateLocal(ordered.start), '2026-11-30');
  assert.equal(formatIsoDateLocal(ordered.end), '2026-12-06');
});
