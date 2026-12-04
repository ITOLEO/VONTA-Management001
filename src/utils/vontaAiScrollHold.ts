export type VontaAiScrollHoldPhase = 'idle' | 'holding' | 'released';

export interface HoldScrollTargetInput {
  scrollY: number;
  headTopPx: number;
  viewportHeightPx: number;
  isCompact: boolean;
}

export interface HoldTransitionInput {
  currentPhase: VontaAiScrollHoldPhase;
  arrivedAtAiArea: boolean;
  stickyProgress: number;
  revealCompleted: boolean;
  reducedMotion: boolean;
  bypassedFromBelow: boolean;
}

export interface HoldTransitionResult {
  phase: VontaAiScrollHoldPhase;
  bypassedFromBelow: boolean;
}

/**
 * Computes the document scrollY that frames both the "VONTA AI" heading and the
 * top/body of the Vonta AI dashboard cleanly below the fixed navigation bar.
 */
export function computeVontaAiHoldScrollY(input: HoldScrollTargetInput): number {
  const { scrollY, headTopPx, viewportHeightPx, isCompact } = input;
  const vh = Math.max(360, viewportHeightPx);
  const baseClearancePx = isCompact ? 72 : Math.min(84, Math.max(76, Math.round(vh * 0.09)));
  const headTopDoc = scrollY + headTopPx;
  return Math.max(0, Math.round(headTopDoc - baseClearancePx));
}

/**
 * State machine governing the brief scroll hold while the Vonta AI title + RTL pixel
 * mosaic reveal plays. Downward scrolling pauses at holdScrollY until revealCompleted
 * turns true, while upward scrolling is always allowed and resets cleanly.
 */
export function resolveVontaAiScrollHoldPhase(
  input: HoldTransitionInput
): HoldTransitionResult {
  const {
    currentPhase,
    arrivedAtAiArea,
    stickyProgress,
    revealCompleted,
    reducedMotion,
    bypassedFromBelow,
  } = input;

  if (reducedMotion) {
    return { phase: 'released', bypassedFromBelow: false };
  }

  if (!arrivedAtAiArea) {
    const shouldReset = stickyProgress < 0.88;
    return {
      phase: 'idle',
      bypassedFromBelow: shouldReset ? false : bypassedFromBelow,
    };
  }

  if (bypassedFromBelow) {
    return { phase: 'released', bypassedFromBelow: true };
  }

  if (currentPhase === 'released') {
    return { phase: 'released', bypassedFromBelow: false };
  }

  if (revealCompleted) {
    return { phase: 'released', bypassedFromBelow: false };
  }

  return { phase: 'holding', bypassedFromBelow: false };
}

/**
 * Returns the clamped target scrollY when a downward wheel event occurs during an
 * active hold, or null if the wheel event should pass through natively.
 */
export function computeClampedWheelScrollTarget(
  currentScrollY: number,
  deltaY: number,
  holdScrollY: number,
  isHolding: boolean
): number | null {
  if (!isHolding || !Number.isFinite(deltaY) || deltaY <= 0) {
    return null;
  }
  if (currentScrollY >= holdScrollY - 1) {
    return holdScrollY;
  }
  if (currentScrollY + deltaY >= holdScrollY) {
    return holdScrollY;
  }
  return null;
}
