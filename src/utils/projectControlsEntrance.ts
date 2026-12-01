export interface WheelArcEntryResult {
  offset: number;
  opacityFactor: number;
  progress: number;
  done: boolean;
}

export interface CardLayerEntryResult {
  extraX: number;
  extraY: number;
  extraZ: number;
  scaleFactor: number;
  opacityFactor: number;
  done: boolean;
}

export const WHEEL_ARC_LAUNCH_OFFSET = 3.25;
export const WHEEL_ARC_STAGGER_MS = 90;
export const WHEEL_ARC_DURATION_MS = 640;

export const CARD_LAYER_STAGGER_MS = 105;
export const CARD_LAYER_DURATION_MS = 640;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function easeOutQuintic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3.2);
}

/**
 * Total duration for all OptionWheel items to complete their staggered circular arc chase.
 */
export function getWheelEntranceTotalMs(itemCount: number): number {
  const safeCount = Math.max(1, itemCount);
  return (safeCount - 1) * WHEEL_ARC_STAGGER_MS + WHEEL_ARC_DURATION_MS;
}

/**
 * Computes an OptionWheel item's live circular-arc offset during its downward scroll-reveal chase.
 * Every item launches from `WHEEL_ARC_LAUNCH_OFFSET` (bottom-left below the feature icon)
 * and curves upward one by one along the convex drum arc into its resting `targetOffset`.
 * Mathematically guarantees strict single-file chasing (`offset(i+1) >= offset(i)`) with zero collisions.
 */
export function computeWheelArcEntry(
  index: number,
  targetOffset: number,
  elapsedMs: number,
  itemCount: number,
): WheelArcEntryResult {
  const safeIndex = Math.max(0, index);
  const delayMs = safeIndex * WHEEL_ARC_STAGGER_MS;
  const localT = clamp01((elapsedMs - delayMs) / WHEEL_ARC_DURATION_MS);
  const eased = easeOutQuintic(localT);
  const launch = Math.max(WHEEL_ARC_LAUNCH_OFFSET, targetOffset + 1.25);
  const offset = targetOffset + (launch - targetOffset) * (1 - eased);
  const opacityFactor = localT <= 0 ? 0 : clamp01(localT * 3.0);
  const done = elapsedMs >= getWheelEntranceTotalMs(itemCount);

  return {
    offset,
    opacityFactor,
    progress: eased,
    done,
  };
}

/**
 * Total duration for all visible CardSwap layers to finish chasing in from the top-right corner.
 */
export function getCardSwapEntranceTotalMs(visibleCount: number): number {
  const safeCount = Math.max(1, visibleCount);
  return (safeCount - 1) * CARD_LAYER_STAGGER_MS + CARD_LAYER_DURATION_MS;
}

/**
 * Computes a CardSwap layer's diagonal chasing offset from the top-right (+X, -Y, -Z) corner.
 * Layer 0 (front-most) enters first, chased sequentially by layer 1, 2, 3 along their exact 3D depth rail.
 */
export function computeCardSwapLayerEntry(
  slot: number,
  visibleCount: number,
  elapsedMs: number,
): CardLayerEntryResult {
  const safeSlot = Math.max(0, slot);
  const delayMs = safeSlot * CARD_LAYER_STAGGER_MS;
  const localT = clamp01((elapsedMs - delayMs) / CARD_LAYER_DURATION_MS);
  const eased = easeOutQuintic(localT);
  const remaining = 1 - eased;
  const done = elapsedMs >= getCardSwapEntranceTotalMs(visibleCount);

  return {
    extraX: Number((remaining * 270).toFixed(2)),
    extraY: Number((remaining * -225).toFixed(2)),
    extraZ: Number((remaining * -240).toFixed(2)),
    scaleFactor: Number((0.88 + 0.12 * eased).toFixed(4)),
    opacityFactor: localT <= 0 ? 0 : Number(clamp01(localT * 3.0).toFixed(4)),
    done,
  };
}
