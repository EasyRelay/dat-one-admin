import { Alert, App, Button, Empty, Input, Modal, Popconfirm, Segmented, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { extractApiError } from '../../api/client';
import { endVpnSubscription, grantVpnAccess, listVpnAccess, revokeVpnAccess, unblockVpnAccess, updateVpnAccess } from '../../api/vpn.api';
import { AccountPicker } from '../../components/AccountPicker';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnAccessAccount, VpnAccountOffice, VpnProduct, VpnRouteMode } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { OFFICE_STATUS, PRODUCT_COLOR, PRODUCT_LABEL, ago, dateTime, formatBytes, fromNow } from './vpnFormat';
import { useVpnText } from './vpnI18n';

type Show = 'all' | 'ip' | 'waiting' | 'blocked';

/** The account's offices (backend 1.56.0); an older backend: its one IP as a pseudo office. */
const officesOf = (r: VpnAccessAccount): VpnAccountOffice[] => r.offices ?? [];

/** "2 IPs · 1 being prepared" for the IPs column. */
function ipSummary(r: VpnAccessAccount) {
  const offices = officesOf(r);
  if (!r.offices) {
    return r.assignment?.exitIp ? <span>{r.assignment.exitIp}</span> : <Typography.Text type="secondary">no IP</Typography.Text>;
  }
  if (offices.length === 0) return <Typography.Text type="secondary">no office</Typography.Text>;
  const ready = offices.filter((o) => o.exitIp);
  const waiting = offices.filter((o) => o.ipPending);
  // One line (owner 2026-12-18: rows were too tall); the IPs show on hover.
  return (
    <Tooltip title={ready.length ? ready.map((o) => o.exitIp).join(', ') : undefined}>
      <span style={{ whiteSpace: 'nowrap' }}>
        {offices.length} {offices.length === 1 ? 'office' : 'offices'}
        {ready.length ? ` · ${ready.length} IP${ready.length === 1 ? '' : 's'}` : ''}
        {waiting.length ? (
          <Typography.Text type="warning">{` · ${waiting.length} waiting`}</Typography.Text>
        ) : null}
      </span>
    </Tooltip>
  );
}

/** A small tag that keeps a row one line high. */
const TAG_SM: CSSProperties = { marginInlineEnd: 0, fontSize: 11, lineHeight: '16px', paddingInline: 5 };

/** One office of the account, in its expanded row (+ "Cancel" for one waiting for an IP). */
const officeColumnsWith = (
  t: ReturnType<typeof useVpnText>,
  onCancel: (o: VpnAccountOffice) => void,
): ColumnsType<VpnAccountOffice> => [
  {
    title: 'Office',
    render: (_, o) => (
      <span style={{ whiteSpace: 'nowrap' }}>
        <Typography.Text strong>{o.label || `Office · up to ${o.seats} online`}</Typography.Text>{' '}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {o.role === 'owner' ? '· owner' : `· ${o.role} (owner ${o.ownerEmail})`}
        </Typography.Text>
      </span>
    ),
  },
  {
    title: 'Product',
    render: (_, o) => (
      <Tag color={PRODUCT_COLOR[o.product]} style={TAG_SM}>
        {PRODUCT_LABEL[o.product]}
      </Tag>
    ),
  },
  {
    title: 'IP',
    render: (_, o) =>
      o.exitIp ? o.exitIp : o.ipPending ? <Typography.Text type="warning">being prepared</Typography.Text> : '—',
  },
  { title: 'People', render: (_, o) => `${o.membersCount} · up to ${o.seats} online` },
  {
    title: 'Status',
    render: (_, o) => (
      <Space size={4} style={{ whiteSpace: 'nowrap' }}>
        <Tooltip title={t(`status.${o.status}`)}>
          <Tag color={OFFICE_STATUS[o.status].color} style={TAG_SM}>
            {OFFICE_STATUS[o.status].label}
          </Tag>
        </Tooltip>
        {o.source === 'comp' ? <Tag style={TAG_SM}>free (support)</Tag> : null}
        {o.cancelAtPeriodEnd ? (
          <Tooltip title={t('status.cancelling')}>
            <Tag color="orange" style={TAG_SM}>
              ends {dateTime(o.periodEnd)}
            </Tag>
          </Tooltip>
        ) : null}
      </Space>
    ),
  },
  {
    title: 'Card',
    render: (_, o) =>
      o.source === 'comp' ? (
        '—'
      ) : o.hasCard ? (
        <Tag color="green" style={TAG_SM}>
          card on file
        </Tag>
      ) : (
        <Typography.Text type="secondary">no card</Typography.Text>
      ),
  },
  {
    title: 'Ends / renews',
    render: (_, o) =>
      o.source === 'comp' && !o.periodEnd ? (
        'no end'
      ) : (
        <Tooltip title={fromNow(o.periodEnd)}>
          <span style={{ whiteSpace: 'nowrap' }}>{dateTime(o.periodEnd)}</span>
        </Tooltip>
      ),
  },
  {
    title: '',
    width: 110,
    render: (_, o) =>
      o.ipPending ? (
        <Tooltip title={t('acc.cancelTip')}>
          <Button size="small" danger onClick={() => onCancel(o)}>
            Cancel
          </Button>
        </Tooltip>
      ) : null,
  },
];

