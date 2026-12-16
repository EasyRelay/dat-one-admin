import { api } from './client';
import type {
  VpnAccessAccount,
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
  VpnUsage, VpnProviderAccount, VpnProviderApiKind, VpnRenewalSettings, VpnRenewalItem, VpnAssignmentRecord } from '../types/vpn';

const BASE = '/ext-admin/vpn';

export async function listVpnAccess(): Promise<VpnAccessAccount[]> {
  const { data } = await api.get<{ items: VpnAccessAccount[] }>(`${BASE}/access`);
  return data.items;
}

export async function grantVpnAccess(email: string): Promise<VpnAccessAccount[]> {
  const { data } = await api.post<{ items: VpnAccessAccount[] }>(`${BASE}/access`, { email });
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

/** rest false = free again at once (a state picked by mistake); default rests 30 days. */
export async function releaseVpnProxy(id: string, rest = true): Promise<VpnProxy> {
  const { data } = await api.post<VpnProxy>(`${BASE}/proxies/${id}/release`, undefined, { params: rest ? undefined : { rest: false } });
  return data;
}

export async function retireVpnProxy(id: string): Promise<VpnProxy> {
  const { data } = await api.post<VpnProxy>(`${BASE}/proxies/${id}/retire`);
  return data;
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
}): Promise<VpnRenewalSettings> {
  const { data } = await api.put<VpnRenewalSettings>(`${BASE}/renewals/settings`, payload);
  return data;
}

export async function listVpnRenewals(): Promise<VpnRenewalItem[]> {
  const { data } = await api.get<{ items: VpnRenewalItem[] }>(`${BASE}/renewals`);
  return data.items;
}

/** Runs the hourly check now: plans ending within 2 days get an alert. Renews nothing. */
export async function checkVpnRenewals(): Promise<{ alerted: number }> {
  const { data } = await api.post<{ alerted: number }>(`${BASE}/renewals/check`, {}, { timeout: 120_000 });
  return data;
}

/** Which IP was with which account, and when (backend v1.47.0). */
export async function getVpnHistory(params: { ip?: string; email?: string }): Promise<VpnAssignmentRecord[]> {
  const { data } = await api.get<{ items: VpnAssignmentRecord[] }>(`${BASE}/history`, { params });
  return data.items;
}
