import { api } from './client';
import type {
  VpnAccessAccount,
  VpnAutoRenew,
  VpnGiveBackOptions,
  VpnHost,
  VpnHostFilter,
  VpnImportPayload,
  VpnImportResult,
  VpnProxy,
  VpnProxyPatch,
  VpnProxyStatus,
  VpnRouteMode,
  VpnSummary,
  VpnSyncResult,
  VpnUsage, VpnActiveDevice, VpnProviderAccount, VpnProviderApiKind, VpnRenewalSettings, VpnRenewalItem, VpnAssignmentRecord,
  VpnSubscriptionAdmin, VpnSubscriptionStatus, VpnProduct, VpnPrice, VpnBuyOptions, VpnBuySettings, VpnPurchase, VpnPromoCode, VpnOverview } from '../types/vpn';

const BASE = '/ext-admin/vpn';

export async function listVpnAccess(): Promise<VpnAccessAccount[]> {
  const { data } = await api.get<{ items: VpnAccessAccount[] }>(`${BASE}/access`);
  return data.items;
}

export async function grantVpnAccess(email: string): Promise<VpnAccessAccount[]> {
  const { data } = await api.post<{ items: VpnAccessAccount[] }>(`${BASE}/access`, { email });
  return data.items;
}

/** Only takes the block off (backend 1.74.0): a guest has no email to grant by. */
export async function unblockVpnAccess(userId: string): Promise<VpnAccessAccount[]> {
  const { data } = await api.post<{ items: VpnAccessAccount[] }>(`${BASE}/access/${userId}/unblock`);
  return data.items;
}

/** One account's route mode and/or bypass list (full replacement). */
export async function updateVpnAccess(
  userId: string,
  patch: { mode?: VpnRouteMode; bypassHosts?: string[] },
): Promise<VpnAccessAccount[]> {
  const { data } = await api.patch<{ items: VpnAccessAccount[] }>(`${BASE}/access/${userId}`, patch);
  return data.items;
}

export async function revokeVpnAccess(userId: string): Promise<VpnAccessAccount[]> {
  const { data } = await api.delete<{ items: VpnAccessAccount[] }>(`${BASE}/access/${userId}`);
  return data.items;
}

export async function getVpnSummary(): Promise<VpnSummary> {
  const { data } = await api.get<VpnSummary>(`${BASE}/summary`);
  return data;
}

export async function listVpnProxies(params: {
  status?: VpnProxyStatus;
  state?: string;
  search?: string;
  skip?: number;
  limit?: number;
}): Promise<{ items: VpnProxy[]; total: number }> {
  const { data } = await api.get<{ items: VpnProxy[]; total: number }>(`${BASE}/proxies`, { params });
  return data;
}

export async function importVpnProxies(payload: VpnImportPayload): Promise<VpnImportResult> {
  const { data } = await api.post<VpnImportResult>(`${BASE}/proxies/import`, payload);
  return data;
}

/** Pull the ISP IPs bought at CatProxies into the pool (read-only at CatProxies). */
export async function syncVpnProxiesFromCatProxies(accountId?: string): Promise<VpnSyncResult> {
  const { data } = await api.post<VpnSyncResult>(`${BASE}/proxies/sync/catproxies`, {}, {
    timeout: 120_000,
    params: accountId ? { accountId } : undefined,
  });
  return data;
}

/** CatProxies accounts IPs can be pulled from (backend v1.46.0; keys are never returned). */
export async function listVpnProviderAccounts(): Promise<VpnProviderAccount[]> {
  const { data } = await api.get<{ items: VpnProviderAccount[] }>(`${BASE}/provider-accounts`);
  return data.items;
}

/** Adds an account; the backend checks the key with CatProxies first. */
export async function addVpnProviderAccount(payload: {
  label: string;
  kind: VpnProviderApiKind;
  apiKey: string;
}): Promise<VpnProviderAccount[]> {
  const { data } = await api.post<{ items: VpnProviderAccount[] }>(`${BASE}/provider-accounts`, payload);
  return data.items;
}

export async function removeVpnProviderAccount(id: string): Promise<VpnProviderAccount[]> {
  const { data } = await api.delete<{ items: VpnProviderAccount[] }>(`${BASE}/provider-accounts/${encodeURIComponent(id)}`);
  return data.items;
}

