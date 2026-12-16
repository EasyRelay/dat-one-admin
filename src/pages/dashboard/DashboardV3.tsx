import {
  CarOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloudServerOutlined,
  DollarOutlined,
  ExclamationCircleFilled,
  InfoCircleFilled,
  ReloadOutlined,
  UserAddOutlined,
  WarningFilled,
  WifiOutlined,
} from '@ant-design/icons';
import { Button, Empty, Segmented, Tag } from 'antd';
import dayjs from 'dayjs';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getDashboard } from '../../api/dashboard.api';
import { listPayments } from '../../api/payments.api';
import { getServerStatus } from '../../api/server-status.api';
import { getTollBotSettings } from '../../api/toll-bot.api';
import { listTollBrowsers } from '../../api/toll-browsers.api';
import { PageHeader } from '../../components/PageHeader';
import { useOpenUser } from '../../components/v3/openUser';
import { UsageStrip } from '../../components/v3/UsageStrip';
import { useSecretWord } from '../../hooks/useSecretWord';
import { useUsage } from '../../hooks/useUsage';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { usePlansStore } from '../../store/plans.store';
import { V3_CHART_COLORS } from '../../theme/adminThemeV3';
import type { ExtDashboard } from '../../types/dashboard';
import type { ServerStatusResponse } from '../../types/server-status';
import type { TollBotSettings } from '../../types/toll-bot';
import type { TollBrowsers } from '../../types/toll-browser';
import { daysUntil, formatMoney } from '../../utils/formatters';
import { EASYVPN_PATH, EASYVPN_SECRET_WORD } from '../EasyVpnPage';
import { OnlineUsersModal } from './OnlineUsersModal';

const POLL_MS = 30_000;

interface Live {
  dashboard: ExtDashboard | null;
  tolls: TollBrowsers | null;
  servers: ServerStatusResponse | null;
  pendingPayments: number | null;
  bot: TollBotSettings | null;
}

const EMPTY_LIVE: Live = {
  dashboard: null,
  tolls: null,
  servers: null,
  pendingPayments: null,
  bot: null,
};

type Level = 'danger' | 'warn' | 'info';

interface AttentionItem {
  key: string;
  level: Level;
  text: string;
  sub?: string;
  to: string;
}

const LEVEL_ICON: Record<Level, ReactNode> = {
  danger: <ExclamationCircleFilled />,
  warn: <WarningFilled />,
  info: <InfoCircleFilled />,
};

const LEVEL_ORDER: Record<Level, number> = { danger: 0, warn: 1, info: 2 };

function dayLabel(day: string): string {
  return dayjs(day).format('ddd D');
}

function monthLabel(year: number, month: number): string {
  return dayjs(new Date(year, month - 1, 1)).format('MMM YY');
}

function Kpi({
  icon,
  color,
  label,
  value,
  hint,
  onClick,
}: {
  icon: ReactNode;
  color: 'blue' | 'green' | 'amber' | 'violet' | 'cyan' | 'red';
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className={`v3-kpi-icon v3-kpi-icon--${color}`}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div className="v3-kpi-label">{label}</div>
        <div className="v3-kpi-value">{value}</div>
        {hint != null ? <div className="v3-kpi-hint">{hint}</div> : null}
      </div>
    </>
  );
  return onClick ? (
    <button type="button" className="v3-kpi" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="v3-kpi">{body}</div>
  );
}

