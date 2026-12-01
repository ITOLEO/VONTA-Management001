export interface ScrollExpandConfig {
  startWidth: number;
  startHeight: number;
  startRadius: number;
  endRadius: number;
  mediaZoom: number;
  overlayScrim: number;
}

export interface ScrollExpandVisualState {
  progress: number;
  eased: number;
  widthPct: number;
  heightPct: number;
  insetXPct: number;
  insetYPct: number;
  radiusPx: number;
  clipPath: string;
  mediaScale: number;
  scrimOpacity: number;
  titleOpacity: number;
  titleTranslateYPx: number;
  titleScale: number;
  hintOpacity: number;
  hintTranslateYPx: number;
  overlayOpacity: number;
  overlayTranslateYPx: number;
  marqueeOpacity: number;
}

export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes normalized [0..1] expansion progress from track top offset and stage height.
 */
export function computeScrollExpandProgress(
  trackTopPx: number,
  stageHeightPx: number,
  scrollDistance: number,
  enabled = true,
): number {
  if (!enabled) return 1;
  if (stageHeightPx <= 0) return 0;
  const span = stageHeightPx * Math.max(0.01, scrollDistance);
  return clamp(-trackTopPx / span, 0, 1) + 0;
}

/**
 * Pure frame-state calculation for ScrollExpand, faithfully matching clip-path expansion,
 * media zoom-out, title exit, scroll-hint exit, scrim ramp, overlay reveal, and marquee fade.
 */
export function computeScrollExpandState(
  rawProgress: number,
  config: ScrollExpandConfig,
): ScrollExpandVisualState {
  const p = clamp(rawProgress, 0, 1);
  const e = smoothstep(0, 1, p);

  const widthPct = config.startWidth + (100 - config.startWidth) * e;
  const heightPct = config.startHeight + (100 - config.startHeight) * e;
  const insetXPct = Math.max(0, (100 - widthPct) / 2);
  const insetYPct = Math.max(0, (100 - heightPct) / 2);
  const radiusPx = config.startRadius + (config.endRadius - config.startRadius) * e;
  const clipPath = `inset(${insetYPct.toFixed(3)}% ${insetXPct.toFixed(3)}% ${insetYPct.toFixed(3)}% ${insetXPct.toFixed(3)}% round ${radiusPx.toFixed(2)}px)`;

  const mediaScale = config.mediaZoom + (1 - config.mediaZoom) * e;
  const scrimOpacity = config.overlayScrim * e;

  const titleOut = smoothstep(0.4, 0.88, p);
  const titleOpacity = 1 - titleOut;
  const titleTranslateYPx = -28 * titleOut;
  const titleScale = 1 + 0.06 * titleOut;

  const hintGone = smoothstep(0, 0.12, p);
  const hintOpacity = 1 - hintGone;
  const hintTranslateYPx = 8 * hintGone;

  const overlayIn = smoothstep(0.68, 1, p);
  const overlayOpacity = overlayIn;
  const overlayTranslateYPx = 18 * (1 - overlayIn);

  // Marquee ribbons remain crisp in the top/bottom framing bands at p=0 and soften as the video opens full-bleed
  const marqueeFade = smoothstep(0.35, 0.9, p);
  const marqueeOpacity = 1 - marqueeFade;

  return {
    progress: p,
    eased: e,
    widthPct,
    heightPct,
    insetXPct,
    insetYPct,
    radiusPx,
    clipPath,
    mediaScale,
    scrimOpacity,
    titleOpacity,
    titleTranslateYPx,
    titleScale,
    hintOpacity,
    hintTranslateYPx,
    overlayOpacity,
    overlayTranslateYPx,
    marqueeOpacity,
  };
}
