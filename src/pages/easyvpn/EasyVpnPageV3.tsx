import {
  ApartmentOutlined,
  CalendarOutlined,
  CloudServerOutlined,
  DollarOutlined,
  GlobalOutlined,
  LineChartOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Tag, Tooltip as AntTooltip } from 'antd';
import dayjs from 'dayjs';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getVpnSummary, getVpnUsage, listVpnAccess } from '../../api/vpn.api';
import { PageHeader } from '../../components/PageHeader';
import { useOpenUser } from '../../components/v3/openUser';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { V3_CHART_COLORS } from '../../theme/adminThemeV3';
import type { VpnAccessAccount, VpnSummary, VpnUsage } from '../../types/vpn';
import { AccessTab } from './AccessTab';
import { DomainsTab } from './DomainsTab';
import { PoolTab } from './PoolTab';
import { RenewalsTab } from './RenewalsTab';
import { UsageTab } from './UsageTab';
import { formatBytes } from './vpnFormat';

const EASYVPN_PATH = '/easyvpn';
const POLL_MS = 60_000;

type SectionKey = 'access' | 'ips' | 'traffic' | 'domains' | 'renewals';

/**
 * Same sections as EasyVpnPage (keep the two lists in step when one is added);
 * duplicated rather than imported so the two pages never import each other.
 */
const SECTIONS: { key: SectionKey; label: string; icon: ReactNode; hint: string }[] = [
  { key: 'access', label: 'Access', icon: <TeamOutlined />, hint: 'Who gets the VPN' },
  { key: 'ips', label: 'IP pool', icon: <ApartmentOutlined />, hint: 'Proxies, states, accounts' },
  { key: 'traffic', label: 'Traffic', icon: <LineChartOutlined />, hint: 'Per day and per account' },
  { key: 'domains', label: 'Domains', icon: <GlobalOutlined />, hint: 'What goes through the VPN' },
  { key: 'renewals', label: 'Renewals', icon: <CalendarOutlined />, hint: 'IPs ending, approvals' },
];

const isSection = (v: string | undefined): v is SectionKey => SECTIONS.some((s) => s.key === v);