/** Dashboard of the 2026-12-16 redesign (change1): today, problems, the week. */
export function DashboardV3() {
  const navigate = useNavigate();
  const openUser = useOpenUser();
  useSecretWord(EASYVPN_SECRET_WORD, () => navigate(EASYVPN_PATH));
  const plans = usePlansStore((s) => s.plans);
  const usage = useUsage(7);
  const [live, setLive] = useState<Live>(EMPTY_LIVE);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [chartRange, setChartRange] = useState<'week' | 'year'>('week');
  const [currency, setCurrency] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [dashboard, tolls, servers, pending, bot] = await Promise.allSettled([
      getDashboard(),
      listTollBrowsers(),
      getServerStatus(),
      listPayments({ status: 'pending', limit: 1 }),
      getTollBotSettings(),
    ]);
    setLive((prev) => ({
      dashboard: dashboard.status === 'fulfilled' ? dashboard.value : prev.dashboard,
      tolls: tolls.status === 'fulfilled' ? tolls.value : prev.tolls,
      servers: servers.status === 'fulfilled' ? servers.value : prev.servers,
      pendingPayments: pending.status === 'fulfilled' ? pending.value.total : prev.pendingPayments,
      bot: bot.status === 'fulfilled' ? bot.value : prev.bot,
    }));
  }, []);

  useVisiblePoll(load, POLL_MS);

  const data = usage.status === 'ready' ? usage.data : null;
  const last = data ? data.days.length - 1 : -1;
  const currencies = data?.revenue.map((r) => r.currency) ?? [];
  const activeCurrency = currency ?? currencies[0] ?? null;
  const revenue = data?.revenue.find((r) => r.currency === activeCurrency) ?? null;

  const planName = useCallback(
    (code: string) =>
      code === 'none' ? 'No plan' : (plans.find((p) => p.code === code)?.name ?? code),
    [plans],
  );

  const attention = useMemo<AttentionItem[]>(() => {
    const out: AttentionItem[] = [];
    const tolls = live.tolls;
    if (tolls) {
      if (tolls.connected === 0) {
        out.push({
          key: 'toll-none',
          level: 'danger',
          text: 'No toll fetcher is connected',
          sub: 'The toll calculator cannot answer',
          to: '/tollguru',
        });
      }
      for (const b of tolls.items) {
        const who = b.name ?? b.account ?? 'Unnamed browser';
        if (b.status === 'signed_out') {
          out.push({
            key: `toll-${b.browserId}`,
            level: 'danger',
            text: `Toll fetcher signed out: ${who}`,
            sub: 'Sign in to TollGuru on that computer',
            to: '/tollguru',
          });
        } else if (b.status === 'session_expiring') {
          out.push({
            key: `toll-${b.browserId}`,
            level: 'warn',
            text: `Toll fetcher session ends soon: ${who}`,
            to: '/tollguru',
          });
        }
      }
    }
    for (const s of live.servers?.items ?? []) {
      if (!s.online) {
        out.push({
          key: `srv-${s.name}`,
          level: 'danger',
          text: `Server not reporting: ${s.name}`,
          sub: `Last report ${dayjs(s.receivedAt).format('MMM D, HH:mm')}`,
          to: '/servers',
        });
        continue;
      }
      const alerts = s.metrics.alerts;
      const high = alerts
        ? (['disk', 'memory', 'cpu'] as const).filter((k) => alerts[k])
        : [];
      if (high.length) {
        out.push({
          key: `srv-alert-${s.name}`,
          level: 'warn',
          text: `Server ${s.name}: ${high.join(', ')} high`,
          to: '/servers',
        });
      }
    }
    if (live.pendingPayments) {
      out.push({
        key: 'pending',
        level: 'info',
        text: `${live.pendingPayments} payment(s) waiting`,
        sub: 'Pending — not applied yet',
        to: '/payments',
      });
    }
    if (data && data.expiring.in3Days > 0) {
      out.push({
        key: 'expiring',
        level: 'warn',
        text: `${data.expiring.in3Days} plan(s) end within 3 days`,
        sub: 'See "Plans ending soon" below',
        to: '/users',
      });
    }
    const bot = live.bot;
    if (bot && bot.dailyFetchCapEnabled && bot.dailyFetchCap > 0) {
      const share = bot.fetchCapUsedToday / bot.dailyFetchCap;
      if (share >= 0.8) {
        out.push({
          key: 'bot-cap',
          level: share >= 1 ? 'danger' : 'warn',
          text: `Telegram bot used ${bot.fetchCapUsedToday} of ${bot.dailyFetchCap} TollGuru requests today`,
          to: '/toll-bot',
        });
      }
    }
    return out.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  }, [live, data]);

  const weekChart = useMemo(
    () =>
      data
        ? data.days.map((day, i) => ({
            label: dayLabel(day),
            signups: data.series.signups[i],
            installs: data.series.newDevices[i],
            uninstalls: data.series.uninstalls[i],
            revenue: revenue?.amounts[i] ?? 0,
          }))
        : [],
    [data, revenue],
  );

  const yearChart = useMemo(() => {
    const d = live.dashboard;
    if (!d) return [];
    const byMonth = new Map<string, { label: string; signups: number; revenue: number }>();
    for (const row of d.monthlySignups) {
      byMonth.set(`${row.year}-${row.month}`, {
        label: monthLabel(row.year, row.month),
        signups: row.count,
        revenue: 0,
      });
    }
    for (const row of d.monthlyRevenue) {
      if (activeCurrency && row.currency !== activeCurrency) continue;
      const key = `${row.year}-${row.month}`;
      const cur = byMonth.get(key) ?? { label: monthLabel(row.year, row.month), signups: 0, revenue: 0 };
      cur.revenue += row.amount;
      byMonth.set(key, cur);
    }
    return [...byMonth.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v);
  }, [live.dashboard, activeCurrency]);

  const planRows = useMemo(() => {
    const rows = live.dashboard?.planBreakdown ?? [];
    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((r, i) => ({
      ...r,
      pct: (r.count / max) * 100,
      color: r.plan === 'none' ? '#94a3b8' : V3_CHART_COLORS[i % V3_CHART_COLORS.length],
    }));
  }, [live.dashboard]);

  const d = live.dashboard;
  const tolls = live.tolls;
  const money = (n: number) => (activeCurrency ? formatMoney(n, activeCurrency) : String(n));

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`Today, ${dayjs().format('dddd, MMMM D')} — what happened and what needs you`}
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              void load();
            }}
          >
            Refresh
          </Button>
        }
      />

      <div className="v3-kpis">
        <Kpi
          icon={<WifiOutlined />}
          color="green"
          label="Online now"
          value={d?.users.online ?? '—'}
          hint={d ? `${d.users.seenLast24h} seen in 24 h` : undefined}
          onClick={() => setOnlineOpen(true)}
        />
        <Kpi
          icon={<UserAddOutlined />}
          color="blue"
          label="New accounts today"
          value={data ? data.series.signups[last] : '—'}
          hint={data ? `${data.totals.signups} in 7 days` : undefined}
          onClick={() => navigate('/users')}
        />
        <Kpi
          icon={<DollarOutlined />}
          color="violet"
          label="Paid today"
          value={revenue ? money(revenue.amounts[last]) : data ? money(0) : '—'}
          hint={data ? `${data.series.paidPayments[last]} payment(s) today` : undefined}
          onClick={() => navigate('/payments')}
        />
        <Kpi
          icon={<ClockCircleOutlined />}
          color="amber"
          label="Pending payments"
          value={live.pendingPayments ?? '—'}
          hint="Waiting to be applied"
          onClick={() => navigate('/payments')}
        />
        <Kpi
          icon={<CarOutlined />}
          color={tolls && tolls.usable === 0 ? 'red' : 'cyan'}
          label="Toll fetchers ready"
          value={tolls ? `${tolls.usable} / ${tolls.connected}` : '—'}
          hint="Signed in / connected"
          onClick={() => navigate('/tollguru')}
        />
        <Kpi
          icon={<CloudServerOutlined />}
          color={live.servers?.items.some((s) => !s.online) ? 'red' : 'green'}
          label="Servers up"
          value={
            live.servers
              ? `${live.servers.items.filter((s) => s.online).length} / ${live.servers.items.length}`
              : '—'
          }
          hint="Reporting in the last 2 min"
          onClick={() => navigate('/servers')}
        />
      </div>

      <div className="v3-grid-2">
        <div className="v3-card">
          <div className="v3-card-head">
            <h3>{chartRange === 'week' ? 'Last 7 days' : 'Last 12 months'}</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              {currencies.length > 1 && (
                <Segmented
                  size="small"
                  value={activeCurrency ?? undefined}
                  options={currencies}
                  onChange={(v) => setCurrency(String(v))}
                />
              )}
              <Segmented
                size="small"
                value={chartRange}
                options={[
                  { value: 'week', label: '7 days' },
                  { value: 'year', label: '12 months' },
                ]}
                onChange={(v) => setChartRange(v === 'year' ? 'year' : 'week')}
              />
            </div>
          </div>
          {chartRange === 'week' ? (
            weekChart.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={usage.status === 'missing' ? 'Needs the backend update (nest 1.47.0)' : 'Loading…'}
              />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={weekChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="n" allowDecimals={false} tick={{ fontSize: 12 }} width={36} />
                  <YAxis yAxisId="m" orientation="right" tick={{ fontSize: 12 }} width={56} />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'Paid' && typeof value === 'number' ? money(value) : String(value ?? '')
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="m" dataKey="revenue" name="Paid" fill="rgba(59, 130, 246, 0.28)" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="n" type="monotone" dataKey="signups" name="New accounts" stroke={V3_CHART_COLORS[0]} strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line yAxisId="n" type="monotone" dataKey="installs" name="New installs" stroke={V3_CHART_COLORS[1]} strokeWidth={2} dot={{ r: 3 }} />
                  <Line yAxisId="n" type="monotone" dataKey="uninstalls" name="Uninstalls" stroke={V3_CHART_COLORS[5]} strokeWidth={2} strokeDasharray="4 3" dot={{ r: 2 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )
          ) : yearChart.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={yearChart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="n" allowDecimals={false} tick={{ fontSize: 12 }} width={36} />
                <YAxis yAxisId="m" orientation="right" tick={{ fontSize: 12 }} width={56} />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Paid' && typeof value === 'number' ? money(value) : String(value ?? '')
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="n" dataKey="signups" name="New accounts" fill={V3_CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                <Bar yAxisId="m" dataKey="revenue" name="Paid" fill={V3_CHART_COLORS[3]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="v3-card">
          <div className="v3-card-head">
            <h3>Needs attention</h3>
            <span className="v3-card-sub">{attention.length ? `${attention.length} item(s)` : ''}</span>
          </div>
          {attention.length === 0 ? (
            <div className="v3-att-ok">
              <CheckCircleFilled /> All good — nothing needs you right now
            </div>
          ) : (
            <ul className="v3-attention">
              {attention.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className={`v3-att-item v3-att-item--${item.level}`}
                    onClick={() => navigate(item.to)}
                  >
                    {LEVEL_ICON[item.level]}
                    <span className="v3-att-text">
                      {item.text}
                      {item.sub ? <small>{item.sub}</small> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <UsageStrip
        title="This week vs the week before"
        state={usage}
        items={(u) => [
          { label: 'New accounts', series: u.series.signups, total: u.totals.signups, prevTotal: u.prevTotals.signups, onClick: () => navigate('/users') },
          { label: 'New installs', series: u.series.newDevices, total: u.totals.newDevices, prevTotal: u.prevTotals.newDevices, onClick: () => navigate('/devices') },
          { label: 'Uninstalls', series: u.series.uninstalls, total: u.totals.uninstalls, prevTotal: u.prevTotals.uninstalls, upIsBad: true, color: V3_CHART_COLORS[5], onClick: () => navigate('/devices') },
          { label: 'Paid payments', series: u.series.paidPayments, total: u.totals.paidPayments, prevTotal: u.prevTotals.paidPayments, color: V3_CHART_COLORS[3], onClick: () => navigate('/payments') },
          { label: 'Ad link visits', series: u.series.campaignVisits, total: u.totals.campaignVisits, prevTotal: u.prevTotals.campaignVisits, color: V3_CHART_COLORS[4], onClick: () => navigate('/campaigns') },
          { label: 'Announcement reads', series: u.series.noticeReads, total: u.totals.noticeReads, prevTotal: u.prevTotals.noticeReads, color: V3_CHART_COLORS[2], onClick: () => navigate('/notifications') },
        ]}
      />

      <div className="v3-grid-2 v3-grid-2--even">
        <div className="v3-card">
          <div className="v3-card-head">
            <h3>Accounts per plan</h3>
            <span className="v3-card-sub">
              {d ? `${d.users.withPlan} on a plan · ${d.users.total} accounts` : ''}
            </span>
          </div>
          {planRows.length === 0 ? (
            <div className="v3-empty">No data</div>
          ) : (
            <div className="v3-bars">
              {planRows.map((row) => (
                <div key={row.plan} className="v3-bar-row">
                  <span className="v3-bar-name" title={planName(row.plan)}>
                    {planName(row.plan)}
                  </span>
                  <div className="v3-bar-track">
                    <div className="v3-bar-fill" style={{ width: `${row.pct}%`, background: row.color }} />
                  </div>
                  <span className="v3-bar-count">{row.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="v3-card">
          <div className="v3-card-head">
            <h3>Plans ending soon</h3>
            <span className="v3-card-sub">
              {data ? `${data.expiring.in3Days} in 3 days · ${data.expiring.in7Days} in 7 days` : ''}
            </span>
          </div>
          {!data ? (
            <div className="v3-empty">
              {usage.status === 'missing' ? 'Needs the backend update (nest 1.47.0)' : 'Loading…'}
            </div>
          ) : data.expiring.items.length === 0 ? (
            <div className="v3-empty">No plan ends in the next 7 days</div>
          ) : (
            <ul className="v3-list">
              {data.expiring.items.map((row) => {
                const left = daysUntil(row.planExpiresAt) ?? 0;
                return (
                  <li key={row.id}>
                    <button type="button" className="v3-list-row" onClick={() => openUser(row.id)}>
                      <div className="v3-list-main">
                        <div>{row.email}</div>
                        <div>
                          {planName(row.plan)} · ends {dayjs(row.planExpiresAt).format('MMM D, HH:mm')}
                        </div>
                      </div>
                      <Tag color={left <= 1 ? 'red' : left <= 3 ? 'orange' : 'blue'}>
                        {left <= 0 ? 'today' : `${left} day${left === 1 ? '' : 's'}`}
                      </Tag>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <OnlineUsersModal open={onlineOpen} onClose={() => setOnlineOpen(false)} />
    </div>
  );
}
