import { useCallback, useState } from 'react';
import { getUsage } from '../api/usage.api';
import type { ExtUsage } from '../types/usage';
import { useVisiblePoll } from './useVisiblePoll';

/** The numbers move slowly; every page asks again at most this often. */
const USAGE_POLL_MS = 120_000;

export type UsageState =
  | { status: 'loading' }
  | { status: 'ready'; data: ExtUsage }
  /** The backend has no /ext-admin/usage yet (nest before 1.47.0) or it failed. */
  | { status: 'missing' };

/**
 * The 7-day strip numbers (GET /ext-admin/usage). Never shows an error toast:
 * a page must keep working when the backend is older than the admin.
 */
export function useUsage(days = 7): UsageState {
  const [state, setState] = useState<UsageState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      setState({ status: 'ready', data: await getUsage(days) });
    } catch {
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'missing' }));
    }
  }, [days]);

  useVisiblePoll(load, USAGE_POLL_MS);
  return state;
}
