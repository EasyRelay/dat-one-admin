import { Segmented, Table, Tooltip as AntTooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCallback, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getTollStats } from '../../api/toll-browsers.api';
import { UsageStrip, type StripState } from '../../components/v3/UsageStrip';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { V3_CHART_COLORS } from '../../theme/adminThemeV3';
import type { TollAudience, TollStats, TollStatsBrowser } from '../../types/toll-browser';

const POLL_MS = 60_000;

const AUDIENCE_LABELS: Record<TollAudience, string> = {
  extension: 'Easy DAT extension',
  telegram: 'Telegram bot',
  miniApp: 'Telegram Mini App',
  site: 'Our site (no extension)',
};

const AUDIENCE_ORDER: TollAudience[] = ['extension', 'telegram', 'miniApp', 'site'];

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** "name:Office PC 1" → "Office PC 1". */
function browserLabel(key: string): string {
  const cut = key.indexOf(':');
  return cut < 0 ? key : key.slice(cut + 1);
}

function pct(part: number, whole: number): string {
  return whole ? `${Math.round((part / whole) * 100)}%` : '—';
}

function errorRateClass(errors: number, total: number): string {
  if (!total) return 'v3-err-rate';
  const rate = errors / total;
  if (rate >= 0.1) return 'v3-err-rate v3-err-rate--bad';
  if (rate >= 0.03) return 'v3-err-rate v3-err-rate--warn';
  return 'v3-err-rate v3-err-rate--ok';
}

