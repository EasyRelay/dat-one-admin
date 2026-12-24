// Easy DAT VPN admin (hidden EasyVPN page) — backend /ext-admin/vpn/*, v1.36.0.

/** hold (backend 1.73.0): bought and kept aside until an admin moves it to the pool. */
export type VpnProxyStatus = 'hold' | 'available' | 'assigned' | 'cooldown' | 'broken' | 'retired';

export const VPN_PROXY_STATUSES: VpnProxyStatus[] = ['hold', 'available', 'assigned', 'cooldown', 'broken', 'retired'];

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
  /** Backend 1.74.0+: joined an office by token, never signed in. */
  guest?: boolean;
  /** Backend 1.56.0+ (absent before): blocked by an admin, products used, every running office. */
  blocked?: boolean;
  products?: VpnProduct[];
  offices?: VpnAccountOffice[];
}

/** An office admin (backend 1.67.0) invites and removes people; the owner pays. */
export type VpnMemberRole = 'owner' | 'admin' | 'member';

/** One running office of an account (owner or member), backend 1.56.0. */
export interface VpnAccountOffice {
  subscriptionId: string;
  label: string | null;
  product: VpnProduct;
  role: VpnMemberRole;
  ownerEmail: string;
  status: VpnSubscriptionStatus;
  source: VpnSubscriptionSource;
  /** How many may be online at once (backend 1.67.0); members are not limited. */
  seats: number;
  membersCount: number;
  exitIp: string | null;
  ipPending: boolean;
  periodEnd: string | null;
  hasCard: boolean;
  cancelAtPeriodEnd: boolean;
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
  /** A resting IP is free again then (backend 1.74.0; absent before). */
  restsUntil?: string | null;
  monthlyCost: number | null;
  expiresAt: string | null;
  /** Provider's order id, set by "Pull from CatProxies". */
  providerOrderId: string | null;
  note: string | null;
  createdAt: string;
}

export interface VpnStateSummary {
  state: string | null;
  /** Absent before backend 1.73.0. */
  hold?: number;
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
  /** Backend 1.74.0+: IPs a new office can get now, and free ones the subnet limit keeps back. */
  free?: number;
  freeBlocked?: number;
  subnetMaxOffices?: number;
}

