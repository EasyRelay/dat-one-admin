import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Segmented,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import { createVpnPromoCode, deactivateVpnPromoCode, listVpnPromoCodes } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnProduct, VpnPromoCode } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { VpnNotice } from './VpnNotice';
import { PRODUCT_LABEL } from './vpnFormat';

type CodeForm = {
  code: string;
  kind: 'percent' | 'amount';
  value: number;
  maxRedemptions?: number | null;
  expiresAt?: Dayjs | null;
  note?: string;
};

const discount = (c: VpnPromoCode) => (c.percentOff != null ? `${c.percentOff}%` : `$${c.amountOff}`);

/**
 * VPN promo codes (backend 1.51.0): a one-time discount on the first payment
 * of an office, separately for Easy DAT Pro VPN and LogistVPN (a Pro code does
 * not work for LogistVPN). Customers type them on the Stripe payment page.
 */
export function PromoCodesTab() {
  const { message } = App.useApp();
  const [product, setProduct] = useState<VpnProduct>('logistvpn');
  const [items, setItems] = useState<VpnPromoCode[]>([]);
  const [billing, setBilling] = useState(true);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<CodeForm>();
  const kind = Form.useWatch('kind', form);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await listVpnPromoCodes(product);
      setItems(r.items);
      setBilling(r.billing);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setLoading(false);
    }
  }, [product, message]);

  useVisiblePoll(load, 120_000);

  async function create() {
    const v = await form.validateFields();
    setSaving(true);
    try {
      const c = await createVpnPromoCode({
        code: v.code.trim().toUpperCase(),
        product,
        ...(v.kind === 'percent' ? { percentOff: v.value } : { amountOff: v.value }),
        ...(v.maxRedemptions ? { maxRedemptions: v.maxRedemptions } : {}),
        ...(v.expiresAt ? { expiresAt: v.expiresAt.endOf('day').toISOString() } : {}),
        ...(v.note?.trim() ? { note: v.note.trim() } : {}),
      });
      message.success(`${c.code}: ${discount(c)} off the first payment, ${PRODUCT_LABEL[c.product]} only`);
      setOpen(false);
      form.resetFields();
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSaving(false);
    }
  }

  async function turnOff(id: string) {
    try {
      await deactivateVpnPromoCode(id);
      message.success('Code switched off');
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    }
  }

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }}>
      <Space wrap>
        <Segmented
          value={product}
          onChange={(v) => setProduct(v === 'pro' ? 'pro' : 'logistvpn')}
          options={[
            { value: 'logistvpn', label: 'LogistVPN' },
            { value: 'pro', label: 'Easy DAT Pro VPN' },
          ]}
        />
        <RefreshButton onRefresh={load} />
        <Button type="primary" onClick={() => setOpen(true)} disabled={!billing}>
          New code for {PRODUCT_LABEL[product]}
        </Button>
      </Space>
      <Typography.Text type="secondary">
        One-time discount on the first payment of a VPN office. The customer types the code on the Stripe payment
        page; it works only for {PRODUCT_LABEL[product]}.
      </Typography.Text>
      {!billing ? (
        <VpnNotice
          type="warning"
          title="Stripe keys missing — promo codes cannot be created"
          dismissKey="promo-no-stripe"
        />
      ) : null}
      <Table<VpnPromoCode>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={items}
        pagination={{ pageSize: 25 }}
        columns={[
          {
            title: 'Code',
            render: (_, c) => (
              <Typography.Text strong copyable>
                {c.code}
              </Typography.Text>
            ),
          },
          { title: 'Discount', render: (_, c) => `${discount(c)} once` },
          {
            title: 'Bought with it',
            render: (_, c) =>
              c.buyers === 0 ? (
                <Typography.Text type="secondary">nobody yet</Typography.Text>
              ) : (
                <Tooltip
                  title={
                    <div>
                      {c.buyerEmails.map((e) => (
                        <div key={e}>{e}</div>
                      ))}
                      {c.buyers > c.buyerEmails.length ? <div>…and {c.buyers - c.buyerEmails.length} more</div> : null}
                    </div>
                  }
                >
                  <span>
                    <b>{c.buyers}</b> {c.buyers === 1 ? 'person' : 'people'} · {c.offices} office{c.offices === 1 ? '' : 's'} · $
                    {c.paid}
                  </span>
                </Tooltip>
              ),
          },
          {
            title: 'Used (Stripe)',
            render: (_, c) => `${c.timesRedeemed ?? '?'}${c.maxRedemptions ? ` / ${c.maxRedemptions}` : ''}`,
          },
          { title: 'Ends', render: (_, c) => (c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'no end') },
          { title: 'For', render: (_, c) => c.note ?? '—' },
          { title: 'Status', render: (_, c) => (c.active ? <Tag color="green">active</Tag> : <Tag>off</Tag>) },
          {
            title: 'Made',
            render: (_, c) => (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {new Date(c.createdAt).toLocaleDateString()}
                {c.createdBy ? ` · ${c.createdBy}` : ''}
              </Typography.Text>
            ),
          },
          {
            title: '',
            render: (_, c) =>
              c.active ? (
                <Popconfirm title={`Switch ${c.code} off for good?`} onConfirm={() => turnOff(c.id)}>
                  <Button size="small" danger>
                    Switch off
                  </Button>
                </Popconfirm>
              ) : null,
          },
        ]}
      />
      <Modal
        title={`New promo code · ${PRODUCT_LABEL[product]}`}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={create}
        okText="Make code"
        confirmLoading={saving}
      >
        <Form form={form} layout="vertical" initialValues={{ kind: 'percent', value: 20 }}>
          <Form.Item
            name="code"
            label="Code (what the customer types)"
            rules={[{ required: true, pattern: /^[A-Za-z0-9]{3,30}$/, message: '3–30 letters and digits' }]}
          >
            <Input placeholder="JOHN20" style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <Form.Item name="kind" label="Discount on the first payment">
            <Radio.Group
              options={[
                { value: 'percent', label: 'Percent' },
                { value: 'amount', label: 'Dollars' },
              ]}
            />
          </Form.Item>
          <Form.Item name="value" rules={[{ required: true }]}>
            <InputNumber
              min={kind === 'amount' ? 0.5 : 1}
              max={kind === 'amount' ? 1000 : 100}
              precision={2}
              prefix={kind === 'amount' ? '$' : undefined}
              suffix={kind === 'amount' ? undefined : '%'}
              style={{ width: 160 }}
            />
          </Form.Item>
          <Form.Item name="maxRedemptions" label="How many times in total (empty = no limit)">
            <InputNumber min={1} max={100000} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="expiresAt" label="Works until (empty = no end)">
            <DatePicker />
          </Form.Item>
          <Form.Item name="note" label="Who it is for (note)">
            <Input maxLength={200} placeholder="Instagram @name" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
