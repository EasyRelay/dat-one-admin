import { Alert, App, Button, Empty, Popconfirm, Segmented, Space, Switch, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { deleteVpnHost, listVpnHosts, updateVpnHost } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { RefreshButton } from './RefreshButton';
import type { VpnHost, VpnHostFilter } from '../../types/vpn';
import { ago } from './vpnFormat';

/**
 * Hosts outside *.dat.com that DAT One pages call, collected automatically by
 * the testers' VPN build while they work. Ticked ones go through the VPN in
 * "DAT only" mode for every user (the extension picks the list up by itself).
 */
export function DomainsTab() {
  const { message } = App.useApp();
  const [filter, setFilter] = useState<VpnHostFilter>('new');
  const [rows, setRows] = useState<VpnHost[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await listVpnHosts(filter));
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [filter, message]);
  useVisiblePoll(load, 30_000);

  async function patch(row: VpnHost, change: { route?: boolean; reviewed?: boolean }) {
    setBusyId(row.id);
    try {
      await updateVpnHost(row.id, change);
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusyId(null);
    }
  }

  const columns: ColumnsType<VpnHost> = [
    {
      title: 'Host',
      render: (_, r) => (
        <Space size={6}>
          <Typography.Text copyable={{ text: r.host }}>{r.host}</Typography.Text>
          {!r.reviewed ? <Tag color="gold">new</Tag> : null}
        </Space>
      ),
    },
    { title: 'Requests', dataIndex: 'hits', width: 100, sorter: (a, b) => a.hits - b.hits },
    { title: 'Testers', dataIndex: 'reporters', width: 90 },
    {
      title: 'Seen',
      width: 170,
      render: (_, r) => (
        <Tooltip title={`first: ${new Date(r.firstSeenAt).toLocaleString()}`}>
          <span>last {ago(r.lastSeenAt)}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Through VPN',
      width: 120,
      render: (_, r) => (
        <Switch checked={r.route} loading={busyId === r.id} onChange={(on) => void patch(r, { route: on })} />
      ),
    },
    {
      title: '',
      width: 170,
      render: (_, r) => (
        <Space>
          {!r.reviewed ? (
            <Button size="small" disabled={busyId === r.id} onClick={() => void patch(r, { reviewed: true })}>
              Seen, direct
            </Button>
          ) : null}
          <Popconfirm title="Forget this host?" description="It comes back if DAT pages call it again." onConfirm={() => void deleteVpnHost(r.id).then(load)}>
            <Button size="small" danger type="text">
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Collected automatically from the testers' DAT tabs (host names only)."
        description={
          <>
            Everything on <b>*.dat.com</b> always goes through the VPN — it is not listed here. Turn <b>Through VPN</b> on for
            services the DAT page needs (sign-in, analytics, maps, DAT's own services on other domains). Leave plain CDNs and fonts
            direct if you like. The list reaches every VPN user within an hour, and at once when they switch the VPN on.
          </>
        }
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Segmented<VpnHostFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { label: 'New', value: 'new' },
            { label: 'Through VPN', value: 'routed' },
            { label: 'All', value: 'all' },
          ]}
        />
        <RefreshButton onRefresh={load} />
      </Space>
      <Table<VpnHost>
        rowKey="id"
        size="small"
        loading={rows === null}
        dataSource={rows ?? []}
        columns={columns}
        pagination={{ pageSize: 50, showSizeChanger: false }}
        locale={{
          emptyText: (
            <Empty
              description={
                filter === 'new' ? 'Nothing new. Testers with the VPN build fill this list while they work in DAT.' : 'Nothing here yet'
              }
            />
          ),
        }}
      />
    </div>
  );
}
