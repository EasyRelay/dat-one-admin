import { UsageStrip } from '../../components/v3/UsageStrip';
import { useUsage } from '../../hooks/useUsage';

/** v3 Users page: the account side of the last 7 days. */
export function UsersUsageStrip() {
  const usage = useUsage(7);
  return (
    <UsageStrip
      state={usage}
      items={(u) => [
        { label: 'New accounts', total: u.totals.signups, prevTotal: u.prevTotals.signups },
        { label: 'Trials started', total: u.totals.trials, prevTotal: u.prevTotals.trials },
        { label: 'Paid payments', total: u.totals.paidPayments, prevTotal: u.prevTotals.paidPayments },
        { label: 'Uninstalls', total: u.totals.uninstalls, prevTotal: u.prevTotals.uninstalls, upIsBad: true },
      ]}
    />
  );
}