/**
 * Accounts that use the VPN (backend 1.56.0): one row per account with ALL its
 * offices — an account may own several IPs and be a member of other offices.
 * Blocked accounts stay listed so they can be unblocked. Settings = routes and
 * the admin bypass list; "Give free VPN" lifts a block and, with no running
 * office, gives a free one.
 */
export function AccessTab() {
  const { message } = App.useApp();
  const [items, setItems] = useState<VpnAccessAccount[] | null>(null);
  const [picked, setPicked] = useState<{ id: string; email: string } | null>(null);
  /** Remounts the picker after a grant, so it starts empty again. */
  const [pickerKey, setPickerKey] = useState(0);
  const [editing, setEditing] = useState<VpnAccessAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [product, setProduct] = useState<VpnProduct | 'all'>('all');
  const [show, setShow] = useState<Show>('all');
  /** Open account rows: painted apart from their office rows. */
  const [openRows, setOpenRows] = useState<string[]>([]);
  const t = useVpnText();
  const { modal } = App.useApp();
  const hasVpn = useMemo(
    () => new Set((items ?? []).filter((r) => !r.blocked && officesOf(r).length > 0).map((r) => r.userId)),
    [items],
  );

  const load = useCallback(async () => {
    try {
      setItems(await listVpnAccess());
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);
  useVisiblePoll(load, 30_000);

  async function give(email: string) {
    setBusy(true);
    try {
      setItems(await grantVpnAccess(email));
      setPicked(null);
      setPickerKey((k) => k + 1);
      message.success(`${email} can use the VPN`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  /** Close an office that still waits for an IP (ends it for everyone on it, stops its Stripe charges). */
  function cancelOffice(o: VpnAccountOffice) {
    modal.confirm({
      title: t('acc.cancelTitle'),
      content: t('acc.cancelText', {
        n: o.membersCount,
        owner: o.ownerEmail,
        card: o.hasCard ? t('acc.cancelCard') : t('acc.cancelNoCard'),
      }),
      okText: 'Cancel office',
      okButtonProps: { danger: true },
      cancelText: 'Keep it',
      onOk: async () => {
        try {
          await endVpnSubscription(o.subscriptionId, true);
          message.success('Office cancelled');
          await load();
        } catch (e) {
          message.error(extractApiError(e));
        }
      },
    });
  }

  async function unblockGuest(row: VpnAccessAccount) {
    setBusy(true);
    try {
      setItems(await unblockVpnAccess(row.userId));
      message.success(`VPN unblocked for ${row.email}`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  async function block(row: VpnAccessAccount) {
    setBusy(true);
    try {
      setItems(await revokeVpnAccess(row.userId));
      message.success(`VPN blocked for ${row.email}`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter((r) => {
      const offices = officesOf(r);
      if (q && !r.email.toLowerCase().includes(q) && !(r.name ?? '').toLowerCase().includes(q)) return false;
      if (product !== 'all' && !(r.products ?? []).includes(product) && !offices.some((o) => o.product === product)) return false;
      if (show === 'ip' && !offices.some((o) => o.exitIp) && !(!r.offices && r.assignment)) return false;
      if (show === 'waiting' && !offices.some((o) => o.ipPending)) return false;
      if (show === 'blocked' && !r.blocked) return false;
      return true;
    });
  }, [items, search, product, show]);

  const counts = useMemo(() => {
    const all = items ?? [];
    return {
      waiting: all.filter((r) => officesOf(r).some((o) => o.ipPending)).length,
      blocked: all.filter((r) => r.blocked).length,
    };
  }, [items]);

  const columns: ColumnsType<VpnAccessAccount> = [
    {
      title: 'Account',
      render: (_, r) => (
        <Space size={6} style={{ whiteSpace: 'nowrap' }}>
          <Tooltip title={r.name ?? undefined}>
            <span>{r.email}</span>
          </Tooltip>
          {r.guest ? <Tag style={TAG_SM}>guest</Tag> : null}
          {r.blocked ? <Tag color="red" style={TAG_SM}>blocked</Tag> : null}
          {(r.products ?? []).map((p) => (
            <Tag key={p} color={PRODUCT_COLOR[p]} style={TAG_SM}>
              {PRODUCT_LABEL[p]}
            </Tag>
          ))}
        </Space>
      ),
    },
    { title: 'Offices & IPs', render: (_, r) => ipSummary(r) },
    {
      title: 'Routes',
      render: (_, r) => (
        <Space size={4} style={{ whiteSpace: 'nowrap' }}>
          {r.mode === 'dat' ? (
            <Tag color="purple" style={TAG_SM}>
              DAT only
            </Tag>
          ) : (
            <Tag style={TAG_SM}>Whole browser</Tag>
          )}
          {r.bypassHosts.length ? <Typography.Text type="secondary">+{r.bypassHosts.length} bypassed</Typography.Text> : null}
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
        // A click on a button must not open / close the row.
        <Space onClick={(e) => e.stopPropagation()}>
          <Tooltip title={t('acc.routes')}>
            <Button size="small" onClick={() => setEditing(r)}>
              Routes
            </Button>
          </Tooltip>
          {r.blocked ? (
            <Tooltip title={t(r.guest ? 'acc.unblockGuest' : 'acc.unblock')}>
              <Button size="small" type="primary" ghost disabled={busy} onClick={() => void (r.guest ? unblockGuest(r) : give(r.email))}>
                Unblock
              </Button>
            </Tooltip>
          ) : (
            <Popconfirm
              title={t('acc.blockTitle')}
              description={<div style={{ maxWidth: 320 }}>{t(r.guest ? 'acc.blockGuest' : 'acc.blockText')}</div>}
              onConfirm={() => void block(r)}
            >
              <Button danger size="small" disabled={busy}>
                Block
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Space wrap style={{ width: '100%', marginBottom: 12, justifyContent: 'space-between' }}>
        <Space wrap>
          <Input.Search
            allowClear
            placeholder="Search email or name"
            style={{ width: 240 }}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Segmented<VpnProduct | 'all'>
            value={product}
            onChange={setProduct}
            options={[
              { label: 'All products', value: 'all' },
              { label: 'LogistVPN', value: 'logistvpn' },
              { label: 'Easy DAT Pro', value: 'pro' },
            ]}
          />
          <Segmented<Show>
            value={show}
            onChange={setShow}
            options={[
              { label: 'Everyone', value: 'all' },
              { label: 'With an IP', value: 'ip' },
              { label: `Waiting for IP${counts.waiting ? ` (${counts.waiting})` : ''}`, value: 'waiting' },
              { label: `Blocked${counts.blocked ? ` (${counts.blocked})` : ''}`, value: 'blocked' },
            ]}
          />
        </Space>
        <Space wrap>
          <Space.Compact style={{ width: 420, maxWidth: '100%' }}>
            <AccountPicker
              key={pickerKey}
              style={{ flex: 1, minWidth: 0 }}
              placeholder="Give free VPN to an account (email or name)"
              disabledIds={hasVpn}
              note="already has the VPN"
              onPick={(u) => setPicked(u ? { id: u.id, email: u.email } : null)}
            />
            <Tooltip title={t('acc.give')}>
              <Button type="primary" loading={busy} disabled={!picked} onClick={() => picked && void give(picked.email)}>
                Give
              </Button>
            </Tooltip>
          </Space.Compact>
          <RefreshButton onRefresh={load} />
        </Space>
      </Space>
      <Table<VpnAccessAccount>
        rowKey="userId"
        size="small"
        loading={items === null}
        dataSource={rows}
        columns={columns}
        pagination={{ pageSize: 25, hideOnSinglePage: true }}
        rowClassName={(r) =>
          [officesOf(r).length > 0 ? 'vpn-acc-clickable' : '', openRows.includes(r.userId) ? 'vpn-acc-open' : '']
            .filter(Boolean)
            .join(' ')
        }
        expandable={{
          expandedRowKeys: openRows,
          // Owner 2026-12-18: no +/− column; a click on the row opens it.
          showExpandColumn: false,
          expandRowByClick: true,
          onExpandedRowsChange: (keys) => setOpenRows(keys.map(String)),
          expandedRowClassName: () => 'vpn-acc-offices',
          rowExpandable: (r) => officesOf(r).length > 0,
          expandedRowRender: (r) => (
            <div className="vpn-office-box">
              <Table<VpnAccountOffice>
                className="vpn-office-subtable"
                rowKey="subscriptionId"
                size="small"
                pagination={false}
                dataSource={officesOf(r)}
                columns={officeColumnsWith(t, cancelOffice)}
              />
            </div>
          ),
        }}
        locale={{ emptyText: <Empty description={items?.length ? 'No account matches' : 'Nobody uses the VPN yet'} /> }}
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
