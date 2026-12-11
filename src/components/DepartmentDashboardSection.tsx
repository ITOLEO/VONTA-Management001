import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import type { Department, SpatialPin } from '../domain/types';
import type { ProjectDepartment } from '../domain/departmentCatalog';
import { seedDefaultDepartments } from '../domain/departmentCatalog';
import type { DepartmentAttendanceDayMetric } from '../domain/attendanceEngine';
import {
  computeApprovedRingMetric,
  computeAttendanceBarChartModel,
  computeAttendanceDistribution,
  computeWorkPinBarChartModel,
  filterPinsForDashboard,
  type DashboardGranularity,
  type DashboardValueMode,
} from '../domain/dashboardAnalytics';
import {
  buildApprovedDonutData,
  buildAttendanceBarData,
  buildWorkPinsWaffleData,
  type WorkPinsWaffleScope,
} from '../domain/opsChartAdapters';
import SegmentedControl from './SegmentedControl';
import { DatePicker } from './DatePicker';
import { ChipGroup } from './ChipGroup';
import { DonutChart } from './DonutChart';
import { WaffleChart } from './WaffleChart';
import { BarChart } from './BarChart';
import { formatIsoDateLocal, parseIsoDateLocal } from '../utils/datePickerHelpers';

export interface DepartmentDashboardSectionProps {
  pins: SpatialPin[];
  departments?: ProjectDepartment[];
  getPinHref: (pin: SpatialPin) => string;
  pinListHref?: string;
  attendanceDays: DepartmentAttendanceDayMetric[];
  getAttendanceDaysForDepartment?: (
    dept: Department | 'All'
  ) => DepartmentAttendanceDayMetric[];
  attendanceHref: string;
  projectTimezone?: string;
  defaultSelectedDate?: string;
}

function useHorizontalScrollControls(ref: React.RefObject<HTMLDivElement | null>, depKey: string) {
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) {
      setCanLeft(false);
      setCanRight(false);
      return;
    }
    const overflow = el.scrollWidth - el.clientWidth;
    setCanLeft(overflow > 2 && el.scrollLeft > 2);
    setCanRight(overflow > 2 && el.scrollLeft < overflow - 2);
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const onScroll = () => measure();
    el.addEventListener('scroll', onScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      ro.observe(el);
    }
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [ref, measure, depKey]);

  const scrollByDir = useCallback(
    (dir: -1 | 1) => {
      const el = ref.current;
      if (!el) return;
      const step = Math.max(220, Math.round(el.clientWidth * 0.65));
      el.scrollBy({ left: dir * step, behavior: 'smooth' });
    },
    [ref]
  );

  return { canLeft, canRight, scrollByDir };
}

/**
 * VONTA 05 — Department Operations & Attendance Dashboard:
 * - Card 1: Approved Pins — animated DonutChart with rounded segments, rolling center readout, and synced legend.
 * - Card 2: Work Pins — animated 10x10 WaffleChart with persistent travelling cells, shape variety, and All | Approved toggle.
 * - Card 3: Attendance — animated compact BarChart with spring morphing, dashed average line, and pointer/keyboard scrubbing.
 */
