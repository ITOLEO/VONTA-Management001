import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShortcutUpdate,
  createDefaultShortcutMap,
  deserializeShortcutMap,
  formatShortcut,
  keyId,
  matchesShortcut,
  normalizeShortcut,
  resolveProjectBaseFromPathname,
  SHORTCUT_DEFINITIONS,
  shortcutFromEvent,
  shortcutTokens,
} from './shortcutRegistry';

test('default shortcut definitions have unique non-empty defaults', () => {
  const seen = new Set<string>();
  for (const def of SHORTCUT_DEFINITIONS) {
    const norm = normalizeShortcut(def.defaultShortcut, 'other');
    assert.ok(norm.length > 0, `expected non-empty default for ${def.id}`);
    assert.equal(seen.has(norm), false, `duplicate default shortcut "${norm}" on ${def.id}`);
    seen.add(norm);
  }
});

test('keyId and shortcutFromEvent read physical key codes consistently across platforms', () => {
  assert.equal(keyId({ key: '˚', code: 'KeyK' }), 'k');
  assert.equal(keyId({ key: '1', code: 'Digit1' }), '1');
  assert.equal(keyId({ key: 'CapsLock', code: 'CapsLock' }), null);

  const winCtrlK = shortcutFromEvent(
    { key: 'k', code: 'KeyK', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false },
    'other'
  );
  assert.equal(winCtrlK, 'mod+k');

  const macCmdShiftZ = shortcutFromEvent(
    { key: 'z', code: 'KeyZ', ctrlKey: false, metaKey: true, altKey: false, shiftKey: true },
    'mac'
  );
  assert.equal(macCmdShiftZ, 'mod+shift+z');

  assert.equal(
    matchesShortcut(
      { key: 'j', code: 'KeyJ', ctrlKey: false, metaKey: false, altKey: true, shiftKey: false },
      'alt+j',
      'other'
    ),
    true
  );
});

test('shortcutTokens and formatShortcut render platform-appropriate keycaps', () => {
  const macFmt = formatShortcut('mod+shift+k', 'mac');
  assert.equal(macFmt.text, '⇧⌘K');
  assert.equal(macFmt.spoken, 'Shift Command K');

  const winFmt = formatShortcut('mod+shift+k', 'other');
  assert.equal(winFmt.text, 'Ctrl+Shift+K');
  assert.equal(winFmt.spoken, 'Control Shift K');

  const dotTokens = shortcutTokens('mod+.', 'other');
  assert.deepEqual(
    dotTokens.map((t) => t.label),
    ['Ctrl', '.']
  );
});

test('applyShortcutUpdate replaces conflicting binding cleanly when confirmed', () => {
  const initial = createDefaultShortcutMap();
  const next = applyShortcutUpdate(initial, 'openSearch', 'alt+2', 'other', 'Go to 3D Workspace');
  assert.equal(next.openSearch, 'alt+2');
  assert.equal(next.goWorkspace, null);
});

test('deserializeShortcutMap restores persisted overrides and keeps missing defaults', () => {
  const raw = JSON.stringify({ openSearch: 'alt+j', wsToolPencil: null });
  const restored = deserializeShortcutMap(raw);
  assert.equal(restored.openSearch, 'alt+j');
  assert.equal(restored.wsToolPencil, null);
  assert.equal(restored.toggleSidebar, 'mod+.');
});

test('resolveProjectBaseFromPathname extracts demo and live project prefixes safely', () => {
  assert.equal(
    resolveProjectBaseFromPathname('/demo/projects/paviliun-kerja/settings'),
    '/demo/projects/paviliun-kerja'
  );
  assert.equal(
    resolveProjectBaseFromPathname('/projects/proj-123/spatial'),
    '/projects/proj-123'
  );
  assert.equal(resolveProjectBaseFromPathname('/projects/new'), null);
  assert.equal(resolveProjectBaseFromPathname('/demo/profile'), null);
});
