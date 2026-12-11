import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  AnimatePresence,
  animate,
  cancelFrame,
  frame,
  motion,
  useInView,
  useMotionValue,
  usePresence,
  useReducedMotion,
  useTransform,
  type MotionValue,
  type Variants,
} from 'motion/react';
import { motionTokens } from '../lib/motion-tokens';
import styles from './bar-chart.module.css';

export interface BarChartDatum {
  /** Stable identity, such as a department ID or ISO date. A bar whose key survives a data change keeps its place, so switching ranges or metrics morphs instead of redrawing. */
  key: string;
  /** Full label for the headline and screen readers, such as "Tue, Nov 14". */
  label: string;
  /** Short label under the bar, such as "Civil" or "Nov 14". Leave it out to keep the axis quiet. */
  axisLabel?: string;
  value: number;
}

/** Animated bar chart with spring morphing, rolling digits, dashed average line, and pointer/keyboard scrubbing. */
export interface BarChartProps {
  data: BarChartDatum[];
  /** What is measured, such as "Department Budget Allocation". Names the chart for assistive technology. */
  label: string;
  /** The range on show, such as "Nov 1 – Nov 30, 2026". It rests under the headline. */
  period: string;
  /** Unit after each value, such as "%". */
  unit?: string;
  /** Headline label at rest, above the average. */
  averageLabel?: string;
  /** Headline label while a bar is scrubbed. */
  valueLabel?: string;
  /** Header of the first column in the data table read by screen readers. */
  categoryLabel?: string;
  /** Draws the average as a reference line that springs to each new range. */
  showAverage?: boolean;
  /** Plot height in pixels. */
  height?: number;
  /** Visual accent tone matching Budget vs Usage modes. */
  tone?: 'budget' | 'usage';
  /** Compact density for narrower multi-column dashboard cards. */
  compact?: boolean;
  /** Prefix for headline/period test IDs so multiple BarCharts on one page stay uniquely addressable. */
  testIdPrefix?: string;
  /** Formats values in headline, screen-reader table, and ticks. */
  formatValue?: (value: number) => string;
  /** Optional click handler when a user taps/clicks a specific bar. */
  onBarSelect?: (datum: BarChartDatum) => void;
}

const { spring, duration, ease, blur, stagger } = motionTokens;

const withRest = (
  s: { readonly type: 'spring'; readonly stiffness: number; readonly damping: number },
  restDelta = 0.01
) => ({
  type: s.type,
  stiffness: s.stiffness,
  damping: s.damping,
  restDelta,
  restSpeed: restDelta * 2,
});

const settle = withRest(spring.smooth);
const grow = withRest(spring.morph);
const glide = withRest(spring.snappy);
/** The zoom runs in fractions of the plot, so it rests far below a pixel. */
const zoom = withRest(spring.smooth, 0.00001);
const collapse = (() => {
  const root = (2 * Math.PI) / (duration.standard * 1.2);
  return {
    type: 'spring' as const,
    stiffness: root * root,
    damping: 2 * root,
    restDelta: 0.01,
    restSpeed: 0.02,
  };
})();
const fadeFast = { duration: duration.instant, ease: [...ease.standard] } as const;

/** Starts animations on the next frame, so the render that caused them never swallows a spring's first frames. Returns a cleanup. */
function soon(start: () => { stop: () => void }) {
  let controls: { stop: () => void } | null = null;
  const run = () => {
    controls = start();
  };
  frame.update(run);
  return () => {
    cancelFrame(run);
    controls?.stop();
  };
}

/** Room above the top gridline, the share of each slot a bar fills, its widest size, and the radius of its data end. */
const TOP = 12;
const FILL = 0.58;
const MAX_BAR = 44;
const RADIUS = 6;
const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Clean gridlines: the smallest step of 1, 2, 3, or 5 that covers the data in four rows or fewer, so shared steps survive a range change. */
function scaleFor(max: number) {
  const safe = Math.max(max, 1);
  const magnitude = 10 ** Math.floor(Math.log10(safe / 4));
  for (const factor of [1, 2, 3, 5, 10]) {
    const step = factor * magnitude;
    const rows = Math.ceil(safe / step);
    if (rows <= 4) {
      return {
        top: rows * step,
        ticks: Array.from({ length: rows + 1 }, (_, row) => row * step),
      };
    }
  }
  return { top: safe, ticks: [0, safe] };
}

