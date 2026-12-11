import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Info,
  Plus,
  Receipt,
  X,
} from 'lucide-react';
import type { ProjectDepartment } from '../domain/departmentCatalog';
import {
  computeDepartmentBudgetSummary,
  formatCurrencyAmount,
  type BudgetPeriodMode,
  type DepartmentBudgetComputed,
  type ProjectBudgetLedger,
} from '../domain/budgetLedger';
import {
  buildBudgetBarChartSeries,
  formatBudgetChartValue,
  type BudgetChartMetric,
  type BudgetChartValueMode,
} from '../domain/budgetChartSeries';
import { BarChart } from './BarChart';
import { Button } from './Button';
import SegmentedControl from './SegmentedControl';
import { DropdownMenu } from './DropdownMenu';
import { DatePicker } from './DatePicker';
import { formatIsoDateLocal, parseIsoDateLocal } from '../utils/datePickerHelpers';

export interface BudgetDashboardSectionProps {
  departments: ProjectDepartment[];
  ledger: ProjectBudgetLedger;
  accountingHref: string;
  canAddDepartment: boolean;
  onAddDepartment?: (input: { name: string; pinColorHex?: string }) => {
    ok: boolean;
    message?: string;
    error?: string;
  };
  defaultSelectedDate?: string;
  projectTimezone?: string;
  /** Optional truthful notice shown when a live signed-in backend ledger integration is not yet connected */
  liveSourceNotice?: string;
}

const DEFAULT_NEW_DEPT_COLORS = ['#0B63CE', '#D4652F', '#15803D', '#6D28D9', '#B45309', '#0F766E'];

/**
 * Unified Department Budget & Usage Dashboard:
 * - Merges former Department Budget Allocation cards and Budget Usage Comparison into one cohesive view.
 * - Uses a single spring-animated BarChart with Budget / Usage filter, Department filter,
 *   Day / Month / Year period granularity, reference DatePicker, and Amount / % toggle.
 * - Preserves contractor "+ Add department" flow and the dated transaction inspection drawer.
 */