export const DepartmentDashboardSection: React.FC<DepartmentDashboardSectionProps> = ({
  pins,
  departments,
  pinListHref,
  attendanceDays,
  getAttendanceDaysForDepartment,
  attendanceHref,
  projectTimezone = 'Asia/Makassar',
  defaultSelectedDate = '2026-11-20',
}) => {
  const catalogDepartments = useMemo(
    () => (departments && departments.length > 0 ? departments : seedDefaultDepartments('default')),
    [departments]
  );

  const [selectedDepartment, setSelectedDepartment] = useState<Department | 'All'>('All');
  const [granularity, setGranularity] = useState<DashboardGranularity>('month');
  const [selectedDate, setSelectedDate] = useState<string>(defaultSelectedDate);
  const [valueMode, setValueMode] = useState<DashboardValueMode>('count');
  const [workScope, setWorkScope] = useState<WorkPinsWaffleScope>('all');

  const cardsRowRef = useRef<HTMLDivElement | null>(null);

  const eligiblePins = useMemo(
    () =>
      filterPinsForDashboard({
        pins,
        departmentFilter: selectedDepartment,
        selectedDate,
        granularity,
        timezone: projectTimezone,
      }),
    [pins, selectedDepartment, selectedDate, granularity, projectTimezone]
  );

  const approvedRing = useMemo(() => computeApprovedRingMetric(eligiblePins), [eligiblePins]);

  const approvedDonut = useMemo(
    () => buildApprovedDonutData(approvedRing, valueMode),
    [approvedRing, valueMode]
  );

  const workPinChart = useMemo(
    () =>
      computeWorkPinBarChartModel({
        eligible: eligiblePins,
        departments: catalogDepartments,
        departmentFilter: selectedDepartment,
        valueMode,
      }),
    [eligiblePins, catalogDepartments, selectedDepartment, valueMode]
  );

  const workWaffle = useMemo(
    () =>
      buildWorkPinsWaffleData({
        eligible: eligiblePins,
        departments: catalogDepartments,
        departmentFilter: selectedDepartment,
        scope: workScope,
      }),
    [eligiblePins, catalogDepartments, selectedDepartment, workScope]
  );

  const filteredAttendanceDays = useMemo(() => {
    if (getAttendanceDaysForDepartment) {
      return getAttendanceDaysForDepartment(selectedDepartment);
    }
    if (selectedDepartment === 'All') return attendanceDays;
    return attendanceDays.filter(
      (d) => d.division === selectedDepartment || d.division === 'All'
    );
  }, [attendanceDays, getAttendanceDaysForDepartment, selectedDepartment]);

  const attendanceDist = useMemo(
    () =>
      computeAttendanceDistribution({
        attendanceDays: filteredAttendanceDays,
        selectedDate,
        granularity,
      }),
    [filteredAttendanceDays, selectedDate, granularity]
  );

  const attendanceChart = useMemo(
    () =>
      computeAttendanceBarChartModel({
        distribution: attendanceDist,
        granularity,
        valueMode,
      }),
    [attendanceDist, granularity, valueMode]
  );

  const attendanceBar = useMemo(
    () =>
      buildAttendanceBarData({
        attendanceChart,
        attendanceDist,
        valueMode,
      }),
    [attendanceChart, attendanceDist, valueMode]
  );

  const cardsRowScroll = useHorizontalScrollControls(
    cardsRowRef,
    `${granularity}-${selectedDepartment}-${workScope}`
  );

  const periodLabel =
    granularity === 'day'
      ? `As of ${selectedDate}`
      : granularity === 'month'
        ? selectedDate.slice(0, 7)
        : selectedDate.slice(0, 4);

  const approvedPct = Math.round(approvedRing.approvedPercent ?? 0);

  return (
    <section
      data-testid="overview-department-dashboard"
      aria-labelledby="department-ops-heading"
      className="space-y-4"
    >
      {/* Shared Filter & Controls Header */}
      <div className="flex flex-col gap-3 pb-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="department-ops-heading" className="vonta-section-title text-[#1B2A4A]">
              Department Operations &amp; Attendance
            </h2>
            <p className="mt-0.5 text-[13px] leading-[18px] text-[#4F5C67]">
              Basis: Eligible Work Pins (QC-approved) &amp; scheduled worker attendance (Owner
              exempt · <span className="tabular-nums">{projectTimezone}</span>).
            </p>
          </div>

          {/* Date + Granularity + Count/Percent controls */}
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              size="sm"
              label="Date granularity"
              value={granularity}
              onValueChange={(next) => setGranularity(next as DashboardGranularity)}
              options={[
                { value: 'day', label: 'Day', testId: 'ops-granularity-day' },
                { value: 'month', label: 'Month', testId: 'ops-granularity-month' },
                { value: 'year', label: 'Year', testId: 'ops-granularity-year' },
              ]}
            />

            <DatePicker
              label="Reference date"
              hideLabel
              size="sm"
              align="end"
              allowClear={false}
              showToday
              value={parseIsoDateLocal(selectedDate)}
              onChange={(d) => {
                if (d) setSelectedDate(formatIsoDateLocal(d));
              }}
              testId="ops-date-input"
            />

            <SegmentedControl
              size="sm"
              label="Value display mode"
              value={valueMode}
              onValueChange={(next) => setValueMode(next as DashboardValueMode)}
              options={[
                { value: 'count', label: 'Count', testId: 'ops-mode-count' },
                {
                  value: 'percent',
                  label: '%',
                  ariaLabel: 'Show percentages',
                  title: 'Show percentages',
                  testId: 'ops-mode-percent',
                },
              ]}
            />
          </div>
        </div>

        {/* Shared Department Filter Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 shrink-0 text-[#4F5C67]" aria-hidden="true" />
          <ChipGroup
            size="sm"
            multiple={false}
            allowDeselect={selectedDepartment !== 'All'}
            label="Filter operational charts by department"
            testId="dashboard-department-filter"
            value={[selectedDepartment]}
            onValueChange={(next) =>
              setSelectedDepartment((next[0] as Department | undefined) ?? 'All')
            }
            options={[
              { value: 'All', label: 'All', testId: 'dept-filter-all' },
              ...catalogDepartments.map((dept) => ({
                value: dept.name,
                label: dept.name,
                dotColor: dept.defaultPinColor,
                testId: `dept-filter-${dept.slug}`,
              })),
            ]}
          />
        </div>
      </div>

      {/* Three Equal-Height Operational Motion Chart Cards */}
      <div className="relative">
        {cardsRowScroll.canLeft && (
          <button
            type="button"
            data-testid="ops-row-scroll-left"
            aria-label="Scroll operational charts left"
            onClick={() => cardsRowScroll.scrollByDir(-1)}
            className="absolute left-1.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#D9DEE2] bg-white/90 text-[#4F5C67] shadow-xs backdrop-blur-xs transition-colors hover:border-[#1B2A4A]/40 hover:text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {cardsRowScroll.canRight && (
          <button
            type="button"
            data-testid="ops-row-scroll-right"
            aria-label="Scroll operational charts right"
            onClick={() => cardsRowScroll.scrollByDir(1)}
            className="absolute right-1.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#D9DEE2] bg-white/90 text-[#4F5C67] shadow-xs backdrop-blur-xs transition-colors hover:border-[#1B2A4A]/40 hover:text-[#1B2A4A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B63CE]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div
          ref={cardsRowRef}
          data-testid="ops-cards-row"
          className="grid grid-cols-1 gap-5 md:flex md:snap-x md:snap-mandatory md:overflow-x-auto md:pb-1 lg:grid lg:grid-cols-3 lg:items-stretch lg:overflow-visible lg:pb-0"
        >
          {/* Card 1: Approved Pins — Animated DonutChart */}
          <article
            data-testid="dashboard-approved-donut"
            className="flex min-h-[416px] shrink-0 flex-col rounded-3xl border border-[#D9DEE2] bg-white px-5 py-4 md:w-[376px] md:snap-start lg:w-auto"
          >
            <div
              data-testid="ops-card-header-approved"
              className="flex h-[44px] shrink-0 items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <h3 className="truncate text-[14px] leading-[20px] font-semibold text-[#1B2A4A]">
                  Approved Pins
                </h3>
                <p className="truncate text-[12px] leading-[16px] text-[#4F5C67] tabular-nums">
                  {selectedDepartment === 'All' ? 'All departments' : selectedDepartment} ·{' '}
                  {periodLabel}
                </p>
              </div>
              <span
                data-testid="dashboard-donut-counts"
                className="shrink-0 text-[12px] leading-[20px] font-semibold text-[#1B2A4A] tabular-nums"
              >
                {approvedRing.approvedCount}/{approvedRing.eligibleCount} ({approvedPct}%)
              </span>
            </div>

            <div
              data-testid="ops-card-plot-approved"
              className="flex flex-1 flex-col items-center justify-center py-3"
            >
              <DonutChart
                data={approvedDonut.data}
                label="Approved Pins breakdown"
                unit={approvedDonut.unit}
                totalLabel={approvedDonut.totalLabel}
                size={156}
                thickness={18}
                groupBelow={0}
                maxSegments={6}
                legendAction="select"
                emptyLabel="No eligible Pins."
              />
            </div>

            <div
              data-testid="ops-card-footer-approved"
              className="grid min-h-[54px] shrink-0 grid-cols-3 items-center divide-x divide-[#E6E8EB] border-t border-[#E6E8EB] pt-2.5 text-center text-[12px] tabular-nums"
            >
              <div className="px-2">
                <div className="leading-[16px] font-bold text-[#1B2A4A]">
                  {approvedRing.pendingReviewCount}
                </div>
                <div className="truncate text-[11px] leading-[14px] text-[#4F5C67]">Pending QC</div>
              </div>
              <div className="px-2">
                <div className="leading-[16px] font-bold text-[#1B2A4A]">
                  {approvedRing.inProgressCount}
                </div>
                <div className="truncate text-[11px] leading-[14px] text-[#4F5C67]">In progress</div>
              </div>
              <div className="px-2">
                <div className="leading-[16px] font-bold text-[#1B2A4A]">
                  {approvedRing.openCount}
                </div>
                <div className="truncate text-[11px] leading-[14px] text-[#4F5C67]">Open</div>
              </div>
            </div>
          </article>

          {/* Card 2: Work Pins — Animated WaffleChart */}
          <article
            data-testid="dashboard-work-pins-chart"
            className="flex min-h-[416px] shrink-0 flex-col rounded-3xl border border-[#D9DEE2] bg-white px-5 py-4 md:w-[376px] md:snap-start lg:w-auto"
          >
            <div
              data-testid="ops-card-header-pins"
              className="flex h-[44px] shrink-0 items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <h3 className="truncate text-[14px] leading-[20px] font-semibold text-[#1B2A4A]">
                  Work Pins
                </h3>
                <p className="truncate text-[12px] leading-[16px] text-[#4F5C67]">
                  {workWaffle.subtitle}
                </p>
              </div>
              <SegmentedControl
                size="sm"
                label="Work Pins scope"
                className="shrink-0"
                value={workScope}
                onValueChange={(next) => setWorkScope(next as WorkPinsWaffleScope)}
                options={[
                  {
                    value: 'all',
                    label: 'All',
                    testId: 'work-pins-scope-all',
                  },
                  {
                    value: 'approved',
                    label: 'Approved',
                    testId: 'work-pins-scope-approved',
                  },
                ]}
              />
            </div>

            <div
              data-testid="ops-card-plot-pins"
              className="flex flex-1 flex-col items-center justify-center py-3"
            >
              <WaffleChart
                data={workWaffle.data}
                label={`Work Pins — ${workWaffle.subtitle}`}
                unit="pins"
                rows={10}
                columns={10}
                showLegend
                showTooltip
                showRawInLegend={valueMode === 'count'}
                emptyLabel={workWaffle.emptyLabel}
                valueLabel="Pins"
                shareLabel="Share"
              />
            </div>

            <div
              data-testid="ops-card-footer-pins"
              className="flex min-h-[54px] shrink-0 items-center justify-between gap-2 border-t border-[#E6E8EB] pt-2.5 text-[12px]"
            >
              <div className="min-w-0 space-y-0.5 text-[#4F5C67]">
                <div className="truncate text-[12px] font-medium text-[#1B2A4A] tabular-nums">
                  {workPinChart.totalEligible} eligible Pin
                  {workPinChart.totalEligible === 1 ? '' : 's'}
                </div>
                <div className="truncate text-[11px] tabular-nums">
                  {approvedRing.approvedCount} QC-approved · 100-unit grid
                </div>
              </div>
              {pinListHref && (
                <Link
                  to={pinListHref}
                  className="shrink-0 font-semibold text-[#A64011] hover:underline"
                >
                  Open PIN
                </Link>
              )}
            </div>
          </article>

          {/* Card 3: Attendance — Animated Compact BarChart */}
          <article
            data-testid="dashboard-daily-attendance"
            className="flex min-h-[416px] shrink-0 flex-col rounded-3xl border border-[#D9DEE2] bg-white px-5 py-4 md:w-[376px] md:snap-start lg:w-auto"
          >
            <div
              data-testid="ops-card-header-attendance"
              className="flex h-[44px] shrink-0 items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <h3 className="truncate text-[14px] leading-[20px] font-semibold text-[#1B2A4A]">
                  {granularity === 'day' ? 'Daily Attendance' : 'Attendance'}
                </h3>
                <p className="truncate text-[12px] leading-[16px] text-[#4F5C67] tabular-nums">
                  {attendanceDist.selectedDateLabel} · Scheduled only · Owner exempt
                </p>
              </div>
              <Link
                to={attendanceHref}
                className="shrink-0 text-[12px] leading-[20px] font-semibold text-[#A64011] hover:underline"
              >
                Open Attendance
              </Link>
            </div>

            <div
              data-testid="ops-card-plot-attendance"
              className="flex flex-1 flex-col justify-center py-2"
            >
              {attendanceChart.isEmpty ? (
                <div
                  data-testid="dashboard-attendance-empty"
                  className="flex h-full flex-col items-center justify-center text-center text-[13px] text-[#4F5C67]"
                >
                  <p>No scheduled attendance records for {attendanceDist.selectedDateLabel}.</p>
                  <p className="mt-1 text-[12px]">Try switching Date or Day / Month granularity.</p>
                </div>
              ) : (
                <div data-testid="attendance-distribution-bars" className="w-full">
                  <BarChart
                    compact
                    testIdPrefix="attendance-barchart"
                    data={attendanceBar.data}
                    label={granularity === 'day' ? 'Daily Attendance' : 'Attendance'}
                    period={attendanceBar.period}
                    unit={attendanceBar.unit}
                    averageLabel={attendanceBar.averageLabel}
                    valueLabel={attendanceBar.valueLabel}
                    categoryLabel={attendanceBar.categoryLabel}
                    showAverage
                    height={162}
                    tone="budget"
                  />
                </div>
              )}
            </div>

            <div
              data-testid="ops-card-footer-attendance"
              className="flex min-h-[54px] shrink-0 flex-col justify-center space-y-1 border-t border-[#E6E8EB] pt-2.5 text-[12px] text-[#4F5C67]"
            >
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="truncate">Presence rate (Present / (Present + Absent))</span>
                <strong
                  data-testid="dashboard-presence-rate"
                  className="shrink-0 text-[#1B2A4A]"
                >
                  {attendanceChart.presenceRateLabel}
                </strong>
              </div>
              <div
                data-testid="attendance-scheduled-total"
                className="truncate text-[11px] text-[#4F5C67] tabular-nums"
              >
                {attendanceChart.totalLabel}
                {attendanceDist.izin > 0 ? ` · ${attendanceDist.izin} approved leave` : ''}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
