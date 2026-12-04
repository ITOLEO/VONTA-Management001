import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HERO_WORKSPACE_MODULE_SUMMARIES,
  HERO_WORKSPACE_TABS,
  HERO_WORKSPACE_TOOLS,
  resolveHeroWorkspaceTool,
} from './heroWorkspacePreview';

test('hero workspace preview defines expected top bar tabs matching Workspace view', () => {
  assert.deepEqual(HERO_WORKSPACE_TABS, [
    'Overview',
    'Workspace',
    'PIN',
    'Warehouse',
    'Accounting',
    'Team',
    'Attendance',
  ]);
});

test('every non-Workspace tab resolves a complete VONTA Paviliun Kerja module summary', () => {
  for (const tab of HERO_WORKSPACE_TABS) {
    if (tab === 'Workspace') continue;
    const summary = HERO_WORKSPACE_MODULE_SUMMARIES[tab];
    assert.ok(summary.title.length > 0);
    assert.ok(summary.metrics.length === 3);
    assert.ok(summary.ctaPath.startsWith('/demo/projects/paviliun-kerja'));
  }
});

test('resolveHeroWorkspaceTool resolves active tool shortcut and hint cleanly', () => {
  assert.equal(HERO_WORKSPACE_TOOLS.length, 7);
  assert.equal(resolveHeroWorkspaceTool('cursor').shortcut, 'V');
  assert.equal(resolveHeroWorkspaceTool('measure').label, 'Measure');
  assert.equal(resolveHeroWorkspaceTool('measure').shortcut, 'M');
});
