import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useState } from 'react';
import { extractApiError } from '../../api/client';
import {
  assignVpnProxy,
  getVpnGiveBack,
  getVpnSummary,
  giveVpnProxyBack,
  importVpnProxies,
  listVpnProxies,
  moveVpnProxyToPool,
  releaseVpnProxy,
  retireVpnProxy,
  saveVpnSubnetLimit,
  syncVpnProxiesFromCatProxies,
  updateVpnProxy,
  addVpnProviderAccount,
  getVpnHistory,
  listVpnProviderAccounts,
  removeVpnProviderAccount,
} from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import {
  US_STATES,
  VPN_PROXY_STATUSES,
  type VpnGiveBackOptions,
  type VpnImportPayload,
  type VpnImportResult,
  type VpnProxy,
  type VpnProxyStatus,
  type VpnSummary,
  type VpnSyncResult,
  type VpnProviderAccount,
  type VpnAssignmentRecord,
  type VpnProviderApiKind,
} from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { useVpnText } from './vpnI18n';
import { VpnNotice } from './VpnNotice';
import { VpnStatRow } from './VpnStatRow';
import { OFFICE_STATUS, ago, daysUntil } from './vpnFormat';

const STATUS_COLOR: Record<VpnProxyStatus, string> = {
  hold: 'orange',
  available: 'green',
  assigned: 'blue',
  cooldown: 'gold',
  broken: 'red',
  retired: 'default',
};

const stateOptions = US_STATES.map((s) => ({ value: s, label: s }));

