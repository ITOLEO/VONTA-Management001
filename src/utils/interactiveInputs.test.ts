import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPhoneTypingGuide,
  clampScrubValue,
  computeRubberBandStrain,
  createPasswordRules,
  estimateStrength,
  evaluateScrubExpression,
  formatNational,
  formatPhoneNumber,
  formatScrubValue,
  generateStrongPassword,
  matchesPhoneQuery,
  parsePhoneNumber,
  PHONE_COUNTRIES_BY_ISO,
  snapScrubValue,
  splitHighlightMatches,
  statusOfPhone,
} from './interactiveInputs';

test('PasswordStrength rules and scoring evaluate weak to strong accurately', () => {
  const rules = createPasswordRules(12);
  assert.equal(estimateStrength('', 12, rules).score, 0);
  assert.equal(estimateStrength('abc', 12, rules).score, 1);
  assert.equal(estimateStrength('abcdefgh', 12, rules).score, 2);
  assert.equal(estimateStrength('Abcdefgh1234', 12, rules).score, 3);
  assert.equal(estimateStrength('Abcdefgh123!', 12, rules).score, 4);
  assert.equal(estimateStrength('Abcdefgh123!', 12, rules).label, 'Strong');
  assert.equal(rules[0]!.remaining?.('abcde'), 7);
  assert.equal(rules[0]!.remaining?.('abcdefghijkl'), 0);
});

test('generateStrongPassword satisfies all 4 default password rules', () => {
  const rules = createPasswordRules(12);
  const generated = generateStrongPassword(16);
  assert.equal(generated.length, 16);
  for (const rule of rules) {
    assert.equal(rule.test(generated), true, `Expected rule ${rule.id} to pass`);
  }
  assert.equal(estimateStrength(generated, 12, rules).score, 4);
});

test('PhoneInput parses international numbers, strips trunk zeros, and formats Indonesia & US', () => {
  const id = PHONE_COUNTRIES_BY_ISO.get('ID')!;
  const us = PHONE_COUNTRIES_BY_ISO.get('US')!;
  const sg = PHONE_COUNTRIES_BY_ISO.get('SG')!;

  assert.equal(formatNational(id, '81234567890'), '812-3456-7890');
  assert.equal(formatNational(us, '2015550123'), '(201) 555-0123');
  assert.equal(statusOfPhone(id, '81234567890'), 'valid');
  assert.equal(statusOfPhone(id, '81234'), 'incomplete');

  const parsedId = parsePhoneNumber('+62 (0)812 3456 7890');
  assert.ok(parsedId);
  assert.equal(parsedId.country.iso, 'ID');
  assert.equal(parsedId.national, '81234567890');

  const parsedCa = parsePhoneNumber('+1 416 555 0123');
  assert.ok(parsedCa);
  assert.equal(parsedCa.country.iso, 'CA');

  assert.equal(formatPhoneNumber('+6581234567'), '+65 8123 4567');
  assert.equal(matchesPhoneQuery(id, '+62'), true);
  assert.equal(matchesPhoneQuery(sg, 'singapore'), true);
  assert.equal(matchesPhoneQuery(sg, 'indonesia'), false);

  const guide = buildPhoneTypingGuide(us, '201', '(201');
  assert.equal(guide, ') 555-0123');
});

test('ScrubInput evaluates safe arithmetic expressions, clamping, snapping, and strain', () => {
  assert.equal(evaluateScrubExpression('42'), 42);
  assert.equal(evaluateScrubExpression('42 + 18'), 60);
  assert.equal(evaluateScrubExpression('12 * 2.5'), 30);
  assert.equal(evaluateScrubExpression('(100 - 20) / 4'), 20);
  assert.equal(evaluateScrubExpression('-3.5 + 1.5'), -2);
  assert.equal(evaluateScrubExpression('45abc'), null);
  assert.equal(evaluateScrubExpression('45deg'), 45);
  assert.equal(evaluateScrubExpression('45°'), 45);
  assert.equal(evaluateScrubExpression('10 / 0'), null);
  assert.equal(evaluateScrubExpression('alert(1)'), null);

  assert.equal(clampScrubValue(120, 25, 100), 100);
  assert.equal(clampScrubValue(10, 25, 100), 25);
  assert.equal(snapScrubValue(1.24, 0.1), 1.2);
  assert.equal(formatScrubValue(-0), '0');

  const strainPos = computeRubberBandStrain(120, 7);
  assert.ok(strainPos > 0 && strainPos < 7);
  assert.equal(computeRubberBandStrain(0, 7), 0);
});

test('ExpandingSearch splits highlight matches case-insensitively', () => {
  const segs = splitHighlightMatches('A-03 Ground Floor Plan', 'a-03');
  assert.deepEqual(segs, [
    { text: 'A-03', match: true },
    { text: ' Ground Floor Plan', match: false },
  ]);
  assert.deepEqual(splitHighlightMatches('Ruang Rapat', ''), [
    { text: 'Ruang Rapat', match: false },
  ]);
});
