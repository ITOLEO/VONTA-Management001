import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { motionTokens } from '../lib/motion-tokens';
import styles from './waffle-chart.module.css';

export interface WaffleCategory {
  /** Stable identity. Cells keep following their category when the data changes, so a new dataset flows instead of repainting. */
  key: string;
  /** Name in the legend, the tooltip, and the data table. */
  label: string;
  /** Raw amount. Shares are computed from the total; negatives count as zero. */
  value: number;
  /** Any CSS color. Defaults to Vonta semantic palette series then neutral steps. */
  color?: string;
}

/** A unit chart: every cell is one share of the whole, so parts of a total read as countable squares. */
export interface WaffleChartProps {
  /** Categories in fill order. The first fills from the bottom-left corner, column by column. */
  data: WaffleCategory[];
  /** What the whole is, such as "Work Pins by department". Names the chart for assistive technology. */
  label: string;
  /** Unit after each raw value in the tooltip and table, such as "pins". */
  unit?: string;
  formatValue?: (value: number, category: WaffleCategory) => string;
  /** Grid rows. rows × columns cells make the whole; 10 × 10 means one cell per percent. */
  rows?: number;
  /** Grid columns. */
  columns?: number;
  /** Key of the category to accentuate with primary color when no color is specified. */
  accentKey?: string;
  /** Show the interactive legend beside the grid. */
  showLegend?: boolean;
  /** Show the gliding tooltip above hovered/focused category cells. */
  showTooltip?: boolean;
  /** Show raw counts beside percentages in the legend. */
  showRawInLegend?: boolean;
  /** Text displayed when total is zero or data is empty. */
  emptyLabel?: string;
  /** Screen-reader table value column header. */
  valueLabel?: string;
  /** Screen-reader table share column header. */
  shareLabel?: string;
  /** Optional click callback when a user selects a category. */
  onCategorySelect?: (category: WaffleCategory) => void;
}

type CellShape = 'square' | 'round' | 'framed';

interface ResolvedCategory extends WaffleCategory {
  safeValue: number;
  share: number;
  percent: number;
  resolvedColor: string;
  shape: CellShape;
}

interface CellAssignment {
  id: number;
  categoryKey: string;
  slot: number;
  travel: boolean;
}

const GAP = 3;
const DEFAULT_SERIES = ['#0B63CE', '#7C3AED', '#D4652F', '#15803D', '#64748B', '#475569'];
const SHAPES: readonly CellShape[] = ['square', 'square', 'round', 'framed', 'square', 'round'];

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const subscribeNothing = () => () => {};

function useReducedMotionSafe() {
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
  return !!useReducedMotion() && hydrated;
}

