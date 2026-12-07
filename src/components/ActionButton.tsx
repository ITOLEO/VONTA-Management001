import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import {
  AnimatePresence,
  motion,
  useIsPresent,
  useReducedMotion,
  type TargetAndTransition,
  type Transition,
} from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { motionTokens } from '../utils/userMenuMotion';
import {
  computeButtonPressScale,
  resolveActionButtonState,
  type ActionButtonPhase,
  type ButtonSize,
  type ButtonVariant,
} from '../utils/buttonMotion';
import { ButtonSpinner, useMorphWidth } from './Button';

export interface ActionButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onClick' | 'children' | 'onDrag' | 'onDragEnd' | 'onDragStart' | 'onAnimationStart'
  > {
  label: string;
  pendingLabel?: string;
  successLabel: string;
  onAction: () => Promise<void> | void;
  resetAfterMs?: number;
  onActionError?: (error: unknown) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  idleIcon?: ReactNode;
}

const rest: TargetAndTransition = { opacity: 1, y: 0, scale: 1 };
const textIn: TargetAndTransition = { opacity: 0, y: 2 };
const textOut: TargetAndTransition = {
  opacity: 0,
  transition: {
    duration: motionTokens.duration.instant,
    ease: motionTokens.ease.standard,
  },
};

const iconIn: TargetAndTransition = { opacity: 0, scale: 0.72 };
const iconOut: TargetAndTransition = {
  opacity: 0,
  scale: 0.72,
  transition: {
    duration: motionTokens.duration.instant,
    ease: motionTokens.ease.standard,
  },
};

const swapTransition: Transition = {
  duration: motionTokens.duration.fast,
  ease: motionTokens.ease.standard,
};

function DrawnCheck({ animateDraw }: { animateDraw: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <motion.path
        d="M3 7.4L5.6 10L11 4.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animateDraw ? { pathLength: 0 } : { pathLength: 1 }}
        animate={{ pathLength: 1 }}
        transition={{
          duration: motionTokens.duration.standard,
          ease: motionTokens.ease.standard,
        }}
      />
    </svg>
  );
}

function SwapText({
  text,
  animateChange,
}: {
  text: string;
  animateChange: boolean;
}) {
  const present = useIsPresent();
  return (
    <motion.span
      className="vonta-btn-label"
      style={present ? undefined : { position: 'absolute', left: 0 }}
      initial={animateChange ? textIn : false}
      animate={rest}
      exit={textOut}
      transition={swapTransition}
    >
      {text}
    </motion.span>
  );
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'vonta-btn-primary',
  secondary: 'vonta-btn-secondary',
  ghost: 'vonta-btn-ghost',
  danger: 'vonta-btn-danger',
  navy: 'vonta-btn-navy',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'vonta-btn-sm',
  md: 'vonta-btn-md',
  lg: 'vonta-btn-lg',
};

export function ActionButton({
  label,
  pendingLabel,
  successLabel,
  onAction,
  resetAfterMs = 1800,
  onActionError,
  variant = 'primary',
  size = 'md',
  idleIcon,
  disabled,
  className,
  type = 'button',
  ...restProps
}: ActionButtonProps) {
  const [phase, setPhase] = useState<ActionButtonPhase>('idle');
  const [hovered, setHovered] = useState(false);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const mounted = useRef(false);
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current);
      }
    };
  }, []);

  const reduced = useReducedMotion();
  const isFullWidth = Boolean(className && /\b(w-full|flex-1)\b/.test(className));
  const inert = Boolean(disabled || phase !== 'idle');

  useMorphWidth(buttonRef, innerRef, disabled, !reduced, isFullWidth);

  const handleClick = useCallback(async () => {
    if (disabled || phase !== 'idle') return;
    if (resetTimer.current !== null) {
      window.clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }

    setPhase('pending');
    try {
      await onAction();
      setPhase('success');
      resetTimer.current = window.setTimeout(() => {
        setPhase('idle');
        resetTimer.current = null;
      }, resetAfterMs);
    } catch (error) {
      setPhase('idle');
      onActionError?.(error);
    }
  }, [disabled, phase, onAction, resetAfterMs, onActionError]);

  const { text, announcement } = resolveActionButtonState(phase, {
    label,
    pendingLabel,
    successLabel,
  });

  const classes = [
    'vonta-btn',
    'vonta-ab',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const pressScale = computeButtonPressScale(buttonRef.current?.offsetWidth ?? 140);

  return (
    <motion.button
      ref={buttonRef}
      type={type}
      className={classes}
      disabled={disabled || phase === 'pending'}
      aria-busy={phase === 'pending' || undefined}
      data-phase={phase}
      onClick={() => void handleClick()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileTap={reduced || inert ? undefined : { scale: pressScale }}
      transition={{ duration: motionTokens.duration.instant, ease: motionTokens.ease.standard }}
      {...restProps}
    >
      <span ref={innerRef} className="vonta-btn-inner">
        <span className="vonta-btn-content">
          <AnimatePresence mode="popLayout" initial={false}>
            <SwapText
              key={`${phase}-${text}`}
              text={text}
              animateChange={!reduced && mounted.current}
            />
          </AnimatePresence>
        </span>

        <span className="vonta-ab-trailing" aria-hidden="true">
          <AnimatePresence mode="popLayout" initial={false}>
            {phase === 'idle' && (
              <motion.span
                key="idle"
                className="vonta-ab-glyph"
                initial={mounted.current && !reduced ? iconIn : false}
                animate={
                  hovered && !inert && !reduced
                    ? { ...rest, x: 2.5 }
                    : { ...rest, x: 0 }
                }
                exit={iconOut}
                transition={swapTransition}
              >
                {idleIcon ?? <ArrowRight size={15} strokeWidth={2} />}
              </motion.span>
            )}
            {phase === 'pending' && (
              <motion.span
                key="pending"
                className="vonta-ab-glyph"
                initial={reduced ? false : iconIn}
                animate={rest}
                exit={iconOut}
                transition={swapTransition}
              >
                <ButtonSpinner />
              </motion.span>
            )}
            {phase === 'success' && (
              <motion.span
                key="success"
                className="vonta-ab-glyph"
                initial={reduced ? false : iconIn}
                animate={rest}
                exit={iconOut}
                transition={swapTransition}
              >
                <DrawnCheck animateDraw={!reduced} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </span>

      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </motion.button>
  );
}