export const BudgetDashboardSection: React.FC<BudgetDashboardSectionProps> = ({
  departments,
  ledger,
  accountingHref,
  canAddDepartment,
  onAddDepartment,
  defaultSelectedDate = '2026-11-20',
  projectTimezone = 'Asia/Makassar',
  liveSourceNotice,
}) => {
  // Unified chart & breakdown filters
  const [metric, setMetric] = useState<BudgetChartMetric>('usage');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [periodMode, setPeriodMode] = useState<BudgetPeriodMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(defaultSelectedDate);
  const [valueMode, setValueMode] = useState<BudgetChartValueMode>('amount');

  // Add department form state
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptColor, setNewDeptColor] = useState(DEFAULT_NEW_DEPT_COLORS[0]);
  const [addDeptError, setAddDeptError] = useState<string | null>(null);

  // Dated transaction drawer state
  const [drawerDeptId, setDrawerDeptId] = useState<string | null>(null);
  const drawerPanelRef = useRef<HTMLDivElement | null>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const drawerOpenerRef = useRef<HTMLElement | null>(null);

  // Reset department filter if the selected department was removed
  useEffect(() => {
    if (
      departmentFilter !== 'all' &&
      !departments.some((d) => d.id === departmentFilter)
    ) {
      setDepartmentFilter('all');
    }
  }, [departmentFilter, departments]);

  useEffect(() => {
    if (!drawerDeptId) return;
    drawerOpenerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const raf = window.requestAnimationFrame(() => {
      drawerCloseBtnRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setDrawerDeptId(null);
        return;
      }
      if (e.key === 'Tab' && drawerPanelRef.current) {
        const focusable = Array.from(
          drawerPanelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      const opener = drawerOpenerRef.current;
      if (opener && opener.isConnected) {
        window.requestAnimationFrame(() => opener.focus({ preventScroll: true }));
      }
    };
  }, [drawerDeptId]);

  const allSummaries = useMemo(
    () =>
      departments.map((dept) =>
        computeDepartmentBudgetSummary({
          ledger,
          department: dept,
          periodMode,
          selectedDate,
        })
      ),
    [departments, ledger, periodMode, selectedDate]
  );

  const visibleSummaries = useMemo(() => {
    if (departmentFilter === 'all') return allSummaries;
    return allSummaries.filter((s) => s.departmentId === departmentFilter);
  }, [allSummaries, departmentFilter]);

  const chartSeries = useMemo(
    () =>
      buildBudgetBarChartSeries({
        departments,
        ledger,
        metric,
        departmentFilter,
        periodMode,
        selectedDate,
        valueMode,
      }),
    [departments, ledger, metric, departmentFilter, periodMode, selectedDate, valueMode]
  );

  const drawerSummary: DepartmentBudgetComputed | null = useMemo(
    () => allSummaries.find((s) => s.departmentId === drawerDeptId) ?? null,
    [allSummaries, drawerDeptId]
  );

  const activeDepartmentName = useMemo(() => {
    if (departmentFilter === 'all') return 'All departments';
    return departments.find((d) => d.id === departmentFilter)?.name ?? 'All departments';
  }, [departmentFilter, departments]);

  const handleAddDepartmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddDepartment) return;
    const res = onAddDepartment({ name: newDeptName.trim(), pinColorHex: newDeptColor });
    if (!res.ok) {
      setAddDeptError(res.error ?? res.message ?? 'Could not add department.');
      return;
    }
    setAddDeptError(null);
    setNewDeptName('');
    setAddDeptOpen(false);
  };

  const formatChartVal = (val: number) =>
    formatBudgetChartValue(val, valueMode, ledger.currency);

  const periodFooterLabel =
    periodMode === 'day'
      ? `Through ${selectedDate}`
      : periodMode === 'month'
        ? selectedDate.slice(0, 7)
        : `YTD ${selectedDate.slice(0, 4)}`;

  return (
    <div data-testid="overview-budget-section">
      <section
        aria-labelledby="budget-unified-heading"
        data-testid="budget-unified-section"
        className="rounded-3xl border border-[#D9DEE2] bg-white p-5 sm:p-6 space-y-5"
      >
        {/* Top Header & Unified Filter Bar */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E8EB] pb-4">
          <div className="min-w-0">
            <h2
              id="budget-unified-heading"
              className="vonta-section-title text-[#1B2A4A]"
            >
              Department Budget &amp; Usage
            </h2>
            <p className="mt-0.5 text-[13px] leading-[18px] text-[#4F5C67]">
              {departments.length} department{departments.length === 1 ? '' : 's'} · {ledger.currency}{' '}
              · <span className="tabular-nums">{projectTimezone}</span>
            </p>
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2">
            {/* Budget / Usage metric toggle */}
            <SegmentedControl
              size="sm"
              label="Budget or usage view"
              value={metric}
              onValueChange={(next) => setMetric(next as BudgetChartMetric)}
              options={[
                { value: 'budget', label: 'Budget', testId: 'budget-metric-budget' },
                { value: 'usage', label: 'Usage', testId: 'budget-metric-usage' },
              ]}
            />

            {/* Department filter */}
            <DropdownMenu
              size="sm"
              ariaLabel="Filter budget chart by department"
              testId="budget-dept-filter"
              label={activeDepartmentName}
              items={[
                {
                  label: 'All departments',
                  active: departmentFilter === 'all',
                  onSelect: () => setDepartmentFilter('all'),
                },
                ...departments.map((d) => ({
                  label: d.name,
                  active: departmentFilter === d.id,
                  onSelect: () => setDepartmentFilter(d.id),
                })),
              ]}
            />

            {/* Period granularity */}
            <SegmentedControl
              size="sm"
              label="Budget period"
              value={periodMode}
              onValueChange={(next) => setPeriodMode(next as BudgetPeriodMode)}
              options={[
                { value: 'day', label: 'Day', testId: 'budget-period-day' },
                { value: 'month', label: 'Month', testId: 'budget-period-month' },
                { value: 'year', label: 'Year', testId: 'budget-period-year' },
              ]}
            />

            <DatePicker
              label="Budget reference date"
              hideLabel
              size="sm"
              align="end"
              allowClear={false}
              showToday
              value={parseIsoDateLocal(selectedDate)}
              onChange={(d) => {
                if (d) setSelectedDate(formatIsoDateLocal(d));
              }}
              testId="budget-reference-date"
            />

            {/* Amount / Percent toggle */}
            <SegmentedControl
              size="sm"
              label="Budget value display mode"
              value={valueMode}
              onValueChange={(next) => setValueMode(next as BudgetChartValueMode)}
              options={[
                { value: 'amount', label: 'Amount', testId: 'budget-mode-amount' },
                {
                  value: 'percent',
                  label: '%',
                  ariaLabel: 'Show percentages',
                  title: 'Show percentages',
                  testId: 'budget-mode-percent',
                },
              ]}
            />

            {canAddDepartment && onAddDepartment && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                data-testid="budget-add-department-btn"
                onClick={() => {
                  setAddDeptError(null);
                  setAddDeptOpen((prev) => !prev);
                }}
                className="shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add department
              </Button>
            )}
          </div>
        </div>

        {liveSourceNotice && (
          <div
            role="status"
            data-testid="budget-live-source-notice"
            className="flex items-start gap-2 border-b border-[#E6E8EB] pb-4 text-[12px] leading-[17px] text-[#4F5C67]"
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4F5C67]" aria-hidden="true" />
            <span>{liveSourceNotice}</span>
          </div>
        )}

        {/* Inline Add Department Form (no nested card border; hairline separated) */}
        {addDeptOpen && (
          <form
            onSubmit={handleAddDepartmentSubmit}
            data-testid="add-department-form"
            className="flex flex-wrap items-end gap-3 border-b border-[#E6E8EB] pb-5"
          >
            <div className="min-w-[200px] flex-1">
              <label
                htmlFor="new-dept-name-input"
                className="block text-[12px] font-semibold text-[#1B2A4A]"
              >
                Department name
              </label>
              <input
                id="new-dept-name-input"
                type="text"
                required
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="e.g., HVAC, Landscape, Structural Steel"
                className="mt-1 h-9 w-full rounded-lg border border-[#D9DEE2] bg-white px-3 text-[13px] text-[#1B2A4A] focus:border-[#0B63CE] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-[12px] font-semibold text-[#1B2A4A]">
                Default Pin color
              </span>
              <div className="mt-1 flex items-center gap-1.5">
                {DEFAULT_NEW_DEPT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    onClick={() => setNewDeptColor(hex)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      newDeptColor === hex
                        ? 'scale-110 border-[#1B2A4A]'
                        : 'border-white shadow-sm'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                data-testid="confirm-add-department-btn"
              >
                Create department
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAddDeptOpen(false)}
              >
                Cancel
              </Button>
            </div>

            {addDeptError && (
              <p className="w-full text-[12px] font-medium text-[#B42318]">{addDeptError}</p>
            )}
          </form>
        )}

        {/* Primary Animated BarChart (same chart shared across Budget & Usage + Department filter) */}
        <div data-testid="budget-unified-chart" className="pt-1">
          {chartSeries.data.length === 0 ? (
            <div className="flex h-[240px] flex-col items-center justify-center text-center text-[13px] text-[#4F5C67]">
              <p>No department budget records available for this selection.</p>
            </div>
          ) : (
            <BarChart
              data={chartSeries.data}
              label={chartSeries.chartLabel}
              period={chartSeries.periodLabel}
              unit={chartSeries.unit}
              averageLabel={chartSeries.averageLabel}
              valueLabel={chartSeries.valueLabel}
              categoryLabel={chartSeries.categoryLabel}
              showAverage={chartSeries.showAverage}
              height={208}
              tone={metric}
              formatValue={formatChartVal}
              onBarSelect={(datum) => {
                if (departmentFilter === 'all' && departments.some((d) => d.id === datum.key)) {
                  setDepartmentFilter(datum.key);
                }
              }}
            />
          )}
        </div>

        {/* Aggregate KPI Strip (synced with active Department & Period filters) */}
        <dl
          data-testid="budget-summary-strip"
          className="grid grid-cols-2 gap-4 border-t border-[#E6E8EB] pt-4 text-[13px] tabular-nums sm:grid-cols-4"
        >
          <div>
            <dt className="text-[12px] text-[#4F5C67]">Allocated budget</dt>
            <dd className="mt-0.5 text-[15px] font-bold text-[#1B2A4A]">
              {chartSeries.totals.allocated !== null
                ? formatCurrencyAmount(chartSeries.totals.allocated, ledger.currency)
                : 'Not allocated'}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#4F5C67]">Posted usage</dt>
            <dd className="mt-0.5 text-[15px] font-bold text-[#B42318]">
              {formatCurrencyAmount(chartSeries.totals.postedUsed, ledger.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#4F5C67]">
              {chartSeries.totals.isOverrun ? 'Overrun' : 'Remaining'}
            </dt>
            <dd
              className={`mt-0.5 text-[15px] font-bold ${
                chartSeries.totals.isOverrun
                  ? 'text-[#B42318]'
                  : chartSeries.totals.remaining !== null
                    ? 'text-[#15803D]'
                    : 'text-[#4F5C67]'
              }`}
            >
              {chartSeries.totals.remaining !== null
                ? formatCurrencyAmount(chartSeries.totals.remaining, ledger.currency)
                : '—'}
              {chartSeries.totals.usedPercent !== null && (
                <span className="ml-1.5 text-[12px] font-medium text-[#4F5C67]">
                  ({chartSeries.totals.usedPercent}% used)
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#4F5C67]">
              {chartSeries.totals.openCommitments > 0 ? 'Available to approve' : 'Posted transactions'}
            </dt>
            <dd className="mt-0.5 text-[15px] font-bold text-[#1B2A4A]">
              {chartSeries.totals.openCommitments > 0 &&
              chartSeries.totals.availableToApprove !== null
                ? formatCurrencyAmount(chartSeries.totals.availableToApprove, ledger.currency)
                : `${chartSeries.totals.transactionCount} transaction${
                    chartSeries.totals.transactionCount === 1 ? '' : 's'
                  }`}
            </dd>
          </div>
        </dl>

        {/* Compact Department Breakdown Table (replaces former donut carousel while keeping dated spend drill-down) */}
        <div
          data-testid="budget-department-breakdown"
          className="overflow-x-auto border-t border-[#E6E8EB] pt-3"
        >
          <table className="w-full min-w-[600px] border-collapse text-left text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-[#E6E8EB] text-[12px] font-medium text-[#4F5C67]">
                <th className="py-2 pr-4 font-medium">Department</th>
                <th className="py-2 px-3 text-right font-medium">Allocated</th>
                <th className="py-2 px-3 text-right font-medium">Posted used</th>
                <th className="py-2 px-3 text-right font-medium">Remaining</th>
                <th className="py-2 pl-3 text-right font-medium">Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8EB]">
              {visibleSummaries.map((item) => {
                const deptMeta = departments.find((d) => d.id === item.departmentId);
                const isSelected = departmentFilter === item.departmentId;
                const isUnallocated = item.allocationStatus === 'not_allocated';

                return (
                  <tr
                    key={item.departmentId}
                    data-testid={`budget-dept-row-${deptMeta?.slug ?? item.departmentId}`}
                    className="transition-colors hover:bg-[#FAF9F6]"
                  >
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() =>
                          setDepartmentFilter(isSelected ? 'all' : item.departmentId)
                        }
                        className="inline-flex items-center gap-2 text-left font-semibold text-[#1B2A4A] hover:text-[#A64011] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: deptMeta?.defaultPinColor ?? '#1B2A4A' }}
                          aria-hidden="true"
                        />
                        <span>{item.departmentName}</span>
                        {item.isOverrun && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B42318]">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Overrun
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#1B2A4A]">
                      {isUnallocated
                        ? 'Not allocated'
                        : formatCurrencyAmount(item.allocatedAmount ?? 0, item.currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#B42318]">
                      {formatCurrencyAmount(item.postedUsedAmount, item.currency)}
                      {item.actualUsedPercent !== null && (
                        <span className="ml-1.5 text-[12px] font-normal text-[#4F5C67]">
                          ({item.actualUsedPercent}%)
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        item.isOverrun
                          ? 'text-[#B42318]'
                          : item.remainingAmount !== null
                            ? 'text-[#15803D]'
                            : 'text-[#4F5C67]'
                      }`}
                    >
                      {item.remainingAmount !== null
                        ? formatCurrencyAmount(item.remainingAmount, item.currency)
                        : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        data-testid={`budget-inspect-${deptMeta?.slug ?? item.departmentId}`}
                        onClick={() => setDrawerDeptId(item.departmentId)}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#A64011] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
                      >
                        <span>
                          {item.transactions.length} tx · Inspect dates →
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8EB] pt-3 text-[12px] text-[#4F5C67]">
          <span>
            {departmentFilter === 'all' ? 'Catalog order' : activeDepartmentName} ·{' '}
            {periodFooterLabel}
            {departmentFilter !== 'all' && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={() => setDepartmentFilter('all')}
                  className="font-semibold text-[#1B2A4A] hover:underline"
                >
                  Show all departments
                </button>
              </>
            )}
          </span>
          <Link to={accountingHref} className="font-semibold text-[#A64011] hover:underline">
            Open Accounting ledger →
          </Link>
        </div>
      </section>

      {/* Dated Transaction Drawer */}
      {drawerSummary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-drawer-title"
          data-testid="budget-transaction-drawer"
          className="fixed inset-0 z-50 flex justify-end bg-[#1B2A4A]/40 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerDeptId(null);
          }}
        >
          <div
            ref={drawerPanelRef}
            className="flex h-full w-full max-w-lg flex-col overflow-hidden rounded-l-3xl border-l border-[#D9DEE2] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#D9DEE2] px-6 py-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#A64011]">
                  <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                  Dated Department Spend
                </div>
                <h3
                  id="budget-drawer-title"
                  className="mt-0.5 text-[20px] font-bold text-[#1B2A4A]"
                >
                  {drawerSummary.departmentName}
                </h3>
                <p className="text-[12px] text-[#4F5C67]">{drawerSummary.periodLabel}</p>
              </div>
              <button
                ref={drawerCloseBtnRef}
                type="button"
                aria-label="Close transaction drawer"
                onClick={() => setDrawerDeptId(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D9DEE2] text-[#1B2A4A] hover:bg-[#F4F3EF]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 border-b border-[#E6E8EB] bg-[#FAF9F6] px-6 py-4 text-[12px] tabular-nums">
              <div>
                <div className="text-[#4F5C67]">Allocated</div>
                <div className="mt-0.5 font-bold text-[#1B2A4A]">
                  {drawerSummary.allocatedAmount !== null
                    ? formatCurrencyAmount(drawerSummary.allocatedAmount, drawerSummary.currency)
                    : 'Not allocated'}
                </div>
              </div>
              <div>
                <div className="text-[#4F5C67]">Posted used</div>
                <div className="mt-0.5 font-bold text-[#B42318]">
                  {formatCurrencyAmount(drawerSummary.postedUsedAmount, drawerSummary.currency)}
                </div>
              </div>
              <div>
                <div className="text-[#4F5C67]">Remaining</div>
                <div
                  className={`mt-0.5 font-bold ${
                    drawerSummary.isOverrun ? 'text-[#B42318]' : 'text-[#15803D]'
                  }`}
                >
                  {drawerSummary.remainingAmount !== null
                    ? formatCurrencyAmount(drawerSummary.remainingAmount, drawerSummary.currency)
                    : '—'}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {drawerSummary.openCommitmentsAmount > 0 &&
                drawerSummary.availableToApproveAmount !== null && (
                  <div className="mb-4 rounded-2xl border border-[#D9DEE2] bg-[#FFF8EB] px-3.5 py-2.5 text-[12px] text-[#1B2A4A] tabular-nums">
                    Open commitments:{' '}
                    <strong>
                      {formatCurrencyAmount(drawerSummary.openCommitmentsAmount, drawerSummary.currency)}
                    </strong>{' '}
                    · Available to approve:{' '}
                    <strong>
                      {formatCurrencyAmount(
                        drawerSummary.availableToApproveAmount,
                        drawerSummary.currency
                      )}
                    </strong>
                  </div>
                )}

              <h4 className="text-[13px] font-semibold text-[#1B2A4A]">
                Posted Transactions ({drawerSummary.transactions.length})
              </h4>

              {drawerSummary.transactions.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-[#E6E8EB] bg-[#FAF9F6] p-4 text-[13px] text-[#4F5C67]">
                  No posted charges recorded for {drawerSummary.departmentName} in{' '}
                  {drawerSummary.periodLabel}.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#E6E8EB] overflow-hidden rounded-2xl border border-[#E6E8EB]">
                  {drawerSummary.transactions.map((tx) => (
                    <li key={tx.id} className="px-4 py-3 text-[13px]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1B2A4A]">{tx.description}</div>
                          <div className="mt-0.5 text-[12px] text-[#4F5C67] tabular-nums">
                            {tx.postedDate} · {tx.sourceRecordId} · {tx.actorName}
                          </div>
                        </div>
                        <div
                          className={`shrink-0 font-bold tabular-nums ${
                            tx.amount < 0 ? 'text-[#15803D]' : 'text-[#B42318]'
                          }`}
                        >
                          {formatCurrencyAmount(tx.amount, tx.currency)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#D9DEE2] px-6 py-3.5">
              <Link
                to={accountingHref}
                onClick={() => setDrawerDeptId(null)}
                className="text-[13px] font-semibold text-[#A64011] hover:underline"
              >
                Manage monthly budget in Accounting →
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setDrawerDeptId(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