/** Largest-remainder allocation so the sum of cell counts always equals `totalCells`. */
function allocate(categories: ResolvedCategory[], total: number, totalCells: number): number[] {
  if (total <= 0 || totalCells <= 0 || categories.length === 0) {
    return categories.map(() => 0);
  }
  const exact = categories.map((cat) => (cat.safeValue / total) * totalCells);
  const counts = exact.map((v) => Math.floor(v));
  let remaining = totalCells - counts.reduce((sum, n) => sum + n, 0);

  const order = exact
    .map((v, idx) => ({ idx, remainder: v - counts[idx]!, value: categories[idx]!.safeValue }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.remainder - a.remainder || b.value - a.value);

  for (let i = 0; i < remaining && i < order.length; i += 1) {
    counts[order[i]!.idx]! += 1;
  }

  // Ensure any positive non-zero category with >0 value gets at least 1 cell if possible
  for (let i = 0; i < categories.length; i += 1) {
    if (categories[i]!.safeValue > 0 && counts[i] === 0) {
      let donor = -1;
      let maxCount = 1;
      for (let j = 0; j < counts.length; j += 1) {
        if (counts[j]! > maxCount) {
          maxCount = counts[j]!;
          donor = j;
        }
      }
      if (donor >= 0) {
        counts[donor]! -= 1;
        counts[i]! += 1;
      }
    }
  }

  return counts;
}

/**
 * Reassigns persistent cell IDs (`0..totalCells-1`) to target category slots.
 * Cells belonging to a surviving category stay with that category first, so changing
 * filters or datasets makes cells glide cleanly between positions instead of repainting.
 */
function reassign(
  previous: CellAssignment[],
  categories: ResolvedCategory[],
  counts: number[]
): CellAssignment[] {
  const totalCells = counts.reduce((sum, n) => sum + n, 0);
  if (totalCells === 0) return [];

  const targetKeys: string[] = [];
  categories.forEach((cat, idx) => {
    const n = counts[idx] ?? 0;
    for (let k = 0; k < n; k += 1) {
      targetKeys.push(cat.key);
    }
  });

  if (previous.length !== totalCells) {
    return targetKeys.map((categoryKey, slot) => ({
      id: slot,
      categoryKey,
      slot,
      travel: false,
    }));
  }

  const byKey = new Map<string, CellAssignment[]>();
  for (const cell of previous) {
    const bucket = byKey.get(cell.categoryKey) ?? [];
    bucket.push(cell);
    byKey.set(cell.categoryKey, bucket);
  }
  byKey.forEach((list) => list.sort((a, b) => a.slot - b.slot));

  const assigned: Array<CellAssignment | null> = new Array(totalCells).fill(null);
  const usedIds = new Set<number>();

  // Pass 1: keep cells in their existing category in slot order
  for (let slot = 0; slot < totalCells; slot += 1) {
    const key = targetKeys[slot]!;
    const bucket = byKey.get(key);
    if (bucket && bucket.length > 0) {
      const reused = bucket.shift()!;
      usedIds.add(reused.id);
      assigned[slot] = {
        id: reused.id,
        categoryKey: key,
        slot,
        travel: reused.slot !== slot,
      };
    }
  }

  // Pass 2: redistribute surplus cells to remaining unfilled slots
  const leftovers = previous
    .filter((cell) => !usedIds.has(cell.id))
    .sort((a, b) => a.slot - b.slot);

  let cursor = 0;
  for (let slot = 0; slot < totalCells; slot += 1) {
    if (assigned[slot]) continue;
    const cell = leftovers[cursor++];
    const id = cell ? cell.id : slot;
    assigned[slot] = {
      id,
      categoryKey: targetKeys[slot]!,
      slot,
      travel: true,
    };
  }

  return assigned as CellAssignment[];
}

function slotPosition(slot: number, rows: number, cellSize: number) {
  const col = Math.floor(slot / rows);
  const rowFromBottom = slot % rows;
  const rowFromTop = rows - 1 - rowFromBottom;
  return {
    col,
    row: rowFromTop,
    x: col * (cellSize + GAP),
    y: rowFromTop * (cellSize + GAP),
  };
}

function RollingPercent({ value, reduced }: { value: number; reduced: boolean }) {
  const motionVal = useMotionValue(value);
  const [display, setDisplay] = useState(() => `${Math.round(value)}%`);

  useEffect(() => {
    if (reduced) {
      motionVal.jump(value);
      setDisplay(`${Math.round(value)}%`);
      return;
    }
    const controls = animate(motionVal, value, {
      ...motionTokens.spring.smooth,
      onUpdate: (latest) => setDisplay(`${Math.round(latest)}%`),
    });
    return () => controls.stop();
  }, [motionVal, reduced, value]);

  return <span>{display}</span>;
}

export function WaffleChart({
  data,
  label,
  unit = '',
  formatValue = (val) => grouped.format(val),
  rows = 10,
  columns = 10,
  accentKey,
  showLegend = true,
  showTooltip = true,
  showRawInLegend = true,
  emptyLabel = 'No data',
  valueLabel = 'Value',
  shareLabel = 'Share',
  onCategorySelect,
}: WaffleChartProps) {
  const reduced = useReducedMotionSafe();
  const figureRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const inView = useInView(figureRef, { once: true, amount: 0.15 });
  const titleId = useId();

  const totalCells = rows * columns;

  const { categories, total } = useMemo(() => {
    const cleaned = data.map((item) => ({
      ...item,
      safeValue: Math.max(0, Number.isFinite(item.value) ? item.value : 0),
    }));
    const sum = cleaned.reduce((acc, item) => acc + item.safeValue, 0);
    const accentIdx = accentKey ? cleaned.findIndex((c) => c.key === accentKey) : 0;

    let seriesCursor = 1;
    const resolved: ResolvedCategory[] = cleaned.map((item, idx) => {
      let resolvedColor = item.color;
      if (!resolvedColor) {
        if (idx === accentIdx) {
          resolvedColor = DEFAULT_SERIES[0]!;
        } else {
          resolvedColor = DEFAULT_SERIES[seriesCursor % DEFAULT_SERIES.length]!;
          seriesCursor += 1;
        }
      }
      const share = sum > 0 ? item.safeValue / sum : 0;
      return {
        ...item,
        share,
        percent: Math.round(share * 100),
        resolvedColor,
        shape: SHAPES[idx % SHAPES.length]!,
      };
    });

    return { categories: resolved, total: sum };
  }, [accentKey, data]);

  const counts = useMemo(
    () => allocate(categories, total, totalCells),
    [categories, total, totalCells]
  );

  const categoryByKey = useMemo(
    () => new Map(categories.map((cat) => [cat.key, cat])),
    [categories]
  );

  const [assignmentState, setAssignmentState] = useState<{
    signature: string;
    cells: CellAssignment[];
    version: number;
  }>(() => ({
    signature: `${categories.map((c) => `${c.key}:${c.safeValue}`).join('|')}|${rows}x${columns}`,
    cells: reassign([], categories, counts),
    version: 0,
  }));

  const dataSignature = `${categories.map((c) => `${c.key}:${c.safeValue}`).join('|')}|${rows}x${columns}`;
  if (assignmentState.signature !== dataSignature) {
    setAssignmentState({
      signature: dataSignature,
      cells: reassign(assignmentState.cells, categories, counts),
      version: assignmentState.version + 1,
    });
  }

  const [boardSize, setBoardSize] = useState(162);
  useLayoutEffect(() => {
    const node = boardRef.current;
    if (!node) return;
    const measure = () => {
      if (node.clientWidth > 0) setBoardSize(node.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const cellSize = Math.max(4, (boardSize - GAP * (columns - 1)) / columns);

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [lockedKey, setLockedKey] = useState<string | null>(null);

  const validLockedKey =
    lockedKey && categoryByKey.has(lockedKey) && (categoryByKey.get(lockedKey)?.safeValue ?? 0) > 0
      ? lockedKey
      : null;
  const activeKey = hoveredKey ?? validLockedKey;
  const activeCategory = activeKey ? (categoryByKey.get(activeKey) ?? null) : null;

  // Compute centroid of active category's cells for gliding spring tooltip
  const tipTarget = useMemo(() => {
    if (!activeKey || total <= 0) return null;
    const activeCells = assignmentState.cells.filter((cell) => cell.categoryKey === activeKey);
    if (activeCells.length === 0) return null;
    let sumX = 0;
    let minY = Infinity;
    for (const cell of activeCells) {
      const pos = slotPosition(cell.slot, rows, cellSize);
      sumX += pos.x + cellSize / 2;
      if (pos.y < minY) minY = pos.y;
    }
    const cx = clamp(sumX / activeCells.length, 38, Math.max(38, boardSize - 38));
    const ty = Math.max(6, minY - 6);
    return { x: cx, y: ty };
  }, [activeKey, assignmentState.cells, boardSize, cellSize, rows, total]);

  const rawTipX = useMotionValue(boardSize / 2);
  const rawTipY = useMotionValue(0);
  const tipX = useSpring(rawTipX, { ...motionTokens.spring.responsive, restDelta: 0.01 });
  const tipY = useSpring(rawTipY, { ...motionTokens.spring.responsive, restDelta: 0.01 });
  const tipTransformX = useTransform(tipX, (x) => x);
  const tipTransformY = useTransform(tipY, (y) => y);

  useEffect(() => {
    if (!tipTarget) return;
    if (reduced) {
      rawTipX.jump(tipTarget.x);
      rawTipY.jump(tipTarget.y);
      return;
    }
    rawTipX.set(tipTarget.x);
    rawTipY.set(tipTarget.y);
  }, [rawTipX, rawTipY, reduced, tipTarget]);

  const nonZeroCategories = useMemo(
    () => categories.filter((c) => c.safeValue > 0),
    [categories]
  );

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (nonZeroCategories.length === 0) return;
    if (event.key === 'Escape') {
      if (activeKey) {
        event.preventDefault();
        setHoveredKey(null);
        setLockedKey(null);
      }
      return;
    }
    const currentIndex = activeKey
      ? nonZeroCategories.findIndex((c) => c.key === activeKey)
      : -1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % nonZeroCategories.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        currentIndex <= 0 ? nonZeroCategories.length - 1 : currentIndex - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = nonZeroCategories.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const target = nonZeroCategories[nextIndex]!;
      setLockedKey(target.key);
      setHoveredKey(null);
    }
  };

  const handleCellPointerEnter = (key: string, event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') {
      setHoveredKey(key);
    }
  };

  const handleCategoryToggle = (category: ResolvedCategory) => {
    setLockedKey((prev) => (prev === category.key ? null : category.key));
    onCategorySelect?.(category);
  };

  const unitSuffix = unit ? (unit === '%' ? '%' : ` ${unit}`) : '';
  const shown = inView || reduced;
  const isEmpty = total <= 0 || categories.length === 0;

  return (
    <figure ref={figureRef} className={styles.figure} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.srOnly}>
        {label}
      </figcaption>

      {isEmpty ? (
        <div className={styles.emptyWrap} data-testid="waffle-chart-empty">
          <div ref={boardRef} className={styles.board} aria-hidden="true">
            <div className={styles.grid}>
              {Array.from({ length: totalCells }, (_, slot) => {
                const pos = slotPosition(slot, rows, cellSize);
                return (
                  <div
                    key={slot}
                    className={styles.cell}
                    data-empty="true"
                    style={{
                      width: cellSize,
                      height: cellSize,
                      transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
                    }}
                  />
                );
              })}
            </div>
          </div>
          <p className={styles.emptyText}>{emptyLabel}</p>
        </div>
      ) : (
        <div className={styles.body}>
          <div
            ref={boardRef}
            className={styles.board}
            onPointerLeave={() => setHoveredKey(null)}
          >
            <div
              className={styles.grid}
              role="group"
              tabIndex={0}
              aria-label={`${label}. Use arrow keys to inspect categories.`}
              data-active={activeKey ? 'true' : undefined}
              onKeyDown={handleGridKeyDown}
            >
              {assignmentState.cells.map((cell) => {
                const cat = categoryByKey.get(cell.categoryKey);
                if (!cat) return null;
                const pos = slotPosition(cell.slot, rows, cellSize);
                const isOn = activeKey === cell.categoryKey;
                const revealDelay = reduced
                  ? 0
                  : Math.min(0.32, (pos.col * 0.022 + (rows - 1 - pos.row) * 0.012));

                return (
                  <motion.div
                    key={cell.id}
                    className={styles.cell}
                    data-shape={cat.shape}
                    data-key={cat.key}
                    data-on={isOn ? 'true' : undefined}
                    style={
                      {
                        width: cellSize,
                        height: cellSize,
                        '--cell': cat.resolvedColor,
                      } as CSSProperties
                    }
                    initial={
                      reduced
                        ? { x: pos.x, y: pos.y, scale: 1, opacity: 1 }
                        : { x: pos.x, y: pos.y, scale: 0.45, opacity: 0 }
                    }
                    animate={
                      shown
                        ? {
                            x: pos.x,
                            y: pos.y,
                            opacity: activeKey ? (isOn ? 1 : 0.24) : 1,
                            scale:
                              !reduced && cell.travel && assignmentState.version > 0
                                ? [1, 0.64 + (assignmentState.version % 2) * 0.001, 1]
                                : 1,
                          }
                        : { x: pos.x, y: pos.y, scale: 0.45, opacity: 0 }
                    }
                    transition={
                      reduced
                        ? { duration: 0 }
                        : {
                            x: motionTokens.spring.morph,
                            y: motionTokens.spring.morph,
                            opacity: {
                              duration: motionTokens.duration.fast,
                              delay: assignmentState.version === 0 ? revealDelay : 0,
                            },
                            scale:
                              cell.travel && assignmentState.version > 0
                                ? { duration: 0.34, ease: [...motionTokens.ease.inOut] }
                                : {
                                    ...motionTokens.spring.snappy,
                                    delay: assignmentState.version === 0 ? revealDelay : 0,
                                  },
                          }
                    }
                    onPointerEnter={(e) => handleCellPointerEnter(cat.key, e)}
                    onClick={() => handleCategoryToggle(cat)}
                  />
                );
              })}
            </div>

            {showTooltip && activeCategory && tipTarget && (
              <motion.div
                className={styles.tip}
                style={{
                  x: tipTransformX,
                  y: tipTransformY,
                  translateX: '-50%',
                  translateY: '-100%',
                }}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] }
                }
                aria-hidden="true"
              >
                <span className={styles.tipTitle}>
                  <span
                    className={styles.tipDot}
                    style={{ backgroundColor: activeCategory.resolvedColor }}
                  />
                  {activeCategory.label}
                </span>
                <span className={styles.tipMeta}>
                  {formatValue(activeCategory.safeValue, activeCategory)}
                  {unitSuffix} · {activeCategory.percent}%
                </span>
              </motion.div>
            )}
          </div>

          {showLegend && (
            <ul
              className={styles.legend}
              data-active={activeKey ? 'true' : undefined}
              aria-label={`${label} legend`}
            >
              {categories.map((cat) => {
                const isOn = activeKey === cat.key;
                return (
                  <li key={cat.key} className={styles.legendRow}>
                    <button
                      type="button"
                      className={styles.item}
                      data-on={isOn ? 'true' : undefined}
                      data-testid={`waffle-legend-${cat.key}`}
                      aria-pressed={validLockedKey === cat.key}
                      onMouseEnter={() => setHoveredKey(cat.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onFocus={() => setHoveredKey(cat.key)}
                      onBlur={() => setHoveredKey(null)}
                      onClick={() => handleCategoryToggle(cat)}
                    >
                      <span className={styles.itemLeft}>
                        <span
                          className={styles.swatch}
                          data-shape={cat.shape}
                          style={{ '--cell': cat.resolvedColor } as CSSProperties}
                          aria-hidden="true"
                        />
                        <span className={styles.itemLabel} title={cat.label}>
                          {cat.label}
                        </span>
                      </span>
                      <span className={styles.itemRight}>
                        {showRawInLegend && (
                          <span className={styles.itemRaw}>
                            {formatValue(cat.safeValue, cat)}
                          </span>
                        )}
                        <span className={styles.itemShare}>
                          <RollingPercent value={cat.percent} reduced={reduced} />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className={styles.srOnly}>
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">{valueLabel}</th>
              <th scope="col">{shareLabel}</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.key}>
                <th scope="row">{cat.label}</th>
                <td>
                  {formatValue(cat.safeValue, cat)}
                  {unitSuffix}
                </td>
                <td>{cat.percent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {activeCategory
          ? `${activeCategory.label}: ${formatValue(activeCategory.safeValue, activeCategory)}${unitSuffix}, ${activeCategory.percent}%`
          : ''}
      </p>
    </figure>
  );
}

export default WaffleChart;