/** A column that grows from a square baseline to a softly rounded data end. */
function barPath(x: number, w: number, h: number, base: number) {
  if (w <= 0 || h <= 0.01) {
    return `M${x.toFixed(2)} ${base}H${(x + Math.max(w, 0)).toFixed(2)}Z`;
  }
  const r = Math.min(RADIUS, w / 2, h);
  const top = base - h;
  const f = (value: number) => value.toFixed(2);
  return `M${f(x)} ${base}V${f(top + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(top)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(top + r)}V${base}Z`;
}

/** Slots count back from the latest bar, so the newest bar stays pinned right while a longer range zooms out to the left. */
function usePlace(place: number, reduced: boolean) {
  const value = useMotionValue(place);
  useEffect(() => {
    if (value.get() === place) return;
    if (reduced) {
      value.jump(place);
      return;
    }
    return soon(() => animate(value, place, settle));
  }, [place, reduced, value]);
  return value;
}

type Frame = { width: MotionValue<number>; unit: MotionValue<number> };
const centerOf = ({ width, unit }: Frame, place: number) =>
  width.get() - (place + 0.5) * width.get() * unit.get();

function Bar({
  id,
  place,
  value,
  delay,
  shown,
  active,
  frame: plotFrame,
  scale,
  height,
  reduced,
}: {
  id: string;
  place: number;
  value: number;
  delay: number;
  shown: boolean;
  active: boolean;
  frame: Frame;
  scale: MotionValue<number>;
  height: number;
  reduced: boolean;
}) {
  const [isPresent, safeToRemove] = usePresence();
  const amount = useMotionValue(0);
  const slot = usePlace(place, reduced);
  const [firstDelay] = useState(delay);
  const grown = useRef(false);
  const remove = useRef(safeToRemove);
  useEffect(() => {
    remove.current = safeToRemove;
  }, [safeToRemove]);

  useEffect(() => {
    if (!isPresent) return;
    if (reduced) {
      amount.jump(value);
      grown.current = true;
      return;
    }
    if (!shown) return;
    const first = !grown.current;
    grown.current = true;
    return soon(() => animate(amount, value, first ? { ...grow, delay: firstDelay } : settle));
  }, [amount, firstDelay, isPresent, reduced, shown, value]);

  useEffect(() => {
    if (isPresent) return;
    if (reduced) {
      remove.current?.();
      return;
    }
    return soon(() => animate(amount, 0, { ...collapse, onComplete: () => remove.current?.() }));
  }, [amount, isPresent, reduced]);

  const d = useTransform(() => {
    const w = plotFrame.width.get() * plotFrame.unit.get();
    const size = Math.min(w * FILL, MAX_BAR);
    const center = centerOf(plotFrame, slot.get());
    const safeScale = Math.max(scale.get(), 1e-6);
    const barH = Math.max(0, (amount.get() / safeScale) * (height - TOP));
    return barPath(center - size / 2, size, barH, height);
  });

  return (
    <motion.path
      className={styles.bar}
      data-key={id}
      data-active={active || undefined}
      d={d}
    />
  );
}

function useRowY(value: number, scale: MotionValue<number>, height: number) {
  return useTransform(() => {
    const safeScale = Math.max(scale.get(), 1e-6);
    return Math.round(height - (value / safeScale) * (height - TOP)) + 0.5;
  });
}

function Gridline({
  value,
  scale,
  height,
}: {
  value: number;
  scale: MotionValue<number>;
  height: number;
}) {
  const y = useRowY(value, scale, height);
  if (value === 0) return null;
  return (
    <motion.line
      className={styles.grid}
      x1={0}
      x2="100%"
      y1={y}
      y2={y}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: fadeFast }}
      transition={{ duration: duration.standard, ease: [...ease.standard] }}
    />
  );
}

function TickLabel({
  value,
  scale,
  height,
  avoid,
  format,
  unit,
}: {
  value: number;
  scale: MotionValue<number>;
  height: number;
  avoid: MotionValue<number> | null;
  format: (value: number) => string;
  unit: string;
}) {
  const y = useRowY(value, scale, height);
  const opacity = useTransform(() =>
    avoid ? clamp((Math.abs(y.get() - avoid.get()) - 18) / 6, 0, 1) : 1
  );
  const text = unit === '%' ? `${format(value)}%` : format(value);
  return (
    <motion.span
      className={styles.tick}
      style={{ y }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: fadeFast }}
      transition={{ duration: duration.standard, ease: [...ease.standard] }}
    >
      <motion.span className={styles.tickText} style={{ opacity }}>
        {text}
      </motion.span>
    </motion.span>
  );
}

