import type { ProjectDepartment } from './departmentCatalog';
import {
  computeDepartmentBudgetSummary,
  deduplicatePostedCharges,
  formatCompactCurrency,
  formatCurrencyAmount,
  type BudgetPeriodMode,
  type DepartmentBudgetComputed,
  type ProjectBudgetLedger,
} from './budgetLedger';

export type BudgetChartMetric = 'budget' | 'usage';
export type BudgetChartValueMode = 'amount' | 'percent';

export interface BudgetBarDatum {
  key: string;
  label: string;
  axisLabel?: string;
  value: number;
  departmentId?: string;
  exactLabel?: string;
}

export interface BudgetBarChartSeries {
  data: BudgetBarDatum[];
  periodLabel: string;
  chartLabel: string;
  averageLabel: string;
  valueLabel: string;
  categoryLabel: string;
  unit: string;
  showAverage: boolean;
  /** Aggregate KPI figures for the active filter scope */
  totals: {
    allocated: number | null;
    hasAnyAllocation: boolean;
    postedUsed: number;
    remaining: number | null;
    openCommitments: number;
    availableToApprove: number | null;
    usedPercent: number | null;
    isOverrun: boolean;
    transactionCount: number;
  };
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  };
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addUtcDays(iso: string, delta: number): string {
  const { year, month, day } = parseIsoParts(iso);
  const dt = new Date(Date.UTC(year, month - 1, day + delta));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function formatShortMonthDay(iso: string): string {
  const { month, day } = parseIsoParts(iso);
  return `${MONTH_SHORT[Math.max(0, Math.min(11, month - 1))]} ${day}`;
}

function formatFullDayLabel(iso: string): string {
  const { year, month, day } = parseIsoParts(iso);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const wd = WEEKDAY_SHORT[dt.getUTCDay()];
  const mon = MONTH_SHORT[month - 1] ?? 'Jan';
  return `${wd}, ${mon} ${day}, ${year}`;
}

function formatPeriodRangeLabel(periodMode: BudgetPeriodMode, selectedDate: string): string {
  const { year, month, day } = parseIsoParts(selectedDate);
  const mon = MONTH_SHORT[month - 1] ?? 'Jan';
  if (periodMode === 'day') {
    const startIso = addUtcDays(selectedDate, -13);
    const startParts = parseIsoParts(startIso);
    const startMon = MONTH_SHORT[startParts.month - 1] ?? 'Jan';
    if (startParts.year === year) {
      return `${startMon} ${startParts.day} – ${mon} ${day}, ${year}`;
    }
    return `${startMon} ${startParts.day}, ${startParts.year} – ${mon} ${day}, ${year}`;
  }
  if (periodMode === 'month') {
    const endDay = daysInMonth(year, month);
    return `${mon} 1 – ${mon} ${endDay}, ${year}`;
  }
  return `Jan – ${mon} ${year}`;
}

function computeAggregateTotals(summaries: DepartmentBudgetComputed[]): BudgetBarChartSeries['totals'] {
  const allocatedSummaries = summaries.filter((s) => s.allocatedAmount !== null);
  const hasAnyAllocation = allocatedSummaries.length > 0;
  const allocated = hasAnyAllocation
    ? allocatedSummaries.reduce((acc, s) => acc + (s.allocatedAmount ?? 0), 0)
    : null;
  const postedUsed = summaries.reduce((acc, s) => acc + s.postedUsedAmount, 0);
  const openCommitments = summaries.reduce((acc, s) => acc + s.openCommitmentsAmount, 0);
  const remaining = allocated !== null ? allocated - postedUsed : null;
  const availableToApprove = allocated !== null ? allocated - postedUsed - openCommitments : null;
  const usedPercent =
    allocated !== null && allocated > 0
      ? Math.round((postedUsed / allocated) * 1000) / 10
      : null;
  const isOverrun = remaining !== null && remaining < 0;
  const transactionCount = summaries.reduce((acc, s) => acc + s.transactions.length, 0);

  return {
    allocated,
    hasAnyAllocation,
    postedUsed,
    remaining,
    openCommitments,
    availableToApprove,
    usedPercent,
    isOverrun,
    transactionCount,
  };
}

/**
 * Formats compact chart values for Y-axis ticks, average line, and rolling headline.
 */
export function formatBudgetChartValue(
  value: number,
  valueMode: BudgetChartValueMode,
  currency: string
): string {
  if (valueMode === 'percent') {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  }
  return formatCompactCurrency(value, currency);
}

/**
 * Builds deterministic BarChart series for the unified Budget & Usage dashboard.
 *
 * - When `departmentFilter === 'all'`:
 *   Plots one bar per department in catalog order, sharing stable department IDs as keys
 *   so toggling `budget` <-> `usage` or `day` <-> `month` <-> `year` springs bars smoothly in place.
 *
 * - When a specific department is selected:
 *   Plots that department's time-series bars so the user gets rich dated visibility:
 *   - `day`: trailing 14-day window ending on `selectedDate`
 *   - `month`: full calendar month of `selectedDate` (day 1..end of month)
 *   - `year`: year-to-date monthly buckets (`Jan`..selected month)
 *   In `usage` mode each bar is posted spend for that date/month (or % of period budget).
 *   In `budget` mode each bar is the active remaining budget balance on that day (or monthly allocation in `year` mode).
 */
export function buildBudgetBarChartSeries(params: {
  departments: ProjectDepartment[];
  ledger: ProjectBudgetLedger;
  metric: BudgetChartMetric;
  departmentFilter: string;
  periodMode: BudgetPeriodMode;
  selectedDate: string;
  valueMode: BudgetChartValueMode;
}): BudgetBarChartSeries {
  const {
    departments,
    ledger,
    metric,
    departmentFilter,
    periodMode,
    selectedDate,
    valueMode,
  } = params;

  const allSummaries = departments.map((department) =>
    computeDepartmentBudgetSummary({
      ledger,
      department,
      periodMode,
      selectedDate,
    })
  );

  const rangeText = formatPeriodRangeLabel(periodMode, selectedDate);
  const unit = valueMode === 'percent' ? '%' : '';

  // Case 1: All departments comparison (bars keyed by departmentId)
  if (departmentFilter === 'all') {
    const totals = computeAggregateTotals(allSummaries);
    const totalAllocated = Math.max(0, totals.allocated ?? 0);

    const data: BudgetBarDatum[] = allSummaries.map((summary) => {
      let value = 0;
      if (metric === 'budget') {
        if (valueMode === 'percent') {
          value =
            totalAllocated > 0 && summary.allocatedAmount !== null && summary.allocatedAmount > 0
              ? Math.round((summary.allocatedAmount / totalAllocated) * 1000) / 10
              : 0;
        } else {
          value = Math.max(0, summary.allocatedAmount ?? 0);
        }
      } else {
        if (valueMode === 'percent') {
          value = Math.max(0, summary.actualUsedPercent ?? 0);
        } else {
          value = Math.max(0, summary.postedUsedAmount);
        }
      }

      const exactLabel =
        metric === 'budget'
          ? summary.allocatedAmount !== null
            ? `${summary.departmentName} · Allocated ${formatCurrencyAmount(summary.allocatedAmount, ledger.currency)}`
            : `${summary.departmentName} · Not allocated`
          : `${summary.departmentName} · Used ${formatCurrencyAmount(summary.postedUsedAmount, ledger.currency)}`;

      return {
        key: summary.departmentId,
        label: exactLabel,
        axisLabel: summary.departmentName,
        value,
        departmentId: summary.departmentId,
        exactLabel,
      };
    });

    return {
      data,
      periodLabel: `All departments · ${rangeText}`,
      chartLabel: metric === 'budget' ? 'Department Budget Allocation' : 'Department Budget Usage',
      averageLabel:
        metric === 'budget'
          ? valueMode === 'percent'
            ? 'Avg budget share'
            : 'Avg department budget'
          : valueMode === 'percent'
            ? 'Avg budget utilized'
            : 'Avg department usage',
      valueLabel:
        metric === 'budget'
          ? valueMode === 'percent'
            ? 'Share of total budget'
            : 'Allocated budget'
          : valueMode === 'percent'
            ? 'Budget utilized'
            : 'Posted usage',
      categoryLabel: 'Department',
      unit,
      showAverage: data.length > 1,
      totals,
    };
  }

  // Case 2: Single department timeline
  const selectedDept = departments.find((d) => d.id === departmentFilter);
  const deptSummary = allSummaries.find((s) => s.departmentId === departmentFilter);

  if (!selectedDept || !deptSummary) {
    return {
      data: [],
      periodLabel: rangeText,
      chartLabel: metric === 'budget' ? 'Budget Allocation' : 'Budget Usage',
      averageLabel: metric === 'budget' ? 'Average budget' : 'Average usage',
      valueLabel: metric === 'budget' ? 'Budget' : 'Usage',
      categoryLabel: 'Date',
      unit,
      showAverage: false,
      totals: computeAggregateTotals([]),
    };
  }

  const totals = computeAggregateTotals([deptSummary]);
  const { year, month } = parseIsoParts(selectedDate);
  const deptCharges = deduplicatePostedCharges(
    ledger.charges.filter((c) => c.departmentId === selectedDept.id)
  );

  // Yearly view: monthly buckets Jan..selectedMonth
  if (periodMode === 'year') {
    const data: BudgetBarDatum[] = [];
    for (let m = 1; m <= month; m++) {
      const monthStr = `${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
      const lastDay = m === month ? parseIsoParts(selectedDate).day : daysInMonth(year, m);
      const bucketEndDate = formatIsoDate(year, m, lastDay);
      const monthSummary = computeDepartmentBudgetSummary({
        ledger,
        department: selectedDept,
        periodMode: 'month',
        selectedDate: bucketEndDate,
      });

      let value = 0;
      if (metric === 'budget') {
        if (valueMode === 'percent') {
          const ytdAllocated = Math.max(0, totals.allocated ?? 0);
          value =
            ytdAllocated > 0 && monthSummary.allocatedAmount !== null && monthSummary.allocatedAmount > 0
              ? Math.round((monthSummary.allocatedAmount / ytdAllocated) * 1000) / 10
              : 0;
        } else {
          value = Math.max(0, monthSummary.allocatedAmount ?? 0);
        }
      } else {
        if (valueMode === 'percent') {
          value = Math.max(0, monthSummary.actualUsedPercent ?? 0);
        } else {
          value = Math.max(0, monthSummary.postedUsedAmount);
        }
      }

      const monthName = `${MONTH_SHORT[m - 1]} ${year}`;
      data.push({
        key: `${selectedDept.id}::${monthStr}`,
        label: `${selectedDept.name} · ${monthName}`,
        axisLabel: MONTH_SHORT[m - 1],
        value,
        departmentId: selectedDept.id,
      });
    }

    return {
      data,
      periodLabel: `${selectedDept.name} · ${rangeText}`,
      chartLabel: `${selectedDept.name} ${metric === 'budget' ? 'Monthly Budget' : 'Monthly Usage'}`,
      averageLabel: metric === 'budget' ? 'Monthly average budget' : 'Monthly average usage',
      valueLabel: metric === 'budget' ? 'Monthly allocation' : 'Monthly posted usage',
      categoryLabel: 'Month',
      unit,
      showAverage: data.length > 1,
      totals,
    };
  }

  // Day (14-day trailing window) or Month (full calendar month)
  const dateKeys: string[] = [];
  if (periodMode === 'day') {
    for (let offset = -13; offset <= 0; offset++) {
      dateKeys.push(addUtcDays(selectedDate, offset));
    }
  } else {
    const totalDays = daysInMonth(year, month);
    for (let d = 1; d <= totalDays; d++) {
      dateKeys.push(formatIsoDate(year, month, d));
    }
  }

  // Map daily posted charges
  const dailySpendByIso = new Map<string, number>();
  for (const charge of deptCharges) {
    dailySpendByIso.set(
      charge.postedDate,
      (dailySpendByIso.get(charge.postedDate) ?? 0) + charge.amount
    );
  }

  // Monthly allocation map for accurate remaining budget calculation across month boundaries
  const allocByMonth = new Map<string, number>();
  const seenAllocIds = new Set<string>();
  for (const alloc of ledger.allocations) {
    if (alloc.departmentId !== selectedDept.id) continue;
    if (seenAllocIds.has(alloc.id)) continue;
    seenAllocIds.add(alloc.id);
    allocByMonth.set(alloc.periodMonth, (allocByMonth.get(alloc.periodMonth) ?? 0) + alloc.amount);
  }

  const data: BudgetBarDatum[] = dateKeys.map((iso) => {
    const monthKey = iso.slice(0, 7);
    const monthAlloc = allocByMonth.get(monthKey) ?? 0;
    const daySpend = Math.max(0, dailySpendByIso.get(iso) ?? 0);

    let value = 0;
    if (metric === 'usage') {
      if (valueMode === 'percent') {
        value =
          monthAlloc > 0 ? Math.round((daySpend / monthAlloc) * 1000) / 10 : 0;
      } else {
        value = daySpend;
      }
    } else {
      // Remaining budget balance on this date within its month
      const mtdSpend = deptCharges
        .filter((c) => c.periodMonth === monthKey && c.postedDate <= iso)
        .reduce((acc, c) => acc + c.amount, 0);
      const remainingOnDay = Math.max(0, monthAlloc - mtdSpend);
      if (valueMode === 'percent') {
        value =
          monthAlloc > 0 ? Math.round((remainingOnDay / monthAlloc) * 1000) / 10 : 0;
      } else {
        value = remainingOnDay;
      }
    }

    return {
      key: `${selectedDept.id}::${iso}`,
      label: `${selectedDept.name} · ${formatFullDayLabel(iso)}`,
      axisLabel: formatShortMonthDay(iso),
      value,
      departmentId: selectedDept.id,
    };
  });

  return {
    data,
    periodLabel: `${selectedDept.name} · ${rangeText}`,
    chartLabel: `${selectedDept.name} ${metric === 'budget' ? 'Daily Budget Balance' : 'Daily Posted Usage'}`,
    averageLabel:
      metric === 'budget'
        ? valueMode === 'percent'
          ? 'Daily avg remaining'
          : 'Daily avg budget balance'
        : valueMode === 'percent'
          ? 'Daily avg spend share'
          : 'Daily avg spend',
    valueLabel:
      metric === 'budget'
        ? valueMode === 'percent'
          ? 'Remaining budget'
          : 'Remaining balance'
        : valueMode === 'percent'
          ? 'Daily spend share'
          : 'Posted spend',
    categoryLabel: 'Day',
    unit,
    showAverage: data.length > 1,
    totals,
  };
}
