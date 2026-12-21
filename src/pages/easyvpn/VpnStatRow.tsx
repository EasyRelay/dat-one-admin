import type { ReactNode } from 'react';

export interface VpnStatItem {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  danger?: boolean;
}

/** Dense inline metrics — replaces bulky Statistic cards. */
export function VpnStatRow({ items }: { items: VpnStatItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="vpn-stat-row">
      {items.map((item) => (
        <div key={item.label} className={`vpn-stat${item.danger ? ' vpn-stat--danger' : ''}`}>
          <span className="vpn-stat-label">{item.label}</span>
          <span className="vpn-stat-value">{item.value}</span>
          {item.hint != null ? <span className="vpn-stat-hint">{item.hint}</span> : null}
        </div>
      ))}
    </div>
  );
}
