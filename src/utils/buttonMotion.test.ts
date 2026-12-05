import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeButtonPressScale,
  isAnchorButtonElement,
  resolveActionButtonState,
} from './buttonMotion';

test('computeButtonPressScale scales tactile push inversely with width', () => {
  assert.equal(computeButtonPressScale(36), 0.96);
  assert.equal(computeButtonPressScale(48), 0.96);
  assert.equal(computeButtonPressScale(120), 0.97);
  assert.equal(computeButtonPressScale(220), 0.97);
  assert.equal(computeButtonPressScale(221), 0.985);
  assert.equal(computeButtonPressScale(0), 0.97);
  assert.equal(computeButtonPressScale(Number.NaN), 0.97);
});

test('isAnchorButtonElement detects triggers anchoring popovers or menus', () => {
  assert.equal(isAnchorButtonElement({}), false);
  assert.equal(isAnchorButtonElement({ ariaHasPopup: 'false' }), false);
  assert.equal(isAnchorButtonElement({ ariaHasPopup: true }), true);
  assert.equal(isAnchorButtonElement({ ariaHasPopup: 'menu' }), true);
  assert.equal(isAnchorButtonElement({ role: 'combobox' }), true);
  assert.equal(isAnchorButtonElement({ dataState: 'open' }), true);
});

test('resolveActionButtonState maps idle, pending, and success phases cleanly', () => {
  const labels = {
    label: 'Copy link',
    pendingLabel: 'Copying…',
    successLabel: 'Copied',
  };

  assert.deepEqual(resolveActionButtonState('idle', labels), {
    text: 'Copy link',
    announcement: '',
  });
  assert.deepEqual(resolveActionButtonState('pending', labels), {
    text: 'Copying…',
    announcement: 'Copying…',
  });
  assert.deepEqual(
    resolveActionButtonState('pending', { label: 'Apply', successLabel: 'Applied' }),
    {
      text: 'Apply',
      announcement: 'Apply',
    }
  );
  assert.deepEqual(resolveActionButtonState('success', labels), {
    text: 'Copied',
    announcement: 'Copied',
  });
});
