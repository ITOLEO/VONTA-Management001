import { VontaWordmark } from './VontaWordmark';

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
              <VontaWordmark
                key={`${groupIndex}-${idx}`}
                alt=""
                className="vonta-marquee__logo"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
