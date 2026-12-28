import { addDays, addMonths, getRemainingDays, REFERENCE_TODAY } from '../utils/dateUtils';

export function computeSubscriptionKPIs(subscriptions) {
  return {
    total: subscriptions.length,
    active: subscriptions.filter((s) => s.status === 'Active').length,
    freeTrial: subscriptions.filter((s) => s.status === 'Free Trial').length,
    expired: subscriptions.filter((s) => s.status === 'Expired').length,
    monthly: subscriptions.filter((s) => s.planId === 'PLAN-MONTHLY' && s.status !== 'Expired').length,
    halfYearly: subscriptions.filter((s) => s.planId === 'PLAN-HALF-YEARLY' && s.status !== 'Expired').length,
    yearly: subscriptions.filter((s) => s.planId === 'PLAN-YEARLY' && s.status !== 'Expired').length,
  };
}

export function getExpiringTrials(subscriptions, withinDays = 7) {
  return subscriptions
    .filter((s) => s.status === 'Free Trial')
    .map((s) => ({
      ...s,
      remainingDays: getRemainingDays(s.expiryDate, REFERENCE_TODAY),
    }))
    .filter((s) => s.remainingDays <= withinDays && s.remainingDays >= 0)
    .sort((a, b) => a.remainingDays - b.remainingDays);
}

export function calculateExtendedExpiry(currentExpiry, daysToAdd) {
  const base = currentExpiry && currentExpiry >= REFERENCE_TODAY ? currentExpiry : REFERENCE_TODAY;
  return addDays(base, daysToAdd);
}

export function calculateRenewedDates(planDurationMonths) {
  const startDate = REFERENCE_TODAY;
  const expiryDate = addMonths(startDate, planDurationMonths || 1);
  return { startDate, expiryDate };
}

export function hasActiveSubscriptionsForPlan(subscriptions, planId) {
  return subscriptions.some(
    (s) => s.planId === planId && (s.status === 'Active' || s.status === 'Free Trial')
  );
}
