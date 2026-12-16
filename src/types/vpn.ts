// Easy DAT VPN admin (hidden EasyVPN page) — backend /ext-admin/vpn/*, v1.36.0.

export type VpnProxyStatus = 'available' | 'assigned' | 'cooldown' | 'broken' | 'retired';

export const VPN_PROXY_STATUSES: VpnProxyStatus[] = ['available', 'assigned', 'cooldown', 'broken', 'retired'];

/** all = every site through the VPN except the bypass list; dat = only DAT (+ routed hosts). */
export type VpnRouteMode = 'all' | 'dat';

export interface VpnAccessAccount {
  userId: string;
  mode: VpnRouteMode;
  /** Hosts (with subdomains) that skip this account's VPN. */
  bypassHosts: string[];
  email: string;
  name: string | null;
  plan: string | null;
  assignment: { proxyId: string; state: string | null; city: string | null; exitIp: string | null } | null;
  lastVpnAt: string | null;
  todayUp: number;
  todayDown: number;
}

export interface VpnProxy {
  id: string;
  provider: string;
  host: string;
  port: number;
  username: string;
  exitIp: string | null;
  subnet24: string | null;
  state: string | null;
  city: string | null;
  carrier: string | null;
  status: VpnProxyStatus;
  assignedUserId: string | null;
  assignedEmail: string | null;
  assignedAt: string | null;
  releasedAt: string | null;
  monthlyCost: number | null;
  expiresAt: string | null;
  /** Provider's order id, set by "Pull from CatProxies". */
  providerOrderId: string | null;
  note: string | null;
  createdAt: string;
}

export interface VpnStateSummary {
  state: string | null;
  available: number;
  assigned: number;
  cooldown: number;
  broken: number;
}

export interface VpnSummary {
  configured: boolean;
  /** CATPROXIES_API_KEY is set on the backend. */
  catproxiesConfigured: boolean;
  gateways: string[];
  total: number;
  monthlyCost: number;
  byState: VpnStateSummary[];
}

export interface VpnImportPayload {
  provider: string;
  lines: string;
  state?: string;
  city?: string;
  carrier?: string;
  monthlyCost?: number;
  expiresAt?: string;
}

export interface VpnImportResult {
  created: number;
  duplicates: number;
  errors: { line: number; error: string }[];
}

export interface VpnSyncOrder {
  orderId: string;
  title: string;
  proxyType: string;
  lines: number;
  pending: boolean;
  expiresAt: string | null;
  /** Per IP per 30 days from the plan's renewal price (before VAT). */
  monthlyCostPerIp: number | null;
  error: string | null;
}

/** POST /ext-admin/vpn/proxies/sync/catproxies */
export interface VpnSyncResult {
  provider: string;
  /** Which account was pulled (backend v1.46.0): an account id or 'env'. */
  accountId?: string;
  accountLabel?: string;
  orders: VpnSyncOrder[];
  created: number;
  updated: number;
  unchanged: number;
  needsState: number;
  missing: number;
}

export interface VpnProxyPatch {
  state?: string | null;
  city?: string | null;
  carrier?: string | null;
  exitIp?: string | null;
  status?: 'available' | 'broken';
  monthlyCost?: number | null;
  note?: string | null;
}

export interface VpnUsage {
  days: { date: string; up: number; down: number; conns: number }[];
  byUser: { userId: string; email: string | null; up: number; down: number; conns: number }[];
}

export const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS',
  'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC',
  'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

export type VpnHostFilter = 'new' | 'routed' | 'all';

export interface VpnHost {
  id: string;
  host: string;
  hits: number;
  reporters: number;
  firstSeenAt: string;
  lastSeenAt: string;
  route: boolean;
  reviewed: boolean;
  note: string | null;
}

/** Which CatProxies API a key opens. */
export type VpnProviderApiKind = 'user' | 'reseller';

/** GET /ext-admin/vpn/provider-accounts (backend v1.46.0). */
export interface VpnProviderAccount {
  /** Account id, or 'env' for the server key (CATPROXIES_API_KEY). */
  id: string;
  label: string;
  kind: VpnProviderApiKind;
  /** Last 4 characters of the key. */
  keyHint: string;
  email: string | null;
  lastSyncAt: string | null;
  createdAt: string | null;
  /** The server env key: cannot be removed from the admin. */
  fromEnv: boolean;
}

/** EasyVPN renewals (backend v1.47.0). */
export type VpnRenewAction = 'now' | 'day' | 'skip';
export type VpnRenewalStatus = 'pending' | 'scheduled' | 'renewing' | 'done' | 'partial' | 'failed' | 'cancelled';

export interface VpnRenewalSettings {
  /** null = alerts go to the owner's private chat. */
  managementChat: { chatId: number; title: string | null } | null;
  approvers: { telegramId: number; username: string | null; name: string }[];
  groups: { chatId: number; title: string; botStatus: string | null }[];
  tollBotConfigured: boolean;
  ownerChatConfigured: boolean;
  maxApprovers: number;
}

export interface VpnRenewalItem {
  id: string;
  status: VpnRenewalStatus;
  createdAt: string;
  firstExpiresAt: string;
  renewAt: string | null;
  finishedAt: string | null;
  plans: number;
  ips: number;
  totalCost: number;
  renewed: number;
  request: { action: VpnRenewAction; byName: string; at: string } | null;
  decisions: { action: VpnRenewAction; approved: boolean; requestedBy: string; decidedBy: string; at: string }[];
  pendingSends: number;
}

/** GET /ext-admin/vpn/history (backend v1.47.0). */
export interface VpnAssignmentRecord {
  exitIp: string;
  email: string;
  userId: string;
  source: 'switch-on' | 'state-pick' | 'admin';
  assignedAt: string;
  /** null = still with the account. */
  endedAt: string | null;
  endReason: 'released' | 'retired' | null;
  providerOrderId: string | null;
}
