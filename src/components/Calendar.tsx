import { useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { motionTokens } from '../lib/motion-tokens';
import {
  addDays,
  addMonths,
  clampDateToBounds,
  dayDiff,
  monthDiff,
  monthStart,
  sameDay,
  shiftMonthsClamped,
  startOfLocalDay,
} from '../utils/datePickerHelpers';
import { useToday } from '../utils/useToday';
import styles from './date-picker.module.css';

export type CalendarDateMatcher =
  | Date[]
  | ((date: Date) => boolean);

export interface CalendarProps {
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  month?: Date;
  onMonthChange?: (month: Date) => void;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: CalendarDateMatcher;
  weekStartsOn?: 0 | 1;
  locale?: string;
  showToday?: boolean;
}

function isDateMatched(
  date: Date,
  matcher?: CalendarDateMatcher
): boolean {
  if (!matcher) return false;
  if (typeof matcher === 'function') return matcher(date);
  return matcher.some((d) => sameDay(d, date));
}

function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function Calendar({
  value,
  onChange,
  month: controlledMonth,
  onMonthChange,
  minDate,
  maxDate,
  disabledDates,
  weekStartsOn = 0,
  locale = 'en-US',
  showToday = false,
}: CalendarProps) {
  const uid = useId();
  const reduce = useReducedMotion() ?? false;
  const today = useToday();
  const gridRef = useRef<HTMLDivElement>(null);

  const [uncontrolledMonth, setUncontrolledMonth] = useState<Date>(() =>
    monthStart(value ?? new Date())
  );
  const currentMonth = monthStart(controlledMonth ?? uncontrolledMonth);
  const [direction, setDirection] = useState(1);
  const [focusedKey, setFocusedKey] = useState<string>('');

  const setMonth = (next: Date) => {
    const normalized = monthStart(next);
    const delta = monthDiff(normalized, currentMonth);
    if (delta !== 0) setDirection(Math.sign(delta));
    if (controlledMonth === undefined) setUncontrolledMonth(normalized);
    onMonthChange?.(normalized);
  };

  const formatters = useMemo(
    () => ({
      title: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
      day: new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: 'short' }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: 'long' }),
    }),
    [locale]
  );

  const gridStart = useMemo(
    () =>
      addDays(
        currentMonth,
        -((currentMonth.getDay() - weekStartsOn + 7) % 7)
      ),
    [currentMonth, weekStartsOn]
  );

  const weeks = useMemo(
    () =>
      Array.from({ length: 6 }, (_, row) =>
        Array.from({ length: 7 }, (_, col) => addDays(gridStart, row * 7 + col))
      ),
    [gridStart]
  );

  const isDisabled = (date: Date) =>
    Boolean(
      (minDate && dayDiff(date, minDate) < 0) ||
        (maxDate && dayDiff(date, maxDate) > 0) ||
        isDateMatched(date, disabledDates)
    );

  const tabbableKey = useMemo(() => {
    if (
      focusedKey &&
      weeks.some((row) => row.some((d) => dateKey(d) === focusedKey))
    ) {
      return focusedKey;
    }
    if (value && monthDiff(value, currentMonth) === 0) {
      return dateKey(value);
    }
    if (today && monthDiff(today, currentMonth) === 0) {
      return dateKey(today);
    }
    return dateKey(currentMonth);
  }, [currentMonth, focusedKey, today, value, weeks]);

  const handleDayKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    date: Date
  ) => {
    const weekday = (date.getDay() - weekStartsOn + 7) % 7;
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(date, -1),
      ArrowRight: () => addDays(date, 1),
      ArrowUp: () => addDays(date, -7),
      ArrowDown: () => addDays(date, 7),
      Home: () => addDays(date, -weekday),
      End: () => addDays(date, 6 - weekday),
      PageUp: () => shiftMonthsClamped(date, event.shiftKey ? -12 : -1),
      PageDown: () => shiftMonthsClamped(date, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const next = clampDateToBounds(move(), minDate, maxDate);
    const nextKey = dateKey(next);
    setFocusedKey(nextKey);
    if (monthDiff(next, currentMonth) !== 0) {
      setMonth(next);
    }
    requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-date="${nextKey}"]`)
        ?.focus({ preventScroll: true });
    });
  };

  const canPrev = !minDate || monthDiff(currentMonth, monthStart(minDate)) > 0;
  const canNext = !maxDate || monthDiff(currentMonth, monthStart(maxDate)) < 0;

  return (
    <div className={styles.calendar}>
      <div className={styles.calHeader}>
        <span id={`${uid}-title`} className={styles.calTitle}>
          {formatters.title.format(currentMonth)}
        </span>
        <div className={styles.calNav}>
          {showToday && today && (
            <button
              type="button"
              className={styles.todayBtn}
              disabled={isDisabled(today)}
              onClick={() => {
                const target = startOfLocalDay(today);
                setMonth(target);
                setFocusedKey(dateKey(target));
                onChange?.(target);
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            className={styles.navIconBtn}
            aria-label="Previous month"
            disabled={!canPrev}
            onClick={() => setMonth(addMonths(currentMonth, -1))}
          >
            <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.navIconBtn}
            aria-label="Next month"
            disabled={!canNext}
            onClick={() => setMonth(addMonths(currentMonth, 1))}
          >
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-labelledby={`${uid}-title`}
        className={styles.calGrid}
      >
        <div role="row" className={styles.calWeekdays}>
          {weeks[0]!.map((d) => (
            <span
              key={d.getDay()}
              role="columnheader"
              aria-label={formatters.weekdayLong.format(d)}
            >
              {formatters.weekday.format(d).slice(0, 2)}
            </span>
          ))}
        </div>

        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={dateKey(currentMonth)}
            data-present=""
            className={styles.calWeeks}
            custom={direction}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: direction * 20 }}
            animate={{
              opacity: 1,
              x: 0,
              transition: reduce
                ? { duration: motionTokens.duration.instant }
                : {
                    duration: motionTokens.duration.standard,
                    ease: [...motionTokens.ease.enter],
                  },
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: motionTokens.duration.instant } }
                : {
                    opacity: 0,
                    x: direction * -16,
                    transition: {
                      duration: motionTokens.duration.fast,
                      ease: [...motionTokens.ease.standard],
                    },
                  }
            }
          >
            {weeks.map((week, rowIdx) => (
              <div key={rowIdx} role="row" className={styles.calWeek}>
                {week.map((date) => {
                  const key = dateKey(date);
                  const outside = monthDiff(date, currentMonth) !== 0;
                  const disabled = isDisabled(date);
                  const selected = Boolean(value && sameDay(date, value));
                  const isToday = Boolean(today && sameDay(date, today));

                  return (
                    <span
                      key={key}
                      role="gridcell"
                      aria-selected={selected}
                      className={styles.calCell}
                    >
                      <button
                        type="button"
                        className={styles.calDay}
                        data-date={key}
                        data-outside={outside || undefined}
                        data-selected={selected || undefined}
                        data-today={isToday || undefined}
                        tabIndex={key === tabbableKey ? 0 : -1}
                        disabled={disabled}
                        aria-label={formatters.day.format(date)}
                        aria-current={isToday ? 'date' : undefined}
                        onClick={() => {
                          if (disabled) return;
                          setFocusedKey(key);
                          onChange?.(startOfLocalDay(date));
                        }}
                        onKeyDown={(e) => handleDayKeyDown(e, date)}
                      >
                        <span>{date.getDate()}</span>
                      </button>
                    </span>
                  );
                })}
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default Calendar;
