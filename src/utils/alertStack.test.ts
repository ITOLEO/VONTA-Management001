import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALERT_AUTO_DISMISS_MS,
  createStackedAlert,
  pushStackedAlert,
  removeStackedAlert,
} from './alertStack.ts';

test('ALERT_AUTO_DISMISS_MS is 4000ms (4 seconds)', () => {
  assert.equal(ALERT_AUTO_DISMISS_MS, 4000);
});

test('pushStackedAlert stacks duplicate notifications on repeated rapid clicks', () => {
  const first = createStackedAlert('a1', 'warning', 'Contractor sign-in required', 'Details', 100);
  const second = createStackedAlert('a2', 'warning', 'Contractor sign-in required', 'Details', 120);
  const third = createStackedAlert('a3', 'warning', 'Contractor sign-in required', 'Details', 140);

  let stack = pushStackedAlert([], first);
  stack = pushStackedAlert(stack, second);
  stack = pushStackedAlert(stack, third);

  assert.equal(stack.length, 3);
  assert.deepEqual(
    stack.map((item) => item.id),
    ['a3', 'a2', 'a1']
  );
});

test('removeStackedAlert removes only the dismissed notification by id', () => {
  const a1 = createStackedAlert('a1', 'warning', 'Notice');
  const a2 = createStackedAlert('a2', 'warning', 'Notice');
  const stack = pushStackedAlert(pushStackedAlert([], a1), a2);

  const afterRemove = removeStackedAlert(stack, 'a1');
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0]?.id, 'a2');
});
