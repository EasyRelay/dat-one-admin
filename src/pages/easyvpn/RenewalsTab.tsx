import { App, Button, Card, Form, Select, Space, Table, Tag, Typography } from 'antd';
import { useCallback, useState } from 'react';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import { extractApiError } from '../../api/client';
import {
  checkVpnRenewals,
  getVpnRenewalSettings,
  listVpnRenewals,
  saveVpnRenewalSettings,
} from '../../api/vpn.api';
import type { VpnRenewAction, VpnRenewalItem, VpnRenewalSettings, VpnRenewalStatus } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { VpnNotice } from './VpnNotice';

const ACTION_LABEL: Record<VpnRenewAction, string> = {
  now: 'Renew now',
  day: 'Renew 1 day before',
  skip: "Don't renew",
};

const STATUS: Record<VpnRenewalStatus, { color: string; label: string }> = {
  pending: { color: 'gold', label: 'waiting for a choice' },
  scheduled: { color: 'blue', label: 'scheduled' },
  renewing: { color: 'processing', label: 'renewing' },
  done: { color: 'green', label: 'renewed' },
  partial: { color: 'orange', label: 'partly renewed' },
  failed: { color: 'red', label: 'failed' },
  cancelled: { color: 'default', label: 'not renewed' },
};

const fmt = (iso: string) => new Date(iso).toLocaleString();

/**
 * Renewals: plans ending within 2 days get ONE Telegram alert (toll bot). With a
 * management group, anyone there may press a choice; it is only a request, and
 * one of up to 3 approvers confirms it in a private chat. Nothing renews by itself.
 */
export function RenewalsTab() {
  const { message } = App.useApp();
  const [settings, setSettings] = useState<VpnRenewalSettings | null>(null);
  const [items, setItems] = useState<VpnRenewalItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [form] = Form.useForm<{ managementChatId: number | null; approvers: string[] }>();

  const loadSettings = useCallback(async () => {
    try {
      const s = await getVpnRenewalSettings();
      setSettings(s);
      // Never overwrite what the admin is typing.
      if (!form.isFieldsTouched()) {
        form.setFieldsValue({
          managementChatId: s.managementChat?.chatId ?? null,
          approvers: s.approvers.map((a) => (a.username ? `@${a.username}` : String(a.telegramId))),
        });
      }
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [form, message]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await listVpnRenewals());
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useVisiblePoll(load, 30_000);
  useVisiblePoll(loadSettings, 300_000);

  async function save() {
    const v = await form.validateFields();
    setSaving(true);
    try {
      const s = await saveVpnRenewalSettings({
        managementChatId: v.managementChatId ?? null,
        approvers: v.approvers ?? [],
      });
      setSettings(s);
      form.resetFields();
      form.setFieldsValue({
        managementChatId: s.managementChat?.chatId ?? null,
        approvers: s.approvers.map((a) => (a.username ? `@${a.username}` : String(a.telegramId))),
      });
      message.success('Saved');
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSaving(false);
    }
  }

  async function check() {
    setChecking(true);
    try {
      const r = await checkVpnRenewals();
      message.info(r.alerted ? `${r.alerted} plan(s) put into a new alert` : 'Nothing ends within 2 days');
      void load();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div>
      {settings && !settings.tollBotConfigured ? (
        <VpnNotice
          type="error"
          title="TOLL_BOT_TOKEN missing — alerts are plain text without buttons"
          dismissKey="renewals-no-bot"
        />
      ) : null}

      <VpnNotice
        type="info"
        title="Alert 2 days before plans end — group choice needs one approver confirm"
        detail={
          <>
            Without a group, the owner decides at once. <b>/vpn</b> shows the current state.
          </>
        }
        dismissKey="renewals-help"
      />

      <Card size="small" title="Alerts & approvers" style={{ marginBottom: 8 }} loading={!settings && loading}>
        <Form form={form} layout="vertical" className="vpn-form-row" style={{ marginBottom: 8 }}>
          <Form.Item
            name="managementChatId"
            label="Management group"
            extra="Add @easydat_bot to the group first, then refresh."
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="None: owner's private chat"
              options={(settings?.groups ?? []).map((g) => ({
                value: g.chatId,
                label: `${g.title || g.chatId}${g.botStatus && g.botStatus !== 'member' && g.botStatus !== 'administrator' ? ` (bot: ${g.botStatus})` : ''}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="approvers"
            label={`Approvers (up to ${settings?.maxApprovers ?? 3})`}
            extra="@username or Telegram id — each must /start @easydat_bot once."
            rules={[
              {
                validator: async (_, v: string[] | undefined) => {
                  if ((v?.length ?? 0) > (settings?.maxApprovers ?? 3)) throw new Error('Too many approvers');
                },
              },
            ]}
          >
            <Select mode="tags" tokenSeparators={[',', ' ']} placeholder="@name1 @name2" open={false} />
          </Form.Item>
          <Form.Item label=" ">
            <Space>
              <Button type="primary" loading={saving} onClick={() => void save()}>
                Save
              </Button>
              {settings?.approvers.length ? (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  Now: {settings.approvers.map((a) => a.name).join(', ')}
                </Typography.Text>
              ) : null}
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <div className="vpn-toolbar">
        <Button loading={checking} onClick={() => void check()}>
          Check now
        </Button>
        <RefreshButton onRefresh={() => Promise.all([load(), loadSettings()])} />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Hourly auto-check · Check now renews nothing
        </Typography.Text>
      </div>

      <Table<VpnRenewalItem>
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={items}
        pagination={false}
        columns={[
          { title: 'Created', width: 160, render: (_, r) => fmt(r.createdAt) },
          { title: 'Ends', width: 160, render: (_, r) => fmt(r.firstExpiresAt) },
          { title: 'Plans / IPs', width: 100, render: (_, r) => `${r.plans} / ${r.ips}` },
          { title: 'Cost', width: 80, render: (_, r) => `$${r.totalCost.toFixed(2)}` },
          {
            title: 'Status',
            width: 170,
            render: (_, r) => (
              <Space size={4} wrap>
                <Tag color={STATUS[r.status].color}>{STATUS[r.status].label}</Tag>
                {r.renewAt && r.status === 'scheduled' ? <Typography.Text type="secondary">{fmt(r.renewAt)}</Typography.Text> : null}
                {r.pendingSends ? <Tag color="red">{r.pendingSends} unsent</Tag> : null}
              </Space>
            ),
          },
          {
            title: 'Request / decisions',
            render: (_, r) => (
              <div>
                {r.request ? (
                  <div>
                    <Tag color="gold">waiting</Tag>
                    {r.request.byName}: {ACTION_LABEL[r.request.action]}
                  </div>
                ) : null}
                {r.decisions.map((d, i) => (
                  <div key={i}>
                    <Tag color={d.approved ? 'green' : 'red'}>{d.approved ? 'approved' : 'rejected'}</Tag>
                    {ACTION_LABEL[d.action]} · asked {d.requestedBy} · decided {d.decidedBy}{' '}
                    <Typography.Text type="secondary">{fmt(d.at)}</Typography.Text>
                  </div>
                ))}
                {!r.request && r.decisions.length === 0 ? <Typography.Text type="secondary">—</Typography.Text> : null}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
