import { CheckCircleFilled, RobotOutlined, SendOutlined, ShoppingCartOutlined, WarningFilled } from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Col,
  Empty,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import { useCallback, useEffect, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { extractApiError } from '../../api/client';
import { buyVpnIps, getVpnBuyOptions, listVpnPurchases, saveVpnBuySettings } from '../../api/vpn.api';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { VpnBuyAccount, VpnBuyOptions, VpnPurchase, VpnPurchaseStatus, VpnStorePackage } from '../../types/vpn';
import { RefreshButton } from './RefreshButton';
import { VpnNotice } from './VpnNotice';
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
const SOURCE: Record<VpnPurchase['source'], { color: string; label: string }> = {
  admin: { color: 'blue', label: 'By hand' },
  telegram: { color: 'cyan', label: 'Telegram' },
  auto: { color: 'purple', label: 'Automatic' },
};

const money = (n: number | null | undefined) =>
  n == null ? '—' : n < 0 ? `−$${Math.abs(n).toFixed(2)}` : `$${n.toFixed(2)}`;
const NOWRAP = (): HTMLAttributes<HTMLElement> => ({ style: { whiteSpace: 'nowrap' } });
const round2 = (n: number) => Math.round(n * 100) / 100;
const pkgLabel = (p: VpnStorePackage) => `${p.title} · $${p.pricePerIp}/IP${p.days ? ` · ${p.days} days` : ''}`;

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

interface AutoForm {
  autoEnabled: boolean;
  minFree: number;
  buyCount: number;
  providerAccountId: string | null;
  packageId: string | null;
}

const sameAuto = (a: AutoForm, b: AutoForm) =>
  a.autoEnabled === b.autoEnabled &&
  a.minFree === b.minFree &&
  a.buyCount === b.buyCount &&
  a.providerAccountId === b.providerAccountId &&
  a.packageId === b.packageId;

/** One line of the purchase summary ("receipt"). */
function Line({ label, value, strong, tone }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '3px 0' }}>
      <Typography.Text type="secondary">{label}</Typography.Text>
      <span style={{ fontWeight: strong ? 700 : 500, fontSize: strong ? 16 : 14, color: tone, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
    </div>
  );
}

/**
 * Buying IPs at CatProxies (plan §11, backend 1.50.0): by hand here, from the
 * management group's shortage alert (an approver confirms), or automatically
 * under a free-IP threshold. One CatProxies order per IP; the IPs come into
 * the pool by themselves once delivered.
 *
 * Owner 2026-12-22: the account is picked once at the top (its balance shows
 * big there and drives the whole "Buy now" card), and the Telegram /
 * automatic part says in plain words what each way does.
 */