/** GET /ext-admin/vpn/proxies/:id/give-back (backend 1.74.0): who may get this IP back. */
export interface VpnGiveBackOptions {
  takenAt: string | null;
  offices: {
    subscriptionId: string;
    label: string | null;
    ownerEmail: string | null;
    status: VpnSubscriptionStatus;
    /** The IP it has now: it would be swapped. */
    exitIp: string | null;
    /** This office had the IP last; the others belong to the same owner. */
    last: boolean;
  }[];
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

/** GET /ext-admin/vpn/active-devices (backend 1.63.0): an account whose VPN is on now. */
export interface VpnActiveDevice {
  userId: string;
  email: string | null;
  /** First 8 characters of the install id. */
  installId: string;
  /** The app that switched it on; null = before backend 1.63.0. */
  product: VpnProduct | null;
  ip: string | null;
  userAgent: string | null;
  since: string | null;
  lastSeenAt: string | null;
  subscriptionId: string | null;
  officeLabel: string | null;
  officeProduct: VpnProduct | null;
  exitIp: string | null;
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

/** Which IPs renew by themselves 1 day before the end (backend 1.74.0). */
export type VpnAutoRenew = 'off' | 'in-use' | 'all';

export interface VpnRenewalSettings {
  /** Absent before backend 1.74.0: nothing renews by itself there. */
  autoRenew?: VpnAutoRenew;
  /** null = alerts go to the owner's private chat. */
  managementChat: { chatId: number; title: string | null; /** v1.72.0: the bot is in it. */ botIn?: boolean } | null;
  /** `started` (v1.72.0): pressed Start in the bot; false = gets no requests. */
  approvers: { telegramId: number; username: string | null; name: string; started?: boolean }[];
  groups: { chatId: number; title: string; botStatus: string | null }[];
  /** Some bot with buttons has a token on the server. */
  tollBotConfigured: boolean;
  /** v1.72.0: true = the LogistVPN bot (LOGISTVPN_BOT_TOKEN), false = @easydat_bot. */
  ownBot?: boolean;
  /** v1.72.0: handle without the @; null = not known yet. */
  botUsername?: string | null;
  ownerChatConfigured: boolean;
  maxApprovers: number;
}

export interface VpnRenewalItem {
  id: string;
  status: VpnRenewalStatus;
  /** Backend 1.74.0+: renews by itself; `failing` = it did not work yet, tried again every hour. */
  auto?: boolean;
  failing?: boolean;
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

// ---------- subscriptions / offices, prices, IP buying (backend 1.48–1.50) ----------

export type VpnProduct = 'pro' | 'logistvpn';
export type VpnSubscriptionStatus = 'trialing' | 'active' | 'grace' | 'suspended' | 'ended';
export type VpnSubscriptionSource = 'trial' | 'paid' | 'comp';

export interface VpnSubscriptionAdmin {
  id: string;
  ownerEmail: string;
  product: VpnProduct;
  seats: number;
  label: string | null;
  status: VpnSubscriptionStatus;
  source: VpnSubscriptionSource;
  periodEnd: string | null;
  exitIp: string | null;
  /** Backend 1.56.0+: running without an IP yet, a card on file, ends without renewal. */
  ipPending?: boolean;
  hasCard?: boolean;
  cancelAtPeriodEnd?: boolean;
  /** The newest payment that took money (backend 1.74.0; absent before). */
  lastPayment?: { amount: number; paidAt: string; refundedAt: string | null; refundedAmount: number | null } | null;
  members: {
    /** Backend 1.74.0+. */
    blocked?: boolean;
    email: string;
    role: VpnMemberRole;
    joinedAt: string;
    /** Online on this office now (backend 1.67.0+). */
    vpnOn?: boolean;
  }[];
  activeInvites: number;
  grantedBy: string | null;
  createdAt: string;
}

export interface VpnPrice {
  product: VpnProduct;
  seats: number;
  amount: number;
  enabled: boolean;
  stripePriceId: string | null;
  setBy: string | null;
  updatedAt: string | null;
}

export interface VpnBuyAccount {
  id: string;
  label: string;
  balance: number | null;
}

export interface VpnStorePackage {
  packageId: string;
  title: string;
  pricePerIp: number;
  days: number | null;
  minQty: number;
  maxQty: number | null;
}

export interface VpnBuySettings {
  autoEnabled: boolean;
  minFree: number;
  buyCount: number;
  providerAccountId: string | null;
  packageId: string | null;
  packageTitle: string | null;
  updatedBy: string | null;
}

export interface VpnBuyOptions {
  accounts: VpnBuyAccount[];
  accountId: string | null;
  packages: VpnStorePackage[];
  free: number;
  waiting: number;
  settings: VpnBuySettings;
}

export type VpnPurchaseStatus =
  | 'awaiting_approval'
  | 'rejected'
  | 'buying'
  | 'delivering'
  | 'done'
  | 'partly'
  | 'failed';

export interface VpnPurchase {
  id: string;
  source: 'admin' | 'telegram' | 'auto';
  status: VpnPurchaseStatus;
  providerAccountId: string;
  packageTitle: string | null;
  pricePerIp: number | null;
  quantity: number;
  /** Where its IPs went; absent before backend 1.73.0. */
  destination?: 'hold' | 'pool';
  orders: { orderId: string | null; state: 'pending' | 'ordered' | 'delivered' | 'failed'; error: string | null }[];
  requestedBy: string | null;
  decidedBy: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface VpnPromoCode {
  id: string;
  code: string;
  product: VpnProduct;
  percentOff: number | null;
  amountOff: number | null;
  maxRedemptions: number | null;
  timesRedeemed: number | null;
  /** Accounts that bought a VPN office with it, offices, USD paid (backend 1.51.0). */
  buyers: number;
  offices: number;
  paid: number;
  buyerEmails: string[];
  expiresAt: string | null;
  note: string | null;
  active: boolean;
  createdBy: string | null;
  createdAt: string;
}

/** Admin VPN Overview (backend 1.57.0 `GET /ext-admin/vpn/overview`). */
export type VpnAlertLevel = 'bad' | 'warn' | 'info';
export type VpnAdminSection = 'access' | 'offices' | 'ips' | 'buy' | 'renewals' | 'prices' | 'traffic';
export interface VpnOverview {
  generatedAt: string;
  offices: {
    running: number;
    trialing: number;
    paying: number;
    comp: number;
    unpaid: number;
    waitingForIp: number;
    longestWaitHours: number | null;
    cancelling: number;
    logistvpn: number;
    pro: number;
    /** Members of all running offices. */
    seatsUsed: number;
    /** Online now / may be online at once (backend 1.67.0+). */
    onlineNow?: number;
    seatsTotal: number;
  };
  ips: { total: number; assigned: number; available: number; cooldown: number; broken: number; endingSoon: number; monthlyCost: number };
  money: { monthlyRevenue: number; last7Days: number; last30Days: number; payments7Days: number };
  people: { accounts: number; usedToday: number };
  days: { date: string; newOffices: number; endedOffices: number; revenue: number }[];
  alerts: { level: VpnAlertLevel; code: string; title: string; detail: string; section: VpnAdminSection }[];
  recent: {
    at: string;
    kind: 'office_started' | 'office_ended' | 'payment' | 'ip_given' | 'ip_released' | 'ip_purchase';
    text: string;
    email: string | null;
    product: VpnProduct | null;
    section: VpnAdminSection;
  }[];
  setup: { stripeMain: boolean; stripeLogistvpn: 'shared' | 'test' | 'live'; gateways: number; catproxies: boolean };
}