interface Overview {
  summary: VpnSummary | null;
  access: VpnAccessAccount[] | null;
  /** 14 days, newest first (this week + the week before). */
  usage: VpnUsage | null;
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

function isToday(iso: string | null): boolean {
  return !!iso && dayjs(iso).isSame(dayjs(), 'day');
}

/** v3 (change1) VPN page: an overview on top, then the existing sections. */
export function EasyVpnPageV3() {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const openUser = useOpenUser();
  const [data, setData] = useState<Overview>({ summary: null, access: null, usage: null });

  const load = useCallback(async () => {
    const [summary, access, usage] = await Promise.allSettled([
      getVpnSummary(),
      listVpnAccess(),
      getVpnUsage(14),
    ]);
    setData((prev) => ({
      summary: summary.status === 'fulfilled' ? summary.value : prev.summary,
      access: access.status === 'fulfilled' ? access.value : prev.access,
      usage: usage.status === 'fulfilled' ? usage.value : prev.usage,
    }));
  }, []);
  useVisiblePoll(load, POLL_MS);

  const pool = useMemo(() => {
    const rows = data.summary?.byState ?? [];
    const add = (k: 'available' | 'assigned' | 'cooldown' | 'broken') =>
      rows.reduce((n, r) => n + r[k], 0);
    return { available: add('available'), assigned: add('assigned'), cooldown: add('cooldown'), broken: add('broken') };
  }, [data.summary]);

  const traffic = useMemo(() => {
    const days = data.usage?.days ?? [];
    const week = days.slice(0, 7);
    const prevWeek = days.slice(7, 14);
    const total = (list: typeof days) => list.reduce((n, d) => n + d.up + d.down, 0);
    return {
      today: days[0] ? days[0].up + days[0].down : 0,
      todayConns: days[0]?.conns ?? 0,
      week: total(week),
      prevWeek: total(prevWeek),
      chart: [...week].reverse().map((d) => ({
        label: dayjs(d.date).format('ddd D'),
        down: d.down,
        up: d.up,
        conns: d.conns,
      })),
    };
  }, [data.usage]);

  const topAccounts = useMemo(() => {
    const rows = [...(data.access ?? [])].sort((a, b) => b.todayDown + b.todayUp - (a.todayDown + a.todayUp));
    return rows.filter((r) => r.todayDown + r.todayUp > 0).slice(0, 6);
  }, [data.access]);

  if (!isSection(section)) return <Navigate to={`${EASYVPN_PATH}/access`} replace />;
  const current = SECTIONS.find((s) => s.key === section) ?? SECTIONS[0];

  const access = data.access;
  const usedToday = access?.filter((a) => isToday(a.lastVpnAt)).length ?? 0;
  const weekDelta =
    traffic.prevWeek > 0 ? Math.round(((traffic.week - traffic.prevWeek) / traffic.prevWeek) * 100) : null;
  const poolTotal = pool.available + pool.assigned + pool.cooldown + pool.broken;
  const segments: { key: keyof typeof pool; label: string; color: string }[] = [
    { key: 'assigned', label: 'In use', color: V3_CHART_COLORS[0] },
    { key: 'available', label: 'Free', color: V3_CHART_COLORS[1] },
    { key: 'cooldown', label: 'Resting', color: V3_CHART_COLORS[2] },
    { key: 'broken', label: 'Broken', color: V3_CHART_COLORS[5] },
  ];

  return (
    <div>
      <PageHeader
        title="VPN"
        subtitle="Easy DAT VPN — test phase: only accounts under Access see and use it."
        extra={<Tag color="orange">test phase</Tag>}
      />

      <div className="v3-kpis">
        <Kpi
          icon={<TeamOutlined />}
          color="blue"
          label="Accounts with VPN"
          value={access ? access.length : '—'}
          hint={access ? `${usedToday} used it today` : undefined}
          onClick={() => navigate(`${EASYVPN_PATH}/access`)}
        />
        <Kpi
          icon={<ApartmentOutlined />}
          color={pool.broken > 0 ? 'amber' : 'green'}
          label="IPs in the pool"
          value={data.summary ? data.summary.total : '—'}
          hint={data.summary ? `${pool.available} free · ${pool.assigned} in use${pool.broken ? ` · ${pool.broken} broken` : ''}` : undefined}
          onClick={() => navigate(`${EASYVPN_PATH}/ips`)}
        />
        <Kpi
          icon={<ThunderboltOutlined />}
          color="violet"
          label="Traffic today"
          value={data.usage ? formatBytes(traffic.today) : '—'}
          hint={data.usage ? `${traffic.todayConns} connections` : undefined}
          onClick={() => navigate(`${EASYVPN_PATH}/traffic`)}
        />
        <Kpi
          icon={<LineChartOutlined />}
          color="cyan"
          label="Traffic, 7 days"
          value={data.usage ? formatBytes(traffic.week) : '—'}
          hint={
            weekDelta === null ? 'no data for the week before' : `${weekDelta >= 0 ? '+' : ''}${weekDelta}% vs the week before`
          }
          onClick={() => navigate(`${EASYVPN_PATH}/traffic`)}
        />
        <Kpi
          icon={<DollarOutlined />}
          color="amber"
          label="Monthly cost"
          value={data.summary ? `$${data.summary.monthlyCost.toFixed(2)}` : '—'}
          hint={
            data.summary && pool.assigned
              ? `$${(data.summary.monthlyCost / pool.assigned).toFixed(2)} per IP in use`
              : 'per 30 days'
          }
          onClick={() => navigate(`${EASYVPN_PATH}/renewals`)}
        />
        <Kpi
          icon={<CloudServerOutlined />}
          color={data.summary && data.summary.gateways.length === 0 ? 'red' : 'green'}
          label="Gateways"
          value={data.summary ? data.summary.gateways.length : '—'}
          hint={data.summary?.gateways.join(', ') || 'none configured'}
          onClick={() => navigate('/servers')}
        />
      </div>

      <div className="v3-grid-2">
        <div className="v3-card">
          <div className="v3-card-head">
            <h3>Traffic — last 7 days</h3>
            <span className="v3-card-sub">UTC days, all accounts</span>
          </div>
          {traffic.chart.length === 0 ? (
            <div className="v3-empty">No traffic yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={traffic.chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={64} tickFormatter={(v: number) => formatBytes(v)} />
                <Tooltip formatter={(v) => (typeof v === 'number' ? formatBytes(v) : String(v ?? ''))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="down" name="Download" stackId="t" fill={V3_CHART_COLORS[0]} />
                <Bar dataKey="up" name="Upload" stackId="t" fill={V3_CHART_COLORS[4]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="v3-card">
          <div className="v3-card-head">
            <h3>IP pool</h3>
            <span className="v3-card-sub">{poolTotal} IPs</span>
          </div>
          <div className="v3-stack">
            {segments.map((seg) =>
              pool[seg.key] > 0 ? (
                <AntTooltip key={seg.key} title={`${seg.label}: ${pool[seg.key]}`}>
                  <div
                    className="v3-stack-seg"
                    style={{ flexGrow: pool[seg.key], background: seg.color }}
                  />
                </AntTooltip>
              ) : null,
            )}
          </div>
          <div className="v3-stack-legend">
            {segments.map((seg) => (
              <span key={seg.key}>
                <i style={{ background: seg.color }} /> {seg.label} <b>{pool[seg.key]}</b>
              </span>
            ))}
          </div>
          <div className="v3-card-head" style={{ marginTop: 18, marginBottom: 6 }}>
            <h3>Busiest today</h3>
            <span className="v3-card-sub">VPN traffic</span>
          </div>
          {topAccounts.length === 0 ? (
            <div className="v3-empty">Nobody used the VPN today yet</div>
          ) : (
            <ul className="v3-list">
              {topAccounts.map((row) => (
                <li key={row.userId}>
                  <button type="button" className="v3-list-row" onClick={() => openUser(row.userId)}>
                    <div className="v3-list-main">
                      <div>{row.email}</div>
                      <div>
                        {row.assignment
                          ? `${row.assignment.state ?? '—'}${row.assignment.city ? `, ${row.assignment.city}` : ''} · ${row.assignment.exitIp ?? 'no exit IP'}`
                          : 'no IP assigned'}
                      </div>
                    </div>
                    <b>{formatBytes(row.todayDown + row.todayUp)}</b>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <nav className="v3-section-nav" aria-label="VPN sections">
        {SECTIONS.map((s) => {
          const count =
            s.key === 'access' ? access?.length : s.key === 'ips' ? data.summary?.total : undefined;
          return (
            <button
              key={s.key}
              type="button"
              className={`v3-section-btn${s.key === current.key ? ' v3-section-btn--active' : ''}`}
              onClick={() => navigate(`${EASYVPN_PATH}/${s.key}`)}
            >
              <span className="v3-section-icon">{s.icon}</span>
              <span>
                <span className="v3-section-label">
                  {s.label}
                  {count != null ? <span className="v3-section-count">{count}</span> : null}
                </span>
                <span className="v3-section-hint">{s.hint}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Only the open section is mounted, so only it polls the server. */}
      <div key={current.key} className="v3-card v3-section-body">
        {current.key === 'access' ? (
          <AccessTab />
        ) : current.key === 'ips' ? (
          <PoolTab />
        ) : current.key === 'traffic' ? (
          <UsageTab />
        ) : current.key === 'domains' ? (
          <DomainsTab />
        ) : (
          <RenewalsTab />
        )}
      </div>
      <SafetyFooter />
    </div>
  );
}

function SafetyFooter() {
  return (
    <div className="v3-footnote">
      <SafetyCertificateOutlined /> Traffic counts come from the gateways (UTC days); today’s per-account
      numbers reset at 00:00 UTC.
    </div>
  );
}
