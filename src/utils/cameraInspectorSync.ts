import type { Vec3 } from '../domain/types';

export interface CameraPoseTelemetry {
  x: number;
  y: number;
  z: number;
  yawDeg: number;
  fovDeg: number;
}

export const MIN_CAMERA_ELEVATION_M = 0.5;
export const MIN_CAMERA_TARGET_DISTANCE_M = 1.2;

function roundToTenth(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Normalizes any angle in degrees into the signed [-180, 180] range.
 */
export function normalizeSignedYawDeg(deg: number): number {
  let wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
  if (Math.abs(wrapped + 180) < 1e-6) wrapped = 180;
  const rounded = Math.round(wrapped);
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Computes the signed orbital yaw angle (in degrees, [-180, 180]) of the camera
 * around its OrbitControls target. 0° = camera on +Z looking toward -Z.
 */
export function computeCameraYawDeg(pos: Vec3, target: Vec3): number {
  const dx = pos.x - target.x;
  const dz = pos.z - target.z;
  if (Math.hypot(dx, dz) < 1e-6) return 0;
  const rad = Math.atan2(dx, dz);
  return normalizeSignedYawDeg((rad * 180) / Math.PI);
}

/**
 * Projects live Three.js camera position, target, and FOV into rounded
 * inspector telemetry so React state only updates on visible value changes.
 */
export function computeCameraPoseTelemetry(
  pos: Vec3,
  target: Vec3,
  fovDeg: number
): CameraPoseTelemetry {
  return {
    x: roundToTenth(pos.x),
    y: roundToTenth(pos.y),
    z: roundToTenth(pos.z),
    yawDeg: computeCameraYawDeg(pos, target),
    fovDeg: Math.round(fovDeg),
  };
}

/**
 * Returns true if any displayed inspector value changed between two camera poses.
 */
export function hasCameraPoseChanged(
  prev: CameraPoseTelemetry | null,
  next: CameraPoseTelemetry
): boolean {
  if (!prev) return true;
  return (
    prev.x !== next.x ||
    prev.y !== next.y ||
    prev.z !== next.z ||
    prev.yawDeg !== next.yawDeg ||
    prev.fovDeg !== next.fovDeg
  );
}

/**
 * Computes a safe next camera position when the user scrubs or enters X, Y, or Z
 * in the 3D Inspector, keeping the camera above ground and away from target singularity.
 */
export function applyCameraAxisFromInspector(
  currentPos: Vec3,
  target: Vec3,
  axis: 'x' | 'y' | 'z',
  nextValue: number
): Vec3 {
  const safeVal =
    axis === 'y' ? Math.max(MIN_CAMERA_ELEVATION_M, nextValue) : nextValue;
  const candidate: Vec3 = {
    x: axis === 'x' ? safeVal : currentPos.x,
    y: axis === 'y' ? safeVal : currentPos.y,
    z: axis === 'z' ? safeVal : currentPos.z,
  };

  const dx = candidate.x - target.x;
  const dy = candidate.y - target.y;
  const dz = candidate.z - target.z;
  const dist = Math.hypot(dx, dy, dz);

  if (dist < MIN_CAMERA_TARGET_DISTANCE_M) {
    if (dist < 1e-6) {
      return {
        x: target.x,
        y: Math.max(MIN_CAMERA_ELEVATION_M, target.y + 0.6),
        z: target.z + MIN_CAMERA_TARGET_DISTANCE_M,
      };
    }
    const scale = MIN_CAMERA_TARGET_DISTANCE_M / dist;
    return {
      x: target.x + dx * scale,
      y: Math.max(MIN_CAMERA_ELEVATION_M, target.y + dy * scale),
      z: target.z + dz * scale,
    };
  }

  return candidate;
}

/**
 * Orbits the camera horizontally around `target` to match the requested yaw angle
 * in degrees, preserving both elevation `y` and horizontal orbital radius.
 */
export function applyCameraYawFromInspector(
  currentPos: Vec3,
  target: Vec3,
  nextYawDeg: number
): Vec3 {
  const horizRadius = Math.max(
    MIN_CAMERA_TARGET_DISTANCE_M,
    Math.hypot(currentPos.x - target.x, currentPos.z - target.z)
  );
  const rad = (nextYawDeg * Math.PI) / 180;
  return {
    x: target.x + horizRadius * Math.sin(rad),
    y: currentPos.y,
    z: target.z + horizRadius * Math.cos(rad),
  };
}
