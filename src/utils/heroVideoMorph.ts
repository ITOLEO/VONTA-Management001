export interface HeroVideoMorphState {
  progress: number;
  navbarSolid: boolean;
  insetTopPx: number;
  insetXPx: number;
  insetBottomPx: number;
  borderRadiusPx: number;
  videoScale: number;
  videoTranslateYPct: number;
  topScrimOpacity: number;
  clipPath: string;
}

export const HERO_NAVBAR_HEIGHT_PX = 56;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Pure scroll-to-morph curve matching the reference flow + final parallax height compaction:
 * 0.00 - 0.16: Full-bleed video behind transparent navbar (Images 1 & 2)
 * 0.16 - 0.36: Navbar becomes solid; top edge drops flush under 56px navbar (Image 3)
 * 0.36 - 0.66: Video pulls inward into a wide rounded block (Images 4 & 5)
 * 0.64 - 0.94: Extra parallax depth & vertical height compaction (preserving wide width) before releasing scroll
 * 0.94 - 1.00: Brief settle at the compact-height rounded block before scrolling into .vt-intro
 */
export function computeHeroVideoMorph(
  rawProgress: number,
  viewportWidth: number,
  reducedMotion = false,
): HeroVideoMorphState {
  const progress = clamp01(rawProgress);

  if (reducedMotion) {
    const navbarSolid = progress >= 0.15;
    return {
      progress,
      navbarSolid,
      insetTopPx: 0,
      insetXPx: 0,
      insetBottomPx: 0,
      borderRadiusPx: 0,
      videoScale: 1,
      videoTranslateYPct: 0,
      topScrimOpacity: navbarSolid ? 0 : 1,
      clipPath: 'inset(0px 0px 0px 0px round 0px)',
    };
  }

  const baseInsetX =
    viewportWidth >= 1440 ? 36 : viewportWidth >= 1024 ? 28 : viewportWidth >= 640 ? 20 : 12;
  const baseInsetBottom = viewportWidth >= 768 ? 26 : 16;
  const extraCompactBottom = viewportWidth >= 768 ? 124 : 68;
  const baseRadius = viewportWidth >= 768 ? 28 : 20;
  const extraRadius = viewportWidth >= 768 ? 4 : 4;
  const settledTopGap = viewportWidth >= 768 ? 16 : 10;
  const extraTopGap = viewportWidth >= 768 ? 16 : 10;

  // Phase 1 -> 2: navbar turns solid first (0.16), then top edge drops flush under 56px navbar (0.18 -> 0.36)
  const topClearT = smoothstep(0.18, 0.36, progress);
  // Phase 2 -> 3: frame pulls inward into the wide rounded block
  const blockT = smoothstep(0.36, 0.66, progress);
  // Phase 3 -> 4: extra parallax vertical height reduction (width stays wide) before releasing page scroll
  const compactHeightT = smoothstep(0.64, 0.94, progress);

  const insetTopPx = Number(
    (topClearT * HERO_NAVBAR_HEIGHT_PX + blockT * settledTopGap + compactHeightT * extraTopGap).toFixed(2),
  );
  const insetXPx = Number((blockT * baseInsetX).toFixed(2));
  const insetBottomPx = Number(
    (blockT * baseInsetBottom + compactHeightT * extraCompactBottom).toFixed(2),
  );
  const borderRadiusPx = Number((blockT * baseRadius + compactHeightT * extraRadius).toFixed(2));

  // Continuous parallax depth inside the video frame, deepening during vertical height compaction
  const parallaxT = smoothstep(0, 1, progress);
  const videoScale = Number((1 + parallaxT * 0.085 + compactHeightT * 0.05).toFixed(4));
  const videoTranslateYPct = Number((-parallaxT * 4.5 - compactHeightT * 2.2).toFixed(3));

  // Solid navbar kicks in cleanly before top inset moves so no gap peeks behind transparent nav
  const navbarSolid = progress >= 0.16;
  const topScrimOpacity = Number((1 - smoothstep(0.15, 0.28, progress)).toFixed(3));

  const clipPath = `inset(${insetTopPx}px ${insetXPx}px ${insetBottomPx}px ${insetXPx}px round ${borderRadiusPx}px)`;

  return {
    progress,
    navbarSolid,
    insetTopPx,
    insetXPx,
    insetBottomPx,
    borderRadiusPx,
    videoScale,
    videoTranslateYPct,
    topScrimOpacity,
    clipPath,
  };
}

export const HERO_VIDEO_PHRASES = [
  'Your blueprint',
  'Your job site',
  'Every Pin',
] as const;

export function pickHeroPhraseIndex(currentTimeSeconds: number, durationSeconds: number): number {
  const safeTime = Number.isFinite(currentTimeSeconds) && currentTimeSeconds >= 0 ? currentTimeSeconds : 0;
  const safeDuration = Number.isFinite(durationSeconds) && durationSeconds > 1 ? durationSeconds : 47.6;
  const segment = safeDuration / HERO_VIDEO_PHRASES.length;
  const idx = Math.floor((safeTime % safeDuration) / segment);
  return Math.max(0, Math.min(HERO_VIDEO_PHRASES.length - 1, idx));
}
