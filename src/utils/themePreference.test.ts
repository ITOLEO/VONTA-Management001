import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatThemeLabel,
  getToggledTheme,
  resolveThemeChoice,
} from './themePreference';

test('getToggledTheme switches cleanly between light and dark', () => {
  assert.equal(getToggledTheme('light'), 'dark');
  assert.equal(getToggledTheme('dark'), 'light');
});

test('resolveThemeChoice respects explicit light and dark values', () => {
  assert.equal(resolveThemeChoice('light'), 'light');
  assert.equal(resolveThemeChoice('dark'), 'dark');
});

test('formatThemeLabel returns expected human-readable labels', () => {
  assert.equal(formatThemeLabel('light'), 'Light');
  assert.equal(formatThemeLabel('dark'), 'Dark');
  assert.equal(formatThemeLabel('system'), 'System');
});