function AxisLabel({
  text,
  size,
  shift,
  place,
  frame: plotFrame,
  reduced,
}: {
  text: string;
  size: number;
  shift: number;
  place: number;
  frame: Frame;
  reduced: boolean;
}) {
  const slot = usePlace(place, reduced);
  const x = useTransform(() => centerOf(plotFrame, slot.get()) - size / 2 + shift);
  return (
    <motion.span
      className={styles.axisLabel}
      style={{ x }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: fadeFast }}
      transition={{ duration: duration.standard, ease: [...ease.standard] }}
    >
      {text}
    </motion.span>
  );
}

function fittingLabels(data: BarChartDatum[], width: number, sizes: Record<string, number>) {
  const fitting = new Map<string, number>();
  if (!width) return fitting;
  const count = Math.max(1, data.length);
  const labels = data
    .flatMap((item, index) => {
      const size = item.axisLabel ? sizes[item.axisLabel] : undefined;
      if (size === undefined) return [];
      const natural = width - (data.length - 1 - index + 0.5) * (width / count) - size / 2;
      return [
        { key: item.key, size, natural, left: clamp(natural, 0, Math.max(0, width - size)) },
      ];
    })
    .reverse();

  for (let stride = 1; stride <= labels.length; stride++) {
    const picked = labels.filter((_, rank) => rank % stride === 0);
    if (
      stride === labels.length ||
      picked.every((label, rank) => rank === 0 || label.left + label.size + 10 <= picked[rank - 1]!.left)
    ) {
      picked.forEach((label) => fitting.set(label.key, label.left - label.natural));
      break;
    }
  }
  return fitting;
}

const rise: Variants = {
  hidden: (direction: number) => ({
    opacity: 0,
    y: `${0.3 * direction}em`,
    filter: `blur(${blur.soft}px)`,
  }),
  shown: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: duration.standard, ease: [...ease.enter] },
  },
  gone: (direction: number) => ({
    opacity: 0,
    y: `${-0.3 * direction}em`,
    filter: `blur(${blur.subtle}px)`,
    transition: { duration: duration.instant, ease: [...ease.standard] },
  }),
};

const fade: Variants = {
  hidden: { opacity: 0, y: 0, filter: 'blur(0px)' },
  shown: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: duration.fast } },
  gone: { opacity: 0, y: 0, filter: 'blur(0px)', transition: { duration: duration.instant } },
};

