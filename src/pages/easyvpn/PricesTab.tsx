import { App, Button, Card, InputNumber, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { listVpnPrices, setVpnPrice } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnPrice, VpnProduct } from '../../types/vpn';
import { PRODUCT_LABEL } from './vpnFormat';
import { RefreshButton } from './RefreshButton';
import { VpnNotice } from './VpnNotice';

const key = (p: VpnPrice) => `${p.product}:${p.seats}`;

/**
 * The six monthly VPN prices (product × 3 / 5 / 10 seats, backend 1.49.0).
 * A new amount makes a new Stripe price for new buyers; people already paying
 * keep their old price.
 */
export function PricesTab() {
  const { message } = App.useApp();
  const [items, setItems] = useState<VpnPrice[]>([]);
  const [billing, setBilling] = useState(true);
  const [draft, setDraft] = useState<Record<string, number | null>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await listVpnPrices();
      setItems(r.items);
      setBilling(r.billing);
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);

  useVisiblePoll(load, 300_000);

  async function save(p: VpnPrice) {
    const amount = draft[key(p)];
    if (amount == null || amount === p.amount) return;
    setSaving(key(p));
    try {
      const r = await setVpnPrice({ product: p.product, seats: p.seats, amount });
      setItems(r.items);
      setDraft((d) => ({ ...d, [key(p)]: null }));
      message.success(`${PRODUCT_LABEL[p.product]}, up to ${p.seats} online: $${amount}/month`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSaving(null);
    }
  }

  const products: VpnProduct[] = ['logistvpn', 'pro'];
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Space>
        <RefreshButton onRefresh={load} />
        <Typography.Text type="secondary">
          A new price is for new buyers; offices already paying keep theirs.
        </Typography.Text>
      </Space>
      {!billing ? (
        <VpnNotice
          type="warning"
          title="Stripe keys missing — prices save, but cards cannot be charged"
          dismissKey="prices-no-stripe"
        />
      ) : null}
      {products.map((product) => (
        <Card key={product} size="small" title={PRODUCT_LABEL[product]}>
          <Table<VpnPrice>
            rowKey={key}
            size="small"
            pagination={false}
            dataSource={items.filter((p) => p.product === product)}
            columns={[
              {
                title: 'Plan',
                render: (_, p) => (
                  <Space>
                    Up to {p.seats} online
                    {!p.enabled ? <Tag>not offered yet</Tag> : null}
                  </Space>
                ),
              },
              {
                title: 'USD / month',
                render: (_, p) => (
                  <InputNumber
                    min={0.5}
                    max={1000}
                    step={1}
                    precision={2}
                    prefix="$"
                    value={draft[key(p)] ?? p.amount}
                    onChange={(v) => setDraft((d) => ({ ...d, [key(p)]: v }))}
                  />
                ),
              },
              {
                title: '',
                render: (_, p) => (
                  <Button
                    type="primary"
                    size="small"
                    loading={saving === key(p)}
                    disabled={draft[key(p)] == null || draft[key(p)] === p.amount}
                    onClick={() => save(p)}
                  >
                    Save
                  </Button>
                ),
              },
              {
                title: 'Set',
                render: (_, p) => (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {p.setBy ? `${p.setBy}, ` : 'default, '}
                    {p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : ''}
                    {p.stripePriceId ? '' : ' · no Stripe price yet (made on first sale)'}
                  </Typography.Text>
                ),
              },
            ]}
          />
        </Card>
      ))}
    </Space>
  );
}
