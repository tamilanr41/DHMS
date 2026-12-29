import { getTodayISO } from '../utils/dateUtils';

export function computeRevenueKPIs(transactions = []) {
  const today = getTodayISO();
  const successful = transactions.filter((t) => t.status === 'Successful' || t.status === 'Paid');
  const pending = transactions.filter((t) => t.status === 'Pending');
  const failed = transactions.filter((t) => t.status === 'Failed');

  const todayRevenue = successful
    .filter((t) => String(t.paymentDate || t.date || '').startsWith(today))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const currentMonthPrefix = today.slice(0, 7);
  const monthRevenue = successful
    .filter((t) => String(t.paymentDate || t.date || '').startsWith(currentMonthPrefix))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const sixMonthsDate = new Date();
  sixMonthsDate.setMonth(sixMonthsDate.getMonth() - 5);
  sixMonthsDate.setDate(1);
  const sixMonthsCutoff = sixMonthsDate.toISOString().split('T')[0];
  const last6MonthsRevenue = successful
    .filter((t) => String(t.paymentDate || t.date || '') >= sixMonthsCutoff)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const yearPrefix = today.slice(0, 4);
  const yearRevenue = successful
    .filter((t) => String(t.paymentDate || t.date || '').startsWith(yearPrefix))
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

export function computeRevenueByPlan(transactions = []) {
  const successful = transactions.filter((t) => t.status === 'Successful' || t.status === 'Paid');
  const total = successful.reduce((sum, t) => sum + Number(t.amount || 0), 0) || 1;

  const grouped = {};
  successful.forEach((t) => {
    const key = t.planName || t.planId || 'Subscription';
    if (!grouped[key]) grouped[key] = { name: key, count: 0, revenue: 0 };
    grouped[key].count += 1;
    grouped[key].revenue += Number(t.amount || 0);
  });

  return Object.values(grouped).map((g) => ({
    ...g,
    percentage: Math.round((g.revenue / total) * 100),
  }));
}

export function buildMonthlyRevenueSeries(transactions = []) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short' });
    months.push({ key, label });
  }

  const successful = transactions.filter((t) => t.status === 'Successful' || t.status === 'Paid');

  return months.map((m) => {
    const monthTxns = successful.filter((t) => String(t.paymentDate || t.date || '').startsWith(m.key));
    const revenue = monthTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    return {
      name: m.label,
      monthKey: m.key,
      revenue,
      transactions: monthTxns.length,
    };
  });
}

export function buildQuarterlyRevenueSeries(transactions = []) {
  const year = new Date().getFullYear();
  const successful = transactions.filter(
    (t) =>
      (t.status === 'Successful' || t.status === 'Paid') &&
      String(t.paymentDate || t.date || '').startsWith(String(year))
  );
  const quarters = [
    { name: 'Q1', months: ['01', '02', '03'] },
    { name: 'Q2', months: ['04', '05', '06'] },
    { name: 'Q3', months: ['07', '08', '09'] },
    { name: 'Q4', months: ['10', '11', '12'] },
  ];
  return quarters.map((q) => {
    const matching = successful.filter((t) => {
      const m = String(t.paymentDate || t.date || '').slice(5, 7);
      return q.months.includes(m);
    });
    return {
      name: q.name,
      revenue: matching.reduce((sum, t) => sum + Number(t.amount || 0), 0),
      transactions: matching.length,
    };
  });
}
