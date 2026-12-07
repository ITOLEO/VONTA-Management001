import {
  Children,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useReducedMotion,
  type TargetAndTransition,
  type Transition,
  type Variants,
} from 'motion/react';
import { motionTokens } from '../utils/userMenuMotion';
import {
  computeButtonPressScale,
  isAnchorButtonElement,
  type ButtonSize,
  type ButtonVariant,
} from '../utils/buttonMotion';

export type { ButtonVariant, ButtonSize };

export interface ButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'onDrag' | 'onDragEnd' | 'onDragStart' | 'onAnimationStart'
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconOnly?: boolean;
}

const pressVariants: Variants = {
  pressed: (button: RefObject<HTMLButtonElement | null>) => {
    const width = button.current?.offsetWidth ?? 0;
    return {
      scale: computeButtonPressScale(width),
      transition: {
        duration: motionTokens.duration.instant,
        ease: motionTokens.ease.standard,
      },
    };
  },
};

const rest: TargetAndTransition = { opacity: 1, y: 0, scale: 1 };
const textIn: TargetAndTransition = { opacity: 0, y: 2 };
const textOut: TargetAndTransition = {
  opacity: 0,
  transition: {
    duration: motionTokens.duration.instant,
    ease: motionTokens.ease.standard,
  },
};

const morphTransition: Transition = {
  duration: motionTokens.duration.fast,
  ease: motionTokens.ease.standard,
};

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(node);
      else if (ref && 'current' in ref) (ref as { current: T | null }).current = node;
    }
  };
}

function labelKey(children: ReactNode): string {
  const parts: string[] = [];
  Children.forEach(children, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      parts.push(String(child));
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.props?.children) {
      const nested = labelKey(child.props.children);
      if (nested) parts.push(nested);
    }
  });
  return parts.join('|') || '__node__';
}

export function useMorphWidth(
  root: RefObject<HTMLElement | null>,
  inner: RefObject<HTMLElement | null>,
  inert: boolean | undefined,
  shouldAnimate: boolean,
  fullWidth: boolean
) {
  const prevWidth = useRef<number | null>(null);
  const anim = useRef<{ stop: () => void } | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    const span = inner.current;
    if (!el || !span) return;

    if (fullWidth) {
      anim.current?.stop();
      anim.current = null;
      el.style.width = '';
      prevWidth.current = null;
      return;
    }

    const from = prevWidth.current;
    el.style.width = '';
    const to = Math.ceil(el.getBoundingClientRect().width);
    prevWidth.current = to;

    if (inert || from === null || from === to || !shouldAnimate) {
      anim.current?.stop();
      anim.current = null;
      return;
    }

    anim.current?.stop();
    el.style.width = `${from}px`;
    anim.current = animate(el, { width: `${to}px` }, {
      ...motionTokens.spring.morph,
      onComplete: () => {
        el.style.width = '';
        anim.current = null;
      },
    });
  });

  useEffect(() => () => anim.current?.stop(), []);
}

export function ButtonSpinner() {
  return (
    <svg
      className="vonta-btn-spinner"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="7"
        cy="7"
        r="5.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeOpacity="0.28"
      />
      <path
        d="M7 1.75A5.25 5.25 0 0 1 12.25 7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LabelPhase({
  animateChange,
  children,
}: {
  animateChange: boolean;
  children: ReactNode;
}) {
  const present = useIsPresent();
  return (
    <motion.span
      className="vonta-btn-label"
      style={present ? undefined : { position: 'absolute', left: 0 }}
      initial={animateChange ? textIn : false}
      animate={rest}
      exit={textOut}
      transition={morphTransition}
    >
      {children}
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

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    iconOnly = false,
    disabled,
    type = 'button',
    className,
    children,
    ...restProps
  },
  forwardedRef
) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);

  const reduced = useReducedMotion();
  const inert = Boolean(disabled || loading);
  const anchorsLayer = isAnchorButtonElement({
    ariaHasPopup: restProps['aria-haspopup'],
    role: restProps.role,
    dataState: (restProps as Record<string, unknown>)['data-state'] as string | undefined,
  });

  const isFullWidth = Boolean(
    className && /\b(w-full|flex-1)\b/.test(className)
  );

  useMorphWidth(buttonRef, innerRef, inert, !reduced, isFullWidth);

  const setRef = useCallback(
    (node: HTMLButtonElement | null) => {
      mergeRefs(buttonRef, forwardedRef)(node);
    },
    [forwardedRef]
  );

  const classes = [
    'vonta-btn',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    iconOnly ? 'vonta-btn-icon' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const currentKey = labelKey(children);

  return (
    <motion.button
      ref={setRef}
      type={type}
      className={classes}
      disabled={inert}
      aria-busy={loading || undefined}
      data-loading={loading ? 'true' : undefined}
      custom={buttonRef}
      variants={pressVariants}
      whileTap={reduced || inert || anchorsLayer ? undefined : 'pressed'}
      {...restProps}
    >
      <span ref={innerRef} className="vonta-btn-inner">
        <AnimatePresence initial={false}>
          {loading && (
            <motion.span
              key="spinner"
              className="vonta-btn-spinner-wrap"
              initial={reduced ? false : { opacity: 0, width: 0, marginRight: 0 }}
              animate={{ opacity: 1, width: 14, marginRight: iconOnly ? 0 : 2 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, width: 0, marginRight: 0 }}
              transition={morphTransition}
            >
              <ButtonSpinner />
            </motion.span>
          )}
        </AnimatePresence>

        {!(iconOnly && loading) && (
          <span className="vonta-btn-content">
            <AnimatePresence mode="popLayout" initial={false}>
              <LabelPhase key={currentKey} animateChange={!reduced && mounted.current}>
                {children}
              </LabelPhase>
            </AnimatePresence>
          </span>
        )}
      </span>
    </motion.button>
  );
});
