export interface WheelItemTransform {
  offset: number;
  x: number;
  y: number;
  rotateDeg: number;
  blurPx: number;
  opacity: number;
  scale: number;
  isActive: boolean;
}

export interface WheelLayoutConfig {
  fontSizeRem: number;
  spacing: number;
  curve: number;
  tilt: number;
  blur: number;
  fade: number;
  inset: number;
  side: 'left' | 'right';
}

export function clampWheelIndex(index: number, count: number, loop: boolean): number {
  if (count <= 0) return 0;
  if (loop) {
    return ((index % count) + count) % count;
  }
  return Math.max(0, Math.min(count - 1, index));
}

export function computeCircularOffset(
  index: number,
  position: number,
  count: number,
  loop: boolean
): number {
  let offset = index - position;
  if (loop && count > 1) {
    const half = count / 2;
    while (offset > half) offset -= count;
    while (offset < -half) offset += count;
  }
  return offset;
}

export function computeWheelItemTransform(
  offset: number,
  config: WheelLayoutConfig
): WheelItemTransform {
  const absOffset = Math.abs(offset);
  const stepPx = config.fontSizeRem * 16 * config.spacing;
  const y = offset * stepPx;

  // Convex drum arc facing the showcase side: active item sits furthest forward,
  // upper/lower items tuck gently backward along a quadratic arc without clipping
  const curveShift = Math.pow(absOffset, 1.75) * 8.5 * config.curve;
  const x = config.side === 'left' ? config.inset - curveShift : -config.inset + curveShift;

  // Upper items slant slightly upward-right (-deg), lower items downward-right (+deg)
  const dir = config.side === 'left' ? 1 : -1;
  const rotateDeg = offset * config.tilt * dir;

  const blurPx = absOffset < 0.08 ? 0 : Math.min(8, absOffset * config.blur);
  const opacity = Math.max(0.14, 1 - absOffset * config.fade);
  const scale = Math.max(0.84, 1 - absOffset * 0.055);

  return {
    offset,
    x,
    y,
    rotateDeg,
    blurPx,
    opacity,
    scale,
    isActive: absOffset < 0.45,
  };
}

export interface TearDragState {
  progress: number;
  translateX: number;
  translateY: number;
  rotateDeg: number;
  shouldDetach: boolean;
}

export function computeTearDragState(
  deltaX: number,
  deltaY: number,
  stretch: number,
  resistance: number,
  tearAngle: number
): TearDragState {
  // Primary pull direction is downward or outward-right along the stub
  const rawPull = Math.max(0, deltaY * 0.85 + deltaX * 0.55);
  const effectiveThreshold = Math.max(24, stretch * (1 + resistance * 2.2));
  const progress = Math.min(1.25, rawPull / effectiveThreshold);
  const damped = rawPull * (1 - resistance * 0.55);
  const clampedShift = Math.min(stretch * 1.45, damped);
  const rad = (tearAngle * Math.PI) / 180;

  return {
    progress: Math.min(1, progress),
    translateX: Math.sin(rad) * clampedShift * 0.55 + Math.max(0, deltaX * 0.12),
    translateY: Math.cos(rad) * clampedShift,
    rotateDeg: Math.min(tearAngle * 0.85, progress * tearAngle * 0.72),
    shouldDetach: progress >= 0.92,
  };
}

export interface TicketDragBounds {
  maxX: number;
  maxY: number;
}

export interface TicketDragResult {
  x: number;
  y: number;
  tiltDeg: number;
}

export function clampTicketPosition(
  rawX: number,
  rawY: number,
  bounds: TicketDragBounds
): { x: number; y: number } {
  return {
    x: Math.max(-bounds.maxX, Math.min(bounds.maxX, rawX)),
    y: Math.max(-bounds.maxY, Math.min(bounds.maxY, rawY)),
  };
}

export function computeTicketDragPosition(
  rawX: number,
  rawY: number,
  velocityX: number,
  bounds: TicketDragBounds
): TicketDragResult {
  const rubber = (val: number, max: number) => {
    if (Math.abs(val) <= max) return val;
    const sign = val >= 0 ? 1 : -1;
    const excess = Math.abs(val) - max;
    return sign * (max + excess * 0.22);
  };
  return {
    x: rubber(rawX, bounds.maxX),
    y: rubber(rawY, bounds.maxY),
    tiltDeg: Math.max(-8, Math.min(8, velocityX * 0.35)),
  };
}

export interface CardSwapLayoutConfig {
  cardDistance: number;
  verticalDistance: number;
  depth: number;
  skewAmount: number;
  visibleCards: number;
  hoverSpread: number;
  dim: number;
  blur?: number;
  isHovered: boolean;
}

export interface CardSwapSlotTransform {
  slot: number;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  skewYDeg: number;
  scale: number;
  opacity: number;
  dimOverlay: number;
  blurPx: number;
  zIndex: number;
}

export function computeCardSwapSlot(
  index: number,
  activeIndex: number,
  totalCount: number
): number {
  if (totalCount <= 0) return 0;
  return (((index - activeIndex) % totalCount) + totalCount) % totalCount;
}

export function computeCardSwapTransform(
  slot: number,
  totalCount: number,
  config: CardSwapLayoutConfig
): CardSwapSlotTransform {
  const visibleLimit = Math.max(1, Math.min(totalCount, config.visibleCards));
  const spreadFactor = config.isHovered ? 1 + Math.max(0, config.hoverSpread) : 1;
  const visible = slot < visibleLimit;
  const blurStep = config.blur ?? 1.8;

  if (!visible) {
    // Sit neatly behind the last visible card ready to cycle in/out smoothly
    const hiddenSlot = visibleLimit;
    return {
      slot,
      visible: false,
      x: hiddenSlot * config.cardDistance * spreadFactor,
      y: -hiddenSlot * config.verticalDistance * spreadFactor,
      z: -hiddenSlot * config.depth,
      skewYDeg: config.skewAmount,
      scale: Math.max(0.82, 1 - hiddenSlot * 0.03),
      opacity: 0,
      dimOverlay: Math.min(0.75, config.dim),
      blurPx: Number(Math.min(8, hiddenSlot * blurStep).toFixed(2)),
      zIndex: Math.max(1, totalCount - slot),
    };
  }

  const normalizedDepth = visibleLimit > 1 ? slot / (visibleLimit - 1) : 0;

  return {
    slot,
    visible: true,
    x: slot * config.cardDistance * spreadFactor,
    y: slot === 0 ? 0 : -slot * config.verticalDistance * spreadFactor,
    z: slot === 0 ? 0 : -slot * config.depth,
    skewYDeg: config.skewAmount,
    scale: Math.max(0.86, 1 - slot * 0.024),
    opacity: 1,
    dimOverlay: Math.max(0, Math.min(0.68, normalizedDepth * config.dim * 0.72)),
    blurPx: slot === 0 ? 0 : Number(Math.min(8, slot * blurStep).toFixed(2)),
    zIndex: totalCount - slot + 10,
  };
}

