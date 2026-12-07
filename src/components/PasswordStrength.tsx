import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
} from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import {
  createPasswordRules,
  estimateStrength,
  generateStrongPassword,
  type PasswordRule,
  type PasswordStrengthEstimate,
} from '../utils/interactiveInputs';
import { EyeMorph } from './PasswordField';

export interface PasswordStrengthProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  label: string;
  value: string;
  onValueChange: (next: string) => void;
  minLength?: number;
  rules?: PasswordRule[];
  error?: string;
  description?: string;
  /** Increment to replay the velocity-spring shake on failed submit. */
  shakeKey?: number;
  /** Shows the optional "Suggest one" button below the checklist. */
  showSuggest?: boolean;
  suggestLabel?: string;
  onStrengthChange?: (estimate: PasswordStrengthEstimate) => void;
  testId?: string;
}

function RuleMark({ met }: { met: boolean }) {
  const reduced = useReducedMotion();
  return (
    <span className="vonta-ps-mark" data-met={met || undefined} aria-hidden="true">
      <svg width={16} height={16} viewBox="0 0 18 18" fill="none">
        <circle
          cx="9"
          cy="9"
          r="7.25"
          stroke="currentColor"
          strokeWidth={1.4}
          className="vonta-ps-mark-ring"
        />
        <motion.path
          d="M5.6 9.3L7.9 11.6L12.6 6.7"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: met ? 1 : 0, opacity: met ? 1 : 0 }}
          transition={
            reduced
              ? { duration: 0 }
              : {
                  pathLength: {
                    duration: motionTokens.duration.standard,
                    ease: [...motionTokens.ease.enter],
                  },
                  opacity: { duration: motionTokens.duration.instant },
                }
          }
        />
      </svg>
    </span>
  );
}

