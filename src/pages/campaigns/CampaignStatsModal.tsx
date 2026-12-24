import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Modal, Segmented, Select } from 'antd';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCampaignStats } from '../../api/campaigns.api';
import type { ExtCampaign, ExtCampaignStats } from '../../types/campaign';
import { channelOf } from './campaign-channels';
import { ChannelIcon } from './ChannelIcon';
import { formatRate, installRate } from './campaign-numbers';

/** Days shown. 84 = 12 weeks, drawn as weeks: single days are too thin there. */
type Period = 7 | 30 | 84;
type Metric = 'visits' | 'installs';

const METRICS: Record<Metric, { label: string; one: string; color: string }> = {
  visits: { label: 'Visitors', one: 'visitor', color: 'var(--ad-visits)' },
  installs: { label: 'Installs', one: 'install', color: 'var(--ad-installs)' },
};
const TOP_ADS = 8;

interface Numbers {
  visits: number;
  installs: number;
}

interface AdRow extends Numbers {
  id: string;
  name: string;
}

interface Props {
  open: boolean;
  campaigns: ExtCampaign[];
  /** The ad to open with; null = all of them. */
  initialAdId: string | null;
  onClose: () => void;
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const addUp = (lists: number[][], length: number) =>
  Array.from({ length }, (_, i) => sum(lists.map((list) => list[i] ?? 0)));
const rateOf = (n: Numbers) => installRate({ uniqueClickCount: n.visits, installCount: n.installs });
const count = (n: number, metric: Metric) => `${n} ${METRICS[metric].one}${n === 1 ? '' : 's'}`;
/** Sums of `size` days in a row. */
const inGroups = (list: number[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => sum(list.slice(i * size, (i + 1) * size)));
const dayLabel = (day: string) => dayjs(day).format('MMM D');

/** v3 statistics of the ad links (owner, 2026-12-24, instead of three pies). */
export function CampaignStatsModal({ open, campaigns, initialAdId, onClose }: Props) {
  return (
    <Modal title="Ad statistics" open={open} onCancel={onClose} footer={null} width={980} centered destroyOnHidden>
      <CampaignStats campaigns={campaigns} initialAdId={initialAdId} />
    </Modal>
  );
}

function CampaignStats({ campaigns, initialAdId }: Pick<Props, 'campaigns' | 'initialAdId'>) {
  const [period, setPeriod] = useState<Period>(30);
  const [metric, setMetric] = useState<Metric>('visits');
  const [adId, setAdId] = useState<string | null>(initialAdId);
  const [showAll, setShowAll] = useState(false);
  const [answer, setAnswer] = useState<{ period: Period; stats: ExtCampaignStats } | null>(null);
  const [problem, setProblem] = useState<{ period: Period; text: string } | null>(null);

  useEffect(() => {
    let stale = false;
    getCampaignStats(period)
      .then((stats) => {
        if (!stale) setAnswer({ period, stats });
      })
      .catch((err: unknown) => {
        if (stale) return;
        const old = isAxiosError(err) && err.response?.status === 404;
        setProblem({
          period,
          text: old ? 'Day by day figures need the backend update (1.79.0)' : 'Could not load the day by day figures',
        });
      });
    return () => {
      stale = true;
    };
  }, [period]);

  const failed = problem?.period === period ? problem.text : null;
  // Another period keeps the last picture (dimmed) until its own answer comes.
  const stats = failed ? null : (answer?.stats ?? null);
  const waiting = !failed && answer?.period !== period;

  const rows = useMemo<AdRow[]>(() => {
    if (!stats) {
      return campaigns.map((c) => ({
        id: c.id,
        name: c.name,
        visits: c.uniqueClickCount,
        installs: c.installCount ?? 0,
      }));
    }
    const byId = new Map(stats.items.map((item) => [item.id, item]));
    return campaigns.map((c) => {
      const item = byId.get(c.id);
      return { id: c.id, name: c.name, visits: sum(item?.visits ?? []), installs: sum(item?.installs ?? []) };
    });
  }, [campaigns, stats]);

  const channels = useMemo(() => {
    const byLabel = new Map<string, Numbers & { label: string; icon: ReactNode }>();
    for (const row of rows) {
      const { label } = channelOf(row.name);
      const known = byLabel.get(label) ?? { label, icon: <ChannelIcon name={row.name} />, visits: 0, installs: 0 };
      known.visits += row.visits;
      known.installs += row.installs;
      byLabel.set(label, known);
    }
    return [...byLabel.values()];
  }, [rows]);

  const chosen = adId ? rows.filter((row) => row.id === adId) : rows;
  const now: Numbers = { visits: sum(chosen.map((r) => r.visits)), installs: sum(chosen.map((r) => r.installs)) };

  const chart = useMemo(() => {
    if (!stats) return null;
    const items = adId ? stats.items.filter((item) => item.id === adId) : stats.items;
    const { length } = stats.days;
    const day = {
      visits: addUp(items.map((i) => i.visits), length),
      installs: addUp(items.map((i) => i.installs), length),
    };
    const before = {
      visits: addUp(items.map((i) => i.prevVisits), length),
      installs: addUp(items.map((i) => i.prevInstalls), length),
    };
    // By what came, not by what is being asked for: the old picture stays until then.
    const group = length > 31 ? 7 : 1;
    const beforeGroups = inGroups(before[metric], group);
    return {
      day,
      before: { visits: sum(before.visits), installs: sum(before.installs) },
      days: stats.days,
      group,
      points: inGroups(day[metric], group).map((value, i) => ({
        date: stats.days[i * group],
        now: value,
        before: beforeGroups[i],
      })),
    };
  }, [stats, adId, metric]);

  const bestIndex = chart ? chart.day[metric].indexOf(Math.max(...chart.day[metric])) : -1;
  const bestValue = chart ? (chart.day[metric][bestIndex] ?? 0) : 0;
  const { label: metricLabel, color } = METRICS[metric];

  const ranked = rows.filter((row) => row[metric] > 0).sort((a, b) => b[metric] - a[metric]);
  const rankedChannels = channels.filter((row) => row[metric] > 0).sort((a, b) => b[metric] - a[metric]);
  const shownAds = showAll || ranked.length <= TOP_ADS + 1 ? ranked : ranked.slice(0, TOP_ADS);
  const quiet = rows.length - ranked.length;

  return (
    <div className={`ad-stats${waiting && stats ? ' ad-stats--waiting' : ''}`}>
      <div className="ad-stats-filters">
        <Segmented<Period>
          value={period}
          onChange={setPeriod}
          options={[
            { value: 7, label: '7 days' },
            { value: 30, label: '30 days' },
            { value: 84, label: '12 weeks' },
          ]}
        />
        <Select<string>
          value={adId ?? 'all'}
          onChange={(value) => setAdId(value === 'all' ? null : value)}
          showSearch={{ optionFilterProp: 'label' }}
          style={{ width: 280 }}
          aria-label="Ad"
          options={[{ value: 'all', label: 'All ads' }, ...campaigns.map((c) => ({ value: c.id, label: c.name }))]}
        />
      </div>

      <div className="ad-stats-cards">
        {(['visits', 'installs'] as const).map((key) => (
          <button
            key={key}
            type="button"
            className="ad-stats-card"
            aria-pressed={metric === key}
            onClick={() => setMetric(key)}
          >
            <span className="v3-kpi-label">
              <i className="ad-stats-key" style={{ background: METRICS[key].color }} />
              {METRICS[key].label}
            </span>
            <span className="ad-stats-value">{now[key].toLocaleString()}</span>
            {chart ? (
              <Change now={now[key]} before={chart.before[key]} />
            ) : (
              <span className="v3-kpi-hint">{failed ? 'all time' : '…'}</span>
            )}
          </button>
        ))}
        <div className="ad-stats-card">
          <span className="v3-kpi-label">Install rate</span>
          <span className="ad-stats-value">{formatRate(rateOf(now))}</span>
          <span className="v3-kpi-hint">
            {chart ? `${formatRate(rateOf(chart.before))} before` : 'installs per 100 visitors'}
          </span>
        </div>
        <div className="ad-stats-card">
          <span className="v3-kpi-label">Best day</span>
          <span className="ad-stats-value">{chart && bestValue > 0 ? dayLabel(chart.days[bestIndex]) : '—'}</span>
          <span className="v3-kpi-hint">
            {chart && bestValue > 0 ? count(bestValue, metric) : failed ? 'not known' : 'nothing yet'}
          </span>
        </div>
      </div>

      <section className="ad-stats-panel">
        <div className="ad-stats-head">
          <h3>
            {metricLabel} per {chart?.group === 7 ? 'week' : 'day'}
          </h3>
          <div className="ad-stats-legend">
            <span>
              <PeriodKey metric={metric} /> This period
            </span>
            <span>
              <PeriodKey metric={metric} before /> {period === 84 ? '12 weeks' : `${period} days`} before
            </span>
          </div>
        </div>
        {!chart ? (
          <div className="ad-stats-note">{failed ?? 'Loading…'}</div>
        ) : bestValue === 0 && chart.before[metric] === 0 ? (
          <div className="ad-stats-note">No {metricLabel.toLowerCase()} in these days</div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={chart.points} barGap={2} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--line-soft)" />
              <XAxis
                dataKey="date"
                tickFormatter={dayLabel}
                minTickGap={36}
                tickLine={false}
                axisLine={{ stroke: 'var(--line)' }}
                tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
              />
              <YAxis
                allowDecimals={false}
                width={34}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
              />
              <Tooltip
                cursor={metric === 'visits' ? { stroke: 'var(--text-muted)', strokeWidth: 1 } : { fill: 'var(--muted-bg)' }}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as (typeof chart.points)[number] | undefined;
                  if (!active || !point) return null;
                  const start = dayjs(point.date);
                  const earlier = start.subtract(chart.days.length, 'day');
                  const span = (from: dayjs.Dayjs) =>
                    chart.group === 7
                      ? `${from.format('MMM D')} – ${from.add(6, 'day').format('MMM D')}`
                      : from.format('ddd, MMM D');
                  return (
                    <div className="ad-stats-tip">
                      <div>{span(start)}</div>
                      <div>
                        <PeriodKey metric={metric} />
                        <b>{count(point.now, metric)}</b>
                      </div>
                      <div>
                        <PeriodKey metric={metric} before />
                        <b>{point.before}</b> before, {span(earlier)}
                      </div>
                    </div>
                  );
                }}
              />
              {metric === 'visits' ? (
                <>
                  <Line
                    dataKey="before"
                    type="monotone"
                    stroke="var(--text-muted)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                    activeDot={false}
                    isAnimationActive={false}
                  />
                  <Area
                    dataKey="now"
                    type="monotone"
                    stroke={color}
                    strokeWidth={2}
                    fill={color}
                    fillOpacity={0.12}
                    dot={false}
                    activeDot={{ r: 5, stroke: 'var(--card-bg)', strokeWidth: 2, fill: color }}
                    isAnimationActive={false}
                  />
                </>
              ) : (
                // Installs are few: a line would draw spikes between empty days.
                <>
                  <Bar dataKey="before" fill="var(--ad-before)" maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="now" fill={color} maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </section>

      <div className="ad-stats-lists">
        <section className="ad-stats-panel">
          <div className="ad-stats-head">
            <h3>{metricLabel} by ad</h3>
            <span className="v3-kpi-hint">{chart ? 'click one to see only it' : 'all time'}</span>
          </div>
          <Bars
            rows={shownAds.map((row) => ({
              key: row.id,
              icon: <ChannelIcon name={row.name} />,
              name: row.name,
              value: row[metric],
              title: describe(row),
            }))}
            color={color}
            chosenKey={adId}
            onChoose={(key) => setAdId(adId === key ? null : key)}
          />
          {ranked.length > TOP_ADS + 1 ? (
            <button type="button" className="ad-stats-more" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show fewer' : `Show ${ranked.length - TOP_ADS} more`}
            </button>
          ) : null}
          {quiet > 0 ? (
            <div className="v3-kpi-hint">
              {quiet} {quiet === 1 ? 'ad' : 'ads'} without {metricLabel.toLowerCase()}
            </div>
          ) : null}
        </section>
        <section className="ad-stats-panel">
          <div className="ad-stats-head">
            <h3>{metricLabel} by channel</h3>
          </div>
          <Bars
            rows={rankedChannels.map((row) => ({
              key: row.label,
              icon: row.icon,
              name: row.label,
              value: row[metric],
              title: describe(row),
            }))}
            color={color}
          />
        </section>
      </div>
    </div>
  );
}

const describe = (row: Numbers) =>
  `${row.visits} visitors · ${row.installs} installs · install rate ${formatRate(rateOf(row))}`;

/** The little mark of a legend row: a line for the line chart, a square for the bars. */
function PeriodKey({ metric, before = false }: { metric: Metric; before?: boolean }) {
  const { color } = METRICS[metric];
  if (metric === 'installs') {
    return <i className="ad-stats-key" style={{ background: before ? 'var(--ad-before)' : color }} />;
  }
  return before ? (
    <i className="ad-stats-line ad-stats-line--before" />
  ) : (
    <i className="ad-stats-line" style={{ borderColor: color }} />
  );
}

function Change({ now, before }: { now: number; before: number }) {
  if (before === 0) return <span className="v3-kpi-hint">{now > 0 ? 'none before' : 'same as before'}</span>;
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return <span className="v3-kpi-hint">same as before</span>;
  const up = percent > 0;
  return (
    <span className="v3-kpi-hint">
      <b className={up ? 'ad-stats-up' : 'ad-stats-down'}>
        {up ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {Math.abs(percent)}%
      </b>{' '}
      from {before.toLocaleString()}
    </span>
  );
}

interface BarsProps {
  rows: { key: string; icon: ReactNode; name: string; value: number; title: string }[];
  color: string;
  chosenKey?: string | null;
  onChoose?: (key: string) => void;
}

function Bars({ rows, color, chosenKey = null, onChoose }: BarsProps) {
  if (rows.length === 0) return <div className="ad-stats-note">Nothing here yet</div>;
  const top = Math.max(...rows.map((row) => row.value));
  return (
    <div className="ad-stats-bars">
      {rows.map((row) => {
        const body = (
          <>
            {row.icon}
            <span className="ad-name-text">{row.name}</span>
            <span className="ad-stats-track">
              <span style={{ width: `${(row.value / top) * 100}%`, background: color }} />
            </span>
            <b>{row.value.toLocaleString()}</b>
          </>
        );
        return onChoose ? (
          <button
            key={row.key}
            type="button"
            className={`ad-stats-bar${chosenKey && chosenKey !== row.key ? ' ad-stats-bar--dim' : ''}`}
            title={`${row.name}\n${row.title}`}
            aria-pressed={chosenKey === row.key}
            onClick={() => onChoose(row.key)}
          >
            {body}
          </button>
        ) : (
          <div key={row.key} className="ad-stats-bar" title={`${row.name}\n${row.title}`}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
