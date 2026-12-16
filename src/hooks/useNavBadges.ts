import { useCallback, useState } from 'react';
import { listPayments } from '../api/payments.api';
import { getServerStatus } from '../api/server-status.api';
import { listTollBrowsers } from '../api/toll-browsers.api';
import { useVisiblePoll } from './useVisiblePoll';

const NAV_BADGES_POLL_MS = 60_000;

export interface NavBadges {
  pendingPayments: number;
  /** TollGuru browsers signed out or about to be. */
  tollProblems: number;
  serversDown: number;
}

const EMPTY: NavBadges = { pendingPayments: 0, tollProblems: 0, serversDown: 0 };

/** Small counts next to menu items (v3). Each source fails quietly on its own. */
export function useNavBadges(): NavBadges {
  const [badges, setBadges] = useState<NavBadges>(EMPTY);

  const load = useCallback(async () => {
    const [payments, tolls, servers] = await Promise.allSettled([
      listPayments({ status: 'pending', limit: 1 }),
      listTollBrowsers(),
      getServerStatus(),
    ]);
    setBadges({
      pendingPayments: payments.status === 'fulfilled' ? payments.value.total : 0,
      tollProblems:
        tolls.status === 'fulfilled'
          ? tolls.value.items.filter(
              (b) => b.status === 'signed_out' || b.status === 'session_expiring',
            ).length
          : 0,
      serversDown:
        servers.status === 'fulfilled'
          ? servers.value.items.filter((s) => !s.online).length
          : 0,
    });
  }, []);

  useVisiblePoll(load, NAV_BADGES_POLL_MS);
  return badges;
}
