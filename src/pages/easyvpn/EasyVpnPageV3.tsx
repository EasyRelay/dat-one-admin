import {
  ApartmentOutlined,
  CalendarOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  DollarOutlined,
  DownOutlined,
  ExportOutlined,
  GlobalOutlined,
  LineChartOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UpOutlined,
  WifiOutlined,
} from '@ant-design/icons';
import { Button, Space, Tooltip as AntTooltip } from 'antd';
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
import { LOGISTVPN_ADMIN_URL } from '../../config/admin-panels';
import { useOpenUser } from '../../components/v3/openUser';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { V3_CHART_COLORS } from '../../theme/adminThemeV3';
import type { VpnAccessAccount, VpnSummary, VpnUsage } from '../../types/vpn';
import { AccessTab } from './AccessTab';
import { ConnectedTab } from './ConnectedTab';
import { OverviewTab } from './OverviewTab';
import { SectionHelp, VpnLangSwitch } from './VpnHelp';
import { useVpnText } from './vpnI18n';
import { DomainsTab } from './DomainsTab';
import { PoolTab } from './PoolTab';
import { RenewalsTab } from './RenewalsTab';
import { UsageTab } from './UsageTab';
import { OfficesTab } from './OfficesTab';
import { PricesTab } from './PricesTab';
import { BuyIpsTab } from './BuyIpsTab';
import { ProductsTab } from './ProductsTab';
import { PromoCodesTab } from './PromoCodesTab';
import { formatBytes } from './vpnFormat';

const EASYVPN_PATH = '/easyvpn';
const POLL_MS = 60_000;

type SectionKey =
  | 'overview'
  | 'access'
  | 'ips'
  | 'traffic'
  | 'domains'
  | 'renewals'
  | 'offices'
  | 'connected'
  | 'prices'
  | 'promo'
  | 'buy'
  | 'logistvpn';

// Order (owner 2026-12-18): people and offices first, then IPs and money, then tools.
const SECTIONS: { key: SectionKey; label: string; icon: ReactNode; hint: string }[] = [
  { key: 'overview', label: 'Overview', icon: <DashboardOutlined />, hint: 'State, changes and problems at a glance' },
  { key: 'access', label: 'Accounts', icon: <TeamOutlined />, hint: 'Each account with all its offices and IPs' },
  { key: 'offices', label: 'Offices', icon: <TeamOutlined />, hint: 'Every office: one IP, its people, billing' },
  { key: 'connected', label: 'Connected now', icon: <WifiOutlined />, hint: 'Whose VPN is on, on which device' },
  { key: 'logistvpn', label: 'LogistVPN', icon: <CloudServerOutlined />, hint: 'The product in numbers' },
  { key: 'ips', label: 'IP pool', icon: <ApartmentOutlined />, hint: 'Proxies, states, accounts' },
  { key: 'buy', label: 'Buy IPs', icon: <ThunderboltOutlined />, hint: 'New US IPs: by hand, Telegram or automatic' },
  { key: 'renewals', label: 'Renewals', icon: <CalendarOutlined />, hint: 'IPs ending, approvals' },
  { key: 'prices', label: 'Prices', icon: <DollarOutlined />, hint: 'Six monthly prices' },
  { key: 'promo', label: 'Promo', icon: <DollarOutlined />, hint: 'One-time VPN discounts' },
  { key: 'traffic', label: 'Traffic', icon: <LineChartOutlined />, hint: 'Per day and per account' },
  { key: 'domains', label: 'Domains', icon: <GlobalOutlined />, hint: 'What goes through the VPN' },
];

const isSection = (v: string | undefined): v is SectionKey => SECTIONS.some((s) => s.key === v);

interface Overview {
  summary: VpnSummary | null;
  access: VpnAccessAccount[] | null;
  usage: VpnUsage | null;
}

function isToday(iso: string | null): boolean {
  return !!iso && dayjs(iso).isSame(dayjs(), 'day');
}

