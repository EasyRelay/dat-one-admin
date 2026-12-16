import { api } from './client';
import type { ExtUsage } from '../types/usage';

export async function getUsage(days = 7): Promise<ExtUsage> {
  const { data } = await api.get<ExtUsage>('/ext-admin/usage', { params: { days } });
  return data;
}
