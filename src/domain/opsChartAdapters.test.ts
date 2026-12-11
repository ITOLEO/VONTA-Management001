import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApprovedDonutData,
  buildAttendanceBarData,
  buildWorkPinsWaffleData,
} from './opsChartAdapters';
import {
  computeApprovedRingMetric,
  computeAttendanceBarChartModel,
  computeAttendanceDistribution,
  filterPinsForDashboard,
} from './dashboardAnalytics';
import { seedDefaultDepartments } from './departmentCatalog';
import type { SpatialPin } from './types';

function makePin(overrides: Partial<SpatialPin> & { id: string }): SpatialPin {
  return {
    projectId: 'proj-1',
    areaId: 'area-1',
    title: 'Sample Pin',
    department: 'Civil',
    status: 'open',
    x: 0,
    y: 0,
    z: 0,
    createdAt: '2026-11-05T08:00:00Z',
    updatedAt: '2026-11-05T08:00:00Z',
    statusHistory: [{ status: 'open', at: '2026-11-05T08:00:00Z' }],
    ...overrides,
  } as SpatialPin;
}

describe('opsChartAdapters', () => {
  const departments = seedDefaultDepartments('proj-1');
  const pins: SpatialPin[] = [
    makePin({
      id: 'p1',
      department: 'Civil',
      status: 'approved',
      statusHistory: [
        { status: 'open', at: '2026-11-01T08:00:00Z' },
        { status: 'approved', at: '2026-11-10T08:00:00Z' },
      ],
    }),
    makePin({
      id: 'p2',
      department: 'Civil',
      status: 'pending_review',
      statusHistory: [{ status: 'pending_review', at: '2026-11-02T08:00:00Z' }],
    }),
    makePin({
      id: 'p3',
      department: 'Electrical',
      status: 'in_progress',
      statusHistory: [{ status: 'in_progress', at: '2026-11-03T08:00:00Z' }],
    }),
    makePin({
      id: 'p4',
      department: 'Finishing',
      status: 'open',
      statusHistory: [{ status: 'open', at: '2026-11-04T08:00:00Z' }],
    }),
  ];

  it('builds Approved Pins DonutChart series in count and percent modes', () => {
    const eligible = filterPinsForDashboard({
      pins,
      departmentFilter: 'All',
      selectedDate: '2026-11-20',
      granularity: 'month',
    });
    const ring = computeApprovedRingMetric(eligible);

    const countSeries = buildApprovedDonutData(ring, 'count');
    assert.equal(countSeries.unit, 'pins');
    assert.deepEqual(
      countSeries.data.map((d) => [d.key, d.value]),
      [
        ['approved', 1],
        ['pending_review', 1],
        ['in_progress', 1],
        ['open', 1],
      ]
    );

    const pctSeries = buildApprovedDonutData(ring, 'percent');
    assert.equal(pctSeries.unit, '%');
    assert.deepEqual(
      pctSeries.data.map((d) => [d.key, d.value]),
      [
        ['approved', 25],
        ['pending_review', 25],
        ['in_progress', 25],
        ['open', 25],
      ]
    );
  });

  it('builds Work Pins WaffleChart series for All departments in all and approved scopes', () => {
    const eligible = filterPinsForDashboard({
      pins,
      departmentFilter: 'All',
      selectedDate: '2026-11-20',
      granularity: 'month',
    });

    const allScope = buildWorkPinsWaffleData({
      eligible,
      departments,
      departmentFilter: 'All',
      scope: 'all',
    });
    assert.equal(allScope.total, 4);
    assert.deepEqual(
      allScope.data.map((c) => [c.label, c.value]),
      [
        ['Civil', 2],
        ['Electrical', 1],
        ['Finishing', 1],
      ]
    );

    const approvedScope = buildWorkPinsWaffleData({
      eligible,
      departments,
      departmentFilter: 'All',
      scope: 'approved',
    });
    assert.equal(approvedScope.total, 1);
    assert.deepEqual(
      approvedScope.data.map((c) => [c.label, c.value]),
      [['Civil', 1]]
    );
  });

  it('builds Work Pins WaffleChart series for a single department and handles 0 approved gracefully', () => {
    const electricalEligible = filterPinsForDashboard({
      pins,
      departmentFilter: 'Electrical',
      selectedDate: '2026-11-20',
      granularity: 'month',
    });

    const allScope = buildWorkPinsWaffleData({
      eligible: electricalEligible,
      departments,
      departmentFilter: 'Electrical',
      scope: 'all',
    });
    assert.equal(allScope.total, 1);
    assert.deepEqual(
      allScope.data.map((c) => [c.key, c.value]),
      [['in_progress', 1]]
    );

    const approvedScope = buildWorkPinsWaffleData({
      eligible: electricalEligible,
      departments,
      departmentFilter: 'Electrical',
      scope: 'approved',
    });
    assert.equal(approvedScope.total, 0);
    assert.equal(approvedScope.data.length, 0);
  });

  it('builds Attendance BarChart series with compact axis labels in count and percent modes', () => {
    const dist = computeAttendanceDistribution({
      attendanceDays: [
        {
          workDate: '2026-11-20',
          timezone: 'Asia/Makassar',
          division: 'All',
          presentCount: 6,
          excusedIzinCount: 1,
          pendingIzinCount: 0,
          alfaCount: 1,
          noRecordYetCount: 2,
          scheduleUnavailableCount: 0,
          rateDenominator: 7,
          attendanceRatePercent: 85.7,
          isPartialCoverage: false,
          eligibleForRanking: true,
          summaryLabel: '6/7 present · 1 excused',
        },
      ],
      selectedDate: '2026-11-20',
      granularity: 'day',
    });

    const countModel = computeAttendanceBarChartModel({
      distribution: dist,
      granularity: 'day',
      valueMode: 'count',
    });
    const countSeries = buildAttendanceBarData({
      attendanceChart: countModel,
      attendanceDist: dist,
      valueMode: 'count',
    });

    assert.equal(countSeries.unit, 'workers');
    assert.deepEqual(
      countSeries.data.map((d) => [d.key, d.axisLabel, d.value]),
      [
        ['present', 'Present', 6],
        ['izin', 'Leave', 1],
        ['alfa', 'Absent', 1],
        ['pending', 'Pending', 2],
      ]
    );

    const pctModel = computeAttendanceBarChartModel({
      distribution: dist,
      granularity: 'day',
      valueMode: 'percent',
    });
    const pctSeries = buildAttendanceBarData({
      attendanceChart: pctModel,
      attendanceDist: dist,
      valueMode: 'percent',
    });

    assert.equal(pctSeries.unit, '%');
    assert.deepEqual(
      pctSeries.data.map((d) => d.value),
      [60, 10, 10, 20]
    );
  });
});
