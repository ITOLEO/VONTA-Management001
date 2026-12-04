export const VONTA_WORDMARK_SRC = '/assets/aistudio/VONTA_Wordmark_Transparent_3a5e8fd7.png';

export interface VontaLetterSlice {
  id: 'V' | 'O' | 'N' | 'T' | 'A';
  multiplier: number;
  clipPath: string;
}

/**
 * Exact non-overlapping alpha boundaries measured across the 2026x475 VONTA wordmark PNG.
 * T & A use complementary polygon seams so when letterSpreadPx === 0, all 5 glyphs
 * reassemble with zero missing anti-aliased pixels.
 */
export const VONTA_LETTER_SLICES: VontaLetterSlice[] = [
  { id: 'V', multiplier: -2, clipPath: 'inset(0% 78.9% 0% 0%)' },
  { id: 'O', multiplier: -1, clipPath: 'inset(0% 58.2% 0% 21.1%)' },
  { id: 'N', multiplier: 0, clipPath: 'inset(0% 37.8% 0% 41.8%)' },
  {
    id: 'T',
    multiplier: 1,
    clipPath: 'polygon(62.2% 0%, 82.5% 0%, 82.5% 23.5%, 76.5% 23.5%, 76.5% 100%, 62.2% 100%)',
  },
  {
    id: 'A',
    multiplier: 2,
    clipPath: 'polygon(82.5% 0%, 100% 0%, 100% 100%, 76.5% 100%, 76.5% 23.5%, 82.5% 23.5%)',
  },
];

interface VontaWordmarkProps {
  className?: string;
  alt?: string;
}

export function VontaWordmark({
  className = 'h-5 w-auto',
  alt = 'VONTA',
}: VontaWordmarkProps) {
  return (
    <img
      src={VONTA_WORDMARK_SRC}
      alt={alt}
      width={2026}
      height={475}
      draggable={false}
      decoding="async"
      className={`block shrink-0 select-none object-contain transition-[filter] duration-150 dark:brightness-0 dark:invert ${className}`}
    />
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
    <div className="relative h-full w-full select-none">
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
            width={2026}
            height={475}
            draggable={false}
            decoding="async"
            style={{
              clipPath: slice.clipPath,
              WebkitClipPath: slice.clipPath,
            }}
            className={`block h-full w-full shrink-0 select-none object-contain transition-[filter] duration-150 dark:brightness-0 dark:invert ${className}`}
          />
        </span>
      ))}
    </div>
  );
}
