import { computeHeroVideoMorph } from './heroVideoMorph';

export interface HeroUnlockInput {
  scrollY: number;
  stageTop: number;
  stageHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  navHeightPx: number;
  reducedMotion?: boolean;
}

export interface NavbarScrollStepInput {
  scrollY: number;
  prevScrollY: number;
  prevOffsetPx: number;
  navHeightPx: number;
  unlockScrollY: number;
  menuOpen: boolean;
  forceShow?: boolean;
}

export interface NavbarScrollStepState {
  offsetPx: number;
  prevScrollY: number;
  fullyHidden: boolean;
}

/**
 * Computes the document scrollY at which the navbar begins sliding closed 1:1
 * with the upward movement of the first hero video's visual bottom edge.
 *
 * Until the bottom edge of the rounded hero video reaches the bottom edge of
 * the navbar (`videoVisualBottomDocY - navHeightPx`), the navbar remains fixed
 * and fully open. Passing the bottom edge of the video (`videoVisualBottomDocY`)
 * completes the 1:1 close (`offsetPx === -navHeightPx`).
 */
export function computeHeroVideoUnlockScrollY(input: HeroUnlockInput): number {
  const scrollY = Number.isFinite(input.scrollY) ? Math.max(0, input.scrollY) : 0;
  const stageTop = Number.isFinite(input.stageTop) ? input.stageTop : 0;
  const stageHeight = Number.isFinite(input.stageHeight) ? Math.max(0, input.stageHeight) : 0;
  const viewportWidth = Number.isFinite(input.viewportWidth) ? Math.max(320, input.viewportWidth) : 1440;
  const viewportHeight = Number.isFinite(input.viewportHeight) ? Math.max(1, input.viewportHeight) : 900;
  const navHeightPx = Number.isFinite(input.navHeightPx) ? Math.max(1, input.navHeightPx) : 56;
  const reducedMotion = Boolean(input.reducedMotion);

  const scrollableDistance = stageHeight - viewportHeight;
  const rawProgress =
    reducedMotion || scrollableDistance <= 20 ? 0 : -stageTop / scrollableDistance;
  const morph = computeHeroVideoMorph(rawProgress, viewportWidth, reducedMotion);

  const stageBottomDocY = scrollY + stageTop + stageHeight;
  const videoVisualBottomDocY = stageBottomDocY - morph.insetBottomPx;

  return Math.max(0, videoVisualBottomDocY - navHeightPx);
}

/**
 * Steps the navbar vertical translation (`offsetPx` in `[-navHeightPx, 0]`)
 * strictly 1:1 with website scroll movement once past `unlockScrollY`.
 */
export function stepNavbarScrollOffset(input: NavbarScrollStepInput): NavbarScrollStepState {
  const navHeightPx = Number.isFinite(input.navHeightPx) ? Math.max(1, input.navHeightPx) : 56;
  const scrollY = Number.isFinite(input.scrollY) ? Math.max(0, input.scrollY) : 0;
  const prevScrollY = Number.isFinite(input.prevScrollY) ? Math.max(0, input.prevScrollY) : scrollY;
  const prevOffsetPx = Number.isFinite(input.prevOffsetPx)
    ? Math.max(-navHeightPx, Math.min(0, input.prevOffsetPx))
    : 0;
  const unlockScrollY = Number.isFinite(input.unlockScrollY) ? Math.max(0, input.unlockScrollY) : 0;

  if (input.menuOpen || input.forceShow || scrollY <= unlockScrollY) {
    return {
      offsetPx: 0,
      prevScrollY: scrollY,
      fullyHidden: false,
    };
  }

  const deltaY = scrollY - prevScrollY;
  let offsetPx = prevOffsetPx;

  if (deltaY > 0) {
    // Only count downward travel strictly past `unlockScrollY` so crossing the boundary
    // in a single frame never prematurely over-closes the navbar.
    const effectiveDownDelta = scrollY - Math.max(prevScrollY, unlockScrollY);
    offsetPx = Math.max(-navHeightPx, prevOffsetPx - effectiveDownDelta);
  } else if (deltaY < 0) {
    const upDelta = prevScrollY - scrollY;
    offsetPx = Math.min(0, prevOffsetPx + upDelta);
  }

  // Within the hero-exit transition band [unlockScrollY, unlockScrollY + navHeightPx],
  // guarantee smooth convergence back to 0px as scrollY approaches unlockScrollY.
  if (scrollY < unlockScrollY + navHeightPx) {
    const minOffsetAtPosition = -(scrollY - unlockScrollY);
    if (offsetPx < minOffsetAtPosition) {
      offsetPx = minOffsetAtPosition;
    }
  }

  offsetPx = Number(Math.max(-navHeightPx, Math.min(0, offsetPx)).toFixed(2));
  if (Math.abs(offsetPx) < 0.01) offsetPx = 0;

  return {
    offsetPx,
    prevScrollY: scrollY,
    fullyHidden: offsetPx <= -navHeightPx + 0.5,
  };
}
