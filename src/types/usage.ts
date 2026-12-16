/** GET /ext-admin/usage?days=N (backend: ExtUsageService). Days are UTC. */
export type UsageMetric =
  | 'signups'
  | 'newDevices'
  | 'uninstalls'
  | 'paidPayments'
  | 'trials'
  | 'campaignVisits'
  | 'campaignInstalls'
  | 'noticeReads';

export interface UsageRevenue {
  currency: string;
  /** One per day, oldest first. */
  amounts: number[];
  total: number;
  prevTotal: number;
}

export interface UsageExpiringUser {
  id: string;
  email: string;
  name: string | null;
  plan: string;
  planExpiresAt: string;
}

export interface ExtUsage {
  /** Oldest first; the last one is today so far. */
  days: string[];
  series: Record<UsageMetric, number[]>;
  totals: Record<UsageMetric, number>;
  /** The window before, same length — for the +/- %. */
  prevTotals: Record<UsageMetric, number>;
  revenue: UsageRevenue[];
  expiring: { in3Days: number; in7Days: number; items: UsageExpiringUser[] };
}
