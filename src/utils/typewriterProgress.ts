export interface SegmentedTypewriterSlice {
  texts: string[];
  activeSegmentIndex: number;
  done: boolean;
  totalChars: number;
  visibleChars: number;
}

export const HOW_IT_WORKS_TYPING_DURATION_MS = 2600;

export function countTotalCharacters(segments: readonly string[]): number {
  let total = 0;
  for (let i = 0; i < segments.length; i += 1) {
    total += segments[i].length;
  }
  return total;
}

export function computeTypedCharCount(
  elapsedMs: number,
  totalChars: number,
  durationMs: number
): number {
  if (totalChars <= 0) return 0;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  if (!Number.isFinite(durationMs) || durationMs <= 0) return totalChars;
  if (elapsedMs >= durationMs) return totalChars;

  const ratio = elapsedMs / durationMs;
  const count = Math.floor(ratio * totalChars);
  return Math.max(1, Math.min(totalChars, count));
}

export function sliceSegmentedText(
  segments: readonly string[],
  visibleChars: number
): SegmentedTypewriterSlice {
  const totalChars = countTotalCharacters(segments);
  const clamped = Math.max(0, Math.min(totalChars, Math.floor(visibleChars)));

  if (totalChars === 0 || clamped >= totalChars) {
    return {
      texts: [...segments],
      activeSegmentIndex: -1,
      done: true,
      totalChars,
      visibleChars: totalChars,
    };
  }

  let remaining = clamped;
  let activeSegmentIndex = -1;
  const texts: string[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (remaining <= 0) {
      if (activeSegmentIndex === -1 && seg.length > 0) {
        activeSegmentIndex = i;
      }
      texts.push('');
    } else if (remaining >= seg.length) {
      texts.push(seg);
      remaining -= seg.length;
    } else {
      texts.push(seg.slice(0, remaining));
      activeSegmentIndex = i;
      remaining = 0;
    }
  }

  return {
    texts,
    activeSegmentIndex,
    done: false,
    totalChars,
    visibleChars: clamped,
  };
}
