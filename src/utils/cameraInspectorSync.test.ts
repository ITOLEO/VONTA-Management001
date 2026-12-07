import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCameraAxisFromInspector,
  applyCameraYawFromInspector,
  computeCameraPoseTelemetry,
  computeCameraYawDeg,
  hasCameraPoseChanged,
  MIN_CAMERA_ELEVATION_M,
  MIN_CAMERA_TARGET_DISTANCE_M,
  normalizeSignedYawDeg,
} from './cameraInspectorSync';

test('normalizeSignedYawDeg wraps angles cleanly into [-180, 180]', () => {
  assert.equal(normalizeSignedYawDeg(0), 0);
  assert.equal(normalizeSignedYawDeg(180), 180);
  assert.equal(normalizeSignedYawDeg(-180), 180);
  assert.equal(normalizeSignedYawDeg(270), -90);
  assert.equal(normalizeSignedYawDeg(-270), 90);
  assert.equal(normalizeSignedYawDeg(360), 0);
});

test('computeCameraPoseTelemetry matches A-03 default overall camera framing', () => {
  const pose = computeCameraPoseTelemetry(
    { x: 6.8, y: 9.2, z: -10.4 },
    { x: 0.0, y: 0.75, z: 0.15 },
    42
  );
  assert.equal(pose.x, 6.8);
  assert.equal(pose.y, 9.2);
  assert.equal(pose.z, -10.4);
  assert.equal(pose.fovDeg, 42);
  assert.equal(pose.yawDeg, 147);
});

test('applyCameraYawFromInspector orbits horizontally and round-trips exact yaw angle', () => {
  const target = { x: 0, y: 0.75, z: 0.15 };
  const initialPos = { x: 6.8, y: 9.2, z: -10.4 };
  const initialRadius = Math.hypot(initialPos.x - target.x, initialPos.z - target.z);

  const orbited = applyCameraYawFromInspector(initialPos, target, -45);
  const newRadius = Math.hypot(orbited.x - target.x, orbited.z - target.z);

  assert.ok(Math.abs(newRadius - initialRadius) < 1e-6, 'preserves horizontal orbit radius');
  assert.equal(orbited.y, initialPos.y, 'preserves camera elevation Y');
  assert.equal(computeCameraYawDeg(orbited, target), -45, 'round-trips exact yaw angle');
});

test('applyCameraAxisFromInspector updates individual axes and guards ground/target bounds', () => {
  const target = { x: 0, y: 0.75, z: 0.15 };
  const movedX = applyCameraAxisFromInspector({ x: 6.8, y: 9.2, z: -10.4 }, target, 'x', -4.5);
  assert.deepEqual(movedX, { x: -4.5, y: 9.2, z: -10.4 });

  const clampedY = applyCameraAxisFromInspector({ x: 6.8, y: 9.2, z: -10.4 }, target, 'y', -2);
  assert.equal(clampedY.y, MIN_CAMERA_ELEVATION_M);

  const safeFromTarget = applyCameraAxisFromInspector({ x: 0, y: 0.75, z: 0.15 }, target, 'x', 0);
  const dist = Math.hypot(
    safeFromTarget.x - target.x,
    safeFromTarget.y - target.y,
    safeFromTarget.z - target.z
  );
  assert.ok(dist >= MIN_CAMERA_TARGET_DISTANCE_M - 1e-6, 'enforces minimum camera-to-target distance');
});

test('hasCameraPoseChanged filters sub-tenth jitter so React state avoids noisy updates', () => {
  const a = computeCameraPoseTelemetry({ x: 6.81, y: 9.21, z: -10.41 }, { x: 0, y: 0.75, z: 0.15 }, 42);
  const b = computeCameraPoseTelemetry({ x: 6.84, y: 9.23, z: -10.44 }, { x: 0, y: 0.75, z: 0.15 }, 42);
  const c = computeCameraPoseTelemetry({ x: 6.91, y: 9.23, z: -10.44 }, { x: 0, y: 0.75, z: 0.15 }, 42);
  assert.equal(hasCameraPoseChanged(a, b), false);
  assert.equal(hasCameraPoseChanged(a, c), true);
});
