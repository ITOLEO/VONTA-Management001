export interface FooterPanoramaParallaxInput {
  rectTop: number;
  rectHeight: number;
  viewportHeight: number;
  reducedMotion?: boolean;
}

export interface FooterPanoramaParallaxState {
  progress: number;
  translateYPercent: number;
  translateXPercent: number;
  scale: number;
  sheenXPercent: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Pure scroll-linked parallax calculator for the full-bleed footer architectural panorama.
 * Maps the panorama's vertical travel from entering the bottom of the viewport (progress = 0)
 * to reaching the top of the viewport (progress = 1) into bounded GPU-friendly transform values.
 * Bounds stay strictly inside the CSS bleed margins (±16% Y, ±3% X) so edges never expose gaps.
 */
export function computeFooterPanoramaParallax(
  input: FooterPanoramaParallaxInput,
): FooterPanoramaParallaxState {
  if (input.reducedMotion) {
    return {
      progress: 0.5,
      translateYPercent: 0,
      translateXPercent: 0,
      scale: 1,
      sheenXPercent: 0,
    };
  }

  const vh = Math.max(1, input.viewportHeight || 900);
  const progress = clamp01((vh - input.rectTop) / vh);
  const centered = progress * 2 - 1; // -1 at bottom entry -> +1 at top arrival

  // Vertical depth travel: -11% to +11% (well within ±16% vertical bleed)
  const translateYPercent = Number((centered * 11).toFixed(3));
  // Subtle horizontal drift across concrete pavilion -> structural wireframe
  const translateXPercent = Number((centered * 0.85).toFixed(3));
  // Gentle camera settle-in scale from 1.075 down to 1.015
  const scale = Number((1.075 - progress * 0.06).toFixed(4));
  // Atmospheric light sheen glide across the scene
  const sheenXPercent = Number((-22 + progress * 48).toFixed(2));

  return {
    progress: Number(progress.toFixed(4)),
    translateYPercent,
    translateXPercent,
    scale,
    sheenXPercent,
  };
}
