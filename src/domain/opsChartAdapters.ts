import type { BarChartDatum } from '../components/BarChart';
import type { DonutChartDatum } from '../components/DonutChart';
import type { WaffleCategory } from '../components/WaffleChart';
import type { ProjectDepartment } from './departmentCatalog';
import type { Department, PinWorkStatus, SpatialPin } from './types';
import {
  computeWorkPinBars,
  type ApprovedRingMetric,
  type AttendanceBarChartModel,
  type AttendanceDistributionSummary,
  type DashboardValueMode,
} from './dashboardAnalytics';

export type WorkPinsWaffleScope = 'all' | 'approved';

export interface ApprovedDonutSeries {
  data: DonutChartDatum[];
  totalLabel: string;
  unit: string;
}

/**
 * Maps `ApprovedRingMetric` into `DonutChartDatum[]` for Card 1 ("Approved Pins").
 * Preserves stable keys across date/department changes so segments morph smoothly.
 */
export function buildApprovedDonutData(
  approvedRing: ApprovedRingMetric,
  valueMode: DashboardValueMode
): ApprovedDonutSeries {
  const total = approvedRing.eligibleCount;
  const toVal = (count: number) =>
    valueMode === 'percent' ? (total > 0 ? Math.round((count / total) * 100) : 0) : count;

  const data: DonutChartDatum[] = [
    {
      key: 'approved',
      label: 'Approved (QC)',
      value: toVal(approvedRing.approvedCount),
      color: '#15803D',
    },
    {
      key: 'pending_review',
      label: 'Pending QC',
      value: toVal(approvedRing.pendingReviewCount),
      color: '#D4652F',
    },
    {
      key: 'in_progress',
      label: 'In progress',
      value: toVal(approvedRing.inProgressCount),
      color: '#0B63CE',
    },
    {
      key: 'open',
      label: 'Open',
      value: toVal(approvedRing.openCount),
      color: '#64748B',
    },
  ];

  return {
    data,
    totalLabel: valueMode === 'percent' ? 'Total share' : 'Eligible Pins',
    unit: valueMode === 'percent' ? '%' : 'pins',
  };
}

export interface WorkPinsWaffleSeries {
  data: WaffleCategory[];
  total: number;
  subtitle: string;
  emptyLabel: string;
}

/**
 * Maps eligible Work Pins into `WaffleCategory[]` for Card 2 ("Work Pins").
 * - `All` departments + `all` scope: share of eligible Pins across active departments.
 * - `All` departments + `approved` scope: share of QC-approved Pins across departments.
 * - Single department + `all` scope: status breakdown (Approved, Pending QC, In progress, Open) within that department.
 * - Single department + `approved` scope: QC-approved vs Outstanding within that department.
 */
export function buildWorkPinsWaffleData(params: {
  eligible: Array<{ pin: SpatialPin; effectiveStatus: PinWorkStatus }>;
  departments: ProjectDepartment[];
  departmentFilter: Department | 'All';
  scope: WorkPinsWaffleScope;
}): WorkPinsWaffleSeries {
  const { eligible, departments, departmentFilter, scope } = params;

  if (departmentFilter !== 'All') {
    const approved = eligible.filter((i) => i.effectiveStatus === 'approved').length;
    const pendingReview = eligible.filter((i) => i.effectiveStatus === 'pending_review').length;
    const inProgress = eligible.filter((i) => i.effectiveStatus === 'in_progress').length;
    const open = eligible.length - approved - pendingReview - inProgress;

    if (scope === 'approved') {
      const data: WaffleCategory[] =
        approved > 0
          ? [
              { key: 'approved', label: 'Approved (QC)', value: approved, color: '#15803D' },
              ...(eligible.length - approved > 0
                ? [
                    {
                      key: 'outstanding',
                      label: 'Outstanding',
                      value: eligible.length - approved,
                      color: '#94A3B8',
                    },
                  ]
                : []),
            ]
          : [];
      return {
        data,
        total: approved > 0 ? eligible.length : 0,
        subtitle: `${departmentFilter} · QC-approved vs outstanding`,
        emptyLabel: `No QC-approved Pins in ${departmentFilter} yet.`,
      };
    }

    const statusRows: WaffleCategory[] = [
      { key: 'approved', label: 'Approved (QC)', value: approved, color: '#15803D' },
      { key: 'pending_review', label: 'Pending QC', value: pendingReview, color: '#D4652F' },
      { key: 'in_progress', label: 'In progress', value: inProgress, color: '#0B63CE' },
      { key: 'open', label: 'Open', value: open, color: '#64748B' },
    ].filter((row) => row.value > 0);

    return {
      data: statusRows,
      total: eligible.length,
      subtitle: `${departmentFilter} · Pin status mix`,
      emptyLabel: `No eligible Pins in ${departmentFilter} for this filter.`,
    };
  }

  const rawBars = computeWorkPinBars({ eligible, departments, departmentFilter: 'All' });

  if (scope === 'approved') {
    const categories: WaffleCategory[] = rawBars
      .filter((bar) => bar.approved > 0)
      .map((bar) => ({
        key: bar.key,
        label: bar.label,
        value: bar.approved,
        color: bar.colorHex,
      }));
    const total = categories.reduce((sum, c) => sum + c.value, 0);
    return {
      data: categories,
      total,
      subtitle: 'QC-approved Pins by department',
      emptyLabel: 'No QC-approved Pins in this period yet.',
    };
  }

  const categories: WaffleCategory[] = rawBars
    .filter((bar) => bar.total > 0)
    .map((bar) => ({
      key: bar.key,
      label: bar.label,
      value: bar.total,
      color: bar.colorHex,
    }));
  const total = categories.reduce((sum, c) => sum + c.value, 0);
  return {
    data: categories,
    total,
    subtitle: 'Eligible Work Pins by department',
    emptyLabel: 'No eligible Pins for this filter.',
  };
}

export interface AttendanceBarSeries {
  data: BarChartDatum[];
  period: string;
  unit: string;
  averageLabel: string;
  valueLabel: string;
  categoryLabel: string;
}

const SHORT_AXIS_LABELS: Record<'present' | 'izin' | 'alfa' | 'pending', string> = {
  present: 'Present',
  izin: 'Leave',
  alfa: 'Absent',
  pending: 'Pending',
};

/**
 * Maps `AttendanceBarChartModel` into `BarChartDatum[]` for Card 3 ("Attendance").
 */
export function buildAttendanceBarData(params: {
  attendanceChart: AttendanceBarChartModel;
  attendanceDist: AttendanceDistributionSummary;
  valueMode: DashboardValueMode;
}): AttendanceBarSeries {
  const { attendanceChart, attendanceDist, valueMode } = params;

  const data: BarChartDatum[] = attendanceChart.bars.map((bar) => ({
    key: bar.key,
    label: bar.label,
    axisLabel: SHORT_AXIS_LABELS[bar.key],
    value: bar.value,
  }));

  const unit =
    valueMode === 'percent' ? '%' : attendanceChart.unit.toLowerCase();

  return {
    data,
    period: `${attendanceDist.selectedDateLabel} · Scheduled`,
    unit,
    averageLabel: valueMode === 'percent' ? 'Avg status share' : 'Avg per status',
    valueLabel: valueMode === 'percent' ? 'Status share' : 'Scheduled count',
    categoryLabel: 'Attendance status',
  };
}
