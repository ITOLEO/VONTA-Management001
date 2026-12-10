import { useId } from 'react';

export const VONTA_WORDMARK_SRC = '/assets/aistudio/Vonta_Precision_Logo_Lockup_678aa628.png';

/**
 * Exact faceted orange V emblem vector paths measured from the 394x320 emblem bounds
 * inside Vonta_Precision_Logo_Lockup_678aa628.png.
 */
export const VONTA_EMBLEM_VB_W = 394;
export const VONTA_EMBLEM_VB_H = 320;
export const VONTA_EMBLEM_LEFT_FACET_PATH = 'M 0 0 L 121 0 L 199 172 L 162 320 Z';
export const VONTA_EMBLEM_RIGHT_FACET_PATH = 'M 278 0 L 394 0 L 224 320 L 162 320 L 199 172 Z';

interface VontaEmblemMarkProps {
  className?: string;
  alt?: string;
}

export function VontaEmblemMark({ className = 'h-8 w-auto', alt = '' }: VontaEmblemMarkProps) {
  const uid = useId().replace(/:/g, '');
  const leftId = `vonta-v-left-${uid}`;
  const rightId = `vonta-v-right-${uid}`;

  return (
    <svg
      viewBox={`0 0 ${VONTA_EMBLEM_VB_W} ${VONTA_EMBLEM_VB_H}`}
      fill="none"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      data-vonta-emblem="true"
    >
      <defs>
        <linearGradient id={leftId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF862A" />
          <stop offset="100%" stopColor="#FA711B" />
        </linearGradient>
        <linearGradient id={rightId} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#FD5D04" />
          <stop offset="100%" stopColor="#EE4A00" />
        </linearGradient>
      </defs>
      <path d={VONTA_EMBLEM_LEFT_FACET_PATH} fill={`url(#${leftId})`} />
      <path d={VONTA_EMBLEM_RIGHT_FACET_PATH} fill={`url(#${rightId})`} />
    </svg>
  );
}

/**
 * Tight crop geometry measured on the 2172x724 transparent RGBA lockup PNG:
 * - Visible artwork spans x: 159..1981, y: 168..566.
 * - Cropped viewport is x: 145..1995 (1850px), y: 156..578 (422px), aspect ratio 1850 / 422.
 * - Orange faceted V emblem spans x: 159..553 (7.32%..25.46%), y: 168..488 (23.20%..67.40%).
 * - Tagline "PRECISION AT EVERY PIN." spans x: 426..1880 (19.61%..86.56%), y: 518..566 (71.55%..78.18%).
 * - Transparent gaps at x = 26.5% and y = 69.5% cleanly isolate emblem, wordmark, and tagline.
 */
export const VONTA_WORDMARK_NATURAL_WIDTH = 2172;
export const VONTA_WORDMARK_NATURAL_HEIGHT = 724;
export const VONTA_WORDMARK_CROP_ASPECT = '1850 / 422';
export const VONTA_EMBLEM_CLIP_PATH = 'inset(20% 73.5% 30.5% 5%)';
export const VONTA_TAGLINE_CLIP_PATH = 'inset(69.5% 8% 20% 6.5%)';

export interface VontaLetterSlice {
  id: 'emblem' | 'V' | 'O' | 'N' | 'T' | 'A';
  multiplier: number;
  clipPath: string;
  hasEmblemAccent?: boolean;
}

/**
 * Exact non-overlapping alpha boundaries measured across the upper wordmark band (y: 21%..69.5%)
 * of the 2172x724 VONTA lockup PNG.
 * - Stops at y = 69.5% so the "PRECISION AT EVERY PIN." tagline (y >= 71.55%) is NEVER sliced
 *   when letters spread apart horizontally.
 * - Complementary stepped seams separate V|O (y = 35.2%) and T|A (y = 36.0%, safely below
 *   T's crossbar bottom at y = 34.81%) with zero stray or missing anti-aliased pixels.
 */
export const VONTA_LETTER_SLICES: VontaLetterSlice[] = [
  {
    id: 'emblem',
    multiplier: -2,
    clipPath: 'polygon(6.5% 21%, 26.5% 21%, 26.5% 69.5%, 6.5% 69.5%)',
    hasEmblemAccent: true,
  },
  {
    id: 'V',
    multiplier: -1.2,
    clipPath: 'polygon(26.5% 21%, 41.2% 21%, 41.2% 35.2%, 40.4% 35.2%, 40.4% 69.5%, 26.5% 69.5%)',
  },
  {
    id: 'O',
    multiplier: -0.4,
    clipPath: 'polygon(41.2% 21%, 54.7% 21%, 54.7% 69.5%, 40.4% 69.5%, 40.4% 35.2%, 41.2% 35.2%)',
  },
  {
    id: 'N',
    multiplier: 0.4,
    clipPath: 'polygon(54.7% 21%, 67.7% 21%, 67.7% 69.5%, 54.7% 69.5%)',
  },
  {
    id: 'T',
    multiplier: 1.2,
    clipPath: 'polygon(67.7% 21%, 79.0% 21%, 79.0% 36.0%, 76.4% 36.0%, 76.4% 69.5%, 67.7% 69.5%)',
  },
  {
    id: 'A',
    multiplier: 2,
    clipPath: 'polygon(79.0% 21%, 92.0% 21%, 92.0% 69.5%, 76.4% 69.5%, 76.4% 36.0%, 79.0% 36.0%)',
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
      {/* Intact tagline layer: stays whole and un-sliced even while the upper letters spread */}
      <span
        data-vonta-tagline="true"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block"
      >
        <img
          src={VONTA_WORDMARK_SRC}
          alt=""
          width={VONTA_WORDMARK_NATURAL_WIDTH}
          height={VONTA_WORDMARK_NATURAL_HEIGHT}
          draggable={false}
          decoding="async"
          style={{
            clipPath: VONTA_TAGLINE_CLIP_PATH,
            WebkitClipPath: VONTA_TAGLINE_CLIP_PATH,
          }}
          className="vonta-wordmark-img vonta-wordmark-base"
        />
      </span>
    </div>
  );
}
