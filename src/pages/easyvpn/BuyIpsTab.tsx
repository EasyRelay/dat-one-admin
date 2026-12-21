import {
  App,
  Button,
  Card,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { extractApiError } from '../../api/client';
import { buyVpnIps, getVpnBuyOptions, listVpnPurchases, saveVpnBuySettings } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnBuyOptions, VpnPurchase, VpnPurchaseStatus, VpnStorePackage } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { VpnNotice } from './VpnNotice';
import { VpnStatRow } from './VpnStatRow';
import { useVpnText } from './vpnI18n';


const STATUS: Record<VpnPurchaseStatus, { color: string; label: string }> = {
  awaiting_approval: { color: 'gold', label: 'waiting for an approver' },
  rejected: { color: 'default', label: 'rejected' },
  buying: { color: 'processing', label: 'buying' },
  delivering: { color: 'processing', label: 'waiting for the IPs' },
  done: { color: 'green', label: 'done' },
  partly: { color: 'orange', label: 'partly' },
  failed: { color: 'red', label: 'failed' },
};
const SOURCE: Record<VpnPurchase['source'], string> = { admin: 'admin', telegram: 'Telegram', auto: 'automatic' };

const money = (n: number | null) => (n == null ? '—' : `$${n.toFixed(2)}`);
const pkgLabel = (p: VpnStorePackage) => `${p.title} · ${p.pricePerIp}/IP${p.days ? ` · ${p.days} days` : ''}`;

/**
 * Which CatProxies products fit (owner 2026-12-18: the list shows them all).
 * DAT needs a US IP; "Retail" / "IPQS" is the US product we sell.
 */
type PkgKind = 'dat' | 'usa' | 'other';
const pkgKind = (p: VpnStorePackage): PkgKind => {
  const title = p.title.toLowerCase();
  if (!/\b(usa|us|united states)\b/.test(title)) return 'other';
  return /retail|ipqs/.test(title) ? 'dat' : 'usa';
};
const KIND_TAG: Record<PkgKind, { color: string; text: string }> = {
  dat: { color: 'green', text: 'DAT' },
  usa: { color: 'default', text: 'USA' },
  other: { color: 'red', text: 'not US' },
};

/** The product list grouped: for DAT first, other US next, non-US last (can't be picked). */
function pkgOptions(list: VpnStorePackage[], t: ReturnType<typeof useVpnText>) {
  const option = (p: VpnStorePackage) => {
    const kind = pkgKind(p);
    return {
      value: p.packageId,
      disabled: kind === 'other',
      title: t(kind === 'dat' ? 'buy.datTip' : kind === 'usa' ? 'buy.usaTip' : 'buy.otherTip'),
      label: (
        <span>
          <Tag color={KIND_TAG[kind].color} style={{ marginInlineEnd: 6, fontSize: 11, lineHeight: '16px', paddingInline: 4 }}>
            {KIND_TAG[kind].text}
          </Tag>
          {pkgLabel(p)}
        </span>
      ),
    };
  };
  const groups: { kind: PkgKind; label: string }[] = [
    { kind: 'dat', label: t('buy.groupDat') },
    { kind: 'usa', label: t('buy.groupUsa') },
    { kind: 'other', label: t('buy.groupOther') },
  ];
  return groups
    .map((g) => ({ label: g.label, options: list.filter((p) => pkgKind(p) === g.kind).map(option) }))
    .filter((g) => g.options.length > 0);
}

/**
 * Buying IPs at CatProxies (plan §11, backend 1.50.0): by hand here, from the
 * management group's shortage alert (an approver confirms), or automatically
 * under a free-IP threshold. One CatProxies order per IP; the IPs come into
 * the pool by themselves once delivered.
 */
