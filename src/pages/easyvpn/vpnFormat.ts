import type { VpnProduct, VpnSubscriptionStatus } from '../../types/vpn';
export function formatBytes(n: number): string {
  if (!n) return '0';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function ago(iso: string | null): string {
  if (!iso) return '—';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 90) return 'just now';
  const m = Math.round(s / 60);
  if (m < 90) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** Whole days from now until `iso` (0 or less = already passed). */
export function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

/** Product names as the admin shows them. */
export const PRODUCT_LABEL: Record<VpnProduct, string> = { pro: 'Easy DAT Pro', logistvpn: 'LogistVPN' };

/** Product tag colours. */
export const PRODUCT_COLOR: Record<VpnProduct, string> = { pro: 'purple', logistvpn: 'geekblue' };

/** Office (subscription) status as the admin shows it. */
export const OFFICE_STATUS: Record<VpnSubscriptionStatus, { color: string; label: string }> = {
  trialing: { color: 'blue', label: 'free month' },
  active: { color: 'green', label: 'active' },
  grace: { color: 'gold', label: 'payment due' },
  suspended: { color: 'red', label: 'stopped' },
  ended: { color: 'default', label: 'ended' },
};

/** "Jan 17" (empty dash when unknown). */
export const shortDay = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';

/**
 * "Jan 18, 14:05" in this computer's time (owner 2026-12-18: a day alone is
 * not enough); the year is added when it is not this year.
 */
export function dateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${date}, ${time}`;
}

/** "in 5 d 3 h" / "2 h ago": how far that moment is from now. */
export function fromNow(iso: string | null): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(ms);
  const d = Math.floor(abs / 86_400_000);
  const h = Math.floor((abs % 86_400_000) / 3_600_000);
  const m = Math.floor((abs % 3_600_000) / 60_000);
  const span = d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
  return ms >= 0 ? `in ${span}` : `${span} ago`;
}
