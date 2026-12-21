import { App, Card, Col, Input, Row, Segmented, Space, Statistic, Table, Tag } from 'antd';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { listUsers } from '../../api/users.api';
import { listVpnSubscriptions } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { ExtUser } from '../../types/user';
import type { VpnProduct, VpnSubscriptionAdmin } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';

const PAGE = 20;
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString() : '—');

/**
 * LogistVPN (and Easy DAT Pro) users on their own (plan §2): same accounts as
 * Easy DAT, counted apart by the product they used (backend 1.50.0 `product`).
 */
export function ProductsTab() {
  const { message } = App.useApp();
  const [product, setProduct] = useState<VpnProduct>('logistvpn');
  const [counts, setCounts] = useState<Record<VpnProduct, number | null>>({ logistvpn: null, pro: null });
  const [items, setItems] = useState<ExtUser[]>([]);
  const [offices, setOffices] = useState<VpnSubscriptionAdmin[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, lv, pro, subs] = await Promise.all([
        listUsers({ product, skip: (page - 1) * PAGE, limit: PAGE, ...(search.trim() ? { search: search.trim() } : {}) }),
        listUsers({ product: 'logistvpn', limit: 1 }),
        listUsers({ product: 'pro', limit: 1 }),
        listVpnSubscriptions({ product }),
      ]);
      setOffices(subs.filter((o) => o.status !== 'ended'));
      setItems(list.items);
      setTotal(list.total);
      setCounts({ logistvpn: lv.total, pro: pro.total });
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setLoading(false);
    }
  }, [product, page, search, message]);

  useVisiblePoll(load, 60_000);

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Space wrap>
        <Segmented
          value={product}
          onChange={(v) => {
            setProduct(v === 'pro' ? 'pro' : 'logistvpn');
            setPage(1);
          }}
          options={[
            { value: 'logistvpn', label: 'LogistVPN' },
            { value: 'pro', label: 'Easy DAT Pro' },
          ]}
        />
        <Input.Search
          allowClear
          placeholder="Email or name"
          style={{ width: 240 }}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
        />
        <RefreshButton onRefresh={load} />
      </Space>
      <Row gutter={[12, 12]}>
        {[
          { title: 'Users', value: counts[product], hint: 'used this product' },
          { title: 'Running offices', value: offices?.length, hint: 'one IP each' },
          {
            title: 'Paying',
            value: offices?.filter((o) => o.source === 'paid' && (o.status === 'active' || o.status === 'grace')).length,
            hint: 'paid by card',
          },
          { title: 'Free month', value: offices?.filter((o) => o.status === 'trialing').length, hint: 'trial running' },
          {
            title: 'Waiting for an IP',
            value: offices?.filter((o) => o.ipPending ?? !o.exitIp).length,
            hint: 'IP being prepared',
            warn: true,
          },
          {
            title: 'Payment due / stopped',
            value: offices?.filter((o) => o.status === 'grace' || o.status === 'suspended').length,
            hint: 'card failed',
            warn: true,
          },
        ].map((k) => (
          <Col key={k.title} xs={12} md={8} xl={4}>
            <Card size="small">
              <Statistic
                title={k.title}
                value={k.value ?? '—'}
                styles={k.warn && k.value ? { content: { color: '#d48806' } } : undefined}
              />
              <span style={{ fontSize: 12, opacity: 0.6 }}>{k.hint}</span>
            </Card>
          </Col>
        ))}
      </Row>
      <Table<ExtUser>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={items}
        pagination={{ current: page, pageSize: PAGE, total, onChange: setPage, showSizeChanger: false }}
        columns={[
          { title: 'Email', dataIndex: 'email' },
          { title: 'Name', render: (_, u) => u.name ?? '—' },
          {
            title: 'Last used',
            render: (_, u) => when(product === 'pro' ? u.proSeenAt : u.logistvpnSeenAt),
          },
          { title: 'Account since', render: (_, u) => when(u.createdAt) },
          {
            title: 'VPN now',
            render: (_, u) => (u.vpnAccess ? <Tag color="green">on an office</Tag> : <Tag>no office</Tag>),
          },
        ]}
      />
    </Space>
  );
}
