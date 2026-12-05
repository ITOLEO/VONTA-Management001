import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeDemoRoles,
  demoForEmail,
  demoProjectsPath,
  getDemoLandingPath,
  isActivatedDemoRole,
} from './demoAccounts';

test('demo landing path routes directly to the Projects dashboard instead of intermediate role dashboard', () => {
  assert.equal(demoProjectsPath, '/demo/projects');
  assert.equal(getDemoLandingPath(), '/demo/projects');
  assert.notEqual(getDemoLandingPath(), '/demo/dashboard');
});

test('architect demo account is activated and resolves by email', () => {
  assert.deepEqual(activeDemoRoles, ['architect']);
  assert.equal(isActivatedDemoRole('architect'), true);
  assert.equal(isActivatedDemoRole('worker'), false);
  const architect = demoForEmail('architect-demo@demo.vonta.example');
  assert.ok(architect);
  assert.equal(architect.role, 'architect');
  assert.equal(architect.activated, true);
});
