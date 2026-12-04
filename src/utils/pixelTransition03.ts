export interface PixelTransitionConfig {
  resolution?: number;
  mobileResolution?: number;
  mobileBreakpoint?: number;
  spread?: number;
  fillDuration?: number;
  layerHeightRatio?: number;
  /** Fraction of viewport height for trackBottom where pixel cover starts (p=0). */
  coverStartBottomRatio?: number;
  /** Fraction of viewport height for trackBottom where pixel cover completes (p=1). */
  coverEndBottomRatio?: number;
  /** Measured height of incoming sibling element so p=1 finishes before max page scroll. */
  incomingHeightPx?: number;
}

export interface PixelGridSpec {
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

/** Deterministic fast hash in [0, 1) for stable staggered pixel noise without flicker. */
function cellHash01(row: number, col: number, seed = 1337): number {
  let x = (row + 1) * 374761393 + (col + 1) * 668265263 + seed * 1442695041;
  x = (x ^ (x >>> 13)) * 1274126177;
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

export function resolvePixelResolution(
  viewportWidthPx: number,
  config: PixelTransitionConfig = {},
): number {
  const desktopRes = Math.max(2, Math.round(config.resolution ?? 20));
  const breakpoint = config.mobileBreakpoint ?? 768;
  if (viewportWidthPx < breakpoint && config.mobileResolution != null) {
    return Math.max(2, Math.round(config.mobileResolution));
  }
  return desktopRes;
}

export function buildPixelGridSpec(
  containerWidthPx: number,
  viewportHeightPx: number,
  config: PixelTransitionConfig = {},
): PixelGridSpec {
  const width = Math.max(1, containerWidthPx);
  const vh = Math.max(1, viewportHeightPx);
  const layerRatio = clamp01(config.layerHeightRatio ?? 0.64) || 0.64;
  const layerHeightPx = vh * layerRatio;

  const cols = resolvePixelResolution(width, config);
  const cellSize = width / cols;
  const rows = Math.max(1, Math.round(layerHeightPx / cellSize));
  const cellHeightPx = layerHeightPx / rows;

  const spread = Math.max(0, config.spread ?? 5);
  const fillDuration = Math.min(0.5, Math.max(0.005, config.fillDuration ?? 0.03));

  const thresholds = new Float32Array(cols * rows);
  const totalUnits = Math.max(1, rows - 1 + spread);
  const maxStart = Math.max(0, 1 - fillDuration);

  for (let r = 0; r < rows; r++) {
    // r = 0 is top row, r = rows - 1 is bottom row. Bottom-to-top wave starts at r = rows - 1.
    const bottomIndex = rows - 1 - r;
    for (let c = 0; c < cols; c++) {
      const jitter = cellHash01(r, c) * spread;
      const start = ((bottomIndex + jitter) / totalUnits) * maxStart;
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

export function computePixelCoverProgress(
  trackBottomPx: number,
  viewportHeightPx: number,
  config: PixelTransitionConfig = {},
): number {
  const vh = Math.max(1, viewportHeightPx);
  const startRatio = config.coverStartBottomRatio ?? 1.0;
  const baseEndRatio = config.coverEndBottomRatio ?? 0.2;
  let endRatio = baseEndRatio;

  if (config.incomingHeightPx != null && Number.isFinite(config.incomingHeightPx) && config.incomingHeightPx > 0) {
    // At max page scroll, trackBottom stops around (vh - incomingHeightPx).
    // Finish pixel wave cleanly ~24px before max scroll, capped within layerHeightRatio.
    const maxScrollBottomRatio = (vh - config.incomingHeightPx + 24) / vh;
    const layerCapRatio = clamp01(config.layerHeightRatio ?? 0.64) || 0.64;
    endRatio = Math.min(layerCapRatio - 0.02, Math.max(baseEndRatio, maxScrollBottomRatio));
    endRatio = Math.min(startRatio - 0.15, endRatio);
  }

  const startY = vh * startRatio;
  const endY = vh * endRatio;
  const span = startY - endY;
  if (span <= 0) return trackBottomPx <= endY ? 1 : 0;

  const p = clamp01((startY - trackBottomPx) / span);
  if (p < 1e-6) return 0;
  if (p > 1 - 1e-6) return 1;
  return p;
}

export function computePixelCellOpacity(
  progress: number,
  cellStart: number,
  fillDuration: number,
): number {
  const p = clamp01(progress);
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return clamp01((p - cellStart) / Math.max(0.001, fillDuration));
}

export function isOpaqueCssColor(color: string | null | undefined): boolean {
  if (!color) return false;
  const normalized = color.trim().toLowerCase();
  if (!normalized || normalized === 'transparent') return false;
  if (normalized === 'rgba(0, 0, 0, 0)') return false;
  const rgbaMatch = normalized.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\s*\)$/);
  if (rgbaMatch && Number(rgbaMatch[1]) === 0) return false;
  return true;
}