/** The IPs bought from providers: stock per state, import, and per-IP actions. */
export function PoolTab() {
  const t = useVpnText();
  const { message, modal } = App.useApp();
  const [summary, setSummary] = useState<VpnSummary | null>(null);
  const [rows, setRows] = useState<VpnProxy[] | null>(null);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<VpnProxyStatus | undefined>();
  const [state, setState] = useState<string | undefined>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);
  const [assignFor, setAssignFor] = useState<VpnProxy | null>(null);
  const [backFor, setBackFor] = useState<VpnProxy | null>(null);
  const [historyFor, setHistoryFor] = useState<VpnProxy | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, list] = await Promise.all([
        getVpnSummary(),
        listVpnProxies({ status, state, search: search.trim() || undefined, skip: (page - 1) * 50, limit: 50 }),
      ]);
      setSummary(s);
      setRows(list.items);
      setTotal(list.total);
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message, status, state, search, page]);
  useVisiblePoll(load, 30_000);

  async function act(label: string, run: () => Promise<unknown>) {
    try {
      await run();
      message.success(label);
      await load();
    } catch (e) {
      message.error(extractApiError(e));
    }
  }

  function editState(p: VpnProxy) {
    let next: string | null = p.state;
    modal.confirm({
      title: `State of ${p.exitIp ?? p.host}`,
      content: (
        <Select
          style={{ width: 160, marginTop: 8 }}
          allowClear
          showSearch
          defaultValue={p.state ?? undefined}
          options={stateOptions}
          onChange={(v) => {
            next = v ?? null;
          }}
        />
      ),
      onOk: () => act('State saved', () => updateVpnProxy(p.id, { state: next })),
    });
  }

  const columns: ColumnsType<VpnProxy> = [
    {
      title: 'IP',
      render: (_, p) => (
        <div>
          <div>{p.exitIp ?? p.host}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {p.provider} · {p.host}:{p.port}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Where',
      render: (_, p) => (
        <Space size={4} wrap>
          {p.state ? <Tag color="blue">{p.state}</Tag> : <Tag color="red">no state</Tag>}
          {p.city ?? null}
          {p.carrier ? <Typography.Text type="secondary">{p.carrier}</Typography.Text> : null}
        </Space>
      ),
    },
    { title: 'Status', render: (_, p) => <Tag color={STATUS_COLOR[p.status]}>{p.status}</Tag> },
    {
      title: 'Account',
      render: (_, p) =>
        p.assignedEmail ? (
          <div>
            <div>{p.assignedEmail}</div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              since {ago(p.assignedAt)}
            </Typography.Text>
          </div>
        ) : p.status === 'cooldown' ? (
          <Typography.Text type="secondary">
            {p.restsUntil ? `free again ${p.restsUntil.slice(0, 10)}` : `released ${ago(p.releasedAt)}`}
          </Typography.Text>
        ) : (
          '—'
        ),
    },
    { title: '$/mo', render: (_, p) => (p.monthlyCost == null ? '—' : p.monthlyCost.toFixed(2)) },
    { title: 'Ends', render: (_, p) => <EndsCell expiresAt={p.expiresAt} /> },
    {
      title: '',
      width: 90,
      render: (_, p) => {
        // Each action says in a second line what it does (owner 2026-12-18: the menu was unclear).
        const item = (title: string, hint: string) => (
          <div style={{ lineHeight: 1.3, padding: '2px 0', maxWidth: 300 }}>
            <div>{title}</div>
            <div style={{ fontSize: 12, opacity: 0.6, whiteSpace: 'normal' }}>{hint}</div>
          </div>
        );
        const items = [
          { key: 'state', label: item('Set state…', t('pool.state')), onClick: () => editState(p) },
          { key: 'history', label: item('History…', t('pool.history')), onClick: () => setHistoryFor(p) },
          ...(p.status === 'hold'
            ? [
                {
                  key: 'pool',
                  label: item('Move to the pool', t('pool.toPool')),
                  onClick: () => void act('In the pool', () => moveVpnProxyToPool(p.id)),
                },
              ]
            : []),
          ...(p.status === 'hold' || p.status === 'available' || p.status === 'cooldown'
            ? [
                {
                  key: 'assign',
                  label: item('Give to an account…', t('pool.give')),
                  onClick: () => setAssignFor(p),
                },
                // Only a backend that knows the subnet limit (1.74.0) can give an IP back.
                ...(summary?.subnetMaxOffices === undefined
                  ? []
                  : [
                      {
                        key: 'back',
                        label: item('Give back to its office…', t('pool.back')),
                        onClick: () => setBackFor(p),
                      },
                    ]),
              ]
            : []),
          ...(p.status === 'assigned'
            ? [
                {
                  key: 'release',
                  label: item('Take back (rests 7 days)', t('pool.takeBack')),
                  onClick: () =>
                    modal.confirm({
                      title: `Take ${p.exitIp ?? p.host} back?`,
                      content: t('pool.takeBackConfirm', { who: p.assignedEmail ?? 'The office' }),
                      okButtonProps: { danger: true },
                      onOk: () => act('Released', () => releaseVpnProxy(p.id)),
                    }),
                },
                {
                  key: 'undo',
                  label: item('Take back, free at once', t('pool.free')),
                  onClick: () =>
                    modal.confirm({
                      title: `Free ${p.exitIp ?? p.host} again at once?`,
                      content: `For a state picked by mistake. ${p.assignedEmail ?? 'The account'} loses it and can pick again. Do this only if the IP was not used on DAT by that account, otherwise use "Take back" so it rests 7 days before someone else gets it.`,
                      onOk: () => act('Freed', () => releaseVpnProxy(p.id, false)),
                    }),
                },
              ]
            : []),
          ...(p.status === 'hold' || p.status === 'available' || p.status === 'cooldown'
            ? [{ key: 'broken', label: item('Mark broken', t('pool.broken')), onClick: () => void act('Marked broken', () => updateVpnProxy(p.id, { status: 'broken' })) }]
            : []),
          ...(p.status === 'broken'
            ? [{ key: 'ok', label: item('Mark available', t('pool.available')), onClick: () => void act('Available again', () => updateVpnProxy(p.id, { status: 'available' })) }]
            : []),
          ...(p.status !== 'retired'
            ? [
                {
                  key: 'retire',
                  danger: true,
                  label: item('Retire for good', t('pool.retire')),
                  onClick: () =>
                    modal.confirm({
                      title: 'Retire this IP?',
                      content: p.assignedEmail ? `${p.assignedEmail} loses it at once.` : 'It leaves the pool for good.',
                      okButtonProps: { danger: true },
                      onOk: () => act('Retired', () => retireVpnProxy(p.id)),
                    }),
                },
              ]
            : []),
        ];
        return (
          <Dropdown menu={{ items }} trigger={['click']}>
            <Button size="small">Actions ▾</Button>
          </Dropdown>
        );
      },
    },
  ];

  return (
    <div>
      {summary && !summary.configured ? (
        <VpnNotice
          type="warning"
          title="VPN not configured on the server — imports are blocked"
          detail="Set EXT_VPN_SECRET_KEY in the backend env (it encrypts IP passwords)."
          dismissKey="pool-unconfigured"
        />
      ) : null}
      {summary && summary.configured && summary.gateways.length === 0 ? (
        <VpnNotice
          type="info"
          title="Direct test mode — no gateway server"
          detail="Browsers connect straight to the provider (a tester could see the IP login). Removing Access stops VPN at the next login renewal, not instantly. Set EXT_VPN_GATEWAYS when a gateway exists."
          dismissKey="pool-direct-test"
        />
      ) : null}

      <VpnStatRow
        items={[
          { label: 'IPs', value: summary?.total ?? 0 },
          {
            label: 'Free',
            value: summary?.free ?? summary?.byState.reduce((n, s) => n + s.available, 0) ?? 0,
            ...(summary?.freeBlocked ? { hint: `+${summary.freeBlocked} kept back by the subnet limit` } : {}),
          },
          {
            label: 'Monthly',
            value: `$${(summary?.monthlyCost ?? 0).toFixed(2)}`,
          },
          {
            label: 'Gateways',
            value: summary?.gateways.length ?? 0,
            hint: summary?.gateways.join(', ') || 'none',
            danger: summary != null && summary.gateways.length === 0,
          },
        ]}
      />

      {summary && summary.byState.length > 0 ? (
        <Space size={[4, 4]} wrap style={{ marginBottom: 6 }}>
          {summary.byState.map((s) => (
            <Tag key={s.state ?? '-'} color={s.state ? undefined : 'red'}>
              <b>{s.state ?? 'no state'}</b> free {s.available} · used {s.assigned}
              {s.hold ? ` · on hold ${s.hold}` : ''}
              {s.cooldown ? ` · resting ${s.cooldown}` : ''}
              {s.broken ? ` · broken ${s.broken}` : ''}
            </Tag>
          ))}
        </Space>
      ) : null}

      <div className="vpn-toolbar">
        <Button type="primary" onClick={() => setSyncOpen(true)}>
          Pull from CatProxies
        </Button>
        <Button onClick={() => setImportOpen(true)}>Add IPs by hand</Button>
        <RefreshButton onRefresh={load} />
        {summary?.subnetMaxOffices === undefined ? null : (
          <SubnetLimit limit={summary.subnetMaxOffices} onSaved={load} />
        )}
        <Select<VpnProxyStatus>
          allowClear
          placeholder="Status"
          style={{ width: 140 }}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={VPN_PROXY_STATUSES.map((s) => ({ value: s, label: s }))}
        />
        <Select
          allowClear
          showSearch
          placeholder="State"
          style={{ width: 110 }}
          value={state}
          onChange={(v) => {
            setState(v);
            setPage(1);
          }}
          options={stateOptions}
        />
        <Input.Search
          allowClear
          placeholder="IP or host"
          style={{ width: 200 }}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
        />
      </div>

      <Table<VpnProxy>
        rowKey="id"
        size="small"
        loading={rows === null}
        dataSource={rows ?? []}
        columns={columns}
        pagination={{ current: page, pageSize: 50, total, onChange: setPage, showSizeChanger: false }}
      />

      <SyncModal open={syncOpen} onClose={() => setSyncOpen(false)} onDone={() => void load()} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={() => void load()} />
      <HistoryModal proxy={historyFor} onClose={() => setHistoryFor(null)} />
      <GiveBackModal proxy={backFor} onClose={() => setBackFor(null)} onDone={() => void load()} />
      <AssignModal proxy={assignFor} onClose={() => setAssignFor(null)} onDone={() => void load()} />
    </div>
  );
}

