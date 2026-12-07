import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, FocusEvent, KeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Variants } from 'motion/react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { Calendar, type CalendarDateMatcher } from './Calendar';
import { motionTokens } from '../lib/motion-tokens';
import { formatIsoDateLocal, monthStart } from '../utils/datePickerHelpers';
import styles from './date-picker.module.css';

export interface DatePickerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'onChange'> {
  label: string;
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  description?: string;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: CalendarDateMatcher;
  locale?: string;
  format?: Intl.DateTimeFormatOptions;
  /** Adds a Today button to the calendar header. */
  showToday?: boolean;
  /** Hides the visible field label while keeping an accessible label on the trigger. */
  hideLabel?: boolean;
  /** Trigger height density ('sm' = 34px, 'md' = 40px). */
  size?: 'sm' | 'md';
  /** Preferred horizontal popover alignment relative to the trigger. */
  align?: 'start' | 'end';
  /** Whether the footer Clear button is enabled/shown. Defaults to true. */
  allowClear?: boolean;
  /** Optional form field name emitted via hidden input for FormData forms. */
  name?: string;
  required?: boolean;
  testId?: string;
}

const { spring, duration, ease, blur } = motionTokens;
const instant = { duration: duration.instant };

const valueRoll: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    y: `${direction * 0.35}em`,
    filter: `blur(${blur.soft}px)`,
  }),
  center: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: duration.standard, ease: ease.enter },
  },
  exit: (direction: number) => ({
    opacity: 0,
    y: `${direction * -0.3}em`,
    filter: `blur(${blur.subtle}px)`,
    transition: { duration: duration.fast, ease: ease.standard },
  }),
};

const valueFade: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1, y: 0, filter: 'blur(0px)', transition: instant },
  exit: { opacity: 0, transition: instant },
};

const statusRise: Variants = {
  enter: { opacity: 0, y: '0.3em', filter: `blur(${blur.soft}px)` },
  center: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: duration.standard, ease: ease.enter },
  },
  exit: {
    opacity: 0,
    y: '-0.3em',
    filter: `blur(${blur.subtle}px)`,
    transition: { duration: duration.fast, ease: ease.standard },
  },
};

