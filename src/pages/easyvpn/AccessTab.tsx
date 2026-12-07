import { Alert, App, Button, Empty, Input, Modal, Popconfirm, Segmented, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useMemo, useState } from 'react';
import { extractApiError } from '../../api/client';
import { grantVpnAccess, listVpnAccess, revokeVpnAccess, updateVpnAccess } from '../../api/vpn.api';
import { AccountPicker } from '../../components/AccountPicker';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnAccessAccount, VpnRouteMode } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { ago, formatBytes } from './vpnFormat';

/**
 * Who sees and uses the VPN in Easy DAT while it is being tested. An account
 * not on this list never sees the VPN section (backend `vpnAllowed: false`).
 */
export function AccessTab() {
  const { message } = App.useApp();
  const [items, setItems] = useState<VpnAccessAccount[] | null>(null);
  const [picked, setPicked] = useState<{ id: string; email: string } | null>(null);
  /** Remounts the picker after a grant, so it starts empty again. */
  const [pickerKey, setPickerKey] = useState(0);
  const [editing, setEditing] = useState<VpnAccessAccount | null>(null);
  const hasVpn = useMemo(() => new Set((items ?? []).map((r) => r.userId)), [items]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await listVpnAccess());
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);
  useVisiblePoll(load, 30_000);

  async function add() {
    const value = picked?.email;
    if (!value) return;
    setBusy(true);
    try {
      setItems(await grantVpnAccess(value));
      setPicked(null);
      setPickerKey((k) => k + 1);
      message.success(`${value} can now see and use the VPN`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: VpnAccessAccount) {
    setBusy(true);
    try {
      setItems(await revokeVpnAccess(row.userId));
      message.success(`VPN taken away from ${row.email}`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnsType<VpnAccessAccount> = [
    {
      title: 'Account',
      render: (_, r) => (
        <div>
          <div>{r.email}</div>
          {r.name ? <Typography.Text type="secondary">{r.name}</Typography.Text> : null}
        </div>
      ),
    },
    { title: 'Plan', render: (_, r) => r.plan ?? <Typography.Text type="secondary">none</Typography.Text> },
    {
      title: 'IP',
      render: (_, r) =>
        r.assignment ? (
          <Space size={4} wrap>
            <Tag color="blue">{r.assignment.state ?? '?'}</Tag>
            <span>{r.assignment.exitIp}</span>
            {r.assignment.city ? <Typography.Text type="secondary">{r.assignment.city}</Typography.Text> : null}
          </Space>
        ) : (
          <Typography.Text type="secondary">state not picked yet</Typography.Text>
        ),
    },
    {
      title: 'Routes',
      render: (_, r) => (
        <Space size={4} wrap>
          {r.mode === 'dat' ? <Tag color="purple">DAT only</Tag> : <Tag>Whole browser</Tag>}
          {r.bypassHosts.length ? <Typography.Text type="secondary">{r.bypassHosts.length} bypassed</Typography.Text> : null}
        </Space>
      ),
    },
    { title: 'Last VPN traffic', render: (_, r) => ago(r.lastVpnAt) },
    {
      title: 'Today',
      render: (_, r) => (r.todayUp || r.todayDown ? `↑ ${formatBytes(r.todayUp)} · ↓ ${formatBytes(r.todayDown)}` : '—'),
    },
    {
      title: '',
      width: 190,
      render: (_, r) => (
        <Space>
        <Button size="small" onClick={() => setEditing(r)}>
          Settings
        </Button>
        <Popconfirm
          title="Take the VPN away?"
          description="Its VPN stops at once. The IP stays with the account."
          onConfirm={() => void remove(r)}
        >
          <Button danger size="small" disabled={busy}>
            Remove
          </Button>
        </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space wrap style={{ width: '100%', marginBottom: 16 }}>
        <Space.Compact style={{ width: 520, maxWidth: '100%' }}>
          <AccountPicker
            key={pickerKey}
            style={{ flex: 1, minWidth: 0 }}
            placeholder="Pick an Easy DAT account (type email or name)"
            disabledIds={hasVpn}
            note="already has the VPN"
            onPick={(u) => setPicked(u ? { id: u.id, email: u.email } : null)}
          />
          <Button type="primary" loading={busy} disabled={!picked} onClick={() => void add()}>
            Give VPN
          </Button>
        </Space.Compact>
        <RefreshButton onRefresh={load} />
      </Space>
      <Table<VpnAccessAccount>
        rowKey="userId"
        loading={items === null}
        dataSource={items ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: <Empty description="Nobody has the VPN yet" /> }}
      />
      <RoutesModal
        account={editing}
        onClose={() => setEditing(null)}
        onSaved={(list) => {
          setItems(list);
          setEditing(null);
        }}
      />
    </div>
  );
}

/**
 * One account's routes: what goes through the VPN (the extension has no
 * switch for it) and which sites skip it. The extension picks a change up the
 * next time it reads its status (popup opened, VPN switched on, hourly).
 */
function RoutesModal({
  account,
  onClose,
  onSaved,
}: {
  account: VpnAccessAccount | null;
  onClose: () => void;
  onSaved: (list: VpnAccessAccount[]) => void;
}) {
  const { message } = App.useApp();
  const [mode, setMode] = useState<VpnRouteMode>('all');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<string | null>(null);

  // Load the account's values each time the window opens for it.
  if (account && openedFor !== account.userId) {
    setOpenedFor(account.userId);
    setMode(account.mode);
    setText(account.bypassHosts.join('\n'));
    setError(null);
  }
  if (!account && openedFor !== null) setOpenedFor(null);

  async function save() {
    if (!account) return;
    setBusy(true);
    setError(null);
    try {
      const bypassHosts = text
        .split(/[\n,]+/)
        .map((l) => l.trim())
        .filter(Boolean);
      const list = await updateVpnAccess(account.userId, { mode, bypassHosts });
      message.success(`Saved for ${account.email}`);
      onSaved(list);
    } catch (e) {
      setError(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  const count = text.split(/[\n,]+/).filter((l) => l.trim()).length;

  return (
    <Modal
      open={!!account}
      title={`VPN routes · ${account?.email ?? ''}`}
      okText="Save"
      confirmLoading={busy}
      onOk={() => void save()}
      onCancel={onClose}
      width={600}
      destroyOnHidden
    >
      <Typography.Paragraph strong style={{ marginBottom: 6 }}>
        What goes through the VPN
      </Typography.Paragraph>
      <Segmented<VpnRouteMode>
        value={mode}
        onChange={setMode}
        options={[
          { label: 'Whole browser', value: 'all' },
          { label: 'DAT only', value: 'dat' },
        ]}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 6 }}>
        {mode === 'all'
          ? 'Every site goes through the VPN, except the bypass list below. The safe choice.'
          : 'Only *.dat.com and the hosts ticked under Domains go through the VPN; every other site sees the real IP.'}
      </Typography.Paragraph>

      <Typography.Paragraph strong style={{ marginBottom: 6, marginTop: 16 }}>
        Bypass list ({count}) — these sites skip the VPN
      </Typography.Paragraph>
      <Input.TextArea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'One per line, as many as you need:\ngoogle.com\n*.youtube.com\nhttps://mail.example.com'}
        style={{ fontFamily: 'monospace' }}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 6, marginBottom: 0 }}>
        A host also covers its subdomains (google.com = mail.google.com too). Links are cut to their host. DAT (dat.com)
        and ipinfo.io can never be bypassed.
      </Typography.Paragraph>
      {error ? <Alert type="error" showIcon style={{ marginTop: 12 }} message={error} /> : null}
    </Modal>
  );
}
