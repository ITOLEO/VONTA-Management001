export interface VontaBandProgressOptions {
  /** Fraction of viewport height where expansion starts (section top <= startTopRatio * vh -> p=0). */
  startTopRatio?: number;
  /** Fraction of viewport height where expansion reaches 100% (section top <= endTopRatio * vh -> p=1). */
  endTopRatio?: number;
}

export interface VontaBandStateOptions {
  startBoxSizePx?: number;
  startRadiusPx?: number;
  endRadiusPx?: number;
  endInsetXPx?: number;
  endInsetYPx?: number;
  logoStartScale?: number;
  logoEndScale?: number;
  logoEndTranslateYPx?: number;
  collapseProgress?: number;
  reducedMotion?: boolean;
}

export interface VontaBandState {
  progress: number;
  collapseProgress: number;
  insetXPx: number;
  insetYPx: number;
  bottomInsetPx: number;
  radiusPx: number;
  clipPath: string;
  boxWidthPx: number;
  boxHeightPx: number;
  panelOpacity: number;
  logoScale: number;
  logoTranslateYPx: number;
  copyOpacity: number;
  copyTranslateYPx: number;
}

export function clamp01(value: number): number {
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

export function computeVontaBandProgress(
  rectTopPx: number,
  viewportHeightPx: number,
  options: VontaBandProgressOptions = {},
): number {
  const vh = Math.max(1, viewportHeightPx);
  const startTopRatio = options.startTopRatio ?? 0.62;
  const endTopRatio = options.endTopRatio ?? 0.22;

  const startY = vh * startTopRatio;
  const endY = vh * endTopRatio;
  const span = startY - endY;
  if (span <= 0) return rectTopPx <= endY ? 1 : 0;

  return clamp01((startY - rectTopPx) / span) + 0;
}

export function computeVontaBandState(
  rawProgress: number,
  containerWidthPx: number,
  containerHeightPx: number,
  options: VontaBandStateOptions = {},
): VontaBandState {
  const w = Math.max(1, containerWidthPx);
  const h = Math.max(1, containerHeightPx);
  const p = options.reducedMotion ? 1 : clamp01(rawProgress);

  const startBox = Math.min(options.startBoxSizePx ?? 144, w, h);
  const startRadius = options.startRadiusPx ?? 30;
  const endRadius = options.endRadiusPx ?? 0;
  const endInsetX = Math.max(0, Math.min((w - startBox) / 2, options.endInsetXPx ?? 0));
  const endInsetY = Math.max(0, Math.min((h - startBox) / 2, options.endInsetYPx ?? 0));
  const targetWidth = Math.max(startBox, w - endInsetX * 2);
  const targetHeight = Math.max(startBox, h - endInsetY * 2);

  // Horizontal expansion leads smoothly so the compact center square visibly widens left/right
  const widthEase = easeInOutCubic(clamp01(p / 0.88));
  // Vertical expansion follows seamlessly to settle with the framed vertical margin
  const heightEase = easeOutCubic(clamp01((p - 0.08) / 0.92));

  const boxWidthPx = startBox + (targetWidth - startBox) * widthEase;
  const expandedBoxHeightPx = startBox + (targetHeight - startBox) * heightEase;

  const collapseP = options.reducedMotion ? 0 : clamp01(options.collapseProgress ?? 0);
  const collapseEase = easeInOutCubic(collapseP);

  let boxHeightPx = expandedBoxHeightPx;
  if (collapseP > 0) {
    boxHeightPx = expandedBoxHeightPx * (1 - collapseEase);
  }

  const insetXPx = Math.max(0, (w - boxWidthPx) / 2);
  const topInsetPx = Math.max(0, (h - expandedBoxHeightPx) / 2);
  // Keep the top edge anchored and close from bottom to top during collapse
  const bottomInsetPx =
    collapseP > 0
      ? Math.max(topInsetPx, h - topInsetPx - boxHeightPx)
      : topInsetPx;

  // Blend smoothly from startRadius toward endRadius while keeping rounded corners clearly visible
  const cornerBlend = clamp01((p - 0.72) / 0.28);
  const baseRadiusPx = startRadius + (endRadius - startRadius) * easeInOutCubic(cornerBlend);
  const radiusPx =
    collapseP > 0 ? Math.min(baseRadiusPx, Math.max(0, boxHeightPx / 2)) : baseRadiusPx;

  const panelOpacity = collapseP > 0 && boxHeightPx <= 1.5 ? 0 : 1;

  const logoStartScale = options.logoStartScale ?? 1;
  const logoEndScale = options.logoEndScale ?? 1.12;
  const logoScale = logoStartScale + (logoEndScale - logoStartScale) * easeOutCubic(p);

  // Copy fades in once the navy panel has widened enough to frame the headline cleanly
  const copyPhase = easeOutCubic(clamp01((p - 0.34) / 0.52));
  const logoEndTranslateY = options.logoEndTranslateYPx ?? -68;
  const logoTranslateYPx = logoEndTranslateY * copyPhase + 0;
  const copyOpacity = copyPhase;
  const copyTranslateYPx = 18 * (1 - copyPhase);

  const clipPath =
    collapseP > 0
      ? `inset(${topInsetPx.toFixed(2)}px ${insetXPx.toFixed(2)}px ${bottomInsetPx.toFixed(2)}px ${insetXPx.toFixed(2)}px round ${radiusPx.toFixed(2)}px)`
      : `inset(${topInsetPx.toFixed(2)}px ${insetXPx.toFixed(2)}px round ${radiusPx.toFixed(2)}px)`;

  return {
    progress: p,
    collapseProgress: collapseP,
    insetXPx,
    insetYPx: topInsetPx,
    bottomInsetPx,
    radiusPx,
    clipPath,
    boxWidthPx,
    boxHeightPx,
    panelOpacity,
    logoScale,
    logoTranslateYPx,
    copyOpacity,
    copyTranslateYPx,
  };
}
