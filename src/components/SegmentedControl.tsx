import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { motionTokens } from '../utils/userMenuMotion';
import {
  computeOverflowFadeState,
  resolveSegmentKeyboardIndex,
} from '../utils/segmentedControlHelpers';

export interface Segment {
  value: string;
  label: string;
  /** Optional leading icon rendered before the label. */
  icon?: ReactNode;
  /** Optional content after the label, such as a badge or count. */
  accessory?: ReactNode;
  ariaLabel?: string;
  title?: string;
  testId?: string;
}

export interface SegmentedControlProps {
  options: Segment[];
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  /** Called when the pointer or focus reaches an option, before it is chosen. */
  onOptionIntent?: (value: string) => void;
  /** Stretch to the container's width and share it equally between the segments. */
  fullWidth?: boolean;
  /** Visual density ('sm' = 34px compact bar, 'md' = 40px standard toolbar). */
  size?: 'sm' | 'md';
  testId?: string;
  className?: string;
}

export default function SegmentedControl({
  options,
  value,
  onValueChange,
  label,
  onOptionIntent,
  fullWidth = false,
  size = 'md',
  testId,
  className,
}: SegmentedControlProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const activeFocusIndex = selectedIndex >= 0 ? selectedIndex : 0;

  useLayoutEffect(() => {
    const node = track.current;
    if (!node) return;

    const syncFade = () => {
      const { fadeStart, fadeEnd } = computeOverflowFadeState(
        node.scrollLeft,
        node.scrollWidth,
        node.clientWidth
      );
      node.dataset.fadeStart = fadeStart ? 'true' : 'false';
      node.dataset.fadeEnd = fadeEnd ? 'true' : 'false';
    };

    syncFade();
    node.addEventListener('scroll', syncFade, { passive: true });
    const observer = new ResizeObserver(syncFade);
    observer.observe(node);

    return () => {
      node.removeEventListener('scroll', syncFade);
      observer.disconnect();
    };
  }, [options.length, fullWidth]);

  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (selectedIndex < 0) return;
    const node = track.current;
    const btn = optionRefs.current[selectedIndex];
    if (!node || !btn) return;
    if (node.scrollWidth <= node.clientWidth + 1) return;

    const btnLeft = btn.offsetLeft;
    const btnRight = btnLeft + btn.offsetWidth;
    const viewLeft = node.scrollLeft;
    const viewRight = viewLeft + node.clientWidth;

    let targetLeft: number | null = null;
    if (btnLeft < viewLeft) {
      targetLeft = Math.max(0, btnLeft - 8);
    } else if (btnRight > viewRight) {
      targetLeft = btnRight - node.clientWidth + 8;
    }

    if (targetLeft !== null) {
      node.scrollTo({
        left: targetLeft,
        behavior: reduced ? 'auto' : 'smooth',
      });
    }
  }, [selectedIndex, reduced]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentFocused = optionRefs.current.findIndex(
      (el) => el === document.activeElement
    );
    const baseIndex = currentFocused >= 0 ? currentFocused : activeFocusIndex;
    const nextIndex = resolveSegmentKeyboardIndex(
      baseIndex,
      event.key,
      options.length
    );
    if (nextIndex === null) return;

    event.preventDefault();
    const target = options[nextIndex];
    if (!target) return;
    onOptionIntent?.(target.value);
    onValueChange(target.value);
    optionRefs.current[nextIndex]?.focus();
  }

  return (
    <LayoutGroup id={id}>
      <motion.div
        ref={track}
        layoutScroll
        role="radiogroup"
        aria-label={label}
        data-testid={testId}
        data-size={size}
        data-full-width={fullWidth ? 'true' : undefined}
        onKeyDown={handleKeyDown}
        className={[
          'vonta-sc-track',
          size === 'sm' ? 'vonta-sc-track-sm' : 'vonta-sc-track-md',
          fullWidth ? 'vonta-sc-track-full' : '',
          className ?? '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {options.map((opt, index) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              ref={(node) => {
                optionRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={opt.ariaLabel}
              title={opt.title}
              data-testid={opt.testId}
              data-state={selected ? 'checked' : 'unchecked'}
              tabIndex={index === activeFocusIndex ? 0 : -1}
              onClick={() => onValueChange(opt.value)}
              onPointerEnter={() => onOptionIntent?.(opt.value)}
              onFocus={() => onOptionIntent?.(opt.value)}
              className={[
                'vonta-sc-option',
                selected ? 'vonta-sc-option-active' : '',
                fullWidth ? 'vonta-sc-option-full' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {selected && (
                <motion.span
                  layoutId="selection"
                  aria-hidden="true"
                  className="vonta-sc-thumb"
                  transition={
                    reduced ? { duration: 0 } : motionTokens.spring.morph
                  }
                />
              )}
              <span className="vonta-sc-label">
                {opt.icon && (
                  <span className="vonta-sc-icon" aria-hidden="true">
                    {opt.icon}
                  </span>
                )}
                <span>{opt.label}</span>
                {opt.accessory && (
                  <span className="vonta-sc-accessory">{opt.accessory}</span>
                )}
              </span>
            </button>
          );
        })}
      </motion.div>
    </LayoutGroup>
  );
}

export { SegmentedControl };
