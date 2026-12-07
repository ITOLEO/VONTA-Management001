import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { motionTokens } from '../lib/motion-tokens';

export interface PasswordFieldMessages {
  showPassword: string;
  hidePassword: string;
}

export const defaultPasswordFieldMessages: PasswordFieldMessages = {
  showPassword: 'Show password',
  hidePassword: 'Hide password',
};

export interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hideLabel?: boolean;
  labelTrailing?: ReactNode;
  description?: string;
  error?: string;
  messages?: Partial<PasswordFieldMessages>;
  testId?: string;
}

/** Single-SVG eye with a mask-backed diagonal slash that draws smoothly on reveal/hide. */
export function EyeMorph({ slashed }: { slashed: boolean }) {
  const reduced = useReducedMotion();
  const maskId = `vonta-eye-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const slash = { pathLength: slashed ? 1 : 0, opacity: slashed ? 1 : 0 };
  const transition = reduced
    ? { duration: 0 }
    : {
        pathLength: {
          duration: motionTokens.duration.standard,
          ease: [...motionTokens.ease.standard],
        },
        opacity: { duration: motionTokens.duration.instant },
      };

  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" stroke="none" />
        <motion.path
          d="M2 2l20 20"
          stroke="black"
          strokeWidth={5}
          initial={false}
          animate={slash}
          transition={transition}
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
        <circle cx="12" cy="12" r="3" />
      </g>
      <motion.path
        d="M2 2l20 20"
        initial={false}
        animate={slash}
        transition={transition}
      />
    </svg>
  );
}

function MotionText({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const words = text.split(' ');
  return (
    <span className="vonta-pf-motion-text">
      {words.map((word, idx) => (
        <motion.span
          key={`${idx}-${word}`}
          className="vonta-pf-word"
          initial={
            reduced
              ? { opacity: 0 }
              : { opacity: 0, y: '0.32em', filter: `blur(${motionTokens.blur.subtle}px)` }
          }
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={
            reduced
              ? { duration: motionTokens.duration.instant }
              : {
                  duration: motionTokens.duration.fast,
                  delay: Math.min(idx, 10) * motionTokens.stagger.item,
                  ease: [...motionTokens.ease.enter],
                }
          }
        >
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </motion.span>
      ))}
    </span>
  );
}

function FieldMessage({
  id,
  text,
  tone,
}: {
  id: string;
  text?: string;
  tone: 'hint' | 'error';
}) {
  const reduced = useReducedMotion();
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const node = innerRef.current;
    if (!node) {
      setHeight(0);
      return;
    }
    const measure = () => setHeight(node.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [text]);

  return (
    <motion.div
      className="vonta-pf-message-slot"
      initial={false}
      animate={{ height: text ? height : 0, opacity: text ? 1 : 0 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              height: motionTokens.spring.smooth,
              opacity: { duration: motionTokens.duration.fast },
            }
      }
    >
      <div ref={innerRef} className="vonta-pf-message-inner">
        <AnimatePresence mode="wait" initial={false}>
          {text && (
            <motion.p
              key={`${tone}:${text}`}
              id={id}
              role={tone === 'error' ? 'alert' : undefined}
              className={tone === 'error' ? 'vonta-pf-error' : 'vonta-pf-hint'}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{
                opacity: 0,
                transition: {
                  duration: motionTokens.duration.instant,
                  ease: [...motionTokens.ease.exit],
                },
              }}
            >
              <MotionText text={text} />
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField(
    {
      label,
      hideLabel = false,
      labelTrailing,
      description,
      error,
      messages,
      id,
      className,
      disabled,
      testId,
      onChange,
      ...rest
    },
    forwardedRef
  ) {
    const uid = useId();
    const inputId = id ?? `${uid}-password`;
    const msgId = `${inputId}-msg`;
    const [revealed, setRevealed] = useState(false);
    const copy = { ...defaultPasswordFieldMessages, ...messages };

    // Always re-mask if field becomes disabled
    useEffect(() => {
      if (disabled && revealed) setRevealed(false);
    }, [disabled, revealed]);

    const activeMessage = error || description;
    const activeTone: 'error' | 'hint' = error ? 'error' : 'hint';

    return (
      <div
        className={['vonta-pf-field', className].filter(Boolean).join(' ')}
        data-disabled={disabled || undefined}
      >
        <div className={hideLabel ? 'sr-only' : 'vonta-pf-label-row'}>
          <label htmlFor={inputId} className="vonta-pf-label">
            {label}
          </label>
          {labelTrailing && <div className="vonta-pf-label-trailing">{labelTrailing}</div>}
        </div>

        <div
          className="vonta-pf-control"
          data-invalid={Boolean(error) || undefined}
          data-disabled={disabled || undefined}
        >
          <input
            {...rest}
            ref={forwardedRef}
            id={inputId}
            data-testid={testId}
            type={revealed ? 'text' : 'password'}
            disabled={disabled}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={activeMessage ? msgId : rest['aria-describedby']}
            onChange={onChange}
            className="vonta-pf-input"
          />
          <button
            type="button"
            disabled={disabled}
            aria-pressed={revealed}
            aria-label={revealed ? copy.hidePassword : copy.showPassword}
            data-testid={testId ? `${testId}-toggle` : undefined}
            onClick={() => setRevealed((prev) => !prev)}
            className="vonta-pf-toggle"
          >
            <EyeMorph slashed={revealed} />
          </button>
        </div>

        <FieldMessage id={msgId} text={activeMessage} tone={activeTone} />
      </div>
    );
  }
);

PasswordField.displayName = 'PasswordField';

export default PasswordField;