export async function updateVpnProxy(id: string, patch: VpnProxyPatch): Promise<VpnProxy> {
  const { data } = await api.patch<VpnProxy>(`${BASE}/proxies/${id}`, patch);
  return data;
}

export async function assignVpnProxy(id: string, email: string): Promise<VpnProxy> {
  const { data } = await api.post<VpnProxy>(`${BASE}/proxies/${id}/assign`, { email });
  return data;
}

/** How many offices may share one subnet (backend 1.74.0); raising it gives waiting offices their IPs at once. */
export async function saveVpnSubnetLimit(subnetMaxOffices: number): Promise<void> {
  await api.put(`${BASE}/pool/settings`, { subnetMaxOffices });
}

export async function getVpnGiveBack(proxyId: string): Promise<VpnGiveBackOptions> {
  const { data } = await api.get<VpnGiveBackOptions>(`${BASE}/proxies/${proxyId}/give-back`);
  return data;
}

/** `days` counts only for an office that ended: how long it works before it has to pay. */
export async function giveVpnProxyBack(proxyId: string, subscriptionId: string, days?: number): Promise<void> {
  await api.post(`${BASE}/proxies/${proxyId}/give-back`, { subscriptionId, days });
}

/** rest false = free again at once (a state picked by mistake); default rests 7 days (30 before backend 1.74.0). */
export async function releaseVpnProxy(id: string, rest = true): Promise<VpnProxy> {
  const { data } = await api.post<VpnProxy>(`${BASE}/proxies/${id}/release`, undefined, { params: rest ? undefined : { rest: false } });
  return data;
}

/** From hold to the pool; offices waiting for an IP get it at once (backend 1.73.0). */
export async function moveVpnProxyToPool(id: string): Promise<void> {
  await api.post(`${BASE}/proxies/to-pool`, { ids: [id] });
}

export async function retireVpnProxy(id: string): Promise<VpnProxy> {
  const { data } = await api.post<VpnProxy>(`${BASE}/proxies/${id}/retire`);
  return data;
}

/** Connected now: every account whose VPN is on, with its device (backend 1.63.0). */
export async function listVpnActiveDevices(): Promise<VpnActiveDevice[]> {
  const { data } = await api.get<{ items: VpnActiveDevice[] }>(`${BASE}/active-devices`);
  return data.items;
}

/** Disconnect: frees the account's VPN and turns it off on that device; returns the list again. */
export async function disconnectVpnDevice(userId: string): Promise<VpnActiveDevice[]> {
  const { data } = await api.delete<{ items: VpnActiveDevice[] }>(`${BASE}/active-devices/${userId}`);
  return data.items;
}

export async function getVpnUsage(days: number): Promise<VpnUsage> {
  const { data } = await api.get<VpnUsage>(`${BASE}/usage`, { params: { days } });
  return data;
}

export async function listVpnHosts(filter: VpnHostFilter): Promise<VpnHost[]> {
  const { data } = await api.get<{ items: VpnHost[] }>(`${BASE}/hosts`, { params: { filter } });
  return data.items;
}

export async function updateVpnHost(id: string, patch: { route?: boolean; reviewed?: boolean; note?: string | null }): Promise<VpnHost> {
  const { data } = await api.patch<VpnHost>(`${BASE}/hosts/${id}`, patch);
  return data;
}

export async function deleteVpnHost(id: string): Promise<void> {
  await api.delete(`${BASE}/hosts/${id}`);
}

/** Where renewal alerts go and who approves them (backend v1.47.0). */
export async function getVpnRenewalSettings(): Promise<VpnRenewalSettings> {
  const { data } = await api.get<VpnRenewalSettings>(`${BASE}/renewals/settings`);
  return data;
}

export async function saveVpnRenewalSettings(payload: {
  managementChatId: number | null;
  approvers: string[];
  /** Backend 1.74.0; left out = stays as it is. */
  autoRenew?: VpnAutoRenew;
}): Promise<VpnRenewalSettings> {
  const { data } = await api.put<VpnRenewalSettings>(`${BASE}/renewals/settings`, payload);
  return data;
}

export async function listVpnRenewals(): Promise<VpnRenewalItem[]> {
  const { data } = await api.get<{ items: VpnRenewalItem[] }>(`${BASE}/renewals`);
  return data.items;
}

/** Runs the hourly check now: alerts for plans ending soon, and renewals whose time has come. */
export async function checkVpnRenewals(): Promise<{ alerted: number }> {
  const { data } = await api.post<{ alerted: number }>(`${BASE}/renewals/check`, {}, { timeout: 120_000 });
  return data;
}

