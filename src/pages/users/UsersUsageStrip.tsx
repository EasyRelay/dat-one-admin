import { UsageStrip } from '../../components/v3/UsageStrip';
import { useUsage } from '../../hooks/useUsage';
import { V3_CHART_COLORS } from '../../theme/adminThemeV3';

/** v3 Users page: the account side of the last 7 days. */
export function UsersUsageStrip() {
  const usage = useUsage(7);
  return (
    <UsageStrip
      state={usage}
      items={(u) => [
        { label: 'New accounts', series: u.series.signups, total: u.totals.signups, prevTotal: u.prevTotals.signups },
        { label: 'Trials started', series: u.series.trials, total: u.totals.trials, prevTotal: u.prevTotals.trials, color: V3_CHART_COLORS[4] },
        { label: 'Paid payments', series: u.series.paidPayments, total: u.totals.paidPayments, prevTotal: u.prevTotals.paidPayments, color: V3_CHART_COLORS[3] },
        { label: 'Uninstalls', series: u.series.uninstalls, total: u.totals.uninstalls, prevTotal: u.prevTotals.uninstalls, upIsBad: true, color: V3_CHART_COLORS[5] },
      ]}
    />
  );
}
