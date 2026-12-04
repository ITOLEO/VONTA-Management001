import { buildA03PaviliunKerjaModel, type A03ModelBuild } from '../domain/a03Geometry';
import { createInitialDemoState } from '../domain/demoStore';
import type { LayerKey, SpatialPin, Vec3 } from '../domain/types';

export const EXPERIENCE_3D_COPY = {
  heading: 'Workspace Experience',
} as const;

export const EXPERIENCE_3D_LAYERS: Record<LayerKey, boolean> = {
  civil: true,
  electrical: false,
  plumbing: false,
  pins: true,
};

export const EXPERIENCE_3D_VIEWPORT_CONFIG = {
  showcaseMode: true,
  readOnlyViewer: true,
  showGroundCompass: false,
  showGridToggle: false,
  northAngleDeg: 0,
  minDistance: 3.0,
  maxDistance: 22.0,
  initialCameraPos: { x: 6.8, y: 9.2, z: -10.4 } as Vec3,
  initialCameraTarget: { x: 0.0, y: 0.75, z: 0.15 } as Vec3,
} as const;

export const SHOWCASE_GRID_CONFIG = {
  size: 56,
  divisions: 56,
  fadeStartX: 17.5,
  fadeEndX: 27.0,
  fadeStartZ: 14.5,
  fadeEndZ: 26.0,
} as const;

export const SHOWCASE_3D_INTERACTION_PADDING_PX = 56;

export interface ShowcaseScreenRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function isPointerInShowcase3DArea(
  pointerX: number,
  pointerY: number,
  bounds: ShowcaseScreenRect | null,
  paddingPx = SHOWCASE_3D_INTERACTION_PADDING_PX
): boolean {
  if (!bounds) return false;
  if (!Number.isFinite(pointerX) || !Number.isFinite(pointerY)) return false;
  const pad = Math.max(0, Number.isFinite(paddingPx) ? paddingPx : 0);
  return (
    pointerX >= bounds.minX - pad &&
    pointerX <= bounds.maxX + pad &&
    pointerY >= bounds.minY - pad &&
    pointerY <= bounds.maxY + pad
  );
}

export function computeCameraAzimuthDeg(pos: Vec3, target: Vec3): number {
  const azRad = Math.atan2(pos.x - target.x, pos.z - target.z);
  return Math.round((((azRad * 180) / Math.PI) % 360 + 360) % 360);
}

export function computeCameraDistanceMeters(pos: Vec3, target: Vec3): number {
  const dx = pos.x - target.x;
  const dy = pos.y - target.y;
  const dz = pos.z - target.z;
  return Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz) * 100) / 100;
}

export function isDistanceWithinShowcaseBounds(distanceMeters: number): boolean {
  if (!Number.isFinite(distanceMeters)) return false;
  return (
    distanceMeters >= EXPERIENCE_3D_VIEWPORT_CONFIG.minDistance - 0.05 &&
    distanceMeters <= EXPERIENCE_3D_VIEWPORT_CONFIG.maxDistance + 0.05
  );
}

export interface PaviliunShowcaseData {
  model: A03ModelBuild;
  pins: SpatialPin[];
  initialAzimuthDeg: number;
}

export function buildPaviliunShowcaseData(): PaviliunShowcaseData {
  const model = buildA03PaviliunKerjaModel();
  const initialState = createInitialDemoState();
  const initialAzimuthDeg = computeCameraAzimuthDeg(
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraPos,
    EXPERIENCE_3D_VIEWPORT_CONFIG.initialCameraTarget
  );

  return {
    model,
    pins: initialState.pins,
    initialAzimuthDeg,
  };
}
