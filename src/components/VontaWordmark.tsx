export const VONTA_WORDMARK_SRC = '/assets/aistudio/Vonta_Precision_Logo_Lockup_678aa628.png';

/**
 * Tight crop geometry measured on the 2172x724 transparent RGBA lockup PNG:
 * - Visible artwork spans x: 159..1981, y: 168..566.
 * - Cropped viewport is x: 145..1995 (1850px), y: 156..578 (422px), aspect ratio 1850 / 422.
 * - Orange faceted V emblem spans x: 159..553 (7.32%..25.46%), y: 168..488 (23.20%..67.40%).
 * - Transparent gaps at x = 26.5% and y = 69.5% isolate 100% of the orange V from all navy text.
 */
export const VONTA_WORDMARK_NATURAL_WIDTH = 2172;
export const VONTA_WORDMARK_NATURAL_HEIGHT = 724;
export const VONTA_WORDMARK_CROP_ASPECT = '1850 / 422';
export const VONTA_EMBLEM_CLIP_PATH = 'inset(20% 73.5% 30.5% 5%)';

export interface VontaLetterSlice {
  id: 'emblem' | 'V' | 'O' | 'N' | 'T' | 'A';
  multiplier: number;
  clipPath: string;
  hasEmblemAccent?: boolean;
}

/**
 * Exact non-overlapping alpha boundaries measured across the 2172x724 VONTA lockup PNG.
 * Complementary stepped seams separate V|O and T|A so when letterSpreadPx === 0, all 6 pieces
 * reassemble with zero missing anti-aliased pixels and span [-2..+2] (total width gain = 4 * spreadPx).
 */
export const VONTA_LETTER_SLICES: VontaLetterSlice[] = [
  {
    id: 'emblem',
    multiplier: -2,
    clipPath: 'polygon(6.5% 21%, 26.5% 21%, 26.5% 80%, 6.5% 80%)',
    hasEmblemAccent: true,
  },
  {
    id: 'V',
    multiplier: -1.2,
    clipPath: 'polygon(26.5% 21%, 41.2% 21%, 41.2% 35.2%, 40.4% 35.2%, 40.4% 80%, 26.5% 80%)',
  },
  {
    id: 'O',
    multiplier: -0.4,
    clipPath: 'polygon(41.2% 21%, 54.7% 21%, 54.7% 80%, 40.4% 80%, 40.4% 35.2%, 41.2% 35.2%)',
  },
  {
    id: 'N',
    multiplier: 0.4,
    clipPath: 'polygon(54.7% 21%, 67.7% 21%, 67.7% 80%, 54.7% 80%)',
  },
  {
    id: 'T',
    multiplier: 1.2,
    clipPath: 'polygon(67.7% 21%, 79.0% 21%, 79.0% 34.5%, 76.4% 34.5%, 76.4% 80%, 67.7% 80%)',
  },
  {
    id: 'A',
    multiplier: 2,
    clipPath: 'polygon(79.0% 21%, 92.0% 21%, 92.0% 80%, 76.4% 80%, 76.4% 34.5%, 79.0% 34.5%)',
  },
];

interface VontaWordmarkProps {
  className?: string;
  alt?: string;
  tone?: 'auto' | 'dark' | 'light';
}

export function VontaWordmark({
  className = 'h-6 w-auto',
  alt = 'VONTA',
  tone = 'auto',
}: VontaWordmarkProps) {
  const toneClass =
    tone === 'dark'
      ? 'vonta-wordmark--on-dark'
      : tone === 'light'
        ? 'vonta-wordmark--on-light'
        : '';

  return (
    <span
      className={`vonta-wordmark ${toneClass} ${className}`.trim()}
      data-vonta-wordmark="true"
    >
      <img
        src={VONTA_WORDMARK_SRC}
        alt={alt}
        width={VONTA_WORDMARK_NATURAL_WIDTH}
        height={VONTA_WORDMARK_NATURAL_HEIGHT}
        draggable={false}
        decoding="async"
        className="vonta-wordmark-img vonta-wordmark-base"
      />
      <img
        src={VONTA_WORDMARK_SRC}
        alt=""
        aria-hidden="true"
        width={VONTA_WORDMARK_NATURAL_WIDTH}
        height={VONTA_WORDMARK_NATURAL_HEIGHT}
        draggable={false}
        decoding="async"
        style={{
          clipPath: VONTA_EMBLEM_CLIP_PATH,
          WebkitClipPath: VONTA_EMBLEM_CLIP_PATH,
        }}
        className="vonta-wordmark-img vonta-wordmark-accent"
      />
    </span>
  );
}

interface VontaSplitWordmarkProps {
  className?: string;
  letterRefs: { current: (HTMLSpanElement | null)[] };
}

export function VontaSplitWordmark({
  className = '',
  letterRefs,
}: VontaSplitWordmarkProps) {
  return (
    <div className={`vonta-wordmark-split relative h-full w-full select-none ${className}`.trim()}>
      {VONTA_LETTER_SLICES.map((slice, idx) => (
        <span
          key={slice.id}
          ref={(el) => {
            letterRefs.current[idx] = el;
          }}
          data-vonta-letter={slice.id}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block will-change-transform"
        >
          <img
            src={VONTA_WORDMARK_SRC}
            alt=""
            width={VONTA_WORDMARK_NATURAL_WIDTH}
            height={VONTA_WORDMARK_NATURAL_HEIGHT}
            draggable={false}
            decoding="async"
            style={{
              clipPath: slice.clipPath,
              WebkitClipPath: slice.clipPath,
            }}
            className="vonta-wordmark-img vonta-wordmark-base"
          />
          {slice.hasEmblemAccent && (
            <img
              src={VONTA_WORDMARK_SRC}
              alt=""
              width={VONTA_WORDMARK_NATURAL_WIDTH}
              height={VONTA_WORDMARK_NATURAL_HEIGHT}
              draggable={false}
              decoding="async"
              style={{
                clipPath: VONTA_EMBLEM_CLIP_PATH,
                WebkitClipPath: VONTA_EMBLEM_CLIP_PATH,
              }}
              className="vonta-wordmark-img vonta-wordmark-accent"
            />
          )}
        </span>
      ))}
    </div>
  );
}