function Swap({ text, direction, reduced }: { text: string; direction: number; reduced: boolean }) {
  return (
    <span className={styles.swap}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={text}
          className={styles.swapText}
          custom={direction}
          variants={reduced ? fade : rise}
          initial="hidden"
          animate="shown"
          exit="gone"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Roll({ text, direction, reduced }: { text: string; direction: number; reduced: boolean }) {
  const sizer = useRef<HTMLSpanElement>(null);
  const width = useMotionValue<number | 'auto'>('auto');

  useLayoutEffect(() => {
    const node = sizer.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    let measured: string | null = null;
    const observer = new ResizeObserver(() => {
      const next = node.offsetWidth;
      if (measured !== null && measured !== node.textContent && !reduced) {
        animate(width, next, grow);
      } else {
        width.jump(next);
      }
      measured = node.textContent;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, width]);

  const chars = [...text];
  const variants = reduced ? fade : rise;

  return (
    <motion.span className={styles.roll} style={{ width }}>
      <span ref={sizer} className={styles.sizer} aria-hidden="true">
        {text}
      </span>
      <span className={styles.digits}>
        <AnimatePresence mode="popLayout" initial={false} custom={direction} anchorX="right">
          {chars.map((char, index) => (
            <motion.span
              key={`p${chars.length - index}`}
              className={styles.digit}
              custom={direction}
              variants={variants}
              initial="hidden"
              animate="shown"
              exit="gone"
            >
              <AnimatePresence mode="popLayout" initial={false} custom={direction} anchorX="right">
                <motion.span
                  key={char}
                  className={styles.digit}
                  custom={direction}
                  variants={variants}
                  initial="hidden"
                  animate="shown"
                  exit="gone"
                >
                  {char}
                </motion.span>
              </AnimatePresence>
            </motion.span>
          ))}
        </AnimatePresence>
      </span>
    </motion.span>
  );
}

const subscribeNothing = () => () => {};

function useReducedMotionSafe() {
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
  return !!useReducedMotion() && hydrated;
}

export function BarChart({
  data,
  label,
  period,
  unit = '',
  averageLabel = 'Daily average',
  valueLabel = 'Total',
  categoryLabel = 'Day',
  showAverage = true,
  height = 200,
  tone = 'budget',
  compact = false,
  testIdPrefix = 'budget-barchart',
  formatValue = (value) => grouped.format(value),
  onBarSelect,
}: BarChartProps) {
  const reduced = useReducedMotionSafe();
  const figure = useRef<HTMLElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const inView = useInView(figure, { once: true, amount: 0.15 });
  const titleId = useId();

  const count = Math.max(data.length, 1);
  const last = data.length - 1;
  const average = data.length
    ? data.reduce((sum, item) => sum + item.value, 0) / data.length
    : 0;
  const peak = data.reduce((max, item) => Math.max(max, item.value), 0);
  const { top, ticks } = useMemo(() => scaleFor(peak), [peak]);
  const signature = data.map((item) => item.key).join('|');
  const suffix = unit ? (unit === '%' ? '%' : ` ${unit}`) : '';

  const [known, setKnown] = useState(() => ({
    signature,
    keys: new Set(data.map((item) => item.key)),
    fresh: new Map<string, number>(),
    changes: 0,
  }));
  const [active, setActive] = useState<number | null>(null);

  if (known.signature !== signature) {
    const incoming = data
      .map((item, idx) => ({ key: item.key, place: last - idx }))
      .filter((item) => !known.keys.has(item.key))
      .sort((a, b) => a.place - b.place);
    const step = Math.min(stagger.item, 0.32 / Math.max(1, incoming.length));
    setKnown({
      signature,
      keys: new Set(data.map((item) => item.key)),
      fresh: new Map(incoming.map((item, rank) => [item.key, rank * step])),
      changes: known.changes + 1,
    });
    setActive(null);
  }

  const revealStep = Math.min(stagger.item, 0.36 / count);
  const index = active === null ? null : Math.min(active, last);
  const scrubbing = index !== null && last >= 0;
  const shownValue = scrubbing ? data[index]!.value : average;

  const [trend, setTrend] = useState({
    value: shownValue,
    index,
    valueWay: 1,
    indexWay: 1,
  });
  if (trend.value !== shownValue || trend.index !== index) {
    setTrend({
      value: shownValue,
      index,
      valueWay:
        shownValue === trend.value ? trend.valueWay : shownValue > trend.value ? 1 : -1,
      indexWay:
        index === null || trend.index === null ? 1 : Math.sign(index - trend.index) || 1,
    });
  }

  const width = useMotionValue(0);
  const unitShare = useMotionValue(1 / count);
  const scale = useMotionValue(top);
  const mean = useMotionValue(0);
  const cursor = useMotionValue(0);
  const plotFrame = useMemo(() => ({ width, unit: unitShare }), [width, unitShare]);

  const [plotWidth, setPlotWidth] = useState(0);
  const [labelSizes, setLabelSizes] = useState<Record<string, number>>({});
  const measure = useRef<HTMLSpanElement>(null);
  const labelTexts = [
    ...new Set(data.map((item) => item.axisLabel).filter((text): text is string => !!text)),
  ].join('\n');

  useLayoutEffect(() => {
    const node = plot.current;
    const ruler = measure.current;
    if (!node || !ruler) return;
    const read = () => {
      width.set(node.clientWidth);
      setPlotWidth(node.clientWidth);
      const sizes: Record<string, number> = {};
      ruler.querySelectorAll<HTMLElement>('[data-text]').forEach((item) => {
        sizes[item.dataset.text ?? ''] = item.offsetWidth;
      });
      setLabelSizes((current) =>
        Object.keys(sizes).length === Object.keys(current).length &&
        Object.keys(sizes).every((text) => current[text] === sizes[text])
          ? current
          : sizes
      );
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    observer.observe(ruler);
    return () => observer.disconnect();
  }, [labelTexts, width]);

  const shownLabels = useMemo(
    () => fittingLabels(data, plotWidth, labelSizes),
    [data, plotWidth, labelSizes]
  );

  useEffect(() => {
    if (reduced) {
      unitShare.jump(1 / count);
      scale.jump(top);
      return;
    }
    return soon(() => {
      const controls = [animate(unitShare, 1 / count, zoom), animate(scale, top, settle)];
      return {
        stop: () => controls.forEach((control) => control.stop()),
      };
    });
  }, [count, reduced, scale, top, unitShare]);

  const meanStarted = useRef(false);
  useEffect(() => {
    if (reduced) {
      mean.jump(average);
      return;
    }
    if (!inView) return;
    const first = !meanStarted.current;
    meanStarted.current = true;
    return soon(() => animate(mean, average, first ? { ...settle, delay: 0.12 } : settle));
  }, [average, inView, mean, reduced]);

  const wasScrubbing = useRef(false);
  useEffect(() => {
    if (index === null) {
      wasScrubbing.current = false;
      return;
    }
    const place = last - index;
    if (reduced || !wasScrubbing.current) cursor.jump(place);
    wasScrubbing.current = true;
    if (reduced) return;
    const controls = animate(cursor, place, glide);
    return () => controls.stop();
  }, [cursor, index, last, reduced]);

  const cursorX = useTransform(() => Math.round(centerOf(plotFrame, cursor.get())) + 0.5);
  const meanY = useTransform(() => {
    const safeScale = Math.max(scale.get(), 1e-6);
    return Math.round(height - (mean.get() / safeScale) * (height - TOP)) + 0.5;
  });
  const meanText = useTransform(() => `Avg ${formatValue(mean.get())}${suffix}`);

  const pointAt = (clientX: number) => {
    const rect = plot.current?.getBoundingClientRect();
    if (!rect?.width) return last;
    const place = Math.floor(((rect.right - clientX) / rect.width) * count);
    return clamp(last - place, 0, last);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && scrubbing) {
      event.preventDefault();
      setActive(null);
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && scrubbing && onBarSelect && data[index]) {
      event.preventDefault();
      onBarSelect(data[index]!);
      return;
    }
    const from = index ?? last + 1;
    const page = Math.min(7, count);
    const next = (
      {
        ArrowLeft: from - 1,
        ArrowDown: from - 1,
        ArrowRight: index === null ? last : from + 1,
        ArrowUp: index === null ? last : from + 1,
        PageDown: from - page,
        PageUp: from + page,
        Home: 0,
        End: last,
      } as Record<string, number>
    )[event.key];
    if (next === undefined || last < 0) return;
    event.preventDefault();
    setActive(clamp(next, 0, last));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const targetIdx = pointAt(event.clientX);
    setActive(targetIdx);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || event.buttons) {
      setActive(pointAt(event.clientX));
    }
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (onBarSelect && last >= 0) {
      const targetIdx = pointAt(event.clientX);
      const item = data[targetIdx];
      if (item) onBarSelect(item);
    }
    if (event.pointerType !== 'mouse') {
      setActive(null);
    }
  };

  const scrubbed = scrubbing ? data[index] : null;
  const reading = scrubbed ?? data[last];
  const valueText = reading ? `${reading.label}: ${formatValue(reading.value)}${suffix}` : 'No data';
  const highest = data.reduce<BarChartDatum | null>(
    (best, item) => (!best || item.value > best.value ? item : best),
    null
  );
  const lowest = data.reduce<BarChartDatum | null>(
    (best, item) => (!best || item.value < best.value ? item : best),
    null
  );
  const summary = `${label}, ${period}. ${averageLabel} ${formatValue(average)}${suffix}.${
    highest ? ` Highest ${highest.label}, ${formatValue(highest.value)}${suffix}.` : ''
  }${
    lowest && lowest !== highest
      ? ` Lowest ${lowest.label}, ${formatValue(lowest.value)}${suffix}.`
      : ''
  }`;
  const shown = inView || reduced;
  const avoid = showAverage && peak > 0 ? meanY : null;

  return (
    <figure
      ref={figure}
      className={styles.figure}
      data-tone={tone}
      data-compact={compact || undefined}
      aria-labelledby={titleId}
    >
      <figcaption id={titleId} className={styles.srOnly}>
        {label}, {period}
      </figcaption>
      <div className={styles.header} aria-hidden="true">
        <span className={styles.kind}>
          <Swap text={scrubbing ? valueLabel : averageLabel} direction={1} reduced={reduced} />
        </span>
        <span className={styles.value} data-testid={`${testIdPrefix}-headline-value`}>
          <Roll
            text={formatValue(scrubbing ? data[index]!.value : average)}
            direction={trend.valueWay}
            reduced={reduced}
          />
          {unit && <span className={styles.unit}>{unit}</span>}
        </span>
        <span className={styles.when} data-testid={`${testIdPrefix}-period`}>
          <Swap
            text={scrubbed ? scrubbed.label : period}
            direction={scrubbing ? trend.indexWay : 1}
            reduced={reduced}
          />
        </span>
      </div>

      <div className={styles.chart} data-scrubbing={scrubbing || undefined}>
        <div ref={plot} className={styles.plot} style={{ height }}>
          <svg className={styles.svg} width="100%" height={height} role="img" aria-label={summary}>
            <AnimatePresence initial={false}>
              {ticks.map((value) => (
                <Gridline key={value} value={value} scale={scale} height={height} />
              ))}
            </AnimatePresence>
            <motion.line
              className={styles.cursor}
              x1={cursorX}
              x2={cursorX}
              y1={TOP}
              y2={height}
              initial={false}
              animate={{ opacity: scrubbing ? 1 : 0 }}
              transition={reduced ? { duration: 0 } : fadeFast}
            />
            <AnimatePresence initial={false}>
              {data.map((item, at) => (
                <Bar
                  key={item.key}
                  id={item.key}
                  place={last - at}
                  value={item.value}
                  delay={known.fresh.get(item.key) ?? at * revealStep}
                  shown={shown}
                  active={index === at}
                  frame={plotFrame}
                  scale={scale}
                  height={height}
                  reduced={reduced}
                />
              ))}
            </AnimatePresence>
            <line
              className={styles.baseline}
              x1={0}
              x2="100%"
              y1={height - 0.5}
              y2={height - 0.5}
            />
            {showAverage && peak > 0 && (
              <motion.line
                className={styles.mean}
                x1={0}
                x2="100%"
                y1={meanY}
                y2={meanY}
                initial={false}
                animate={{ opacity: shown ? 1 : 0 }}
                transition={reduced ? { duration: 0 } : { duration: duration.standard, delay: 0.12 }}
              />
            )}
          </svg>
        </div>

        <div className={styles.gutter} aria-hidden="true">
          <AnimatePresence initial={false}>
            {ticks.map((value) => (
              <TickLabel
                key={value}
                value={value}
                scale={scale}
                height={height}
                avoid={avoid}
                format={formatValue}
                unit={unit}
              />
            ))}
          </AnimatePresence>
          {showAverage && peak > 0 && (
            <motion.span
              className={styles.meanLabel}
              style={{ y: meanY }}
              initial={false}
              animate={{ opacity: shown ? 1 : 0 }}
              transition={reduced ? { duration: 0 } : { duration: duration.standard, delay: 0.12 }}
            >
              <motion.span className={styles.tickText}>{meanText}</motion.span>
            </motion.span>
          )}
        </div>

        <div className={styles.axis} aria-hidden="true">
          <AnimatePresence initial={false}>
            {data.map((item, at) =>
              item.axisLabel && shownLabels.has(item.key) ? (
                <AxisLabel
                  key={`${item.key}:${item.axisLabel}`}
                  text={item.axisLabel}
                  size={labelSizes[item.axisLabel] ?? 0}
                  shift={shownLabels.get(item.key) ?? 0}
                  place={last - at}
                  frame={plotFrame}
                  reduced={reduced}
                />
              ) : null
            )}
          </AnimatePresence>
          <span ref={measure} className={styles.measure}>
            {labelTexts
              .split('\n')
              .filter(Boolean)
              .map((text) => (
                <span key={text} data-text={text}>
                  {text}
                </span>
              ))}
          </span>
        </div>

        <div
          className={styles.scrubber}
          role="slider"
          tabIndex={0}
          aria-label={`${label}, explore by ${categoryLabel.toLowerCase()}`}
          aria-orientation="horizontal"
          aria-valuemin={1}
          aria-valuemax={Math.max(1, data.length)}
          aria-valuenow={(index ?? last) + 1}
          aria-valuetext={valueText}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={release}
          onPointerCancel={() => setActive(null)}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setActive(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible') && last >= 0) {
              setActive((current) => current ?? last);
            }
          }}
        />
      </div>

      <div className={styles.srOnly}>
        <table>
          <caption>
            {label}, {period}
          </caption>
          <thead>
            <tr>
              <th scope="col">{categoryLabel}</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.key}>
                <th scope="row">{item.label}</th>
                <td>
                  {formatValue(item.value)}
                  {suffix}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {known.changes ? `${period}. ${averageLabel} ${formatValue(average)}${suffix}.` : ''}
      </p>
    </figure>
  );
}

export default BarChart;