export function BuyIpsTab() {
  const t = useVpnText();
  const { message } = App.useApp();
  const [opts, setOpts] = useState<VpnBuyOptions | null>(null);
  const [purchases, setPurchases] = useState<VpnPurchase[]>([]);
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [packageId, setPackageId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState<number>(1);
  const [buying, setBuying] = useState(false);
  // Telegram / automatic settings (their own account + package).
  const [auto, setAuto] = useState<{ autoEnabled: boolean; minFree: number; buyCount: number; providerAccountId: string | null; packageId: string | null } | null>(null);
  /** Packages of the automatic buyer's account when it is not the one shown above. */
  const [otherPackages, setOtherPackages] = useState<{ acc: string; list: VpnStorePackage[] } | null>(null);
  const [savingAuto, setSavingAuto] = useState(false);

  const loadOptions = useCallback(
    async (acc?: string) => {
      try {
        const o = await getVpnBuyOptions(acc);
        setOpts(o);
        setAccountId((cur) => cur ?? o.accountId ?? undefined);
        setAuto((cur) =>
          cur ?? {
            autoEnabled: o.settings.autoEnabled,
            minFree: o.settings.minFree,
            buyCount: o.settings.buyCount,
            providerAccountId: o.settings.providerAccountId ?? o.accountId,
            packageId: o.settings.packageId,
          },
        );
      } catch (e) {
        message.error(extractApiError(e));
      }
    },
    [message],
  );

  const loadPurchases = useCallback(async () => {
    try {
      setPurchases(await listVpnPurchases());
    } catch (e) {
      message.error(extractApiError(e));
    }
  }, [message]);

  useVisiblePoll(loadPurchases, 20_000);
  useVisiblePoll(useCallback(() => loadOptions(accountId), [loadOptions, accountId]), 120_000);

  // The automatic buyer's account may differ from the manual one: its own package list.
  const autoAcc = auto?.providerAccountId ?? null;
  const shownAcc = opts?.accountId ?? null;
  useEffect(() => {
    if (!autoAcc || autoAcc === shownAcc) return;
    let alive = true;
    void getVpnBuyOptions(autoAcc)
      .then((o) => alive && setOtherPackages({ acc: autoAcc, list: o.packages }))
      .catch(() => alive && setOtherPackages({ acc: autoAcc, list: [] }));
    return () => {
      alive = false;
    };
  }, [autoAcc, shownAcc]);
  const autoPackages: VpnStorePackage[] =
    autoAcc && autoAcc === shownAcc
      ? (opts?.packages ?? [])
      : otherPackages && otherPackages.acc === autoAcc
        ? otherPackages.list
        : [];

  const account = opts?.accounts.find((a) => a.id === accountId) ?? null;
  // Nothing picked yet: start on the first product meant for DAT.
  const chosenPkgId = packageId ?? opts?.packages.find((p) => pkgKind(p) === 'dat')?.packageId;
  const pkg = opts?.packages.find((p) => p.packageId === chosenPkgId) ?? null;
  const total = pkg ? Math.round(pkg.pricePerIp * quantity * 100) / 100 : null;
  const short = total != null && account?.balance != null && account.balance < total;

  async function buy() {
    if (!accountId || !pkg) return;
    setBuying(true);
    try {
      const p = await buyVpnIps({ providerAccountId: accountId, packageId: pkg.packageId, quantity });
      message.success(`${p.quantity} IP ordered: they come into the pool by themselves`);
      await Promise.all([loadPurchases(), loadOptions(accountId)]);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setBuying(false);
    }
  }

  async function saveAuto() {
    if (!auto) return;
    setSavingAuto(true);
    try {
      const s = await saveVpnBuySettings(auto);
      message.success(s.autoEnabled ? `Automatic buying on: under ${s.minFree} free, buy ${s.buyCount}` : 'Saved');
      await loadOptions(accountId);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSavingAuto(false);
    }
  }

  const noReseller = opts && opts.accounts.length === 0;
  return (
    <Space direction="vertical" size={8} style={{ width: '100%' }}>
      <VpnStatRow
        items={[
          { label: 'Free IPs', value: opts?.free ?? '—' },
          {
            label: 'Waiting',
            value: opts?.waiting ?? '—',
            hint: 'offices needing an IP',
            danger: !!opts?.waiting,
          },
        ]}
      />
      <div className="vpn-toolbar">
        <RefreshButton onRefresh={() => Promise.all([loadOptions(accountId), loadPurchases()])} />
      </div>

      {noReseller ? (
        <VpnNotice
          type="info"
          title="Add a CatProxies Reseller API account to buy here"
          detail="Open IP pool → Pull from CatProxies → accounts, then come back."
        />
      ) : null}

      {short ? (
        <VpnNotice
          type="error"
          title={`Balance ${money(account?.balance ?? null)} is less than ${money(total)}`}
        />
      ) : null}

      <Card size="small" title="Buy now">
        <div className="vpn-form-row">
          <div className="vpn-field" style={{ width: 220 }}>
            <span className="vpn-field-label">Account</span>
            <Select
              value={accountId}
              onChange={(v) => {
                setAccountId(v);
                setPackageId(undefined);
                void loadOptions(v);
              }}
              options={(opts?.accounts ?? []).map((a) => ({
                value: a.id,
                label: `${a.label} · ${money(a.balance)}`,
              }))}
            />
          </div>
          <div className="vpn-field" style={{ width: 360 }}>
            <span className="vpn-field-label">Product</span>
            <Select
              value={chosenPkgId}
              placeholder="Premium ISP package"
              onChange={setPackageId}
              popupMatchSelectWidth={false}
              options={pkgOptions(opts?.packages ?? [], t)}
            />
          </div>
          <div className="vpn-field">
            <span className="vpn-field-label">IPs</span>
            <InputNumber min={1} max={20} value={quantity} onChange={(v) => setQuantity(v ?? 1)} />
          </div>
          <div className="vpn-field vpn-field--action">
            <span className="vpn-field-label">&nbsp;</span>
            <Popconfirm
              title={`Spend ${money(total)} from ${account?.label ?? 'the account'}?`}
              description={`${quantity} × ${pkg?.title ?? ''}. One order per IP.`}
              onConfirm={buy}
              disabled={!pkg || short}
            >
              <Button type="primary" danger loading={buying} disabled={!pkg || short}>
                Buy {quantity} · {money(total)}
              </Button>
            </Popconfirm>
          </div>
        </div>
      </Card>

      <Card size="small" title="Telegram & auto-buy">
        <VpnNotice
          type="info"
          title="Shortage alerts use Renewals approvers; auto-buy uses the fields below"
          dismissKey="buy-auto-help"
        />
        {auto ? (
          <div className="vpn-form-row">
            <div className="vpn-field" style={{ width: 200 }}>
              <span className="vpn-field-label">Account</span>
              <Select
                value={auto.providerAccountId ?? undefined}
                onChange={(v) => setAuto({ ...auto, providerAccountId: v, packageId: null })}
                options={(opts?.accounts ?? []).map((a) => ({ value: a.id, label: a.label }))}
              />
            </div>
            <div className="vpn-field" style={{ width: 340 }}>
              <span className="vpn-field-label">Product</span>
              <Select
                value={auto.packageId ?? undefined}
                placeholder="Premium ISP package"
                onChange={(v) => setAuto({ ...auto, packageId: v })}
                popupMatchSelectWidth={false}
                options={pkgOptions(autoPackages, t)}
              />
            </div>
            <div className="vpn-field">
              <span className="vpn-field-label">Auto</span>
              <div style={{ height: 32, display: 'flex', alignItems: 'center' }}>
                <Switch checked={auto.autoEnabled} onChange={(v) => setAuto({ ...auto, autoEnabled: v })} />
              </div>
            </div>
            <div className="vpn-field">
              <span className="vpn-field-label">Under N free</span>
              <InputNumber
                min={0}
                max={100}
                value={auto.minFree}
                onChange={(v) => setAuto({ ...auto, minFree: v ?? 0 })}
              />
            </div>
            <div className="vpn-field">
              <span className="vpn-field-label">Buy M</span>
              <InputNumber
                min={1}
                max={20}
                value={auto.buyCount}
                onChange={(v) => setAuto({ ...auto, buyCount: v ?? 1 })}
              />
            </div>
            <div className="vpn-field vpn-field--action">
              <span className="vpn-field-label">&nbsp;</span>
              <Button type="primary" loading={savingAuto} onClick={saveAuto}>
                Save
              </Button>
            </div>
          </div>
        ) : null}
        {opts?.settings.updatedBy ? (
          <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 4 }}>
            Last saved by {opts.settings.updatedBy}
          </Typography.Text>
        ) : null}
      </Card>

      <Table<VpnPurchase>
        rowKey="id"
        size="small"
        dataSource={purchases}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: 'When', render: (_, p) => new Date(p.createdAt).toLocaleString() },
          { title: 'How', render: (_, p) => SOURCE[p.source] },
          { title: 'Status', render: (_, p) => <Tag color={STATUS[p.status].color}>{STATUS[p.status].label}</Tag> },
          {
            title: 'IPs',
            render: (_, p) => `${p.orders.filter((o) => o.state === 'delivered').length}/${p.quantity}`,
          },
          { title: 'Product', render: (_, p) => p.packageTitle ?? '—' },
          { title: 'Total', render: (_, p) => money(p.pricePerIp == null ? null : p.pricePerIp * p.quantity) },
          {
            title: 'Who',
            render: (_, p) => [p.requestedBy, p.decidedBy && p.decidedBy !== p.requestedBy ? `approved ${p.decidedBy}` : null].filter(Boolean).join(' · '),
          },
          {
            title: 'Error',
            render: (_, p) => (
              <Typography.Text type="danger" style={{ fontSize: 12 }}>
                {p.error ?? p.orders.find((o) => o.error)?.error ?? ''}
              </Typography.Text>
            ),
          },
        ]}
      />
    </Space>
  );
}
