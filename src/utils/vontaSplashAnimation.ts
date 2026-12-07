export type SplashPhase = 'shade-in' | 'transparent' | 'zoom-through' | 'done';

export interface SplashTimelineOptions {
  reducedMotion?: boolean;
}

export interface SplashFrameState {
  phase: SplashPhase;
  /** Solid ink opacity of the "VONTA" wordmark before turning transparent (0..1) */
  solidOpacity: number;
  /** Cutout mask opacity punching "VONTA" through the backdrop (0..1) */
  cutoutOpacity: number;
  /** Subtle edge stroke opacity while transitioning from solid ink to transparent portal (0..1) */
  outlineOpacity: number;
  /** Directional shade sweep progress across the letters during entry (0..1) */
  shadeSweepProgress: number;
  /** Optical blur in px during shade-in entry */
  shadeBlurPx: number;
  /** Uniform zoom scale of the wordmark / cutout */
  scale: number;
  /** Normalized lateral/vertical shift progress toward the transparent font gap (0..1) */
  shiftProgress: number;
  /** Overall backdrop curtain opacity (1 until final zoom-through feather to 0) */
  curtainOpacity: number;
}

export const SPLASH_TIMING = {
  shadeInEndMs: 880,
  holdEndMs: 1080,
  transparentEndMs: 1650,
  totalMs: 3150,
  reducedTotalMs: 750,
} as const;

/**
 * Target offset (as multiples of SVG fontSize) aimed at the thick upper-left
 * stem/diagonal junction of the central "N" in "VONTA" so the zoom glides
 * slightly off-axis straight through the transparent letter cutout.
 */
export const SPLASH_GAP_TARGET_OFFSET_RATIO = {
  x: -0.16,
  y: -0.14,
} as const;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function computeSplashResponsiveMetrics(viewportWidth: number, viewportHeight: number) {
  const width = Math.max(320, Math.round(viewportWidth || 1440));
  const height = Math.max(320, Math.round(viewportHeight || 900));
  const fontSize = Math.round(Math.min(Math.max(width * 0.115, 56), 178));
  return {
    width,
    height,
    cx: width / 2,
    cy: height / 2,
    fontSize,
    targetOffsetX: fontSize * SPLASH_GAP_TARGET_OFFSET_RATIO.x,
    targetOffsetY: fontSize * SPLASH_GAP_TARGET_OFFSET_RATIO.y,
  };
}

export function computeSplashFrameState(
  elapsedMs: number,
  options: SplashTimelineOptions = {}
): SplashFrameState {
  const elapsed = Math.max(0, elapsedMs);

  if (options.reducedMotion) {
    const total = SPLASH_TIMING.reducedTotalMs;
    if (elapsed >= total) {
      return {
        phase: 'done',
        solidOpacity: 0,
        cutoutOpacity: 0,
        outlineOpacity: 0,
        shadeSweepProgress: 1,
        shadeBlurPx: 0,
        scale: 1,
        shiftProgress: 0,
        curtainOpacity: 0,
      };
    }

    const fadeOutStart = total * 0.65;
    if (elapsed < fadeOutStart) {
      const p = easeOutCubic(elapsed / (total * 0.35));
      return {
        phase: 'shade-in',
        solidOpacity: p,
        cutoutOpacity: 0,
        outlineOpacity: 0,
        shadeSweepProgress: p,
        shadeBlurPx: 0,
        scale: 1,
        shiftProgress: 0,
        curtainOpacity: 1,
      };
    }

    const exitP = easeInOutCubic((elapsed - fadeOutStart) / (total - fadeOutStart));
    return {
      phase: 'zoom-through',
      solidOpacity: 1 - exitP,
      cutoutOpacity: 0,
      outlineOpacity: 0,
      shadeSweepProgress: 1,
      shadeBlurPx: 0,
      scale: 1,
      shiftProgress: 0,
      curtainOpacity: 1 - exitP,
    };
  }

  const { shadeInEndMs, holdEndMs, transparentEndMs, totalMs } = SPLASH_TIMING;

  if (elapsed >= totalMs) {
    return {
      phase: 'done',
      solidOpacity: 0,
      cutoutOpacity: 1,
      outlineOpacity: 0,
      shadeSweepProgress: 1,
      shadeBlurPx: 0,
      scale: 62,
      shiftProgress: 1,
      curtainOpacity: 0,
    };
  }

  // Phase 1: Shade in ("VONTA" enters smoothly with tonal shading)
  if (elapsed < shadeInEndMs) {
    const p = easeOutCubic(elapsed / shadeInEndMs);
    return {
      phase: 'shade-in',
      solidOpacity: p,
      cutoutOpacity: 0,
      outlineOpacity: 0,
      shadeSweepProgress: p,
      shadeBlurPx: Number(((1 - p) * 10).toFixed(2)),
      scale: 0.92 + 0.08 * p,
      shiftProgress: 0,
      curtainOpacity: 1,
    };
  }

  // Brief poise hold before turning transparent
  if (elapsed < holdEndMs) {
    return {
      phase: 'shade-in',
      solidOpacity: 1,
      cutoutOpacity: 0,
      outlineOpacity: 0,
      shadeSweepProgress: 1,
      shadeBlurPx: 0,
      scale: 1,
      shiftProgress: 0,
      curtainOpacity: 1,
    };
  }

  // Phase 2: Letters dissolve into a transparent cutout revealing the landing page behind
  if (elapsed < transparentEndMs) {
    const p = easeInOutCubic((elapsed - holdEndMs) / (transparentEndMs - holdEndMs));
    const outlinePulse = Math.sin(p * Math.PI) * 0.34;
    return {
      phase: 'transparent',
      solidOpacity: 1 - p,
      cutoutOpacity: p,
      outlineOpacity: Number(outlinePulse.toFixed(3)),
      shadeSweepProgress: 1,
      shadeBlurPx: 0,
      scale: 1 + 0.24 * p,
      shiftProgress: 0.14 * p,
      curtainOpacity: 1,
    };
  }

  // Phase 3: Zoom + slight lateral/vertical shift into the transparent font opening
  const zRaw = clamp01((elapsed - transparentEndMs) / (totalMs - transparentEndMs));
  const scaleEase = Math.pow(zRaw, 1.45);
  const shiftEase = easeOutCubic(zRaw);
  const scale = 1.24 * Math.pow(62 / 1.24, scaleEase);
  const shiftProgress = 0.14 + 0.86 * shiftEase;
  const curtainFadeStart = 0.72;
  const curtainOpacity =
    zRaw <= curtainFadeStart
      ? 1
      : 1 - easeInOutCubic((zRaw - curtainFadeStart) / (1 - curtainFadeStart));

  return {
    phase: 'zoom-through',
    solidOpacity: 0,
    cutoutOpacity: 1,
    outlineOpacity: 0,
    shadeSweepProgress: 1,
    shadeBlurPx: 0,
    scale,
    shiftProgress,
    curtainOpacity,
  };
}
