import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDismissDialog,
  DEFAULT_TOAST_DURATION_MS,
  dismissToastById,
  enqueueToast,
  pinStatusToExplanationKey,
  resolveStatusExplanation,
  shouldSwipeDismissToast,
} from './feedbackPrimitives';

test('enqueueToast appends toasts, caps queue length, and updates existing ids', () => {
  const t1 = enqueueToast([], { id: 'a', title: 'Draft saved', description: 'Ready later.' }, 1000, 2);
  assert.equal(t1.length, 1);
  assert.equal(t1[0].tone, 'success');
  assert.equal(t1[0].durationMs, DEFAULT_TOAST_DURATION_MS);

  const t2 = enqueueToast(t1, { id: 'b', title: 'Second' }, 2000, 2);
  const t3 = enqueueToast(t2, { id: 'c', title: 'Third' }, 3000, 2);
  assert.deepEqual(
    t3.map((item) => item.id),
    ['b', 'c'],
  );

  const updated = enqueueToast(t3, { id: 'b', title: 'Updated B', tone: 'info' }, 4000, 2);
  assert.equal(updated.length, 2);
  assert.equal(updated[0].title, 'Updated B');
  assert.equal(updated[0].tone, 'info');
});

test('dismissToastById removes matching toast without mutating others', () => {
  const initial = enqueueToast(
    enqueueToast([], { id: 'a', title: 'One' }, 100),
    { id: 'b', title: 'Two' },
    200,
  );
  const next = dismissToastById(initial, 'a');
  assert.deepEqual(
    next.map((item) => item.id),
    ['b'],
  );
});

test('shouldSwipeDismissToast dismisses on downward or horizontal distance or velocity', () => {
  assert.equal(
    shouldSwipeDismissToast({ offsetX: 0, offsetY: 12, velocityX: 0, velocityY: 40 }),
    false,
  );
  assert.equal(
    shouldSwipeDismissToast({ offsetX: 0, offsetY: 48, velocityX: 0, velocityY: 20 }),
    true,
  );
  assert.equal(
    shouldSwipeDismissToast({ offsetX: 0, offsetY: 10, velocityX: 0, velocityY: 320 }),
    true,
  );
  assert.equal(
    shouldSwipeDismissToast({ offsetX: -70, offsetY: 0, velocityX: -10, velocityY: 0 }),
    true,
  );
});

test('canDismissDialog prevents close while busy or explicitly locked', () => {
  assert.equal(canDismissDialog({}), true);
  assert.equal(canDismissDialog({ busy: true }), false);
  assert.equal(canDismissDialog({ preventClose: true }), false);
});

test('pinStatusToExplanationKey maps workflow statuses to deterministic copy', () => {
  assert.equal(pinStatusToExplanationKey('Open'), 'pin-open');
  assert.equal(pinStatusToExplanationKey('In progress'), 'pin-in-progress');
  assert.equal(pinStatusToExplanationKey('Pending QC'), 'pin-pending-qc');
  assert.equal(pinStatusToExplanationKey('Approved'), 'pin-approved');

  const qcCopy = resolveStatusExplanation(pinStatusToExplanationKey('Pending QC'));
  assert.equal(qcCopy.title, 'Ready for review');
  assert.ok(qcCopy.description.length > 10);
});
