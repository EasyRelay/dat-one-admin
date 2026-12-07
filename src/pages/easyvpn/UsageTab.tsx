import { App, Col, Row, Segmented, Space, Table, Typography } from 'antd';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { getVpnUsage } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnUsage } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { formatBytes } from './vpnFormat';

/** Gateway traffic (written to Redis by the gateway, UTC days). */
export function UsageTab() {
  const { message } = App.useApp();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<VpnUsage | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getVpnUsage(days));
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [days, message]);
  useVisiblePoll(load, 60_000);

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <Segmented
          value={days}
          onChange={(v) => setDays(Number(v))}
          options={[
            { label: '7 days', value: 7 },
            { label: '30 days', value: 30 },
          ]}
        />
        <RefreshButton onRefresh={load} />
      </Space>
      <Row gutter={24}>
        <Col xs={24} lg={10}>
          <Typography.Title level={5}>Per day (UTC)</Typography.Title>
          <Table
            rowKey="date"
            size="small"
            loading={data === null}
            dataSource={data?.days ?? []}
            pagination={false}
            columns={[
              { title: 'Day', dataIndex: 'date' },
              { title: '↑ up', render: (_, r) => formatBytes(r.up) },
              { title: '↓ down', render: (_, r) => formatBytes(r.down) },
              { title: 'Connections', dataIndex: 'conns' },
            ]}
          />
        </Col>
        <Col xs={24} lg={14}>
          <Typography.Title level={5}>Per account</Typography.Title>
          <Table
            rowKey="userId"
            size="small"
            loading={data === null}
            dataSource={data?.byUser ?? []}
            pagination={false}
            columns={[
              { title: 'Account', render: (_, r) => r.email ?? r.userId },
              { title: '↑ up', render: (_, r) => formatBytes(r.up) },
              { title: '↓ down', render: (_, r) => formatBytes(r.down) },
              { title: 'Total', render: (_, r) => formatBytes(r.up + r.down) },
              { title: 'Connections', dataIndex: 'conns' },
            ]}
          />
        </Col>
      </Row>
    </div>
  );
}