export function DatePicker({
  label,
  value,
  onChange,
  description,
  placeholder = 'Select a date',
  minDate,
  maxDate,
  disabledDates,
  locale = 'en-US',
  format = { month: 'short', day: 'numeric', year: 'numeric' },
  showToday = true,
  hideLabel = false,
  size = 'md',
  align = 'start',
  allowClear = true,
  name,
  required,
  testId,
  id,
  className,
  disabled,
  ...buttonProps
}: DatePickerProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = description ? `${controlId}-description` : undefined;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthStart(value ?? new Date()));
  const [resolvedAlign, setResolvedAlign] = useState<'start' | 'end'>(align);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const formatter = new Intl.DateTimeFormat(locale, format);
  const reduce = useReducedMotion() ?? false;
  const time = value?.getTime() ?? null;
  const [previousTime, setPreviousTime] = useState(time);
  const [direction, setDirection] = useState(1);

  if (previousTime !== time) {
    setPreviousTime(time);
    setDirection(
      time === null || previousTime === null || time >= previousTime ? 1 : -1
    );
  }

  const shown = value ? formatter.format(value) : placeholder;
  const parts = value ? formatter.formatToParts(value) : [];
  const partMotion = reduce
    ? { duration: 0 }
    : { duration: duration.standard, ease: ease.enter };

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        window.clearTimeout(closeTimer.current);
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.clearTimeout(closeTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setResolvedAlign(align);
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const panelWidth = 292;
    const vw = document.documentElement.clientWidth;
    if (align === 'start' && rect.left + panelWidth > vw - 12 && rect.right - panelWidth >= 12) {
      setResolvedAlign('end');
    } else if (align === 'end' && rect.right - panelWidth < 12 && rect.left + panelWidth <= vw - 12) {
      setResolvedAlign('start');
    } else {
      setResolvedAlign(align);
    }
  }, [align, open]);

  useEffect(() => {
    if (open) {
      popoverRef.current
        ?.querySelector<HTMLButtonElement>('[data-present] [data-date][tabindex="0"]')
        ?.focus({ preventScroll: true });
    }
  }, [open]);

  const close = () => {
    window.clearTimeout(closeTimer.current);
    if (popoverRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus();
    }
    setOpen(false);
  };

  const show = () => {
    window.clearTimeout(closeTimer.current);
    setMonth(monthStart(value ?? new Date()));
    setOpen(true);
  };

  const selectDate = (date: Date | undefined) => {
    onChange?.(date);
    window.clearTimeout(closeTimer.current);
    if (reduce || !date) close();
    else closeTimer.current = window.setTimeout(close, 300);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') &&
      !open
    ) {
      event.preventDefault();
      show();
    }
    if (event.key === 'Escape') close();
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (open && next && !rootRef.current?.contains(next)) {
      window.clearTimeout(closeTimer.current);
      setOpen(false);
    }
  };

  return (
    <div
      className={[
        styles.field,
        hideLabel ? styles.fieldCompact : '',
        size === 'sm' ? styles.sm : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      ref={rootRef}
      onBlur={onBlur}
    >
      <label
        className={hideLabel ? styles.srOnly : styles.label}
        htmlFor={controlId}
      >
        {label}
      </label>
      {name && (
        <input
          type="hidden"
          name={name}
          value={value ? formatIsoDateLocal(value) : ''}
          required={required}
        />
      )}
      <div className={styles.anchor} data-open={open || undefined}>
        <button
          {...buttonProps}
          ref={triggerRef}
          id={controlId}
          type="button"
          data-testid={testId}
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-describedby={hintId}
          aria-label={hideLabel ? `${label}: ${shown}` : buttonProps['aria-label']}
          className={styles.trigger}
          onClick={() => (open ? close() : show())}
          onKeyDown={onTriggerKeyDown}
        >
          <CalendarDays
            className={styles.triggerIcon}
            size={size === 'sm' ? 14 : 16}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className={styles.srOnly}>{shown}</span>
          <span className={styles.valueText} aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false} custom={1}>
              {value ? (
                <motion.span
                  key="value"
                  className={styles.value}
                  custom={1}
                  variants={reduce ? valueFade : valueRoll}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  {parts.map((part, index) => (
                    <motion.span
                      key={`${index}-${part.type}`}
                      className={styles.part}
                      layout="position"
                      layoutDependency={time}
                      transition={partMotion}
                    >
                      {part.type === 'literal' ? (
                        <span className={styles.partValue}>{part.value}</span>
                      ) : (
                        <AnimatePresence
                          mode="popLayout"
                          initial={false}
                          custom={direction}
                        >
                          <motion.span
                            key={part.value}
                            className={styles.partValue}
                            custom={direction}
                            variants={reduce ? valueFade : valueRoll}
                            initial="enter"
                            animate="center"
                            exit="exit"
                          >
                            {part.value}
                          </motion.span>
                        </AnimatePresence>
                      )}
                    </motion.span>
                  ))}
                </motion.span>
              ) : (
                <motion.span
                  key="placeholder"
                  className={styles.placeholder}
                  custom={-1}
                  variants={reduce ? valueFade : valueRoll}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  {placeholder}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <ChevronDown
            className={styles.chevron}
            size={size === 'sm' ? 14 : 16}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              ref={popoverRef}
              className={[
                styles.popover,
                resolvedAlign === 'end' ? styles.popoverEnd : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="dialog"
              aria-label={`${label} calendar`}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  close();
                }
              }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.95 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: reduce
                  ? instant
                  : {
                      ...spring.snappy,
                      opacity: { duration: duration.fast, ease: ease.enter },
                    },
              }}
              exit={{
                opacity: 0,
                ...(reduce ? {} : { y: -6, scale: 0.97 }),
                transition: { duration: duration.fast, ease: ease.standard },
              }}
            >
              <Calendar
                value={value}
                onChange={selectDate}
                month={month}
                onMonthChange={setMonth}
                minDate={minDate}
                maxDate={maxDate}
                disabledDates={disabledDates}
                locale={locale}
                showToday={showToday}
              />
              <div className={styles.footer}>
                {allowClear ? (
                  <button
                    type="button"
                    onClick={() => selectDate(undefined)}
                    disabled={!value}
                  >
                    Clear
                  </button>
                ) : (
                  <span />
                )}
                <span className={styles.status}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={time ?? 'none'}
                      variants={reduce ? valueFade : statusRise}
                      initial="enter"
                      animate="center"
                      exit="exit"
                    >
                      {value ? `Selected ${formatter.format(value)}` : 'Choose a day'}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {description && (
        <span id={hintId} className={styles.description}>
          {description}
        </span>
      )}
    </div>
  );
}

export default DatePicker;
