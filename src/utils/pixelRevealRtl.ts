export interface RtlPixelRevealConfig {
  resolution?: number;
  mobileResolution?: number;
  mobileBreakpoint?: number;
  spread?: number;
  fillDuration?: number;
}

export interface RtlPixelGridSpec {
  cols: number;
  rows: number;
  cellCount: number;
  cellWidthPx: number;
  cellHeightPx: number;
  thresholds: Float32Array;
  fillDuration: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Deterministic fast hash in [0, 1) matching data-st-03 staggered mosaic aesthetic. */
function cellHash01(row: number, col: number, seed = 2029): number {
  let x = (row + 1) * 374761393 + (col + 1) * 668265263 + seed * 1442695041;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

export function resolveRtlPixelResolution(
  containerWidthPx: number,
  config: RtlPixelRevealConfig = {},
): number {
  const desktopRes = Math.max(4, Math.round(config.resolution ?? 20));
  const breakpoint = config.mobileBreakpoint ?? 768;
  if (containerWidthPx < breakpoint && config.mobileResolution != null) {
    return Math.max(4, Math.round(config.mobileResolution));
  }
  return desktopRes;
}

/**
 * Builds a roughly-square grid of cover tiles whose reveal wave sweeps strictly
 * from RIGHT (c = cols - 1) to LEFT (c = 0) with organic staggered column overlap.
 */
export function buildRtlPixelGridSpec(
  containerWidthPx: number,
  containerHeightPx: number,
  config: RtlPixelRevealConfig = {},
): RtlPixelGridSpec {
  const width = Math.max(1, containerWidthPx);
  const height = Math.max(1, containerHeightPx);

  const cols = resolveRtlPixelResolution(width, config);
  const cellSize = width / cols;
  const rows = Math.max(1, Math.round(height / cellSize));
  const cellHeightPx = height / rows;

  const spread = Math.max(0, config.spread ?? 5);
  const fillDuration = Math.min(0.45, Math.max(0.02, config.fillDuration ?? 0.05));

  const thresholds = new Float32Array(cols * rows);
  const totalUnits = Math.max(1, cols - 1 + spread);
  const maxStart = Math.max(0, 1 - fillDuration);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Rightmost column (c = cols - 1) starts first (rtlIndex = 0);
      // leftmost column (c = 0) finishes last (rtlIndex = cols - 1).
      const rtlColIndex = cols - 1 - c;
      const jitter = cellHash01(r, c) * spread;
      const start = ((rtlColIndex + jitter) / totalUnits) * maxStart;
      thresholds[r * cols + c] = start;
    }
  }

  return {
    cols,
    rows,
    cellCount: cols * rows,
    cellWidthPx: cellSize,
    cellHeightPx,
    thresholds,
    fillDuration,
  };
}

/**
 * Computes the cover tile's opacity (1 = covered by background color, 0 = revealed dashboard)
 * as the reveal wave progresses from 0 -> 1.
 */
export function computeRtlCoverCellOpacity(
  revealProgress: number,
  cellStart: number,
  fillDuration: number,
): number {
  const p = clamp01(revealProgress);
  if (p <= 0) return 1;
  if (p >= 1) return 0;
  const revealedFraction = clamp01((p - cellStart) / Math.max(0.001, fillDuration));
  return clamp01(1 - revealedFraction) + 0;
}