/** End of the paid term at the provider: red when ended, orange within 3 days. */
function EndsCell({ expiresAt }: { expiresAt: string | null }) {
  if (!expiresAt) return <>—</>;
  const days = daysUntil(expiresAt);
  const date = expiresAt.slice(0, 10);
  if (days <= 0) return <Tag color="red">ended {date}</Tag>;
  if (days <= 3) return <Tag color="orange">{days}d · {date}</Tag>;
  return <Typography.Text>{date}</Typography.Text>;
}

/**
 * Reads the ISP plans on the CatProxies account and adds their IPs. New IPs get
 * state and city from ipinfo.io (the database CatProxies places IPs by); known
 * ones get the new password and end date. Nothing is bought or renewed.
 */
function SyncModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VpnSyncResult | null>(null);
  const [accounts, setAccounts] = useState<VpnProviderAccount[] | null>(null);
  const [accountId, setAccountId] = useState<string | undefined>();
  const [adding, setAdding] = useState(false);

  const loadAccounts = useCallback(async () => {
    try {
      const items = await listVpnProviderAccounts();
      setAccounts(items);
      setAccountId((cur) => (cur && items.some((a) => a.id === cur) ? cur : items[0]?.id));
    } catch (e) {
      message.error(extractApiError(e));
      setAccounts([]);
    }
  }, [message]);


  async function run() {
    if (!accountId) {
      message.warning('Add or pick a CatProxies account first');
      return;
    }
    setBusy(true);
    try {
      const r = await syncVpnProxiesFromCatProxies(accountId);
      void loadAccounts();
      setResult(r);
      onDone();
      message.success(`${r.created} new, ${r.updated} updated`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Pull IPs from CatProxies"
      okText={result ? 'Pull again' : 'Pull'}
      okButtonProps={{ disabled: !accountId }}
      afterOpenChange={(isOpen) => {
        if (isOpen) void loadAccounts();
      }}
      confirmLoading={busy}
      onOk={() => void run()}
      onCancel={() => {
        setResult(null);
        onClose();
      }}
      width={680}
      destroyOnHidden
    >
      <ProviderAccounts
        accounts={accounts}
        accountId={accountId}
        onPick={(id) => {
          setAccountId(id);
          setResult(null);
        }}
        adding={adding}
        setAdding={setAdding}
        onChanged={(items) => {
          setAccounts(items);
          setAccountId((cur) => (cur && items.some((a) => a.id === cur) ? cur : items[items.length - 1]?.id));
        }}
      />
      <p className="vpn-help">
        Syncs ISP plans from the chosen CatProxies account into this pool (state/city via ipinfo). Does not buy or
        renew — do that on catproxies.com, then pull again.
      </p>
      {result ? (
        <>
          <Alert
            type={result.orders.some((o) => o.error) || result.needsState || result.missing ? 'warning' : 'success'}
            showIcon
            style={{ marginBottom: 12 }}
            message={`${result.created} new · ${result.updated} updated · ${result.unchanged} unchanged`}
            description={
              <div>
                {result.orders.length === 0 ? <div>No ISP plans on the CatProxies account.</div> : null}
                {result.needsState ? (
                  <div>
                    {result.needsState} new IP(s) have no US state (ipinfo did not place them). They are still given out;
                    set the state with Actions if you want it shown here.
                  </div>
                ) : null}
                {result.missing ? (
                  <div>
                    {result.missing} IP(s) here belong to plans no longer on the account (ended or cancelled). Check them
                    and retire the dead ones.
                  </div>
                ) : null}
              </div>
            }
          />
          <Table
            rowKey="orderId"
            size="small"
            pagination={false}
            dataSource={result.orders}
            columns={[
              { title: 'Plan', render: (_, o) => `${o.title} (${o.proxyType})` },
              { title: 'IPs', dataIndex: 'lines', width: 60 },
              { title: 'Ends', width: 110, render: (_, o) => o.expiresAt?.slice(0, 10) ?? '—' },
              {
                title: '$/IP/mo',
                width: 90,
                render: (_, o) => (o.monthlyCostPerIp == null ? '—' : o.monthlyCostPerIp.toFixed(2)),
              },
              {
                title: '',
                render: (_, o) =>
                  o.error ? (
                    <Typography.Text type="danger">{o.error}</Typography.Text>
                  ) : o.pending ? (
                    <Typography.Text type="warning">still being set up, pull again in a minute</Typography.Text>
                  ) : (
                    <Typography.Text type="success">ok</Typography.Text>
                  ),
              },
            ]}
          />
        </>
      ) : null}
    </Modal>
  );
}

/** The CatProxies accounts to pull from: pick one, add one (User or Reseller API key), remove one. */
function ProviderAccounts({
  accounts,
  accountId,
  onPick,
  adding,
  setAdding,
  onChanged,
}: {
  accounts: VpnProviderAccount[] | null;
  accountId: string | undefined;
  onPick: (id: string) => void;
  adding: boolean;
  setAdding: (v: boolean) => void;
  onChanged: (items: VpnProviderAccount[]) => void;
}) {
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<{ label: string; kind: VpnProviderApiKind; apiKey: string }>();
  const [saving, setSaving] = useState(false);

  async function save() {
    const values = await form.validateFields();
    setSaving(true);
    try {
      const items = await addVpnProviderAccount({ ...values, label: values.label.trim(), apiKey: values.apiKey.trim() });
      message.success('Account added');
      form.resetFields();
      setAdding(false);
      onChanged(items);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSaving(false);
    }
  }

  function remove(a: VpnProviderAccount) {
    modal.confirm({
      title: `Forget "${a.label}"?`,
      content: 'Its IPs stay in the pool. Add the key again to pull from it later.',
      okText: 'Forget',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          onChanged(await removeVpnProviderAccount(a.id));
        } catch (e) {
          message.error(extractApiError(e));
        }
      },
    });
  }

  return (
    <Card size="small" style={{ marginBottom: 12 }} title="CatProxies account">
      {accounts === null ? (
        <Typography.Text type="secondary">Loading…</Typography.Text>
      ) : accounts.length === 0 ? (
        <Typography.Text type="secondary">No account yet. Add one below.</Typography.Text>
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size={4}>
          {accounts.map((a) => (
            <div
              key={a.id}
              style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              onClick={() => onPick(a.id)}
            >
              <input type="radio" readOnly checked={a.id === accountId} />
              <b>{a.label}</b>
              <Tag color={a.kind === 'reseller' ? 'purple' : 'blue'}>{a.kind === 'reseller' ? 'Reseller' : 'User'}</Tag>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {a.email ?? ''} …{a.keyHint}
                {a.lastSyncAt ? ` · pulled ${ago(a.lastSyncAt)}` : ''}
              </Typography.Text>
              <span style={{ flex: 1 }} />
              {a.fromEnv ? (
                <Tag>server env</Tag>
              ) : (
                <Button
                  size="small"
                  danger
                  type="text"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(a);
                  }}
                >
                  Forget
                </Button>
              )}
            </div>
          ))}
        </Space>
      )}
      {adding ? (
        <Form form={form} layout="vertical" style={{ marginTop: 12 }} initialValues={{ kind: 'reseller' }}>
          <Row gutter={8}>
            <Col span={10}>
              <Form.Item name="label" label="Name" rules={[{ required: true, max: 60 }]}>
                <Input placeholder="Company reseller" />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item name="kind" label="API" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'reseller', label: 'Reseller API (reseller store, /reseller/api)' },
                    { value: 'user', label: 'User API (normal account, My Account → API Keys)' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="apiKey"
            label="API key"
            extra="Checked with CatProxies before it is saved. Stored encrypted; never shown again."
            rules={[{ required: true, min: 8 }]}
          >
            <Input.Password placeholder="cp_…" autoComplete="off" />
          </Form.Item>
          <Space>
            <Button type="primary" loading={saving} onClick={() => void save()}>
              Add account
            </Button>
            <Button onClick={() => setAdding(false)}>Cancel</Button>
          </Space>
        </Form>
      ) : (
        <Button size="small" style={{ marginTop: 10 }} onClick={() => setAdding(true)}>
          + Add account
        </Button>
      )}
    </Card>
  );
}

