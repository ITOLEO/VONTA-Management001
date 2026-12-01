export const VONTA_WORDMARK_SRC = '/assets/aistudio/VONTA_Wordmark_Transparent_3a5e8fd7.png';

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