/** Which IP was with which account, and when (backend v1.47.0). */
export async function getVpnHistory(params: { ip?: string; email?: string }): Promise<VpnAssignmentRecord[]> {
  const { data } = await api.get<{ items: VpnAssignmentRecord[] }>(`${BASE}/history`, { params });
  return data.items;
}

// ---------- subscriptions / offices ----------

export async function listVpnSubscriptions(
  params: { status?: VpnSubscriptionStatus; email?: string; product?: VpnProduct } = {},
): Promise<VpnSubscriptionAdmin[]> {
  const { data } = await api.get<{ items: VpnSubscriptionAdmin[] }>(`${BASE}/subscriptions`, { params });
  return data.items;
}

/** A free (comp) office; `days` omitted = no end. */
export async function createVpnComp(payload: { email: string; product: VpnProduct; seats: number; label?: string; days?: number }): Promise<VpnSubscriptionAdmin> {
  const { data } = await api.post<VpnSubscriptionAdmin>(`${BASE}/subscriptions`, payload);
  return data;
}

/** `refund`: the last payment goes back first; if Stripe refuses, the office does not end. */
export async function endVpnSubscription(id: string, rest = true, refund = false): Promise<VpnSubscriptionAdmin> {
  const { data } = await api.delete<VpnSubscriptionAdmin>(`${BASE}/subscriptions/${id}`, {
    params: refund ? { rest, refund } : { rest },
  });
  return data;
}

// ---------- prices ----------

export async function listVpnPrices(): Promise<{ items: VpnPrice[]; billing: boolean }> {
  const { data } = await api.get<{ items: VpnPrice[]; billing: boolean }>(`${BASE}/prices`);
  return data;
}

export async function setVpnPrice(payload: { product: VpnProduct; seats: number; amount: number }): Promise<{ items: VpnPrice[]; billing: boolean }> {
  const { data } = await api.put<{ items: VpnPrice[]; billing: boolean }>(`${BASE}/prices`, payload);
  return data;
}

// ---------- IP buying ----------

export async function getVpnBuyOptions(accountId?: string): Promise<VpnBuyOptions> {
  const { data } = await api.get<VpnBuyOptions>(`${BASE}/buy/options`, { params: accountId ? { accountId } : {} });
  return data;
}

/** SPENDS the CatProxies balance. */
export async function buyVpnIps(payload: { providerAccountId: string; packageId: string; quantity: number }): Promise<VpnPurchase> {
  const { data } = await api.post<VpnPurchase>(`${BASE}/buy`, payload);
  return data;
}

export async function listVpnPurchases(): Promise<VpnPurchase[]> {
  const { data } = await api.get<{ items: VpnPurchase[] }>(`${BASE}/buy`);
  return data.items;
}

export async function saveVpnBuySettings(payload: Omit<VpnBuySettings, 'packageTitle' | 'updatedBy'>): Promise<VpnBuySettings> {
  const { data } = await api.put<VpnBuySettings>(`${BASE}/buy/settings`, payload);
  return data;
}

// ---------- VPN promo codes (backend 1.51.0) ----------

export async function listVpnPromoCodes(product?: VpnProduct): Promise<{ items: VpnPromoCode[]; billing: boolean }> {
  const { data } = await api.get<{ items: VpnPromoCode[]; billing: boolean }>(`${BASE}/promo-codes`, {
    params: product ? { product } : {},
  });
  return data;
}

/** One-time discount on the first payment, for one product only. */
export async function createVpnPromoCode(payload: {
  code: string;
  product: VpnProduct;
  percentOff?: number;
  amountOff?: number;
  maxRedemptions?: number;
  expiresAt?: string;
  note?: string;
}): Promise<VpnPromoCode> {
  const { data } = await api.post<VpnPromoCode>(`${BASE}/promo-codes`, payload);
  return data;
}

export async function deactivateVpnPromoCode(id: string): Promise<VpnPromoCode> {
  const { data } = await api.delete<VpnPromoCode>(`${BASE}/promo-codes/${id}`);
  return data;
}

/** The VPN at a glance (backend 1.57.0). */
export async function getVpnOverview(): Promise<VpnOverview> {
  const { data } = await api.get<VpnOverview>(`${BASE}/overview`);
  return data;
}
