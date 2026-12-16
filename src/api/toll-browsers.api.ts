import { api } from './client';
import type { TollBrowsers, TollStats } from '../types/toll-browser';

export async function listTollBrowsers(): Promise<TollBrowsers> {
  const { data } = await api.get<TollBrowsers>('/ext-admin/toll-browsers');
  return data;
}

export async function getTollStats(days = 7): Promise<TollStats> {
  const { data } = await api.get<TollStats>('/ext-admin/toll-browsers/usage', { params: { days } });
  return data;
}
