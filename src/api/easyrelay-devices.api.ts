import { api } from './client';

interface RelayListPage {
  items: {
    email: string | null;
    lastSeenAt: string | null;
    /** Keeps the last owner while the install is signed out. */
    registry: { extEmail?: string | null } | null;
  }[];
  total: number;
}

const PAGE_LIMIT = 100;

/**
 * Easy DAT email → when its DAT last worked inside EasyRelay. The same rows as
 * Device Stats → Easy DAT → "EasyRelay" in the VPN DAT admin.
 */
export async function easyrelayLastSeenByEmail(): Promise<Map<string, string | null>> {
  const seen = new Map<string, string | null>();
  for (let page = 1; ; page += 1) {
    const { data } = await api.get<RelayListPage>('/loads/relays', {
      params: { host: 'easyrelay', limit: PAGE_LIMIT, page },
    });
    for (const row of data.items) {
      const email = (row.email ?? row.registry?.extEmail)?.toLowerCase();
      if (!email) continue;
      const known = seen.get(email);
      if (!known || (row.lastSeenAt && row.lastSeenAt > known)) seen.set(email, row.lastSeenAt);
    }
    if (page * PAGE_LIMIT >= data.total) return seen;
  }
}
