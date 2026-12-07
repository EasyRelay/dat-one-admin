import { Alert, App, Button, Card, Col, Empty, Popconfirm, Progress, Row, Space, Tag, Tooltip, Typography } from 'antd';
import { useCallback, useState } from 'react';
import { extractApiError } from '../api/client';
import { forgetServer, getServerStatus } from '../api/server-status.api';
import { PageHeader } from '../components/PageHeader';
import { useVisiblePoll } from '../hooks/useVisiblePoll';
import type { ServerStatusItem, ServerStatusResponse } from '../types/server-status';
import { formatBytes } from './easyvpn/vpnFormat';

const POLL_MS = 15_000;

function uptime(sec?: number): string {
  if (!sec) return '—';
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  return d ? `${d} d ${h} h` : `${h} h ${Math.floor((sec % 3600) / 60)} min`;
}

function ago(iso: string, nowIso: string): string {
  const s = Math.max(0, Math.round((new Date(nowIso).getTime() - new Date(iso).getTime()) / 1000));
  if (s < 90) return `${s} s ago`;
  const m = Math.round(s / 60);
  return m < 120 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}

const barColor = (pct: number, limit: number) => (pct >= limit ? '#cf1322' : pct >= limit - 15 ? '#d48806' : '#389e0d');

function Meter({ label, pct, limit, extra }: { label: string; pct: number | null | undefined; limit: number; extra?: string }) {
  return (
    <div style={{ marginBottom: 6 }}>
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Typography.Text type="secondary">{label}</Typography.Text>
        <Typography.Text>{pct == null ? '—' : `${pct}%`}{extra ? <Typography.Text type="secondary"> · {extra}</Typography.Text> : null}</Typography.Text>
      </Space>
      <Progress percent={pct ?? 0} showInfo={false} size="small" strokeColor={barColor(pct ?? 0, limit)} />
    </div>
  );
}

function ServerCard({ s, now, onForget }: { s: ServerStatusItem; now: string; onForget: () => void }) {
  const m = s.metrics;
  const th = m.thresholds ?? { diskPct: 85, memPct: 90, cpuPct: 80 };
  const disk = (m.disks ?? []).filter((d) => d.pct != null).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))[0];
  const problems = [
    ...(m.local ?? []).filter((c) => c.ok === false).map((c) => `${c.name} not answering`),
    ...(m.alerts?.disk ? ['disk almost full'] : []),
    ...(m.alerts?.memory ? ['memory high'] : []),
    ...(m.alerts?.cpu ? ['CPU high'] : []),
  ];
  return (
    <Card
      size="small"
      title={
        <Space>
          <span style={{ width: 10, height: 10, borderRadius: 5, display: 'inline-block', background: s.online ? (problems.length ? '#d48806' : '#389e0d') : '#cf1322' }} />
          <b>{s.name}</b>
          <Tag>{s.kind}</Tag>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>#{s.order}</Typography.Text>
        </Space>
      }
      extra={
        <Tooltip title={new Date(s.receivedAt).toLocaleString()}>
          <Typography.Text type={s.online ? 'secondary' : 'danger'} style={{ fontSize: 12 }}>
            {s.online ? `updated ${ago(s.receivedAt, now)}` : `NO REPORT for ${ago(s.receivedAt, now)}`}
          </Typography.Text>
        </Tooltip>
      }
    >
      {!s.online ? (
        <Alert type="error" showIcon style={{ marginBottom: 8 }} message="This server stopped reporting" description="It is down, its watcher stopped, or it cannot reach the backend. The other servers send the Telegram alert." />
      ) : null}
      {problems.length ? <Alert type="warning" showIcon style={{ marginBottom: 8 }} message={problems.join(' · ')} /> : null}
      <Meter label="CPU" pct={m.cpuPct} limit={th.cpuPct} extra={m.cpus ? `${m.cpus} cores` : undefined} />
      <Meter label="Memory" pct={m.memory?.pct} limit={th.memPct} extra={m.memory ? `${formatBytes(m.memory.total - m.memory.available)} / ${formatBytes(m.memory.total)}` : undefined} />
      <Meter label={`Disk ${disk?.path ?? ''}`} pct={disk?.pct} limit={th.diskPct} extra={disk?.free != null ? `${formatBytes(disk.free)} free` : undefined} />
      <div style={{ fontSize: 12, marginTop: 8 }}>
        <div>
          <Typography.Text type="secondary">Network now: </Typography.Text>
          {m.network ? `↓ ${formatBytes(m.network.rxRate)}/s · ↑ ${formatBytes(m.network.txRate)}/s` : '—'}
        </div>
        <div>
          <Typography.Text type="secondary">This month: </Typography.Text>
          {m.network ? `↓ ${formatBytes(m.network.monthRx)} · ↑ ${formatBytes(m.network.monthTx)}` : '—'}
        </div>
        <div>
          <Typography.Text type="secondary">Up: </Typography.Text>
          {uptime(m.uptimeSec)} <Typography.Text type="secondary">· {m.host} · {m.platform}</Typography.Text>
        </div>
      </div>
      {(m.local?.length || m.peers?.length) ? (
        <div style={{ marginTop: 8 }}>
          <Space size={[4, 4]} wrap>
            {(m.local ?? []).map((c) => (
              <Tooltip key={`l-${c.name}`} title={c.detail ?? (c.ms != null ? `${c.ms} ms` : '')}>
                <Tag color={c.ok === false ? 'red' : c.ok ? 'green' : 'default'}>{c.name}</Tag>
              </Tooltip>
            ))}
            {(m.peers ?? []).map((p) => (
              <Tooltip key={`p-${p.name}`} title={p.ok ? `sees ${p.name} (${p.ms} ms)` : `${p.name}: ${p.detail ?? 'no answer'}`}>
                <Tag color={p.down ? 'red' : p.ok === false ? 'orange' : 'blue'}>→ {p.name}</Tag>
              </Tooltip>
            ))}
          </Space>
        </div>
      ) : null}
      {!s.online ? (
        <Popconfirm title="Remove this server from the list?" description="Only if it was retired. It comes back by itself if it reports again." onConfirm={onForget}>
          <Button size="small" style={{ marginTop: 8 }}>Remove from list</Button>
        </Popconfirm>
      ) : null}
    </Card>
  );
}

/**
 * Every server running server-watch (backend, VPN gateways…): live load and
 * what each one sees of the others. Alerts do not come from this page — the
 * watchers send them to Telegram themselves, so a dead backend is still
 * reported even though this page cannot load then.
 */
export function ServersPage() {
  const { message } = App.useApp();
  const [data, setData] = useState<ServerStatusResponse | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getServerStatus());
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);
  useVisiblePoll(load, POLL_MS);

  return (
    <div>
      <PageHeader title="Servers" subtitle="Reported every 30 s by server-watch on each server. Alerts go to Telegram." />
      {data && !data.configured ? (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="SERVER_WATCH_TOKEN is not set on the backend, so no server can report." />
      ) : null}
      {data && data.items.length === 0 ? <Empty description="No server has reported yet. Install server-watch (see its README)." /> : null}
      <Row gutter={[16, 16]}>
        {(data?.items ?? []).map((s) => (
          <Col key={s.name} xs={24} md={12} xl={8}>
            <ServerCard
              s={s}
              now={data!.now}
              onForget={() => {
                void forgetServer(s.name).then(load).catch((e: unknown) => message.error(extractApiError(e)));
              }}
            />
          </Col>
        ))}
      </Row>
    </div>
  );
}
