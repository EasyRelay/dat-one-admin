import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import type { ReactNode } from 'react';

export interface UsageStripItem {
  label: string;
  total: number;
  prevTotal: number;
  format?: (value: number) => string;
  /** More is bad (e.g. uninstalls) — the arrow turns red when it rises. */
  upIsBad?: boolean;
  /** A short line under the number, e.g. today's value. */
  hint?: ReactNode;
  onClick?: () => void;
}

/** Loading → ready, or missing when the backend has no such endpoint yet. */
export type StripState<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'missing' };

interface Props<T> {
  title?: string;
  state: StripState<T>;
  /** Built from the data once it is there. */
  items: (data: T) => UsageStripItem[];
  extra?: ReactNode;
  /** Shown instead of the cards when the endpoint is missing. */
  missingText?: string;
}

function deltaPct(total: number, prev: number): number | null {
  if (prev === 0) return total === 0 ? 0 : null;
  return Math.round(((total - prev) / prev) * 100);
}

function Delta({ total, prev, upIsBad }: { total: number; prev: number; upIsBad?: boolean }) {
  const pct = deltaPct(total, prev);
  if (pct === null) return <span className="v3-delta v3-delta--new">new</span>;
  if (pct === 0) return <span className="v3-delta">0%</span>;
  const up = pct > 0;
  const good = upIsBad ? !up : up;
  return (
    <Tooltip title={`Previous 7 days: ${prev}`}>
      <span className={`v3-delta ${good ? 'v3-delta--good' : 'v3-delta--bad'}`}>
        {up ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {Math.abs(pct)}%
      </span>
    </Tooltip>
  );
}

/** A row of small cards: 7-day total, change vs the 7 days before. */
export function UsageStrip<T>({
  title = 'Last 7 days',
  state,
  items,
  extra,
  missingText = 'backend update needed (GET /ext-admin/usage, nest 1.47.0)',
}: Props<T>) {
  if (state.status === 'missing') {
    return (
      <div className="v3-usage v3-usage--missing">
        {title}: {missingText}
      </div>
    );
  }
  const list = state.status === 'ready' ? items(state.data) : null;
  return (
    <section className="v3-usage">
      <div className="v3-usage-head">
        <span className="v3-section-title">{title}</span>
        {extra}
      </div>
      <div className="v3-usage-grid">
        {list === null
          ? [0, 1, 2, 3].map((i) => <div key={i} className="v3-usage-card v3-skeleton" />)
          : list.map((item) => {
              const fmt = item.format ?? ((v: number) => v.toLocaleString());
              const body = (
                <>
                  <div className="v3-usage-label">{item.label}</div>
                  <div className="v3-usage-row">
                    <span className="v3-usage-value">{fmt(item.total)}</span>
                    <Delta total={item.total} prev={item.prevTotal} upIsBad={item.upIsBad} />
                  </div>
                  {item.hint != null ? <div className="v3-usage-hint">{item.hint}</div> : null}
                </>
              );
              return item.onClick ? (
                <button
                  key={item.label}
                  type="button"
                  className="v3-usage-card v3-usage-card--click"
                  onClick={item.onClick}
                >
                  {body}
                </button>
              ) : (
                <div key={item.label} className="v3-usage-card">
                  {body}
                </div>
              );
            })}
      </div>
    </section>
  );
}
