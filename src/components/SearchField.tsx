import { forwardRef, useId, useRef } from 'react';
import type { InputHTMLAttributes } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Search, X as Xmark } from 'lucide-react';
import { motionTokens } from '../utils/userMenuMotion';

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  hideLabel?: boolean;
  size?: 'sm' | 'md';
  clearAriaLabel?: string;
  containerClassName?: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  {
    label,
    value,
    onValueChange,
    id,
    className,
    hideLabel = false,
    size = 'md',
    clearAriaLabel = 'Clear search',
    containerClassName,
    ...props
  },
  ref
) {
  const generated = useId();
  const controlId = id ?? generated;
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setRefs = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  // Clearing returns focus to the field, since the clear button unmounts under the pointer.
  function clear() {
    onValueChange('');
    inputRef.current?.focus();
  }

  return (
    <div
      className={[
        'vonta-sf-field',
        size === 'sm' ? 'vonta-sf-field-sm' : '',
        containerClassName,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <label
        htmlFor={controlId}
        className={hideLabel ? 'sr-only' : 'vonta-sf-label'}
      >
        {label}
      </label>
      <div className="vonta-sf-shell" data-filled={value ? 'true' : undefined}>
        <Search
          className="vonta-sf-search-icon"
          width={size === 'sm' ? 14 : 16}
          height={size === 'sm' ? 14 : 16}
          aria-hidden="true"
        />
        <input
          {...props}
          ref={setRefs}
          id={controlId}
          type="search"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          className={['vonta-sf-input', className].filter(Boolean).join(' ')}
        />
        {/* The clear button has a reserved slot, so the field never changes width when it appears or leaves. */}
        <span className="vonta-sf-clear-slot">
          <AnimatePresence initial={false}>
            {value ? (
              <motion.button
                key="clear"
                type="button"
                tabIndex={0}
                onClick={clear}
                aria-label={clearAriaLabel}
                className="vonta-sf-clear-btn"
                initial={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.8, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : {
                        opacity: 0,
                        scale: 0.8,
                        filter: `blur(${motionTokens.blur.subtle}px)`,
                        transition: {
                          duration: motionTokens.duration.instant,
                          ease: [...motionTokens.ease.standard],
                        },
                      }
                }
                whileTap={
                  reduced
                    ? undefined
                    : {
                        scale: 0.96,
                        transition: {
                          duration: motionTokens.duration.instant,
                          ease: [...motionTokens.ease.standard],
                        },
                      }
                }
                transition={
                  reduced
                    ? { duration: motionTokens.duration.instant }
                    : {
                        ...motionTokens.spring.snappy,
                        opacity: { duration: motionTokens.duration.fast },
                        filter: { duration: motionTokens.duration.fast },
                      }
                }
              >
                <Xmark width={size === 'sm' ? 12 : 14} height={size === 'sm' ? 12 : 14} aria-hidden="true" />
              </motion.button>
            ) : null}
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
});

export default SearchField;
