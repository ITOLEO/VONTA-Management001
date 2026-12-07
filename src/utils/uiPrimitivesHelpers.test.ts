import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPercent,
  computeHorizontalOverflowState,
  formatFileSize,
  isExternalHref,
  matchesAcceptedFileType,
  resolveTabDirection,
} from './uiPrimitivesHelpers';

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(1.8 * 1024 * 1024), '1.8 MB');
  assert.equal(formatFileSize(12 * 1024 * 1024), '12 MB');
});

test('matchesAcceptedFileType validates extensions, wildcards, and exact MIME types', () => {
  assert.equal(matchesAcceptedFileType({ name: 'plan.pdf', type: 'application/pdf' }), true);
  assert.equal(
    matchesAcceptedFileType(
      { name: 'plan.PDF', type: 'application/pdf' },
      '.pdf,image/png,image/jpeg'
    ),
    true
  );
  assert.equal(
    matchesAcceptedFileType({ name: 'site.webp', type: 'image/webp' }, 'image/*'),
    true
  );
  assert.equal(
    matchesAcceptedFileType(
      { name: 'clip.mov', type: 'video/quicktime' },
      '.pdf,image/png,image/jpeg'
    ),
    false
  );
});

test('clampPercent keeps values within 0..100', () => {
  assert.equal(clampPercent(-5), 0);
  assert.equal(clampPercent(48.4), 48.4);
  assert.equal(clampPercent(150), 100);
  assert.equal(clampPercent(Number.NaN), 0);
});

test('resolveTabDirection returns +1 forward and -1 backward', () => {
  const order = ['overview', 'activity', 'settings'];
  assert.equal(resolveTabDirection(order, 'overview', 'settings'), 1);
  assert.equal(resolveTabDirection(order, 'settings', 'activity'), -1);
  assert.equal(resolveTabDirection(order, 'unknown', 'activity'), 1);
});

test('computeHorizontalOverflowState detects start and end scroll bounds', () => {
  assert.deepEqual(computeHorizontalOverflowState(0, 300, 300), {
    canScrollLeft: false,
    canScrollRight: false,
  });
  assert.deepEqual(computeHorizontalOverflowState(0, 520, 300), {
    canScrollLeft: false,
    canScrollRight: true,
  });
  assert.deepEqual(computeHorizontalOverflowState(60, 520, 300), {
    canScrollLeft: true,
    canScrollRight: true,
  });
  assert.deepEqual(computeHorizontalOverflowState(220, 520, 300), {
    canScrollLeft: true,
    canScrollRight: false,
  });
});

test('isExternalHref distinguishes external links from router paths', () => {
  assert.equal(isExternalHref('/demo/projects/paviliun-kerja'), false);
  assert.equal(isExternalHref('https://example.com/docs'), true);
  assert.equal(isExternalHref('mailto:team@vonta.app'), true);
  assert.equal(isExternalHref(undefined), false);
});
