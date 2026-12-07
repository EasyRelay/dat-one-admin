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
  VpnUsage,
} from '../types/vpn';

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
export async function syncVpnProxiesFromCatProxies(): Promise<VpnSyncResult> {
  const { data } = await api.post<VpnSyncResult>(`${BASE}/proxies/sync/catproxies`, {}, { timeout: 120_000 });
  return data;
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