export function BuyIpsTab() {
  const t = useVpnText();
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const [opts, setOpts] = useState<VpnBuyOptions | null>(null);
  const [purchases, setPurchases] = useState<VpnPurchase[]>([]);
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [packageId, setPackageId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState<number>(1);
  const [buying, setBuying] = useState(false);
  // Telegram / automatic settings (their own account + package).
  const [auto, setAuto] = useState<AutoForm | null>(null);
  /** Packages of the automatic buyer's account when it is not the one picked above. */
  const [otherPackages, setOtherPackages] = useState<{ acc: string; list: VpnStorePackage[] } | null>(null);
  const [savingAuto, setSavingAuto] = useState(false);

  const savedAuto: AutoForm | null = opts
    ? {
        autoEnabled: opts.settings.autoEnabled,
        minFree: opts.settings.minFree,
        buyCount: opts.settings.buyCount,
        providerAccountId: opts.settings.providerAccountId ?? opts.accounts[0]?.id ?? null,
        packageId: opts.settings.packageId,
      }
    : null;

  const loadOptions = useCallback(
    async (acc?: string) => {
      try {
        const o = await getVpnBuyOptions(acc);
        setOpts(o);
        setAccountId((cur) => cur ?? o.accountId ?? undefined);
        setAuto(
          (cur) =>
            cur ?? {
              autoEnabled: o.settings.autoEnabled,
              minFree: o.settings.minFree,
              buyCount: o.settings.buyCount,
              providerAccountId: o.settings.providerAccountId ?? o.accounts[0]?.id ?? null,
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

  // The automatic buyer's account may differ from the one picked above: its own package list.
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

  const accounts = opts?.accounts ?? [];
  const accountLabel = (id: string | null | undefined) => accounts.find((a) => a.id === id)?.label ?? id ?? '—';
  const account = accounts.find((a) => a.id === accountId) ?? null;
  // Nothing picked yet: start on the first product meant for DAT.
  const chosenPkgId = packageId ?? opts?.packages.find((p) => pkgKind(p) === 'dat')?.packageId;
  const pkg = opts?.packages.find((p) => p.packageId === chosenPkgId) ?? null;
  const total = pkg ? round2(pkg.pricePerIp * quantity) : null;
  const after = total != null && account?.balance != null ? round2(account.balance - total) : null;
  const short = after != null && after < 0;

  const autoPkg = autoPackages.find((p) => p.packageId === auto?.packageId) ?? null;
  const autoCost = autoPkg && auto ? round2(autoPkg.pricePerIp * auto.buyCount) : null;
  const dirty = !!auto && !!savedAuto && !sameAuto(auto, savedAuto);

  function pickAccount(id: string) {
    if (id === accountId) return;
    setAccountId(id);
    setPackageId(undefined);
    void loadOptions(id);
  }

  async function buy() {
    if (!accountId || !pkg) return;
    setBuying(true);
    try {
      const p = await buyVpnIps({ providerAccountId: accountId, packageId: pkg.packageId, quantity });
      message.success(
        p.destination === 'hold'
          ? `${p.quantity} IP ordered: they come to Hold, move them to the pool on the IP pool tab`
          : `${p.quantity} IP ordered: they come into the pool by themselves`,
      );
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
      setAuto(null);
      await loadOptions(accountId);
    } catch (e) {
      message.error(extractApiError(e));
    } finally {
      setSavingAuto(false);
    }
  }

  const noReseller = opts && accounts.length === 0;
  const panel: CSSProperties = {
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadiusLG,
    background: token.colorFillQuaternary,
    padding: '12px 14px',
  };

  const accountCard = (a: VpnBuyAccount) => {
    const on = a.id === accountId;
    return (
      <button
        key={a.id}
        type="button"
        onClick={() => pickAccount(a.id)}
        aria-pressed={on}
        style={{
          textAlign: 'left',
          minWidth: 190,
          flex: '0 1 230px',
          padding: '12px 14px',
          borderRadius: token.borderRadiusLG,
          border: `${on ? 2 : 1}px solid ${on ? token.colorPrimary : token.colorBorderSecondary}`,
          background: on ? token.colorPrimaryBg : token.colorBgContainer,
          color: token.colorText,
          cursor: 'pointer',
          font: 'inherit',
          boxShadow: on ? `0 6px 18px ${token.colorPrimaryBgHover}` : 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: token.colorTextSecondary }}>
          {on ? <CheckCircleFilled style={{ color: token.colorPrimary }} /> : null}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.label}</span>
        </div>
        <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
          {a.balance == null ? '—' : money(a.balance)}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
          {a.balance == null ? 'balance not known' : 'balance'}
        </div>
      </button>
    );
  };

  const stat = (label: string, value: ReactNode, hint: string, danger = false) => (
    <div style={{ ...panel, minWidth: 150, flex: '1 1 150px' }}>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2, color: danger ? token.colorError : undefined }}>{value}</div>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{hint}</div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* ---- account + pool at a glance ---- */}
      <Card
        size="small"
        title="CatProxies account"
        extra={<RefreshButton onRefresh={() => Promise.all([loadOptions(accountId), loadPurchases()])} />}
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          {t('buy.accountHelp')}
        </Typography.Paragraph>
        {noReseller ? (
          <VpnNotice
            type="info"
            title="Add a CatProxies Reseller API account to buy here"
            detail="Open IP pool → Pull from CatProxies → accounts, then come back."
          />
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' }}>
            {accounts.map(accountCard)}
            <div style={{ display: 'flex', gap: 12, flex: '1 1 320px', flexWrap: 'wrap' }}>
              {stat('Free IPs now', opts?.free ?? '—', 'ready to give to a new office')}
              {stat('Offices waiting', opts?.waiting ?? '—', 'need an IP right now', !!opts?.waiting)}
            </div>
          </div>
        )}
      </Card>

      {/* ---- buy now ---- */}
      <Card
        size="small"
        title={
          <span>
            <ShoppingCartOutlined /> Buy IPs now
          </span>
        }
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          {t('buy.nowHelp')}
        </Typography.Paragraph>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <div className="vpn-field" style={{ marginBottom: 12 }}>
              <span className="vpn-field-label">Product</span>
              <Select
                value={chosenPkgId}
                placeholder="Premium ISP package"
                onChange={setPackageId}
                popupMatchSelectWidth={false}
                options={pkgOptions(opts?.packages ?? [], t)}
                notFoundContent={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No products on this account" />}
              />
            </div>
            <div className="vpn-field">
              <span className="vpn-field-label">How many IPs (1–20)</span>
              <InputNumber min={1} max={20} value={quantity} onChange={(v) => setQuantity(v ?? 1)} style={{ width: 120 }} />
            </div>
          </Col>
          <Col xs={24} lg={10}>
            <div style={panel}>
              <Line label="Paid from" value={account?.label ?? '—'} />
              <Line label="Price per IP" value={money(pkg?.pricePerIp)} />
              <Line label="IPs" value={`× ${quantity}`} />
              <div style={{ borderTop: `1px dashed ${token.colorBorder}`, margin: '6px 0' }} />
              <Line label="Total" value={money(total)} strong />
              <Line label="Balance now" value={money(account?.balance)} />
              <Line
                label="Balance after"
                value={after == null ? '—' : money(after)}
                tone={short ? token.colorError : token.colorSuccess}
              />
              {short ? (
                <Typography.Text type="danger" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
                  <WarningFilled /> Not enough money: top up {money(-(after ?? 0))} at CatProxies or pick another account.
                </Typography.Text>
              ) : null}
              <Popconfirm
                title={`Spend ${money(total)} from ${account?.label ?? 'the account'}?`}
                description={`${quantity} × ${pkg?.title ?? ''}. One order per IP; this cannot be undone.`}
                onConfirm={buy}
                disabled={!pkg || short}
                okText="Buy"
              >
                <Button
                  type="primary"
                  block
                  size="large"
                  loading={buying}
                  disabled={!pkg || short}
                  style={{ marginTop: 10 }}
                >
                  Buy {quantity} IP{quantity === 1 ? '' : 's'} · {money(total)}
                </Button>
              </Popconfirm>
            </div>
          </Col>
        </Row>
      </Card>

      {/* ---- when free IPs run low: Telegram button + automatic ---- */}
      <Card
        size="small"
        title="When free IPs run low"
        extra={dirty ? <Tag color="gold">Unsaved changes</Tag> : null}
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          {t('buy.lowIntro')}
        </Typography.Paragraph>
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
          <Col xs={24} md={12}>
            <div style={{ ...panel, height: '100%' }}>
              <Typography.Text strong>
                <SendOutlined style={{ color: token.colorPrimary }} /> 1. Telegram button (always on)
              </Typography.Text>
              <Typography.Paragraph type="secondary" style={{ margin: '6px 0 0' }}>
                {t('buy.telegram')}
              </Typography.Paragraph>
            </div>
          </Col>
          <Col xs={24} md={12}>
            <div style={{ ...panel, height: '100%' }}>
              <Typography.Text strong>
                <RobotOutlined style={{ color: token.colorPrimary }} /> 2. Automatic (only when switched on)
              </Typography.Text>
              <Typography.Paragraph type="secondary" style={{ margin: '6px 0 0' }}>
                {t('buy.auto')}
              </Typography.Paragraph>
            </div>
          </Col>
        </Row>

        {auto ? (
          <>
            <div className="vpn-form-row" style={{ marginBottom: 14 }}>
              <div className="vpn-field" style={{ width: 220 }}>
                <span className="vpn-field-label">Pay from (both ways)</span>
                <Select
                  value={auto.providerAccountId ?? undefined}
                  onChange={(v) => setAuto({ ...auto, providerAccountId: v, packageId: null })}
                  options={accounts.map((a) => ({ value: a.id, label: `${a.label} · ${money(a.balance)}` }))}
                />
              </div>
              <div className="vpn-field" style={{ width: 360 }}>
                <span className="vpn-field-label">Product (both ways)</span>
                <Select
                  value={auto.packageId ?? undefined}
                  placeholder="Pick a product"
                  onChange={(v) => setAuto({ ...auto, packageId: v })}
                  popupMatchSelectWidth={false}
                  options={pkgOptions(autoPackages, t)}
                />
              </div>
            </div>

            <div style={{ ...panel, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <Switch checked={auto.autoEnabled} onChange={(v) => setAuto({ ...auto, autoEnabled: v })} />
              <Typography.Text strong>Buy automatically:</Typography.Text>
              <span style={{ opacity: auto.autoEnabled ? 1 : 0.55, display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                when fewer than
                <InputNumber
                  size="small"
                  min={0}
                  max={100}
                  value={auto.minFree}
                  onChange={(v) => setAuto({ ...auto, minFree: v ?? 0 })}
                  style={{ width: 64 }}
                />
                IPs are free, buy
                <InputNumber
                  size="small"
                  min={1}
                  max={20}
                  value={auto.buyCount}
                  onChange={(v) => setAuto({ ...auto, buyCount: v ?? 1 })}
                  style={{ width: 64 }}
                />
                IPs{autoCost != null ? ` (about ${money(autoCost)} each time)` : ''}.
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 12 }}>
              <Button type="primary" loading={savingAuto} onClick={saveAuto} disabled={!dirty}>
                Save
              </Button>
              {dirty && savedAuto ? (
                <Button onClick={() => setAuto(savedAuto)}>Undo changes</Button>
              ) : null}
              <Tooltip title={opts?.settings.updatedBy ? `Last saved by ${opts.settings.updatedBy}` : undefined}>
                <Typography.Text type={dirty ? 'warning' : savedAuto?.autoEnabled ? 'success' : 'secondary'}>
                  {dirty ? 'Not saved yet. Right now: ' : ''}
                  {savedAuto?.autoEnabled
                    ? t('buy.autoOn', {
                        n: savedAuto.minFree,
                        m: savedAuto.buyCount,
                        account: accountLabel(savedAuto.providerAccountId),
                      })
                    : t('buy.autoOff')}
                </Typography.Text>
              </Tooltip>
            </div>
          </>
        ) : null}
      </Card>

      {/* ---- history ---- */}
      <Card size="small" title="Purchases">
        <Table<VpnPurchase>
          rowKey="id"
          size="small"
          dataSource={purchases}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No purchases yet' }}
          columns={[
            { title: 'When', onCell: NOWRAP, render: (_, p) => new Date(p.createdAt).toLocaleString() },
            { title: 'How', onCell: NOWRAP, render: (_, p) => <Tag color={SOURCE[p.source].color}>{SOURCE[p.source].label}</Tag> },
            { title: 'Account', onCell: NOWRAP, render: (_, p) => accountLabel(p.providerAccountId) },
            { title: 'Product', onCell: NOWRAP, render: (_, p) => p.packageTitle ?? '—' },
            {
              title: 'IPs arrived', onCell: NOWRAP,
              render: (_, p) => `${p.orders.filter((o) => o.state === 'delivered').length} of ${p.quantity}`,
            },
            { title: 'Total', onCell: NOWRAP, render: (_, p) => money(p.pricePerIp == null ? null : p.pricePerIp * p.quantity) },
            { title: 'Status', onCell: NOWRAP, render: (_, p) => <Tag color={STATUS[p.status].color}>{STATUS[p.status].label}</Tag> },
            {
              title: 'Who', onCell: NOWRAP,
              render: (_, p) =>
                [p.requestedBy, p.decidedBy && p.decidedBy !== p.requestedBy ? `approved by ${p.decidedBy}` : null]
                  .filter(Boolean)
                  .join(' · ') || '—',
            },
            {
              title: 'Problem',
              render: (_, p) => (
                <Typography.Text type="danger" style={{ fontSize: 12 }}>
                  {p.error ?? p.orders.find((o) => o.error)?.error ?? ''}
                </Typography.Text>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
