import { api } from './client';
import type { ServerStatusResponse } from '../types/server-status';

export async function getServerStatus(): Promise<ServerStatusResponse> {
  const { data } = await api.get<ServerStatusResponse>('/server-status');
  return data;
}

export async function forgetServer(name: string): Promise<void> {
  await api.delete(`/server-status/${encodeURIComponent(name)}`);
}
