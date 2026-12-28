import { REFERENCE_TODAY } from '../utils/dateUtils';

export function computeRevenueKPIs(transactions) {
  const successful = transactions.filter((t) => t.status === 'Successful');
  const pending = transactions.filter((t) => t.status === 'Pending');
  const failed = transactions.filter((t) => t.status === 'Failed');

  const todayRevenue = successful
    .filter((t) => t.paymentDate === REFERENCE_TODAY)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const currentMonthPrefix = REFERENCE_TODAY.slice(0, 7); // 2026-12
  const monthRevenue = successful
    .filter((t) => t.paymentDate.startsWith(currentMonthPrefix))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const sixMonthsCutoff = '2026-07-01';
  const last6MonthsRevenue = successful
    .filter((t) => t.paymentDate >= sixMonthsCutoff)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const yearPrefix = REFERENCE_TODAY.slice(0, 4); // 2026
  const yearRevenue = successful
    .filter((t) => t.paymentDate.startsWith(yearPrefix))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalRevenue = successful.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const pendingAmount = pending.reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return {
    todayRevenue,
    monthRevenue,
    last6MonthsRevenue,
    yearRevenue,
    totalRevenue,
    pendingAmount,
    successfulCount: successful.length,
    failedCount: failed.length,
    pendingCount: pending.length,
    averageSubscriptionValue: successful.length ? Math.round(totalRevenue / successful.length) : 0,
  };
}

export function computeRevenueByPlan(transactions) {
  const successful = transactions.filter((t) => t.status === 'Successful');
  const total = successful.reduce((sum, t) => sum + Number(t.amount || 0), 0) || 1;

  const plans = [
    { planId: 'PLAN-MONTHLY', name: 'Monthly' },
    { planId: 'PLAN-HALF-YEARLY', name: 'Half-Yearly' },
    { planId: 'PLAN-YEARLY', name: 'Yearly' },
  ];

  return plans.map((p) => {
    const matching = successful.filter((t) => t.planId === p.planId || t.planName === p.name);
    const revenue = matching.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    return {
      name: p.name,
      count: matching.length,
      revenue,
      percentage: Math.round((revenue / total) * 100),
    };
  });
}

export function buildMonthlyRevenueSeries(transactions) {
  const months = [
    { key: '2026-07', label: 'Jul' },
    { key: '2026-08', label: 'Aug' },
    { key: '2026-09', label: 'Sep' },
    { key: '2026-10', label: 'Oct' },
    { key: '2026-11', label: 'Nov' },
    { key: '2026-12', label: 'Dec' },
  ];

  const successful = transactions.filter((t) => t.status === 'Successful');

  return months.map((m, idx) => {
    const monthTxns = successful.filter((t) => t.paymentDate.startsWith(m.key));
    const revenue = monthTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const previousRevenue = idx === 0 ? 12000 : Math.round(revenue * 0.85);
    return {
      name: m.label,
      monthKey: m.key,
      revenue,
      previousRevenue,
      transactions: monthTxns.length,
    };
  });
}
