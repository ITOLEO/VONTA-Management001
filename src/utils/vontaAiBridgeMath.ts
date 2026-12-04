export type VontaBridgePhase = 'home' | 'pinned' | 'docked';

export const MANAGEMENT_WORD = 'MANAGEMENT';

export const VONTA_BRIDGE_TIMING = {
  GROW_END: 0.24,
  SHIFT_LEFT_END: 0.4,
  TYPE_START: 0.4,
  TYPE_END: 0.64,
  COLLAPSE_START: 0.72,
  COLLAPSE_END: 0.96,
} as const;

export interface VontaBridgeInput {
  bridgeTopPx: number;
  pinYPx: number;
  homeCenterYInBridge: number;
  bandCenterYInBridge?: number;
  targetCenterYInBridge: number;
  homeCenterXInBridge: number;
  targetCenterXInBridge: number;
  leftShiftPx?: number;
  bandLogoScale: number;
  peakLogoScale?: number;
  maxLetterSpreadPx?: number;
  stickyProgress?: number;
  panelTopPx: number;
  panelBottomPx: number;
  targetLogoHeightPx: number;
  slideFactor: number;
  reducedMotion?: boolean;
}

export interface VontaBridgeState {
  phase: VontaBridgePhase;
  logoCenterYInBridge: number;
  logoCenterXInBridge: number;
  travelProgress: number;
  logoScale: number;
  letterSpreadPx: number;
  copyExitOpacity: number;
  managementTypedChars: number;
  managementOpacity: number;
  arrivedAtAiArea: boolean;
  blueFraction: number;
  whiteClipPath: string;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t);
  return 1 - inv * inv * inv;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function computeVontaCollapseProgress(stickyProgress: number): number {
  const { COLLAPSE_START, COLLAPSE_END } = VONTA_BRIDGE_TIMING;
  if (stickyProgress <= COLLAPSE_START) return 0;
  return clamp01((stickyProgress - COLLAPSE_START) / (COLLAPSE_END - COLLAPSE_START));
}

export function computeBridgePinY(viewportHeightPx: number): number {
  const vh = Math.max(320, viewportHeightPx);
  return Math.round(Math.max(120, Math.min(220, vh * 0.24)));
}

