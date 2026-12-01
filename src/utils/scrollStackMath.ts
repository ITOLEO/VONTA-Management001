export interface ScrollStackCardMetrics {
  depth: number;
  scale: number;
  tiltDeg: number;
  rotateDeg: number;
  blurPx: number;
  dim: number;
  transform: string;
}

export interface ScrollStackComputeInput {
  slotTops: readonly number[];
  slotHeights: readonly number[];
  viewTop: number;
  stackTop: number;
  itemStackDistance: number;
  itemScale: number;
  baseScale: number;
  dimAmount: number;
  blurAmount: number;
  tiltAmount: number;
  rotationAmount: number;
}

export interface ScrollStackComputeResult {
  cards: ScrollStackCardMetrics[];
  complete: boolean;
}

export function resolveStackOffset(value: number | string, size: number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const text = String(value).trim();
  if (text.endsWith('%')) {
    const pct = parseFloat(text);
    return Number.isFinite(pct) ? (pct / 100) * size : 0;
  }
  const px = parseFloat(text);
  return Number.isFinite(px) ? px : 0;
}

export function computeScrollStackCardStates(
  input: ScrollStackComputeInput,
): ScrollStackComputeResult {
  const count = Math.min(input.slotTops.length, input.slotHeights.length);
  if (count === 0) {
    return { cards: [], complete: false };
  }

  const depths = new Array<number>(count).fill(0);
  let lastCover = 0;

  for (let j = 1; j < count; j += 1) {
    const pinBefore = input.viewTop + input.stackTop + (j - 1) * input.itemStackDistance;
    const start = pinBefore + input.slotHeights[j - 1];
    const span = Math.max(1, start - pinBefore - input.itemStackDistance);
    const cover = Math.min(1, Math.max(0, (start - input.slotTops[j]) / span));
    for (let i = 0; i < j; i += 1) {
      depths[i] += cover;
    }
    lastCover = cover;
  }

  const dimStep = Math.min(Math.max(input.dimAmount, 0), 1);
  const clampedBase = Math.min(input.baseScale, 1);

  const cards: ScrollStackCardMetrics[] = depths.map((depth, i) => {
    const lean = Math.min(depth, 1);
    const scale = Math.max(clampedBase, 1 - depth * input.itemScale);
    const tiltDeg = -lean * input.tiltAmount;
    const rotateDeg = lean * input.rotationAmount * (i % 2 ? -1 : 1);
    const blurPx = depth * input.blurAmount;
    const dim = 1 - Math.pow(1 - dimStep, depth);
    const transform =
      depth < 0.0005
        ? ''
        : `perspective(1200px) rotateX(${tiltDeg.toFixed(2)}deg) rotate(${rotateDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

    return {
      depth: Number(depth.toFixed(4)),
      scale: Number(scale.toFixed(4)),
      tiltDeg: Number(tiltDeg.toFixed(2)),
      rotateDeg: Number(rotateDeg.toFixed(2)),
      blurPx: Number(blurPx.toFixed(2)),
      dim: Number(dim.toFixed(3)),
      transform,
    };
  });

  return {
    cards,
    complete: count > 1 && lastCover >= 0.999,
  };
}
