import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBudgetBarChartSeries,
  formatBudgetChartValue,
} from './budgetChartSeries';
import { createDemoBudgetLedger } from './budgetLedger';
import { addProjectDepartment, seedDefaultDepartments } from './departmentCatalog';

describe('Unified Budget & Usage BarChart Series', () => {
  const departments = seedDefaultDepartments('proj-demo');
  const ledger = createDemoBudgetLedger('proj-demo', departments);
  const civil = departments.find((d) => d.slug === 'civil')!;

  it('builds department comparison bars with stable keys across Budget and Usage filters', () => {
    const budgetSeries = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'budget',
      departmentFilter: 'all',
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });

    const usageSeries = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'usage',
      departmentFilter: 'all',
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });

    assert.equal(budgetSeries.data.length, 4);
    assert.deepEqual(
      budgetSeries.data.map((d) => d.key),
      usageSeries.data.map((d) => d.key)
    );
    assert.deepEqual(
      budgetSeries.data.map((d) => d.axisLabel),
      ['Civil', 'Electrical', 'Plumbing', 'Finishing']
    );
    assert.deepEqual(
      budgetSeries.data.map((d) => d.value),
      [45_000_000, 18_500_000, 14_000_000, 22_000_000]
    );
    assert.deepEqual(
      usageSeries.data.map((d) => d.value),
      [23_150_000, 9_550_000, 5_200_000, 10_250_000]
    );
    assert.equal(budgetSeries.totals.allocated, 99_500_000);
    assert.equal(budgetSeries.totals.postedUsed, 48_150_000);
    assert.equal(budgetSeries.totals.remaining, 51_350_000);
    assert.equal(budgetSeries.totals.openCommitments, 6_300_000);
    assert.equal(budgetSeries.totals.availableToApprove, 45_050_000);
  });

  it('supports percent display mode for both Budget share and Usage utilization', () => {
    const budgetPct = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'budget',
      departmentFilter: 'all',
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'percent',
    });

    const usagePct = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'usage',
      departmentFilter: 'all',
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'percent',
    });

    assert.equal(budgetPct.unit, '%');
    assert.equal(usagePct.unit, '%');
    // Civil 45M / 99.5M = 45.2%
    assert.equal(budgetPct.data[0]?.value, 45.2);
    // Civil 23.15M / 45M = 51.4%
    assert.equal(usagePct.data[0]?.value, 51.4);
    assert.equal(formatBudgetChartValue(51.4, 'percent', 'IDR'), '51.4');
    assert.equal(formatBudgetChartValue(45_000_000, 'amount', 'IDR'), 'Rp 45.0M');
  });

  it('switches to daily timeline bars when filtering a specific department in Month and Day modes', () => {
    const monthUsage = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'usage',
      departmentFilter: civil.id,
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });
    assert.equal(monthUsage.data.length, 30);
    assert.equal(monthUsage.data[4]?.value, 14_250_000); // Nov 5
    assert.equal(monthUsage.data[13]?.value, 8_900_000); // Nov 14
    assert.equal(monthUsage.data[0]?.value, 0);

    const monthBudget = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'budget',
      departmentFilter: civil.id,
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });
    assert.equal(monthBudget.data[0]?.value, 45_000_000); // Nov 1 before spend
    assert.equal(monthBudget.data[4]?.value, 30_750_000); // Nov 5 after 14.25M spend
    assert.equal(monthBudget.data[13]?.value, 21_850_000); // Nov 14 after 8.9M spend

    const dayUsage = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'usage',
      departmentFilter: civil.id,
      periodMode: 'day',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });
    assert.equal(dayUsage.data.length, 14);
    // Keys inside trailing 14-day window match keys in Month mode so BarChart zooms smoothly
    const monthKeySet = new Set(monthUsage.data.map((d) => d.key));
    for (const datum of dayUsage.data) {
      assert.equal(monthKeySet.has(datum.key), true);
    }
  });

  it('builds YTD monthly buckets in Year mode and includes newly added unallocated departments at 0', () => {
    const yearUsage = buildBudgetBarChartSeries({
      departments,
      ledger,
      metric: 'usage',
      departmentFilter: civil.id,
      periodMode: 'year',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });
    assert.equal(yearUsage.data.length, 11);
    assert.equal(yearUsage.data[9]?.value, 36_400_000); // Oct
    assert.equal(yearUsage.data[10]?.value, 23_150_000); // Nov

    const added = addProjectDepartment(departments, 'proj-demo', { name: 'HVAC' });
    assert.equal(added.ok, true);
    if (!added.ok) return;

    const withNewDept = buildBudgetBarChartSeries({
      departments: added.departments,
      ledger,
      metric: 'budget',
      departmentFilter: 'all',
      periodMode: 'month',
      selectedDate: '2026-11-20',
      valueMode: 'amount',
    });
    assert.equal(withNewDept.data.length, 5);
    assert.equal(withNewDept.data[4]?.axisLabel, 'HVAC');
    assert.equal(withNewDept.data[4]?.value, 0);
  });
});