function SectionBody({ section }: { section: SectionKey }) {
  switch (section) {
    case 'overview':
      return <OverviewTab basePath={EASYVPN_PATH} />;
    case 'access':
      return <AccessTab />;
    case 'ips':
      return <PoolTab />;
    case 'traffic':
      return <UsageTab />;
    case 'domains':
      return <DomainsTab />;
    case 'offices':
      return <OfficesTab />;
    case 'connected':
      return <ConnectedTab />;
    case 'prices':
      return <PricesTab />;
    case 'promo':
      return <PromoCodesTab />;
    case 'buy':
      return <BuyIpsTab />;
    case 'logistvpn':
      return <ProductsTab />;
    default:
      return <RenewalsTab />;
  }
}

export function EasyVpnPageV3() {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const openUser = useOpenUser();
  const t = useVpnText();
  const [overviewOpen, setOverviewOpen] = useState(false);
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
    const add = (k: 'hold' | 'available' | 'assigned' | 'cooldown' | 'broken') =>
      rows.reduce((n, r) => n + (r[k] ?? 0), 0);
    return {
      hold: add('hold'),
      available: add('available'),
      assigned: add('assigned'),
      cooldown: add('cooldown'),
      broken: add('broken'),
    };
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
    const rows = [...(data.access ?? [])].sort(
      (a, b) => b.todayDown + b.todayUp - (a.todayDown + a.todayUp),
    );
    return rows.filter((r) => r.todayDown + r.todayUp > 0).slice(0, 6);
  }, [data.access]);

  if (!isSection(section)) return <Navigate to={`${EASYVPN_PATH}/overview`} replace />;
  const current = SECTIONS.find((s) => s.key === section) ?? SECTIONS[0];

  const access = data.access;
  const usedToday = access?.filter((a) => isToday(a.lastVpnAt)).length ?? 0;
  const weekDelta =
    traffic.prevWeek > 0
      ? Math.round(((traffic.week - traffic.prevWeek) / traffic.prevWeek) * 100)
      : null;
  const poolTotal = pool.hold + pool.available + pool.assigned + pool.cooldown + pool.broken;
  const segments: { key: keyof typeof pool; label: string; color: string }[] = [
    { key: 'assigned', label: 'In use', color: V3_CHART_COLORS[0] },
    { key: 'available', label: 'Free', color: V3_CHART_COLORS[1] },
    { key: 'hold', label: 'On hold', color: V3_CHART_COLORS[3] },
    { key: 'cooldown', label: 'Resting', color: V3_CHART_COLORS[2] },
    { key: 'broken', label: 'Broken', color: V3_CHART_COLORS[5] },
  ];
  const gatewayCount = data.summary?.gateways.length ?? null;

  return (
    <div className="vpn-page">
      <PageHeader
        title="VPN"
        subtitle="Easy DAT Pro VPN and LogistVPN: accounts, offices (one IP each), IPs and prices."
        extra={
          <Space size={10}>
            <VpnLangSwitch />
            <Button
              icon={<ExportOutlined />}
              href={LOGISTVPN_ADMIN_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              LogistVPN admin
            </Button>
          </Space>
        }
      />

      <div className="vpn-pulse">
        <button type="button" className="vpn-pulse-item" onClick={() => navigate(`${EASYVPN_PATH}/access`)}>
          <span className="vpn-pulse-label">Accounts</span>
          <span className="vpn-pulse-value">{access ? access.length : '—'}</span>
          <span className="vpn-pulse-hint">{access ? `${usedToday} today` : '…'}</span>
        </button>
        <button type="button" className="vpn-pulse-item" onClick={() => navigate(`${EASYVPN_PATH}/ips`)}>
          <span className="vpn-pulse-label">IP pool</span>
          <span className="vpn-pulse-value">{data.summary ? data.summary.total : '—'}</span>
          <span className="vpn-pulse-hint">
            {data.summary ? `${pool.available} free · ${pool.assigned} in use` : '…'}
          </span>
        </button>
        <button type="button" className="vpn-pulse-item" onClick={() => navigate(`${EASYVPN_PATH}/traffic`)}>
          <span className="vpn-pulse-label">Today</span>
          <span className="vpn-pulse-value">{data.usage ? formatBytes(traffic.today) : '—'}</span>
          <span className="vpn-pulse-hint">{data.usage ? `${traffic.todayConns} conns` : '…'}</span>
        </button>
        <button type="button" className="vpn-pulse-item" onClick={() => navigate(`${EASYVPN_PATH}/traffic`)}>
          <span className="vpn-pulse-label">7 days</span>
          <span className="vpn-pulse-value">{data.usage ? formatBytes(traffic.week) : '—'}</span>
          <span className="vpn-pulse-hint">
            {weekDelta === null ? 'no prior week' : `${weekDelta >= 0 ? '+' : ''}${weekDelta}%`}
          </span>
        </button>
        <button type="button" className="vpn-pulse-item" onClick={() => navigate(`${EASYVPN_PATH}/renewals`)}>
          <span className="vpn-pulse-label">Monthly</span>
          <span className="vpn-pulse-value">
            {data.summary ? `$${data.summary.monthlyCost.toFixed(0)}` : '—'}
          </span>
          <span className="vpn-pulse-hint">IP cost</span>
        </button>
        <button
          type="button"
          className={`vpn-pulse-item${gatewayCount === 0 ? ' vpn-pulse-item--warn' : ''}`}
          onClick={() => navigate('/servers')}
        >
          <span className="vpn-pulse-label">Gateways</span>
          <span className="vpn-pulse-value">{gatewayCount ?? '—'}</span>
          <span className="vpn-pulse-hint">
            {data.summary?.gateways.join(', ') || 'none'}
          </span>
        </button>
        <button
          type="button"
          className={`vpn-pulse-toggle${overviewOpen ? ' vpn-pulse-toggle--on' : ''}`}
          onClick={() => setOverviewOpen((v) => !v)}
          aria-expanded={overviewOpen}
        >
          {overviewOpen ? <UpOutlined /> : <DownOutlined />}
          {overviewOpen ? 'Hide chart' : 'Chart'}
        </button>
      </div>

      {overviewOpen ? (
        <div className="vpn-overview">
          <div className="vpn-overview-chart">
            <div className="vpn-overview-head">
              <h3>Traffic — last 7 days</h3>
              <span>UTC · all accounts</span>
            </div>
            {traffic.chart.length === 0 ? (
              <div className="v3-empty">No traffic yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={traffic.chart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={56} tickFormatter={(v: number) => formatBytes(v)} />
                  <Tooltip formatter={(v) => (typeof v === 'number' ? formatBytes(v) : String(v ?? ''))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="down" name="Download" stackId="t" fill={V3_CHART_COLORS[0]} />
                  <Bar dataKey="up" name="Upload" stackId="t" fill={V3_CHART_COLORS[4]} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="vpn-overview-side">
            <div className="vpn-overview-head">
              <h3>Pool</h3>
              <span>{poolTotal} IPs</span>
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
            <div className="vpn-overview-head" style={{ marginTop: 14 }}>
              <h3>Busiest today</h3>
            </div>
            {topAccounts.length === 0 ? (
              <div className="v3-empty">Nobody online yet today</div>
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
      ) : null}

      <nav className="vpn-tabs" aria-label="VPN sections">
        {SECTIONS.map((s) => {
          const count =
            s.key === 'access' ? access?.length : s.key === 'ips' ? data.summary?.total : undefined;
          const active = s.key === current.key;
          return (
            <AntTooltip key={s.key} title={t(`hint.${s.key}`)}>
              <button
                type="button"
                className={`vpn-tab${active ? ' vpn-tab--active' : ''}`}
                onClick={() => navigate(`${EASYVPN_PATH}/${s.key}`)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="vpn-tab-icon">{s.icon}</span>
                <span className="vpn-tab-label">{s.label}</span>
                {count != null ? <span className="vpn-tab-count">{count}</span> : null}
              </button>
            </AntTooltip>
          );
        })}
      </nav>

      <div key={current.key} className="vpn-panel">
        <div className="vpn-panel-head">
          <h2>
            {current.label}
            <SectionHelp text={t(`help.${current.key}`)} />
          </h2>
          <span>{t(`hint.${current.key}`)}</span>
        </div>
        <SectionBody section={current.key} />
      </div>

      <div className="v3-footnote">
        <SafetyCertificateOutlined /> Traffic from gateways (UTC days); per-account totals reset at 00:00 UTC.
      </div>
    </div>
  );
}