/** Who had this IP and when (records kept for the reseller agreement). */
function HistoryModal({ proxy, onClose }: { proxy: VpnProxy | null; onClose: () => void }) {
  const { message } = App.useApp();
  const [rows, setRows] = useState<VpnAssignmentRecord[] | null>(null);
  const ip = proxy ? (proxy.exitIp ?? proxy.host) : '';

  const load = useCallback(async () => {
    if (!ip) return;
    try {
      setRows(await getVpnHistory({ ip }));
    } catch (e) {
      message.error(extractApiError(e));
      setRows([]);
    }
  }, [ip, message]);
  useVisiblePoll(load, 600_000);

  return (
    <Modal
      open={!!proxy}
      title={`History of ${ip}`}
      footer={null}
      onCancel={() => {
        setRows(null);
        onClose();
      }}
      width={720}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Kept for good: the CatProxies reseller agreement asks for these records for 12 months after a customer&apos;s last
        plan. Records start with backend 1.47.0.
      </Typography.Paragraph>
      <Table<VpnAssignmentRecord>
        rowKey={(r) => `${r.userId}-${r.assignedAt}`}
        size="small"
        loading={rows === null}
        dataSource={rows ?? []}
        pagination={false}
        columns={[
          { title: 'Account', dataIndex: 'email' },
          { title: 'From', render: (_, r) => new Date(r.assignedAt).toLocaleString() },
          {
            title: 'Until',
            render: (_, r) => (r.endedAt ? new Date(r.endedAt).toLocaleString() : <Tag color="blue">now</Tag>),
          },
          { title: 'How', width: 140, render: (_, r) => `${r.source}${r.endReason ? ` → ${r.endReason}` : ''}` },
        ]}
      />
    </Modal>
  );
}

function ImportModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { message } = App.useApp();
  const [form] = Form.useForm<VpnImportPayload>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VpnImportResult | null>(null);

  async function submit() {
    const values = await form.validateFields();
    setBusy(true);
    try {
      const r = await importVpnProxies({
        ...values,
        city: values.city?.trim() || undefined,
        carrier: values.carrier?.trim() || undefined,
      });
      setResult(r);
      if (r.created) onDone();
      message.success(`${r.created} added`);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Add IPs by hand"
      okText="Add"
      confirmLoading={busy}
      onOk={() => void submit()}
      onCancel={() => {
        setResult(null);
        form.resetFields();
        onClose();
      }}
      width={640}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={{ provider: 'catproxies' }}>
        <Form.Item name="provider" label="Provider" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item
          name="lines"
          label="One proxy per line (ip:port:login:password)"
          rules={[{ required: true, message: 'Paste the list' }]}
        >
          <Input.TextArea rows={8} placeholder="45.12.34.56:1337:login:password" style={{ fontFamily: 'monospace' }} />
        </Form.Item>
        <Space wrap>
          <Form.Item name="state" label="State (all lines)">
            <Select allowClear showSearch style={{ width: 110 }} options={stateOptions} />
          </Form.Item>
          <Form.Item name="city" label="City">
            <Input style={{ width: 150 }} />
          </Form.Item>
          <Form.Item name="carrier" label="Internet provider">
            <Input style={{ width: 170 }} placeholder="Cox, RCN…" />
          </Form.Item>
          <Form.Item name="monthlyCost" label="$ per IP / month">
            <InputNumber min={0} step={0.1} style={{ width: 120 }} />
          </Form.Item>
        </Space>
      </Form>
      {result ? (
        <Alert
          type={result.errors.length ? 'warning' : 'success'}
          showIcon
          message={`${result.created} added, ${result.duplicates} already there, ${result.errors.length} bad`}
          description={
            result.errors.length ? (
              <div style={{ maxHeight: 120, overflow: 'auto' }}>
                {result.errors.map((e) => (
                  <div key={e.line}>
                    line {e.line}: {e.error}
                  </div>
                ))}
              </div>
            ) : null
          }
        />
      ) : null}
    </Modal>
  );
}