function RollingNumber({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const prevRef = useRef(value);
  const direction = value <= prevRef.current ? -1 : 1;
  useEffect(() => {
    prevRef.current = value;
  }, [value]);

  return (
    <span className="vonta-ps-roll" aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={value}
          custom={direction}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: direction * 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: direction * -8 }}
          transition={
            reduced
              ? { duration: 0.08 }
              : { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] }
          }
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export const PasswordStrength = forwardRef<HTMLInputElement, PasswordStrengthProps>(
  function PasswordStrength(
    {
      label,
      value,
      onValueChange,
      minLength = 12,
      rules: customRules,
      error,
      description,
      shakeKey = 0,
      showSuggest = true,
      suggestLabel = 'Suggest one',
      onStrengthChange,
      id,
      className,
      disabled,
      testId,
      placeholder = 'Enter a strong password',
      ...rest
    },
    forwardedRef
  ) {
    const uid = useId();
    const inputId = id ?? `${uid}-new-password`;
    const msgId = `${inputId}-msg`;
    const reduced = useReducedMotion();
    const [revealed, setRevealed] = useState(false);

    const rules = useMemo(
      () => customRules ?? createPasswordRules(minLength),
      [customRules, minLength]
    );
    const estimate = useMemo(
      () => estimateStrength(value, minLength, rules),
      [value, minLength, rules]
    );

    const prevScoreRef = useRef(estimate.score);
    const wordDir = estimate.score >= prevScoreRef.current ? 1 : -1;
    useEffect(() => {
      prevScoreRef.current = estimate.score;
      onStrengthChange?.(estimate);
    }, [estimate, onStrengthChange]);

    // Velocity-spring shake on validation error
    const shakeX = useMotionValue(0);
    const prevErrorRef = useRef<string | undefined>(undefined);
    useEffect(() => {
      const triggered =
        (shakeKey > 0 && !reduced) || (Boolean(error) && error !== prevErrorRef.current && !reduced);
      prevErrorRef.current = error;
      if (!triggered) return;
      shakeX.set(0);
      animate(shakeX, [0, -7, 6, -4, 2, 0], {
        duration: 0.34,
        ease: [...motionTokens.ease.standard],
      });
    }, [error, shakeKey, reduced, shakeX]);

    useEffect(() => {
      if (disabled && revealed) setRevealed(false);
    }, [disabled, revealed]);

    const handleSuggest = () => {
      if (disabled) return;
      const suggested = generateStrongPassword(Math.max(14, minLength + 2));
      setRevealed(true);
      onValueChange(suggested);
    };

    return (
      <div
        className={['vonta-ps-root', className].filter(Boolean).join(' ')}
        data-tone={estimate.tone}
        data-disabled={disabled || undefined}
      >
        <div className="vonta-ps-head">
          <label htmlFor={inputId} className="vonta-pf-label">
            {label}
          </label>
          <div className="vonta-ps-word-slot" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false} custom={wordDir}>
              {estimate.label && (
                <motion.span
                  key={estimate.label}
                  custom={wordDir}
                  data-tone={estimate.tone}
                  className="vonta-ps-word"
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: wordDir * 7,
                          filter: `blur(${motionTokens.blur.subtle}px)`,
                        }
                  }
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: wordDir * -7,
                          filter: `blur(${motionTokens.blur.subtle}px)`,
                        }
                  }
                  transition={
                    reduced
                      ? { duration: 0.08 }
                      : {
                          duration: motionTokens.duration.fast,
                          ease: [...motionTokens.ease.enter],
                        }
                  }
                >
                  {estimate.label}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        <motion.div style={{ x: shakeX }}>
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
              value={value}
              disabled={disabled}
              placeholder={placeholder}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error || description ? msgId : rest['aria-describedby']}
              onChange={(event) => onValueChange(event.target.value)}
              className="vonta-pf-input"
            />
            <button
              type="button"
              disabled={disabled}
              aria-pressed={revealed}
              aria-label={revealed ? 'Hide password' : 'Show password'}
              data-testid={testId ? `${testId}-toggle` : undefined}
              onClick={() => setRevealed((prev) => !prev)}
              className="vonta-pf-toggle"
            >
              <EyeMorph slashed={revealed} />
            </button>
          </div>
        </motion.div>

        {/* 4-segment strength meter */}
        <div
          role="meter"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={estimate.score}
          aria-valuetext={estimate.label || 'Empty'}
          data-testid={testId ? `${testId}-meter` : undefined}
          className="vonta-ps-meter"
        >
          {[1, 2, 3, 4].map((segment) => {
            const filled = estimate.score >= segment;
            return (
              <span key={segment} className="vonta-ps-segment">
                <motion.span
                  className="vonta-ps-segment-fill"
                  data-tone={estimate.tone}
                  initial={false}
                  animate={{ scaleX: filled ? 1 : 0, opacity: filled ? 1 : 0 }}
                  transition={
                    reduced
                      ? { duration: 0 }
                      : {
                          ...motionTokens.spring.morph,
                          delay: filled ? (segment - 1) * 0.03 : 0,
                        }
                  }
                />
              </span>
            );
          })}
        </div>

        {/* Animated rule checklist */}
        <ul className="vonta-ps-rules" aria-label="Password requirements">
          {rules.map((rule) => {
            const met = rule.test(value);
            const remaining = rule.remaining ? rule.remaining(value) : 0;
            return (
              <li
                key={rule.id}
                className="vonta-ps-rule"
                data-met={met || undefined}
                data-testid={testId ? `${testId}-rule-${rule.id}` : undefined}
              >
                <RuleMark met={met} />
                <span className="vonta-ps-rule-label">{rule.label}</span>
                {!met && value.length > 0 && remaining > 0 && (
                  <span className="vonta-ps-remaining">
                    <RollingNumber value={remaining} />
                    <span>more</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {showSuggest && !disabled && (
          <div className="vonta-ps-actions">
            <button
              type="button"
              onClick={handleSuggest}
              data-testid={testId ? `${testId}-suggest` : undefined}
              className="vonta-ps-suggest"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{suggestLabel}</span>
            </button>
          </div>
        )}

        {error && (
          <p id={msgId} role="alert" className="vonta-pf-error mt-1.5">
            {error}
          </p>
        )}
        {!error && description && (
          <p id={msgId} className="vonta-pf-hint mt-1.5">
            {description}
          </p>
        )}
      </div>
    );
  }
);

PasswordStrength.displayName = 'PasswordStrength';

export default PasswordStrength;