function MiniSpark({ values, color }: { values: number[]; color: string }) {
  const data = values.map((value, index) => ({ index, value }));
  return (
    <div className="v3-mini-spark">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <Area type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.15} strokeWidth={1.5} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * v3 Toll fetchers page: today and the last 7 days of the toll calculator
 * (GET /ext-admin/toll-browsers/usage, Asia/Tashkent days like the browsers'
 * own "today" counts). The numbers start on the day the backend that records
 * them (nest 1.47.0) is deployed.
 */
export function TollUsageV3() {
  const [state, setState] = useState<StripState<TollStats>>({ status: 'loading' });
  const [range, setRange] = useState<'today' | 'week'>('week');

  const load = useCallback(async () => {
    try {
      setState({ status: 'ready', data: await getTollStats(7) });
    } catch {
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'missing' }));
    }
  }, []);
  useVisiblePoll(load, POLL_MS);

  const data = state.status === 'ready' ? state.data : null;
  const last = data ? data.days.length - 1 : -1;

  const dayChart = useMemo(
    () =>
      data
        ? data.days.map((day, i) => ({
            label: dayjs(day).format('ddd D'),
            cached: data.series.cached[i],
            fetched: data.series.fetched[i],
            failed: data.series.failed[i],
          }))
        : [],
    [data],
  );

  const audienceRows = useMemo(
    () =>
      data
        ? AUDIENCE_ORDER.map((aud) => {
            const series = data.byAudience[aud] ?? [];
            return { aud, today: series[last] ?? 0, week: sum(series) };
          })
        : [],
    [data, last],
  );

  const columns: ColumnsType<TollStatsBrowser> = [
    {
      title: 'Fetcher',
      render: (_, row) => <b style={{ whiteSpace: 'nowrap' }}>{browserLabel(row.key)}</b>,
    },
    {
      title: 'Today',
      width: 130,
      render: (_, row) => (
        <span>
          {row.ok[last] ?? 0} ok
          {(row.errors[last] ?? 0) > 0 ? <span className="v3-err-rate v3-err-rate--bad"> · {row.errors[last]} err</span> : null}
        </span>
      ),
    },
    {
      title: '7 days',
      width: 150,
      sorter: (a, b) => a.okTotal - b.okTotal,
      defaultSortOrder: 'descend',
      render: (_, row) => (
        <span>
          {row.okTotal} ok
          {row.errorTotal > 0 ? <span className="v3-err-rate v3-err-rate--bad"> · {row.errorTotal} err</span> : null}
        </span>
      ),
    },
    {
      title: 'Error rate',
      width: 110,
      render: (_, row) => (
        <AntTooltip title="Errors ÷ all replies over 7 days">
          <span className={errorRateClass(row.errorTotal, row.okTotal + row.errorTotal)}>
            {pct(row.errorTotal, row.okTotal + row.errorTotal)}
          </span>
        </AntTooltip>
      ),
    },
    {
      title: 'Share of work',
      width: 120,
      render: (_, row) => {
        const all = data ? sum(data.browsers.map((b) => b.okTotal)) : 0;
        return pct(row.okTotal, all);
      },
    },
    {
      title: 'Per day',
      width: 140,
      render: (_, row) => <MiniSpark values={row.ok} color={V3_CHART_COLORS[0]} />,
    },
  ];

  return (
    <>
      <UsageStrip
        title={range === 'today' ? 'Toll calculator — today' : 'Toll calculator — last 7 days'}
        state={state}
        missingText="backend update needed (GET /ext-admin/toll-browsers/usage, nest 1.47.0)"
        extra={
          <Segmented
            size="small"
            value={range}
            onChange={(v) => setRange(v === 'today' ? 'today' : 'week')}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'week', label: '7 days' },
            ]}
          />
        }
        items={(d) => {
          const today = (f: keyof TollStats['series']) => d.series[f][d.days.length - 1] ?? 0;
          const shown = (f: keyof TollStats['series']) => (range === 'today' ? today(f) : d.totals[f]);
          const other = (f: keyof TollStats['series']) =>
            range === 'today' ? `${d.totals[f]} in 7 days` : `${today(f)} today`;
          // Today is compared with yesterday; the week with the week before.
          const prev = (f: keyof TollStats['series']) =>
            range === 'today' ? (d.series[f][d.days.length - 2] ?? 0) : d.prevTotals[f];
          return [
            { label: 'Calculations answered', series: d.series.answered, total: shown('answered'), prevTotal: prev('answered'), hint: other('answered') },
            {
              label: 'From cache (free)',
              series: d.series.cached,
              total: shown('cached'),
              prevTotal: prev('cached'),
              color: V3_CHART_COLORS[1],
              hint: `${pct(shown('cached'), shown('answered'))} of answers`,
            },
            {
              label: 'Sent to TollGuru',
              series: d.series.fetched,
              total: shown('fetched'),
              prevTotal: prev('fetched'),
              color: V3_CHART_COLORS[3],
              hint: other('fetched'),
            },
            {
              label: 'Failed (not charged)',
              series: d.series.failed,
              total: shown('failed'),
              prevTotal: prev('failed'),
              color: V3_CHART_COLORS[5],
              upIsBad: true,
              hint: other('failed'),
            },
          ];
        }}
      />

      {data ? (
        <>
          <div className="v3-grid-2">
            <div className="v3-card">
              <div className="v3-card-head">
                <h3>Calculations per day</h3>
                <span className="v3-card-sub">{data.timeZone} days</span>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={dayChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={40} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="cached" name="From cache" stackId="a" fill={V3_CHART_COLORS[1]} />
                  <Bar dataKey="fetched" name="Sent to TollGuru" stackId="a" fill={V3_CHART_COLORS[3]} />
                  <Bar dataKey="failed" name="Failed" stackId="a" fill={V3_CHART_COLORS[5]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="v3-card">
              <div className="v3-card-head">
                <h3>Who asked</h3>
                <span className="v3-card-sub">today · 7 days</span>
              </div>
              <div className="v3-bars">
                {audienceRows.map((row, i) => {
                  const max = Math.max(1, ...audienceRows.map((r) => r.week));
                  return (
                    <div key={row.aud} className="v3-bar-row" style={{ gridTemplateColumns: '150px 1fr 80px' }}>
                      <span className="v3-bar-name">{AUDIENCE_LABELS[row.aud]}</span>
                      <div className="v3-bar-track">
                        <div
                          className="v3-bar-fill"
                          style={{ width: `${(row.week / max) * 100}%`, background: V3_CHART_COLORS[i] }}
                        />
                      </div>
                      <span className="v3-bar-count">
                        {row.today} · {row.week}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="v3-card" style={{ marginBottom: 16 }}>
            <div className="v3-card-head">
              <h3>Fetchers — today and this week</h3>
              <span className="v3-card-sub">Kept across restarts (the live list below resets when the server restarts)</span>
            </div>
            <Table<TollStatsBrowser>
              className="v3-browser-table"
              rowKey="key"
              size="small"
              pagination={false}
              dataSource={data.browsers}
              columns={columns}
              locale={{ emptyText: 'No fetcher answers recorded yet' }}
            />
          </div>
        </>
      ) : null}
    </>
  );
}