export function computeBridgeGeometryState(input: VontaBridgeInput): VontaBridgeState {
  const {
    bridgeTopPx,
    pinYPx,
    homeCenterYInBridge,
    bandCenterYInBridge = homeCenterYInBridge,
    targetCenterYInBridge,
    homeCenterXInBridge,
    targetCenterXInBridge,
    leftShiftPx = 210,
    bandLogoScale,
    peakLogoScale = 1.05,
    maxLetterSpreadPx = 15,
    stickyProgress,
    panelTopPx,
    panelBottomPx,
    targetLogoHeightPx,
    slideFactor,
    reducedMotion = false,
  } = input;

  if (reducedMotion) {
    return {
      phase: 'docked',
      logoCenterYInBridge: targetCenterYInBridge,
      logoCenterXInBridge: targetCenterXInBridge,
      travelProgress: 1,
      logoScale: 1,
      letterSpreadPx: 0,
      copyExitOpacity: 1,
      managementTypedChars: 0,
      managementOpacity: 0,
      arrivedAtAiArea: true,
      blueFraction: 1,
      whiteClipPath: 'inset(0% -250% 100% -250%)',
    };
  }

  const safeBandScale = Math.max(0.25, Math.min(1.5, bandLogoScale));
  const safePeakScale = Math.max(0.5, Math.min(1.6, peakLogoScale));
  const safeMaxSpread = Math.max(0, Math.min(60, maxLetterSpreadPx));
  const safeLeftShift = Math.max(0, Math.min(homeCenterXInBridge * 0.65, leftShiftPx));
  const shiftedCenterXInBridge = homeCenterXInBridge - safeLeftShift;

  const maxY = Math.max(homeCenterYInBridge, targetCenterYInBridge);
  const rawPinYInBridge = pinYPx - bridgeTopPx;

  let phase: VontaBridgePhase = 'home';
  let logoCenterYInBridge: number;
  let logoCenterXInBridge: number;
  let travelProgress: number;
  let logoScale: number;
  let letterSpreadPx = 0;
  let copyExitOpacity: number;
  let managementTypedChars = 0;
  let managementOpacity = 0;
  let arrivedAtAiArea: boolean;

  if (typeof stickyProgress === 'number') {
    const s = clamp01(stickyProgress);
    const {
      GROW_END,
      SHIFT_LEFT_END,
      TYPE_START,
      TYPE_END,
      COLLAPSE_START,
      COLLAPSE_END,
    } = VONTA_BRIDGE_TIMING;

    if (s <= 0) {
      phase = 'home';
      logoCenterYInBridge = homeCenterYInBridge;
      logoCenterXInBridge = homeCenterXInBridge;
      travelProgress = 0;
      logoScale = safeBandScale;
      letterSpreadPx = 0;
      copyExitOpacity = 1;
      managementTypedChars = 0;
      managementOpacity = 0;
      arrivedAtAiArea = false;
    } else if (s < COLLAPSE_END) {
      phase = 'pinned';
      travelProgress = s;
      copyExitOpacity = 1 - easeOutCubic(clamp01(s / 0.14)) + 0;
      arrivedAtAiArea = false;

      if (s <= GROW_END) {
        // Beat 1: Moderate scale + letter-spacing widen in center of stationary blue block
        const growT = easeInOutCubic(s / GROW_END);
        const recenterT = easeOutCubic(clamp01(s / 0.2));
        logoScale = safeBandScale + (safePeakScale - safeBandScale) * growT;
        letterSpreadPx = safeMaxSpread * growT;
        logoCenterXInBridge = homeCenterXInBridge;
        logoCenterYInBridge =
          homeCenterYInBridge + (bandCenterYInBridge - homeCenterYInBridge) * recenterT;
      } else if (s <= SHIFT_LEFT_END) {
        // Beat 2: Shift V O N T A smoothly left to make room on the right for MANAGEMENT
        const shiftT = easeInOutCubic((s - GROW_END) / (SHIFT_LEFT_END - GROW_END));
        logoScale = safePeakScale;
        letterSpreadPx = safeMaxSpread;
        logoCenterXInBridge =
          homeCenterXInBridge + (shiftedCenterXInBridge - homeCenterXInBridge) * shiftT;
        logoCenterYInBridge = bandCenterYInBridge;
      } else if (s <= COLLAPSE_START) {
        // Beat 3: Hold left-shifted V O N T A while MANAGEMENT types in letter by letter
        logoScale = safePeakScale;
        letterSpreadPx = safeMaxSpread;
        logoCenterXInBridge = shiftedCenterXInBridge;
        logoCenterYInBridge = bandCenterYInBridge;

        const typeT = clamp01((s - TYPE_START) / (TYPE_END - TYPE_START));
        managementTypedChars = Math.min(
          MANAGEMENT_WORD.length,
          Math.floor(typeT * MANAGEMENT_WORD.length + 0.0001)
        );
        managementOpacity = typeT > 0 ? 1 : 0;
      } else {
        // Beat 4: Fade MANAGEMENT out cleanly, shrink & reunite ONLY VONTA as blue block collapses
        const collapseT = easeInOutCubic((s - COLLAPSE_START) / (COLLAPSE_END - COLLAPSE_START));
        const mgmtFadeT = easeOutCubic(clamp01((s - COLLAPSE_START) / 0.08));
        logoScale = safePeakScale + (1 - safePeakScale) * collapseT;
        letterSpreadPx = safeMaxSpread * (1 - collapseT);
        logoCenterXInBridge = shiftedCenterXInBridge;
        logoCenterYInBridge = bandCenterYInBridge;
        managementTypedChars = MANAGEMENT_WORD.length;
        managementOpacity = 1 - mgmtFadeT + 0;
      }
    } else {
      // Beat 5: Blue block closed — ONLY VONTA glides smoothly down-left into VONTA AI slot
      logoScale = 1;
      letterSpreadPx = 0;
      copyExitOpacity = 0;
      managementTypedChars = 0;
      managementOpacity = 0;
      travelProgress = 1;
      arrivedAtAiArea = true;

      const clampedSlide = clamp01(slideFactor);
      const baseTrackY = Math.max(
        bandCenterYInBridge,
        Math.min(targetCenterYInBridge, rawPinYInBridge)
      );
      logoCenterYInBridge =
        baseTrackY + (targetCenterYInBridge - baseTrackY) * clampedSlide;
      logoCenterXInBridge =
        shiftedCenterXInBridge + (targetCenterXInBridge - shiftedCenterXInBridge) * clampedSlide;
      phase = clampedSlide >= 0.99 ? 'docked' : 'pinned';
    }
  } else {
    const minY = homeCenterYInBridge;
    if (rawPinYInBridge >= maxY - 2) {
      phase = 'docked';
    } else if (rawPinYInBridge > minY) {
      phase = 'pinned';
    }

    logoCenterYInBridge = Math.max(minY, Math.min(maxY, rawPinYInBridge));
    const spanY = Math.max(1, maxY - minY);
    travelProgress = clamp01((logoCenterYInBridge - minY) / spanY) + 0;

    const GROW_SPLIT = 0.42;
    if (travelProgress <= GROW_SPLIT) {
      const growT = easeInOutCubic(travelProgress / GROW_SPLIT);
      logoScale = safeBandScale + (safePeakScale - safeBandScale) * growT;
      letterSpreadPx = safeMaxSpread * growT;
    } else {
      const shrinkT = easeInOutCubic((travelProgress - GROW_SPLIT) / (1 - GROW_SPLIT));
      logoScale = safePeakScale + (1 - safePeakScale) * shrinkT;
      letterSpreadPx = safeMaxSpread * (1 - shrinkT);
    }

    const travelPx = Math.max(0, logoCenterYInBridge - minY);
    copyExitOpacity = 1 - easeOutCubic(clamp01(travelPx / 85)) + 0;
    arrivedAtAiArea = rawPinYInBridge >= maxY - 6 || travelProgress >= 0.985;
    const clampedSlide = arrivedAtAiArea ? clamp01(slideFactor) : 0;
    logoCenterXInBridge =
      homeCenterXInBridge + (targetCenterXInBridge - homeCenterXInBridge) * clampedSlide;
  }

  // Pixel-exact vertical clip-path slicing the white wordmark to only the portion inside the blue panel,
  // with -250% horizontal margin so spread letters (V  O  N  T  A) are never clipped horizontally.
  const logoHeight = Math.max(1, targetLogoHeightPx * logoScale);
  const logoScreenCenterY = bridgeTopPx + logoCenterYInBridge;
  const logoTop = logoScreenCenterY - logoHeight / 2;
  const logoBottom = logoScreenCenterY + logoHeight / 2;

  const interTop = Math.max(logoTop, panelTopPx);
  const interBottom = Math.min(logoBottom, panelBottomPx);

  let whiteClipPath = 'inset(0% -250% 100% -250%)';
  let blueFraction = 1;

  if (interBottom > interTop) {
    const topPct = clamp01((interTop - logoTop) / logoHeight) * 100;
    const bottomPct = clamp01((logoBottom - interBottom) / logoHeight) * 100;
    const coveredFraction = clamp01((interBottom - interTop) / logoHeight);
    blueFraction = coveredFraction >= 0.9995 ? 0 : clamp01(1 - coveredFraction);
    whiteClipPath = `inset(${topPct.toFixed(2)}% -250% ${bottomPct.toFixed(2)}% -250%)`;
  }

  return {
    phase,
    logoCenterYInBridge,
    logoCenterXInBridge,
    travelProgress,
    logoScale,
    letterSpreadPx,
    copyExitOpacity,
    managementTypedChars,
    managementOpacity,
    arrivedAtAiArea,
    blueFraction,
    whiteClipPath,
  };
}
