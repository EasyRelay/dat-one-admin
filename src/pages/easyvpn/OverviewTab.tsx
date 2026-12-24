import {
  CheckCircleFilled,
  CloseCircleFilled,
  ExclamationCircleFilled,
  InfoCircleFilled,
  RightOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Card, Col, Empty, Row, Space, Tag, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';
import { useCallback, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip as ChartTooltip, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { extractApiError } from '../../api/client';
import { getVpnOverview } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { useThemeStore } from '../../store/theme.store';
import type { VpnAdminSection, VpnAlertLevel, VpnOverview } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { PRODUCT_COLOR, PRODUCT_LABEL, ago } from './vpnFormat';

/** Validated with the dataviz palette checker (light on #fff, dark on #141a24). */
const SERIES = {
  light: { first: '#2563eb', second: '#c2610c' },
  dark: { first: '#3b82f6', second: '#d97706' },
};

const LEVEL: Record<VpnAlertLevel, { icon: ReactNode; color: string; label: string }> = {
  bad: { icon: <CloseCircleFilled />, color: '#dc2626', label: 'Now' },
  warn: { icon: <ExclamationCircleFilled />, color: '#d97706', label: 'Soon' },
  info: { icon: <InfoCircleFilled />, color: '#2563eb', label: 'Note' },
};

const SECTION_LABEL: Record<VpnAdminSection, string> = {
  access: 'Accounts',
  offices: 'Offices',
  ips: 'IP pool',
  buy: 'Buy IPs',
  renewals: 'Renewals',
  prices: 'Prices',
  traffic: 'Traffic',
};

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** One number card; the whole card opens the section behind it. */
function Kpi({
  title,
  value,
  sub,
  tone,
  onOpen,
}: {
  title: string;
  value: ReactNode;
  sub: ReactNode;
  tone?: 'warn' | 'bad';
  onOpen: () => void;
}) {
  const color = tone === 'bad' ? '#dc2626' : tone === 'warn' ? '#d97706' : undefined;
  return (
    <Card size="small" hoverable onClick={onOpen} style={{ height: '100%' }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {title}
      </Typography.Text>
      <div style={{ fontSize: 26, fontWeight: 650, lineHeight: 1.2, margin: '2px 0', color }}>{value}</div>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {sub}
      </Typography.Text>
    </Card>
  );
}

/**
 * VPN Overview (owner 2026-12-18): the whole system at a glance — what runs
 * now (numbers), what changed (14 days, latest events) and where the problems
 * are (worst first, each opening the section that fixes it). Backend 1.57.0
 * `GET /ext-admin/vpn/overview`; refreshed every 30 s while open.
 */
export function OverviewTab({ basePath }: { basePath: string }) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const mode = useThemeStore((s) => s.mode);
  const [data, setData] = useState<VpnOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getVpnOverview());
      setError(null);
    } catch (e) {
      const msg = extractApiError(e);
      setError(msg);
      message.error(msg);
    }
  }, [message]);
  useVisiblePoll(load, 30_000);

  const open = (section: VpnAdminSection) => navigate(`${basePath}/${section}`);

  if (!data) {
    return error ? (
      <Alert
        type="warning"
        showIcon
        message="Overview is not available"
        description={`${error}. It needs backend 1.57.0 or newer.`}
      />
    ) : (
      <Card loading />
    );
  }

  const { offices, ips, money, people, alerts, recent, days } = data;
  const bad = alerts.filter((a) => a.level === 'bad').length;
  const warn = alerts.filter((a) => a.level === 'warn').length;
  const colors = SERIES[mode];
  const chartDays = days.map((d) => ({ ...d, label: dayjs(d.date).format('MMM D') }));
  const anyOffices = days.some((d) => d.newOffices || d.endedOffices);
  const anyRevenue = days.some((d) => d.revenue);

  return (
    <Space orientation="vertical" size={14} style={{ width: '100%' }}>
      {/* One line: is everything fine? */}
      <Alert
        showIcon
        type={bad ? 'error' : warn ? 'warning' : 'success'}
        icon={bad ? <CloseCircleFilled /> : warn ? <ExclamationCircleFilled /> : <CheckCircleFilled />}
        message={
          bad
            ? `${bad} ${bad === 1 ? 'problem needs' : 'problems need'} attention now${warn ? ` · ${warn} soon` : ''}`
            : warn
              ? `${warn} ${warn === 1 ? 'thing needs' : 'things need'} a look soon`
              : 'All good: every office has its IP and payments go through'
        }
        action={
          <Space>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              updated {ago(data.generatedAt)}
            </Typography.Text>
            <RefreshButton onRefresh={load} />
          </Space>
        }
      />

      {/* What runs now */}
      <Row gutter={[12, 12]}>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="Running offices"
            value={offices.running}
            sub={`${offices.logistvpn} LogistVPN · ${offices.pro} Pro`}
            onOpen={() => open('offices')}
          />
        </Col>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="Waiting for an IP"
            value={offices.waitingForIp}
            sub={offices.longestWaitHours !== null ? `longest ${offices.longestWaitHours} h` : 'every office has its IP'}
            tone={offices.waitingForIp ? ((offices.longestWaitHours ?? 0) >= 24 ? 'bad' : 'warn') : undefined}
            onOpen={() => open('buy')}
          />
        </Col>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="Free IPs in the pool"
            value={ips.available}
            sub={`${ips.assigned} in use${ips.endingSoon ? ` · ${ips.endingSoon} ending` : ''}${ips.broken ? ` · ${ips.broken} broken` : ''}`}
            tone={ips.available === 0 && offices.running > 0 ? 'warn' : undefined}
            onOpen={() => open('ips')}
          />
        </Col>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="Monthly revenue"
            value={usd(money.monthlyRevenue)}
            sub={`IPs cost ${usd(ips.monthlyCost)}/mo`}
            onOpen={() => open('offices')}
          />
        </Col>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="Paid last 7 days"
            value={usd(money.last7Days)}
            sub={`${money.payments7Days} ${money.payments7Days === 1 ? 'payment' : 'payments'} · ${usd(money.last30Days)} in 30 days`}
            onOpen={() => open('offices')}
          />
        </Col>
        <Col xs={12} md={8} xl={4}>
          <Kpi
            title="People"
            value={people.accounts}
            sub={`${people.usedToday} used it today · ${offices.onlineNow ?? 0}/${offices.seatsTotal} online now`}
            onOpen={() => open('access')}
          />
        </Col>
      </Row>

      <Row gutter={[12, 12]}>
        {/* Where the problems are */}
        <Col xs={24} lg={12}>
          <Card size="small" title="Needs attention" style={{ height: '100%' }}>
            {alerts.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing to fix" />
            ) : (
              <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                {alerts.map((a) => (
                  <div
                    key={a.code}
                    style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 0', borderBottom: '1px solid rgba(128,128,128,0.15)' }}
                  >
                    <Tooltip title={LEVEL[a.level].label}>
                      <span style={{ color: LEVEL[a.level].color, fontSize: 16, lineHeight: '22px' }}>{LEVEL[a.level].icon}</span>
                    </Tooltip>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Typography.Text strong>{a.title}</Typography.Text>
                      <div>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {a.detail}
                        </Typography.Text>
                      </div>
                    </div>
                    <Button size="small" onClick={() => open(a.section)}>
                      {SECTION_LABEL[a.section]} <RightOutlined />
                    </Button>
                  </div>
                ))}
              </Space>
            )}
          </Card>
        </Col>

        {/* What happened lately */}
        <Col xs={24} lg={12}>
          <Card size="small" title="Latest" extra={<Typography.Text type="secondary">last 14 days</Typography.Text>} style={{ height: '100%' }}>
            {recent.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing happened yet" />
            ) : (
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {recent.map((e, i) => (
                  <div
                    key={`${e.at}-${i}`}
                    style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '5px 0', borderBottom: '1px solid rgba(128,128,128,0.12)', cursor: 'pointer' }}
                    onClick={() => open(e.section)}
                  >
                    <Tooltip title={dayjs(e.at).format('MMM D, HH:mm')}>
                      <Typography.Text type="secondary" style={{ fontSize: 12, width: 74, flex: 'none' }}>
                        {ago(e.at)}
                      </Typography.Text>
                    </Tooltip>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span>{e.text}</span>
                      {e.email ? (
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {' '}
                          · {e.email}
                        </Typography.Text>
                      ) : null}
                    </div>
                    {e.product ? (
                      <Tag color={PRODUCT_COLOR[e.product]} style={{ marginInlineEnd: 0 }}>
                        {PRODUCT_LABEL[e.product]}
                      </Tag>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* What changed: two charts, one axis each */}
      <Row gutter={[12, 12]}>
        <Col xs={24} lg={12}>
          <Card size="small" title="Offices per day" extra={<Typography.Text type="secondary">new and ended</Typography.Text>}>
            {anyOffices ? (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartDays} barGap={2} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid vertical={false} strokeOpacity={0.15} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <ChartTooltip cursor={{ fillOpacity: 0.06 }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="newOffices" name="New" fill={colors.first} radius={[4, 4, 0, 0]} maxBarSize={14} />
                  <Bar dataKey="endedOffices" name="Ended" fill={colors.second} radius={[4, 4, 0, 0]} maxBarSize={14} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No office started or ended in 14 days" />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card size="small" title="Paid per day" extra={<Typography.Text type="secondary">USD</Typography.Text>}>
            {anyRevenue ? (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartDays} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                  <CartesianGrid vertical={false} strokeOpacity={0.15} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `$${v}`} />
                  <ChartTooltip cursor={{ fillOpacity: 0.06 }} formatter={(v) => [usd(Number(v)), 'Paid']} />
                  <Bar dataKey="revenue" name="Paid" fill={colors.first} radius={[4, 4, 0, 0]} maxBarSize={14} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No payment in 14 days" />
            )}
          </Card>
        </Col>
      </Row>

      {/* Setup at the bottom: rarely changes, still worth one look */}
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Setup: card payments {data.setup.stripeMain ? 'on' : 'off'} · LogistVPN Stripe{' '}
        {data.setup.stripeLogistvpn === 'shared' ? 'shared with Easy DAT' : data.setup.stripeLogistvpn} · gateways{' '}
        {data.setup.gateways || 'none (direct mode)'} · CatProxies {data.setup.catproxies ? 'connected' : 'not added'} ·{' '}
        {offices.trialing} on a free month · {offices.comp} free from support · {offices.cancelling} cancelling
      </Typography.Text>
    </Space>
  );
}
