import type { ExtCampaign } from '../../types/campaign';

/** Installs per 100 visitors, or null when nobody has come yet. */
export function installRate(row: Pick<ExtCampaign, 'installCount' | 'uniqueClickCount'>): number | null {
  return row.uniqueClickCount > 0 ? ((row.installCount ?? 0) / row.uniqueClickCount) * 100 : null;
}

export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${rate < 10 ? Number(rate.toFixed(1)) : Math.round(rate)}%`;
}

/** "Chrome Web Store" for the usual address, the host for anything else. */
export function destinationLabel(url: string): string {
  try {
    const { hostname } = new URL(url);
    return hostname === 'chromewebstore.google.com' ? 'Chrome Web Store' : hostname;
  } catch {
    return url;
  }
}
