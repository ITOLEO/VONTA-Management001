import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaviliunShowcaseData,
  computeCameraAzimuthDeg,
  computeCameraDistanceMeters,
  EXPERIENCE_3D_COPY,
  EXPERIENCE_3D_LAYERS,
  EXPERIENCE_3D_VIEWPORT_CONFIG,
  isDistanceWithinShowcaseBounds,
  isPointerInShowcase3DArea,
  SHOWCASE_GRID_CONFIG,
} from './experience3dShowcase';
import { computeCompassOrientation } from '../domain/workspaceMath';

test('Paviliun Kerja showcase data builds authentic A-03 model and pins', () => {
  const data = buildPaviliunShowcaseData();
  assert.equal(data.model.versionId, 'a03-r00-demo-v1');
  assert.ok(data.model.elements.length > 0);
  assert.ok(data.pins.length > 0);
  assert.equal(data.initialAzimuthDeg, 147);
});

test('Showcase viewport enforces simple Workspace Experience heading and tool-free orbit/zoom with pure compass', () => {
  assert.equal(EXPERIENCE_3D_COPY.heading, 'Workspace Experience');
  assert.equal(EXPERIENCE_3D_VIEWPORT_CONFIG.showcaseMode, true);
  assert.equal(EXPERIENCE_3D_VIEWPORT_CONFIG.readOnlyViewer, true);
  assert.equal(EXPERIENCE_3D_VIEWPORT_CONFIG.showGridToggle, false);
  assert.equal(EXPERIENCE_3D_VIEWPORT_CONFIG.showGroundCompass, false);
  assert.equal(EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg, 0);
  assert.equal(EXPERIENCE_3D_LAYERS.civil, true);
  assert.equal(EXPERIENCE_3D_LAYERS.pins, true);
});

test('Showcase ground grid spans wide beyond the building footprint with no tight inner circle cutout', () => {
  assert.ok(SHOWCASE_GRID_CONFIG.size >= 50);
  assert.equal(SHOWCASE_GRID_CONFIG.size, SHOWCASE_GRID_CONFIG.divisions);
  assert.ok(SHOWCASE_GRID_CONFIG.fadeStartX > 14);
  assert.ok(SHOWCASE_GRID_CONFIG.fadeStartZ > 12);
  assert.ok(SHOWCASE_GRID_CONFIG.fadeEndX > SHOWCASE_GRID_CONFIG.fadeStartX);
  assert.ok(SHOWCASE_GRID_CONFIG.fadeEndZ > SHOWCASE_GRID_CONFIG.fadeStartZ);
});

test('isPointerInShowcase3DArea gates 3D zoom strictly to cursor inside the 3D model area', () => {
  const bounds = { minX: 460, maxX: 980, minY: 240, maxY: 560 };
  assert.equal(isPointerInShowcase3DArea(720, 400, bounds, 56), true);
  assert.equal(isPointerInShowcase3DArea(420, 400, bounds, 56), true);
  assert.equal(isPointerInShowcase3DArea(120, 400, bounds, 56), false);
  assert.equal(isPointerInShowcase3DArea(1320, 400, bounds, 56), false);
  assert.equal(isPointerInShowcase3DArea(720, 120, bounds, 56), false);
  assert.equal(isPointerInShowcase3DArea(720, 400, null, 56), false);
});

test('Initial camera distance stays within zoom bounds and tracks zoom delta cleanly', () => {
  const initialDist = computeCameraDistanceMeters(
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraPos,
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraTarget
  );
  assert.ok(initialDist > 14 && initialDist < 16);
  assert.equal(isDistanceWithinShowcaseBounds(initialDist), true);
  assert.equal(isDistanceWithinShowcaseBounds(2.5), false);
  assert.equal(isDistanceWithinShowcaseBounds(25), false);
});

test('Compass orientation rotates in sync with showcase camera azimuth', () => {
  const azA = computeCameraAzimuthDeg(
    { x: 6.8, y: 9.2, z: -10.4 },
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraTarget
  );
  const azB = computeCameraAzimuthDeg(
    { x: -8.0, y: 9.2, z: -6.0 },
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraTarget
  );
  const compA = computeCompassOrientation(azA, EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg);
  const compB = computeCompassOrientation(azB, EXPERIENCE_3D_VIEWPORT_CONFIG.northAngleDeg);

  assert.notEqual(azA, azB);
  assert.notEqual(compA.needleRotationDeg, compB.needleRotationDeg);
  assert.equal(compA.isNorthVerified, true);
});
