import { VONTA_WORDMARK_SRC } from './VontaWordmark';

interface VontaLogoMarqueeProps {
  direction?: 'left' | 'right';
  repeatCount?: number;
  className?: string;
}

export default function VontaLogoMarquee({
  direction = 'left',
  repeatCount = 10,
  className = '',
}: VontaLogoMarqueeProps) {
  const items = Array.from({ length: Math.max(4, repeatCount) }, (_, idx) => idx);

  return (
    <div
      aria-hidden="true"
      data-testid={`vonta-logo-marquee-${direction}`}
      className={`vonta-marquee ${className}`.trim()}
    >
      <div
        className={`vonta-marquee__track ${direction === 'right' ? 'vonta-marquee__track--right' : ''}`.trim()}
      >
        {[0, 1].map((groupIndex) => (
          <div key={groupIndex} className="vonta-marquee__group">
            {items.map((idx) => (
              <img
                key={`${groupIndex}-${idx}`}
                src={VONTA_WORDMARK_SRC}
                alt=""
                width={2026}
                height={475}
                draggable={false}
                decoding="async"
                className="vonta-marquee__logo"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