/** How many offices may share one subnet (the first three numbers of the IP). */
function SubnetLimit({ limit, onSaved }: { limit: number; onSaved: () => Promise<void> }) {
  const { message } = App.useApp();
  const t = useVpnText();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<number | null>(limit);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (value === null) return;
    setBusy(true);
    try {
      await saveVpnSubnetLimit(value);
      message.success('Saved');
      setOpen(false);
      await onSaved();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        onClick={() => {
          setValue(limit);
          setOpen(true);
        }}
      >
        Up to {limit} per subnet…
      </Button>
      <Modal
        open={open}
        title="Offices in one subnet"
        okText="Save"
        okButtonProps={{ disabled: value === null || value === limit }}
        confirmLoading={busy}
        onOk={() => void save()}
        onCancel={() => setOpen(false)}
      >
        <Typography.Paragraph type="secondary">{t('pool.limit')}</Typography.Paragraph>
        <Space>
          At most
          <InputNumber min={1} max={256} precision={0} value={value} onChange={setValue} aria-label="Offices in one subnet" />
          in one subnet
        </Space>
      </Modal>
    </>
  );
}

/** The customer asks for the IP that was taken back (backend 1.74.0). */
function GiveBackModal({ proxy, onClose, onDone }: { proxy: VpnProxy | null; onClose: () => void; onDone: () => void }) {
  const { message } = App.useApp();
  const t = useVpnText();
  const [options, setOptions] = useState<VpnGiveBackOptions | null>(null);
  const [picked, setPicked] = useState<string | undefined>();
  const [days, setDays] = useState(1);
  const [busy, setBusy] = useState(false);
  const office = options?.offices.find((o) => o.subscriptionId === picked) ?? options?.offices[0];
  const ended = office?.status === 'ended';

  async function load() {
    if (!proxy) return;
    setOptions(null);
    setPicked(undefined);
    setDays(1);
    try {
      setOptions(await getVpnGiveBack(proxy.id));
    } catch (e) {
      message.error(extractApiError(e));
      onClose();
    }
  }

  async function submit() {
    if (!proxy || !office) return;
    setBusy(true);
    try {
      await giveVpnProxyBack(proxy.id, office.subscriptionId, ended ? days : undefined);
      message.success('The office has it back');
      onDone();
      onClose();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={!!proxy}
      title={`Give ${proxy?.exitIp ?? proxy?.host ?? ''} back`}
      okText="Give back"
      okButtonProps={{ disabled: !office }}
      confirmLoading={busy}
      afterOpenChange={(isOpen) => {
        if (isOpen) void load();
      }}
      onOk={() => void submit()}
      onCancel={onClose}
    >
      {options && !office ? <Typography.Text type="secondary">{t('pool.backNobody')}</Typography.Text> : null}
      {office ? (
        <Space orientation="vertical" style={{ width: '100%' }}>
          <Select
            style={{ width: '100%' }}
            aria-label="Office that gets it back"
            value={office.subscriptionId}
            onChange={setPicked}
            options={options?.offices.map((o) => ({
              value: o.subscriptionId,
              label: `${o.label ? `${o.label}, ` : ''}${o.ownerEmail ?? 'account deleted'} (${OFFICE_STATUS[o.status].label}${o.last ? '' : ', same owner'})`,
            }))}
          />
          <Typography.Text type="secondary">
            {ended ? t('pool.backEnded') : office.exitIp ? t('pool.backSwap', { ip: office.exitIp }) : t('pool.backNow')}
          </Typography.Text>
          {ended ? (
            <Space>
              Works for
              <InputNumber min={1} max={30} precision={0} value={days} onChange={(v) => setDays(v ?? 1)} aria-label="Days to pay" />
              {days === 1 ? 'day' : 'days'} without a payment
            </Space>
          ) : null}
        </Space>
      ) : null}
    </Modal>
  );
}

function AssignModal({ proxy, onClose, onDone }: { proxy: VpnProxy | null; onClose: () => void; onDone: () => void }) {
  const { message } = App.useApp();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!proxy || !email.trim()) return;
    setBusy(true);
    try {
      await assignVpnProxy(proxy.id, email.trim());
      message.success(`Given to ${email.trim()}`);
      setEmail('');
      onDone();
      onClose();
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={!!proxy}
      title={`Give ${proxy?.exitIp ?? proxy?.host ?? ''} to an account`}
      okText="Give"
      confirmLoading={busy}
      onOk={() => void submit()}
      onCancel={onClose}
    >
      <Typography.Paragraph type="secondary">
        Admin override: the account's own state choice and the subnet limit are skipped. The account must not have an IP
        already.
      </Typography.Paragraph>
      <Input placeholder="Easy DAT account email" value={email} onChange={(e) => setEmail(e.target.value)} onPressEnter={() => void submit()} />
    </Modal>
  );
}
