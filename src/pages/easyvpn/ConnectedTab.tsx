import { App, Button, Empty, Popconfirm, Space, Table, Tag, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { disconnectVpnDevice, listVpnActiveDevices } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnActiveDevice, VpnProduct } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';

/** A check comes every minute while on; none for this long = the device is likely gone. */
const SILENT_AFTER_S = 90;
/** The backend frees the slot by itself this long after the last check. */
const LEASE_S = 180;

const PRODUCT: Record<VpnProduct, { label: string; color: string }> = {
  pro: { label: 'Easy DAT Pro', color: 'blue' },
  logistvpn: { label: 'LogistVPN', color: 'geekblue' },
};

/** "Chrome 143 · Windows" from a User-Agent (enough to tell two computers apart). */
function browserOf(ua: string | null): string {
  if (!ua) return 'Unknown browser';
  const edge = ua.match(/Edg\/(\d+)/)?.[1];
  const opera = ua.match(/OPR\/(\d+)/)?.[1];
  const chrome = ua.match(/Chrome\/(\d+)/)?.[1];
  const browser = edge ? `Edge ${edge}` : opera ? `Opera ${opera}` : chrome ? `Chrome ${chrome}` : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua)
      ? 'macOS'
      : /CrOS/.test(ua)
        ? 'ChromeOS'
        : /Android/.test(ua)
          ? 'Android'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
}

/** "1h 20m" / "35s". */
function span(fromIso: string | null, now: number): string {
  if (!fromIso) return '—';
  const s = Math.max(0, Math.round((now - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

/**
 * Connected now (backend 1.63.0, owner 2026-12-22): every account whose VPN is
 * on right now and the device holding it — the app (Easy DAT Pro or
 * LogistVPN; they count as two devices even in one Chrome), its address and
 * browser, since when, the last minute check — and Disconnect, which frees
 * the account's VPN at once and turns it off on that device.
 */
export function ConnectedTab() {
  const { message } = App.useApp();
  const [rows, setRows] = useState<VpnActiveDevice[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setRows(await listVpnActiveDevices());
      setNow(Date.now());
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);
  useVisiblePoll(load, 15_000);

  const disconnect = async (row: VpnActiveDevice) => {
    setBusy(row.userId);
    try {
      setRows(await disconnectVpnDevice(row.userId));
      setNow(Date.now());
      message.success(`Disconnected ${row.email ?? row.userId}`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <RefreshButton onRefresh={load} />
        <Typography.Text type="secondary">
          {rows === null ? '' : `${rows.length} connected now · refreshes every 15 s`}
        </Typography.Text>
      </Space>
      <Table<VpnActiveDevice>
        rowKey="userId"
        size="small"
        loading={rows === null}
        dataSource={rows ?? []}
        pagination={false}
        scroll={{ x: 960 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nobody has the VPN on right now" /> }}
        columns={[
          {
            title: 'Account',
            render: (_, r) => (
              <Space orientation="vertical" size={0}>
                <Typography.Text strong>{r.email ?? r.userId}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  install {r.installId}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'App',
            width: 130,
            render: (_, r) =>
              r.product ? (
                <Tag color={PRODUCT[r.product].color}>{PRODUCT[r.product].label}</Tag>
              ) : (
                <Tooltip title="Switched on before backend 1.63.0: shown after its next switch-on">
                  <Tag>Unknown</Tag>
                </Tooltip>
              ),
          },
          {
            title: 'Device',
            render: (_, r) => (
              <Space orientation="vertical" size={0}>
                <Tooltip title={r.userAgent ?? 'Not known yet'}>
                  <Typography.Text>{browserOf(r.userAgent)}</Typography.Text>
                </Tooltip>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {r.ip ?? '—'}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Office / US IP',
            render: (_, r) => (
              <Space orientation="vertical" size={0}>
                <Typography.Text>
                  {r.officeLabel ?? 'Office'}
                  {r.officeProduct ? (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {' '}
                      · {PRODUCT[r.officeProduct].label}
                    </Typography.Text>
                  ) : null}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {r.exitIp ?? '—'}
                </Typography.Text>
              </Space>
            ),
          },
          {
            title: 'Connected for',
            width: 120,
            render: (_, r) => (
              <Tooltip title={r.since ? dayjs(r.since).format('MMM D, HH:mm:ss') : undefined}>
                {span(r.since, now)}
              </Tooltip>
            ),
          },
          {
            title: 'Last check',
            width: 170,
            render: (_, r) => {
              const ago = r.lastSeenAt ? (now - new Date(r.lastSeenAt).getTime()) / 1000 : null;
              const silent = ago !== null && ago > SILENT_AFTER_S;
              return silent ? (
                <Tooltip
                  title={`No minute check for ${span(r.lastSeenAt, now)}: the app is probably closed or switched off. The slot frees itself ${LEASE_S / 60} minutes after the last check, or press Disconnect.`}
                >
                  <Tag color="orange">{span(r.lastSeenAt, now)} ago · silent</Tag>
                </Tooltip>
              ) : (
                <Typography.Text type="secondary">{r.lastSeenAt ? `${span(r.lastSeenAt, now)} ago` : '—'}</Typography.Text>
              );
            },
          },
          {
            title: '',
            width: 130,
            fixed: 'right',
            render: (_, r) => (
              <Popconfirm
                title={`Disconnect ${r.email ?? 'this account'}?`}
                description={
                  <div style={{ maxWidth: 300 }}>
                    The account&apos;s VPN is freed at once, so another device can switch on. On this device the VPN
                    turns off within a minute (DAT stays closed until they reconnect). They can switch it on again
                    themselves.
                  </div>
                }
                okText="Disconnect"
                okButtonProps={{ danger: true }}
                onConfirm={() => void disconnect(r)}
              >
                <Button danger size="small" loading={busy === r.userId}>
                  Disconnect
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
    </div>
  );
}
