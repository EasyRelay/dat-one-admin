import { QuestionCircleOutlined } from '@ant-design/icons';
import { Alert, App, Button, Checkbox, Form, Input, InputNumber, Modal, Radio, Segmented, Select, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { extractApiError } from '../../api/client';
import { createVpnComp, endVpnSubscription, listVpnPrices, listVpnSubscriptions } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnPrice, VpnProduct, VpnSubscriptionAdmin, VpnSubscriptionStatus } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { useVpnText } from './vpnI18n';
import { OFFICE_STATUS as STATUS, PRODUCT_COLOR, PRODUCT_LABEL, dateTime, fromNow } from './vpnFormat';


/** A column title with a "?" that explains it. */
const help = (title: string, text: string): ReactNode => (
  <Space size={4}>
    {title}
    <Tooltip title={text}>
      <QuestionCircleOutlined style={{ opacity: 0.55 }} />
    </Tooltip>
  </Space>
);

type CompForm = { email: string; product: VpnProduct; seats: number; label?: string; days?: number | null };

/**
 * Offices (VPN subscriptions, backend 1.48.0): one IP, N people online at once, an owner and
 * members. Here: every office with its status and members, a free office for
 * a tester, and ending one now.
 */
export function OfficesTab() {
  const { message } = App.useApp();
  const [items, setItems] = useState<VpnSubscriptionAdmin[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<VpnSubscriptionStatus | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [product, setProduct] = useState<VpnProduct | 'all'>('all');
  const t = useVpnText();
  const [compOpen, setCompOpen] = useState(false);
  /** "End office" window: which office, and what happens to its IP. */
  const [ending, setEnding] = useState<VpnSubscriptionAdmin | null>(null);
  const [restIp, setRestIp] = useState(true);
  const [refund, setRefund] = useState(false);
  const [endBusy, setEndBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<CompForm>();
  /** The plans' numbers are set in the admins (backend 1.85.0). */
  const [plans, setPlans] = useState<VpnPrice[]>([]);
  const compProduct = Form.useWatch('product', form);
  const ofProduct = plans.filter((p) => p.product === compProduct).map((p) => p.seats);
  const seatChoices = ofProduct.length ? ofProduct : [3, 5, 10];

  useEffect(() => {
    if (!compOpen) return;
    listVpnPrices()
      .then((r) => setPlans(r.items))
      .catch(() => undefined); // the server refuses a number it does not sell
  }, [compOpen]);
  useEffect(() => {
    const now = plans.filter((p) => p.product === compProduct).map((p) => p.seats);
    if (now.length && !now.includes(form.getFieldValue('seats') as number)) form.setFieldValue('seats', now[1] ?? now[0]);
  }, [plans, compProduct, form]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(
        await listVpnSubscriptions({
          status,
          ...(product !== 'all' ? { product } : {}),
          ...(email.trim() ? { email: email.trim() } : {}),
        }),
      );
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setLoading(false);
    }
  }, [status, email, product, message]);

  useVisiblePoll(load, 60_000);

  async function giveComp() {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await createVpnComp({
        email: v.email.trim(),
        product: v.product,
        seats: v.seats,
        ...(v.label?.trim() ? { label: v.label.trim() } : {}),
        ...(v.days ? { days: v.days } : {}),
      });
      message.success('Free office given');
      setCompOpen(false);
      form.resetFields();
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSaving(false);
    }
  }

  async function end() {
    if (!ending) return;
    setEndBusy(true);
    try {
      const { lastPayment } = await endVpnSubscription(ending.id, restIp, refund);
      const back = refund && lastPayment?.refundedAmount ? ` $${lastPayment.refundedAmount.toFixed(2)} goes back to the card.` : '';
      message.success((restIp ? 'Office ended. Its IP rests.' : 'Office ended. Its IP is free now.') + back);
      setEnding(null);
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setEndBusy(false);
    }
  }

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Space wrap>
        <Segmented<VpnProduct | 'all'>
          value={product}
          onChange={setProduct}
          options={[
            { label: 'All products', value: 'all' },
            { label: 'LogistVPN', value: 'logistvpn' },
            { label: 'Easy DAT Pro', value: 'pro' },
          ]}
        />
        <Select
          allowClear
          placeholder="Any status"
          style={{ width: 170 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
        />
        <Input.Search
          allowClear
          placeholder="Owner email (exact)"
          style={{ width: 260 }}
          onSearch={(v) => setEmail(v)}
        />
        <RefreshButton onRefresh={load} />
        <Button type="primary" onClick={() => setCompOpen(true)}>
          Give a free office
        </Button>
      </Space>
      <Table<VpnSubscriptionAdmin>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={items}
        pagination={{ pageSize: 25 }}
        columns={[
          {
            title: 'Office',
            render: (_, r) => (
              <Space orientation="vertical" size={0}>
                <Typography.Text strong>{r.label || r.exitIp || `Office · up to ${r.seats} online`}</Typography.Text>
                {r.exitIp ? (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {r.exitIp}
                  </Typography.Text>
                ) : r.ipPending ?? r.status !== 'ended' ? (
                  <Typography.Text type="warning" style={{ fontSize: 12 }}>
                    IP being prepared
                  </Typography.Text>
                ) : (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    no IP
                  </Typography.Text>
                )}
              </Space>
            ),
          },
          { title: 'Owner', dataIndex: 'ownerEmail' },
          {
            title: 'Product',
            render: (_, r) => <Tag color={PRODUCT_COLOR[r.product]}>{PRODUCT_LABEL[r.product]}</Tag>,
          },
          {
            title: help('People', t('col.seats')),
            render: (_, r) => (
              <Tooltip
                title={
                  <div>
                    {r.members.map((m) => (
                      <div key={m.email}>
                        {m.email}
                        {m.role === 'member' ? '' : ` (${m.role})`}
                        {m.vpnOn ? ' · online' : ''}
                        {m.blocked ? ' · blocked' : ''}
                      </div>
                    ))}
                    {r.activeInvites ? <div>{r.activeInvites} live token(s)</div> : null}
                  </div>
                }
              >
                <span style={{ whiteSpace: 'nowrap' }}>
                  {r.members.length}
                  {r.activeInvites ? ` +${r.activeInvites}` : ''} · {r.members.filter((m) => m.vpnOn).length}/{r.seats} online
                </span>
              </Tooltip>
            ),
          },
          {
            title: help('Status', t('col.status')),
            render: (_, r) => (
              <Space size={4}>
                <Tooltip title={t(`status.${r.status}`)}>
                  <Tag color={STATUS[r.status].color}>{STATUS[r.status].label}</Tag>
                </Tooltip>
                {r.source === 'comp' ? <Tag>free (support)</Tag> : null}
                {r.cancelAtPeriodEnd ? (
                  <Tooltip title={t('status.cancelling')}>
                    <Tag color="orange">ends {dateTime(r.periodEnd)}</Tag>
                  </Tooltip>
                ) : null}
              </Space>
            ),
          },
          {
            title: help('Card', t('col.card')),
            render: (_, r) =>
              r.source === 'comp' || r.hasCard === undefined ? (
                '—'
              ) : r.hasCard ? (
                <Tag color="green">card on file</Tag>
              ) : (
                <Typography.Text type="secondary">no card</Typography.Text>
              ),
          },
          { title: help('Ends / renews', t('col.ends')), render: (_, r) =>
              r.source === 'comp' && !r.periodEnd ? (
                'no end'
              ) : (
                <Tooltip title={fromNow(r.periodEnd)}>
                  <span style={{ whiteSpace: 'nowrap' }}>{dateTime(r.periodEnd)}</span>
                </Tooltip>
              ) },
          { title: 'Created', render: (_, r) => <span style={{ whiteSpace: 'nowrap' }}>{dateTime(r.createdAt)}</span> },
          {
            title: '',
            render: (_, r) =>
              r.status === 'ended' ? null : (
                <Space>
                  <Tooltip title={t('end.tip')}>
                    <Button
                      size="small"
                      danger
                      onClick={() => {
                        setRestIp(true);
                        setRefund(false);
                        setEnding(r);
                      }}
                    >
                      End office…
                    </Button>
                  </Tooltip>
                </Space>
              ),
          },
        ]}
      />
      <Modal
        title={`End office${ending ? ` · ${ending.label || ending.exitIp || ending.ownerEmail}` : ''}`}
        open={!!ending}
        onCancel={() => setEnding(null)}
        onOk={() => void end()}
        okText={refund ? 'Refund and end office' : 'End office now'}
        okButtonProps={{ danger: true }}
        confirmLoading={endBusy}
      >
        <Typography.Paragraph>{t('end.intro')}</Typography.Paragraph>
        <ul style={{ paddingLeft: 18, marginTop: 0 }}>
          <li>
            {ending?.ipPending
              ? t('end.membersNoIp', { n: ending.members.length })
              : t('end.members', { n: ending?.members.length ?? 0 })}
          </li>
          <li>{ending?.hasCard ? t('end.card') : t('end.nocard')}</li>
          <li>{t('end.noBack')}</li>
        </ul>
        {ending?.ipPending ? (
          // No IP yet: nothing to rest or free; ending takes it out of the IP queue.
          <Alert type="info" showIcon message={t('end.noIp')} />
        ) : (
          <>
            <Typography.Paragraph strong style={{ marginBottom: 6 }}>
              {t('end.ipQ')}
              {ending?.exitIp ? ` (${ending.exitIp})` : ''}?
            </Typography.Paragraph>
            <Radio.Group value={restIp} onChange={(e) => setRestIp(e.target.value === true)} style={{ width: '100%' }}>
              <Space orientation="vertical">
                <Radio value={true}>
                  <b>{t('end.rest')}</b> {t('end.restRec')}
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{t('end.restHint')}</div>
                </Radio>
                <Radio value={false}>
                  <b>{t('end.free')}</b>
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{t('end.freeHint')}</div>
                </Radio>
              </Space>
            </Radio.Group>
          </>
        )}
        {ending?.lastPayment && !ending.lastPayment.refundedAt ? (
          <Checkbox checked={refund} onChange={(e) => setRefund(e.target.checked)} style={{ marginTop: 14 }}>
            Refund the last payment, ${ending.lastPayment.amount.toFixed(2)} from {dateTime(ending.lastPayment.paidAt)}
            <div style={{ fontSize: 12, opacity: 0.7 }}>{t('end.refund')}</div>
          </Checkbox>
        ) : null}
      </Modal>
      <Modal
        title="Give a free office"
        open={compOpen}
        onCancel={() => setCompOpen(false)}
        onOk={giveComp}
        okText="Give"
        confirmLoading={saving}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('give.title')}
          description={t('give.text')}
        />
        <Form form={form} layout="vertical" initialValues={{ product: 'logistvpn', seats: 5 }}>
          <Form.Item name="email" label="Owner email" extra={t('give.email')} rules={[{ required: true, type: 'email' }]}>
            <Input placeholder="owner@company.com" />
          </Form.Item>
          <Form.Item name="product" label="Product" extra={t('give.product')} rules={[{ required: true }]}>
            <Select options={[{ value: 'logistvpn', label: 'LogistVPN' }, { value: 'pro', label: 'Easy DAT Pro' }]} />
          </Form.Item>
          <Form.Item name="seats" label="Online at the same time" extra={t('give.people')} rules={[{ required: true }]}>
            <Select options={seatChoices.map((n) => ({ value: n, label: `${n} people` }))} />
          </Form.Item>
          <Form.Item name="label" label="Office name (optional)">
            <Input maxLength={40} />
          </Form.Item>
          <Form.Item name="days" label="Days" extra={t('give.days')}>
            <InputNumber min={1} max={3650} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
