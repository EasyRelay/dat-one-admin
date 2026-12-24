import { NotificationOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Drawer,
  Form,
  Input,
  Progress,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { listDevices } from '../../api/devices.api';
import { listPayments } from '../../api/payments.api';
import { listVpnAccess } from '../../api/vpn.api';
import { getTollBotSettings, listTollBotGroups, listTollBotUsers } from '../../api/toll-bot.api';
import {
  getRevealSwitch,
  getUser,
  getUserTollUsage,
  getUserRevealUsage,
  logoutUserEverywhere,
  purgeUser,
  resetUserTollUsage,
  resetUserRevealUsage,
  revokePlan,
  updateUser,
  type TollUsage,
  type RevealUsage,
} from '../../api/users.api';
import { extractApiError } from '../../api/client';
import { usePlansStore } from '../../store/plans.store';
import type { ExtDevice } from '../../types/device';
import {
  EXT_FEATURE_KEYS,
  EXT_FEATURE_LABELS,
  type ExtFeatureMap,
} from '../../types/features';
import { PaymentSourceTag } from '../../components/PaymentSourceTag';
import { useIsV3 } from '../../hooks/useUiStyle';
import type { ExtPayment } from '../../types/payment';
import { paymentStatusColor } from '../../utils/payments';
import type { ExtUser } from '../../types/user';
import type { VpnAccessAccount, VpnAccountOffice } from '../../types/vpn';
import type { TollBotGroup, TollBotSettings, TollBotUser } from '../../types/toll-bot';
import { OFFICE_STATUS } from '../easyvpn/vpnFormat';
import {
  daysUntil,
  formatDate,
  formatDayTime,
  formatMoney,
  isLifetime,
  planStatus,
} from '../../utils/formatters';
import { SendNotificationModal } from '../notifications/SendNotificationModal';
import { FeatureAccessModal } from './FeatureAccessModal';
import { GrantPlanModal } from './GrantPlanModal';
import { LinkedCards } from './LinkedCards';
import { DatPresenceTag } from '../../components/DatPresenceTag';
import { EasyRelayTag } from '../../components/EasyRelayTag';
import { DeviceStatusTags } from '../../components/DeviceStatusTags';

interface DetailsFormValues {
  name: string | null;
  note: string | null;
}

function sameEmail(a: string | null | undefined, b: string): boolean {
  return (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();
}

async function linkedRows<T extends { linkedEmail?: string | null }>(
  email: string,
  load: (skip: number, search?: string) => Promise<{ items: T[]; total: number }>,
): Promise<T[]> {
  const searched = await load(0, email).catch(() => ({ items: [] as T[], total: 0 }));
  const hit = searched.items.filter((row) => sameEmail(row.linkedEmail, email));
  if (hit.length) return hit;
  const found: T[] = [];
  let skip = 0;
  while (skip < 300) {
    const page = await load(skip);
    found.push(...page.items.filter((row) => sameEmail(row.linkedEmail, email)));
    skip += page.items.length;
    if (!page.items.length || skip >= page.total) break;
  }
  return found;
}

function vpnFact(row: VpnAccessAccount | null): string {
  if (!row) return 'No office';
  const offices: VpnAccountOffice[] = row.offices ?? [];
  if (row.blocked) {
    const ip = offices.find((o) => o.exitIp)?.exitIp ?? row.assignment?.exitIp;
    return ip ? `Blocked · ${ip}` : 'Blocked';
  }
  if (!row.offices) {
    return row.assignment?.exitIp ? row.assignment.exitIp : 'No IP';
  }
  if (offices.length === 0) return 'No office';
  const parts = offices.map((o) => {
    const status = OFFICE_STATUS[o.status]?.label ?? o.status;
    const ip = o.exitIp ?? (o.ipPending ? 'preparing' : 'no IP');
    const role = o.role === 'member' ? `member of ${o.ownerEmail}` : 'owner';
    return `${o.label || 'Office'} · ${ip} · ${status} · ${role}`;
  });
  if (offices.length === 1) return parts[0];
  return `${offices.length} offices · ${parts.join(' | ')}`;
}

function botFact(
  groups: TollBotGroup[],
  users: TollBotUser[],
  settings: TollBotSettings | null,
): string {
  const bits: string[] = [];
  for (const g of groups) {
    const state =
      g.status === 'admin_off'
        ? 'switched off'
        : g.status === 'closed'
          ? 'paused'
          : g.status === 'not_activated'
            ? 'not working'
            : g.enabled
              ? 'works'
              : g.status ?? 'linked';
    bits.push(`Group ${g.title || 'untitled'} · ${state}`);
  }
  for (const u of users) {
    const name = u.username ? `@${u.username}` : [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Telegram';
    bits.push(`Private chat ${name}${u.blocked ? ' · blocked' : ''}`);
  }
  if (bits.length) return bits.join(' · ');
  if (settings && !settings.newGroupsEnabled && !settings.privateChatEnabled) {
    return 'Not connected · connect from Easy DAT is off';
  }
  return 'Not connected';
}

/**
 * Typing this word (outside any input) while the Overview tab is open shows
 * the "Remove completely" button — a test tool, kept out of sight.
 */
const REMOVE_WORD = 'remove';

interface Props {
  open: boolean;
  user: ExtUser | null;
  onClose: () => void;
  /** Called whenever anything about the account changed on the server. */
  onChanged: (user: ExtUser) => void;
  /** Called after a permanent delete — the row no longer exists anywhere. */
  onDeleted?: (userId: string) => void;
}

export function UserDrawer({
  open,
  user,
  onClose,
  onChanged,
  onDeleted,
}: Props) {
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<DetailsFormValues>();
  const plans = usePlansStore((s) => s.plans);
  const freeFeatures = usePlansStore((s) => s.freeFeatures);

  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [grantOpen, setGrantOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const v3 = useIsV3();
  const [payments, setPayments] = useState<ExtPayment[]>([]);
  const [devices, setDevices] = useState<ExtDevice[]>([]);
  const [tollUsage, setTollUsage] = useState<TollUsage | null>(null);
  const [revealUsage, setRevealUsage] = useState<RevealUsage | null>(null);
  /** "Hidden-load reveal for everyone" — decides which per-account switch is shown. */
  const [revealEveryone, setRevealEveryone] = useState<boolean | null>(null);
  const [vpnAccess, setVpnAccess] = useState<VpnAccessAccount | null>(null);
  const [botGroups, setBotGroups] = useState<TollBotGroup[]>([]);
  const [botUsers, setBotUsers] = useState<TollBotUser[]>([]);
  const [botSettings, setBotSettings] = useState<TollBotSettings | null>(null);
  const [linksLoading, setLinksLoading] = useState(true);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const userId = user?.id ?? null;
  // Both are remembered per account, so another account opens fresh.
  const [tab, setTab] = useState<{ userId: string | null; key: string }>({ userId: null, key: 'overview' });
  const activeTab = tab.userId === userId ? tab.key : 'overview';
  const setActiveTab = (key: string) => setTab({ userId, key });
  // Hidden test mode: "remove" typed on the Overview tab (REMOVE_WORD).
  const [removeModeFor, setRemoveModeFor] = useState<string | null>(null);
  const removeMode = open && removeModeFor !== null && removeModeFor === userId;
  const closeDrawer = () => {
    setRemoveModeFor(null);
    onClose();
  };

  useEffect(() => {
    if (!open || activeTab !== 'overview' || removeMode) return;
    let typed = '';
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // Typing into a field (name, note, a modal) is not the secret word.
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
      typed = (typed + event.key.toLowerCase()).slice(-REMOVE_WORD.length);
      if (typed === REMOVE_WORD) setRemoveModeFor(userId);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeTab, removeMode, userId]);

  const loadRelated = useCallback(
    async (userId: string) => {
      setRelatedLoading(true);
      try {
        const [paymentPage, devicePage, tolls, reveals, revealSwitch] = await Promise.all([
          listPayments({ userId, limit: 20 }),
          listDevices({ userId, limit: 20 }),
          // Optional: an older backend without the endpoint must not break the drawer.
          getUserTollUsage(userId).catch(() => null),
          getUserRevealUsage(userId).catch(() => null),
          getRevealSwitch().catch(() => null),
        ]);
        setPayments(paymentPage.items);
        setDevices(devicePage.items);
        setTollUsage(tolls);
        setRevealUsage(reveals);
        setRevealEveryone(revealSwitch ? revealSwitch.enabled : null);
      } catch (err) {
        void message.error(extractApiError(err));
      } finally {
        setRelatedLoading(false);
      }
    },
    [message],
  );

  const loadLinks = useCallback(
    async (userId: string, email: string) => {
      setLinksLoading(true);
      try {
        const [access, groups, users, settings] = await Promise.all([
          listVpnAccess().catch(() => [] as VpnAccessAccount[]),
          linkedRows(email, (skip, search) =>
            listTollBotGroups({ skip, limit: 100, search }),
          ).catch(() => [] as TollBotGroup[]),
          linkedRows(email, (skip, search) =>
            listTollBotUsers({ skip, limit: 100, search }),
          ).catch(() => [] as TollBotUser[]),
          getTollBotSettings().catch(() => null),
        ]);
        setVpnAccess(access.find((row) => row.userId === userId) ?? null);
        setBotGroups(groups);
        setBotUsers(users);
        setBotSettings(settings);
      } finally {
        setLinksLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!open || !user) return;
    form.setFieldsValue({ name: user.name, note: user.note });
    // Same shape as every list screen: the spinner flips synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRelated(user.id);
    void loadLinks(user.id, user.email);
  }, [open, user, form, loadRelated, loadLinks]);

  if (!user) return null;

  const plan = plans.find((row) => row.code === user.plan) ?? null;
  // What the account would get from its plan alone, before overrides. No plan
  // (or an expired one) falls back to the free baseline.
  const planFeatures: ExtFeatureMap =
    plan && planStatus(user.planExpiresAt) !== 'expired'
      ? plan.features
      : freeFeatures;

  const status = planStatus(user.planExpiresAt);
  const featuresOn = EXT_FEATURE_KEYS.filter((key) => user.features[key]);
  // Same rule as the backend (ExtRevealControlService.allows).
  const revealAllowed = revealEveryone ? user.hiddenLoadsBlocked !== true : user.hiddenLoadsEnabled === true;
  const overrideCount = Object.keys(user.featureOverrides ?? {}).length;

  async function runAction(
    action: () => Promise<ExtUser>,
    success: string,
  ): Promise<void> {
    setBusy(true);
    try {
      const saved = await action();
      void message.success(success);
      onChanged(saved);
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDetails(values: DetailsFormValues) {
    if (!user) return;
    setSaving(true);
    try {
      const saved = await updateUser(user.id, {
        name: values.name?.trim() || null,
        note: values.note?.trim() || null,
      });
      void message.success('Account saved');
      onChanged(saved);
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  /**
   * A payment writes the plan onto the ACCOUNT, so the row the list handed us
   * is stale the moment one is created — re-read it rather than guessing.
   */
  async function handlePlanGranted() {
    if (!user) return;
    try {
      const [saved] = await Promise.all([getUser(user.id), loadRelated(user.id)]);
      onChanged(saved);
    } catch (err) {
      void message.error(extractApiError(err));
    }
  }

  function handleRevokePlan() {
    if (!user) return;
    const id = user.id;
    modal.confirm({
      title: 'Revoke plan?',
      content:
        'The account drops to free access immediately. Payment history is kept.',
      okText: 'Revoke',
      okButtonProps: { danger: true },
      onOk: () => runAction(() => revokePlan(id), 'Plan revoked'),
    });
  }

  function handleLogoutEverywhere() {
    if (!user) return;
    const id = user.id;
    modal.confirm({
      title: 'Sign out every device?',
      content: 'Every install of this account has to sign in again.',
      okText: 'Sign out',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await logoutUserEverywhere(id);
          void message.success('All devices signed out');
        } catch (err) {
          void message.error(extractApiError(err));
        }
      },
    });
  }

  function handleResetReveals() {
    if (!user || !revealUsage) return;
    const id = user.id;
    modal.confirm({
      title: 'Reset reveal limit?',
      content: `This 12-hour window's count (${revealUsage.used}/${revealUsage.limit}) goes back to 0, so the account can reveal ${revealUsage.limit} more loads before ${formatEastern(revealUsage.resetsAt)}.`,
      okText: 'Reset',
      onOk: async () => {
        try {
          setRevealUsage(await resetUserRevealUsage(id));
          void message.success('Reveal limit reset');
        } catch (err) {
          void message.error(extractApiError(err));
        }
      },
    });
  }

  function handleResetTolls() {
    if (!user || !tollUsage) return;
    const id = user.id;
    modal.confirm({
      title: 'Reset toll limit?',
      content: `Today's count (${tollUsage.used}/${tollUsage.limit}) goes back to 0, so the account can calculate ${tollUsage.limit} more lanes today.`,
      okText: 'Reset',
      onOk: async () => {
        try {
          setTollUsage(await resetUserTollUsage(id));
          void message.success('Toll limit reset');
        } catch (err) {
          void message.error(extractApiError(err));
        }
      },
    });
  }

  function handleToggleHidden(enabled: boolean) {
    if (!user) return;
    void runAction(
      () => updateUser(user.id, { hidden: enabled }),
      enabled ? 'Moved to Hidden' : 'Taken out of Hidden',
    );
  }

  function handleToggleRelay(enabled: boolean) {
    if (!user) return;
    void runAction(
      () => updateUser(user.id, { relayEnabled: enabled }),
      enabled ? 'Live on for this account' : 'Live off for this account',
    );
  }

  function handleToggleHiddenLoads(enabled: boolean) {
    if (!user) return;
    void runAction(
      () => updateUser(user.id, { hiddenLoadsEnabled: enabled }),
      enabled ? 'Hidden-load reveal on for this account' : 'Hidden-load reveal off for this account',
    );
  }

  function handleToggleRevealBlock(blocked: boolean) {
    if (!user) return;
    void runAction(
      () => updateUser(user.id, { hiddenLoadsBlocked: blocked }),
      blocked ? 'Hidden-load reveal blocked for this account' : 'Hidden-load reveal unblocked for this account',
    );
  }

  function handleDeviceLimit(value: number | null) {
    if (!user) return;
    void runAction(
      () => updateUser(user.id, { maxActiveDevices: value }),
      value === null ? 'Back to the default: one computer at a time' : `Up to ${value} computers at the same time`,
    );
  }

  function handleToggleActive() {
    if (!user) return;
    const { id, isActive } = user;
    modal.confirm({
      title: isActive ? 'Disable this account?' : 'Enable this account?',
      content: isActive
        ? 'Every feature switches off and the extension stops working on the next request. The account and its history stay.'
        : 'The account can sign in and use whatever its plan grants again.',
      okText: isActive ? 'Disable' : 'Enable',
      okButtonProps: { danger: isActive },
      onOk: () =>
        runAction(
          () => updateUser(id, { isActive: !isActive }),
          isActive ? 'Account disabled' : 'Account enabled',
        ),
    });
  }

  function handleArchive() {
    if (!user) return;
    const id = user.id;
    modal.confirm({
      title: 'Archive this account?',
      content:
        'It moves to the Archive and is disabled — the extension stops working for it. Nothing is deleted, and you can restore it at any time.',
      okText: 'Archive',
      okButtonProps: { danger: true },
      onOk: () =>
        runAction(() => updateUser(id, { removed: true }), 'Account archived'),
    });
  }

  function handleRestore() {
    if (!user) return;
    const id = user.id;
    modal.confirm({
      title: 'Restore this account?',
      content:
        'It comes back to the accounts list. It stays disabled until you enable it, so nobody regains access by accident.',
      okText: 'Restore',
      onOk: () =>
        runAction(() => updateUser(id, { removed: false }), 'Account restored'),
    });
  }

  /**
   * The one irreversible action in the panel, so it asks for the address to be
   * typed rather than for one more click on a button that is already there.
   */
  function handleDeleteForever() {
    if (!user) return;
    const { id, email } = user;
    let typed = '';
    modal.confirm({
      title: 'Delete permanently?',
      width: 480,
      okText: 'Delete forever',
      okButtonProps: { danger: true },
      content: (
        <div>
          <p style={{ marginTop: 0 }}>
            This erases the account together with its payments, devices and
            notices. It cannot be undone, and the ledger loses the money this
            account ever paid.
          </p>
          <p>
            Type <strong>{email}</strong> to confirm:
          </p>
          <Input
            placeholder={email}
            onChange={(e) => {
              typed = e.target.value;
            }}
          />
        </div>
      ),
      onOk: async () => {
        if (typed.trim().toLowerCase() !== email.toLowerCase()) {
          void message.error('The address does not match — nothing was deleted');
          return Promise.reject(new Error('confirmation mismatch'));
        }
        try {
          const result = await purgeUser(id);
          void message.success(
            `${result.email} deleted — ${result.payments} payment(s), ${result.devices} device(s) removed`,
          );
          onDeleted?.(id);
          onClose();
        } catch (err) {
          void message.error(extractApiError(err));
          return Promise.reject(err instanceof Error ? err : new Error('failed'));
        }
        return undefined;
      },
    });
  }

  /**
   * Test tool: erase the account at once, as if it had never signed in —
   * archive (the backend deletes only archived accounts) then the same
   * permanent delete as above. Signing in again with that email opens a brand
   * new account (new free period, no EasyRelay link, no history).
   */
  function handleRemoveCompletely() {
    if (!user) return;
    const { id, email, removed } = user;
    modal.confirm({
      title: `Remove ${email} completely?`,
      width: 460,
      okText: 'Remove completely',
      okButtonProps: { danger: true },
      content:
        'The account, its payments, devices, notices and linked mail are erased for good — as if it had never signed in. Its installs are signed out; signing in again opens a brand-new account.',
      onOk: async () => {
        try {
          if (!removed) await updateUser(id, { removed: true });
          const result = await purgeUser(id);
          void message.success(
            `${result.email} removed — ${result.payments} payment(s), ${result.devices} device(s)`,
          );
          onDeleted?.(id);
          onClose();
        } catch (err) {
          void message.error(extractApiError(err));
          return Promise.reject(err instanceof Error ? err : new Error('failed'));
        }
        return undefined;
      },
    });
  }

  // Which payment the account is actually running on — the same rule the
  // backend derives the plan with. Shown so "why does this account have that
  // plan?" is answerable from the ledger instead of guessed.
  const currentPaymentId = payments
    .filter((row) => row.status === 'paid')
    .reduce<ExtPayment | null>((best, row) => {
      const at = new Date(row.appliedAt ?? row.createdAt).getTime();
      const bestAt = best
        ? new Date(best.appliedAt ?? best.createdAt).getTime()
        : -Infinity;
      return at > bestAt ? row : best;
    }, null)?.id;

  const paymentColumns: ColumnsType<ExtPayment> = [
    { title: 'Date', render: (_, row) => formatDate(row.createdAt), width: 150 },
    {
      title: 'Plan',
      width: 110,
      render: (_, row) => (
        <Space size={4} wrap>
          <span>{row.plan}</span>
          {row.kind === 'trial' && <Tag color="purple">trial</Tag>}
          {row.kind === 'free' && <Tag color="green">free</Tag>}
        </Space>
      ),
    },
    {
      title: 'Amount',
      width: 150,
      render: (_, row) => (
        <Space size={6}>
          {formatMoney(row.amount, row.currency)}
          {v3 && row.source !== 'system' ? <PaymentSourceTag row={row} /> : null}
        </Space>
      ),
    },
    {
      title: 'Status',
      width: 140,
      render: (_, row) => (
        <Space size={4}>
          <Tag color={paymentStatusColor(row.status)} title={row.status === 'failed' ? (row.note ?? undefined) : undefined}>
            {row.status}
          </Tag>
          {row.id === currentPaymentId && <Tag color="blue">in effect</Tag>}
        </Space>
      ),
    },
    {
      title: 'Until',
      width: 150,
      render: (_, row) => formatDate(row.appliedPlanExpiresAt),
    },
  ];

  const deviceColumns: ColumnsType<ExtDevice> = [
    {
      title: 'Device',
      render: (_, row) => row.label || row.deviceKey.slice(0, 8),
    },
    {
      title: 'Status',
      width: 170,
      render: (_, row) => <DeviceStatusTags device={row} />,
    },
    {
      title: 'Last seen',
      width: 150,
      render: formatDate,
      dataIndex: 'lastSeenAt',
    },
  ];

  const planTone =
    !user.plan
      ? 'none'
      : status === 'expired'
        ? 'expired'
        : status === 'soon'
          ? 'soon'
          : 'ok';
  const daysLeft = user.plan && !isLifetime(user.planExpiresAt) ? daysUntil(user.planExpiresAt) : null;
  const planLine = !user.plan
    ? 'Only the sign-in drawer works until a plan is granted.'
    : status === 'never'
      ? 'No end date'
      : isLifetime(user.planExpiresAt)
        ? 'Lifetime'
        : status === 'expired'
          ? `Ended ${formatDayTime(user.planExpiresAt)}`
          : `Until ${formatDayTime(user.planExpiresAt)}${daysLeft !== null ? ` · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : ''}`;

  const overview = (
    <div className="ud-stack">
      {user.removed ? (
        <Alert
          type="warning"
          showIcon
          title="This account is archived"
          description="It is disabled and cannot sign in. Restore it or delete it for good on the Settings tab."
        />
      ) : !user.isActive ? (
        <Alert
          type="warning"
          showIcon
          title="This account is disabled"
          description="Every feature is off regardless of its plan, and the extension stops on its next request."
        />
      ) : null}

      <div className="ud-plan" data-tone={planTone}>
        <div className="ud-plan-main">
          <span className="ud-eyebrow">Plan</span>
          <span className="ud-plan-name">{user.plan ? (plan?.name ?? user.plan) : 'No plan'}</span>
          <span className="ud-plan-line">{planLine}</span>
        </div>
        <div className="ud-plan-actions">
          <Button type="primary" onClick={() => setGrantOpen(true)}>
            {user.plan ? 'Renew or change' : 'Grant plan'}
          </Button>
          {user.plan && (
            <Button danger type="text" size="small" onClick={handleRevokePlan} disabled={busy}>
              Revoke plan
            </Button>
          )}
        </div>
      </div>

      {v3 && (
        <div className="ud-card ud-card--cards">
          <span className="ud-eyebrow">Card</span>
          <LinkedCards key={user.id} userId={user.id} />
        </div>
      )}

      <div className="ud-tiles">
        <UsageTile
          title="Toll calculator"
          usage={tollUsage ? { used: tollUsage.used, limit: tollUsage.limit } : null}
          sub={tollUsage ? `today · ${tollUsage.day} (Tashkent)` : null}
          details={tollUsage?.lanes ?? []}
          emptyDetails="Nothing calculated today"
          loading={relatedLoading}
          onReset={handleResetTolls}
        />
        <UsageTile
          title="Hidden-load reveals"
          usage={revealUsage ? { used: revealUsage.used, limit: revealUsage.limit } : null}
          sub={
            revealUsage
              ? `resets ${formatEastern(revealUsage.resetsAt)}${revealAllowed ? '' : ' · off for this account'}`
              : null
          }
          details={revealUsage?.postings ?? []}
          emptyDetails="Nothing revealed in this window"
          loading={relatedLoading}
          onReset={handleResetReveals}
        />
        <div className="ud-tile">
          <span className="ud-eyebrow">Feature access</span>
          <Tooltip
            title={featuresOn.length ? featuresOn.map((key) => EXT_FEATURE_LABELS[key]).join(', ') : 'No features'}
          >
            <span className="ud-tile-value">
              {featuresOn.length}
              <small>/{EXT_FEATURE_KEYS.length} on</small>
            </span>
          </Tooltip>
          <span className="ud-tile-sub">
            {overrideCount > 0 ? `${overrideCount} custom override${overrideCount === 1 ? '' : 's'}` : 'follows the plan'}
          </span>
          <Button size="small" onClick={() => setAccessOpen(true)}>
            Manage access
          </Button>
        </div>
        <div className="ud-tile">
          <span className="ud-eyebrow">Notification</span>
          <span className="ud-tile-sub ud-tile-grow">
            A message only this account sees, in the extension panel and on its account page.
          </span>
          <Button size="small" icon={<NotificationOutlined />} onClick={() => setNotifyOpen(true)} disabled={user.removed}>
            Send
          </Button>
        </div>
      </div>

      {user.easyrelayUserId && (
        <div className="ud-card ud-easyrelay">
          <div className="ud-card-head">
            <span className="ud-eyebrow">EasyRelay</span>
            <Tag color="geekblue">
              {user.easyrelayLinkKind === 'otp' ? 'linked by code' : 'inside EasyRelay'}
            </Tag>
          </div>
          <dl className="ud-facts">
            {user.easyrelayVerifiedEmail && (
              <>
                <dt>Email</dt>
                <dd>{user.easyrelayVerifiedEmail}</dd>
              </>
            )}
            <dt>Linked</dt>
            <dd>{user.easyrelayLinkedAt ? formatDayTime(user.easyrelayLinkedAt) : '—'}</dd>
            <dt>Bonus</dt>
            <dd>{user.easyrelayBonusAt ? `+30 days · ${formatDayTime(user.easyrelayBonusAt)}` : 'not given'}</dd>
            <dt>User id</dt>
            <dd className="ud-mono">{user.easyrelayUserId}</dd>
          </dl>
        </div>
      )}

      <div className="ud-card">
        <div className="ud-card-head">
          <span className="ud-eyebrow">Account</span>
        </div>
        <dl className="ud-facts">
          <dt>Signed up via</dt>
          <dd>
            <Tag>{user.createdVia}</Tag>
            {user.source === 'easyrelay' && <Tag color="geekblue">EasyRelay</Tag>}
          </dd>
          <dt>Created</dt>
          <dd title={formatDate(user.createdAt)}>{formatDayTime(user.createdAt)}</dd>
          <dt>Last seen</dt>
          <dd title={formatDate(user.lastSeenAt)}>{formatDayTime(user.lastSeenAt)}</dd>
          <dt>DAT now</dt>
          <dd>
            <DatPresenceTag open={user.datOpenDevices} installs={user.installs ?? null} long />
          </dd>
          <dt>VPN</dt>
          <dd>{linksLoading ? '…' : vpnFact(vpnAccess)}</dd>
          <dt>Telegram bot</dt>
          <dd>{linksLoading ? '…' : botFact(botGroups, botUsers, botSettings)}</dd>
          {user.note && (
            <>
              <dt>Admin note</dt>
              <dd className="ud-note">{user.note}</dd>
            </>
          )}
        </dl>
      </div>

      {removeMode && (
        <section className="drawer-remove-test">
          <div className="drawer-inline-row">
            <span className="cell-sub">
              Test tool: erase this account now, as if it had never signed in. Signing in again opens a brand-new
              account.
            </span>
            <Button type="primary" danger onClick={handleRemoveCompletely}>
              Remove completely
            </Button>
          </div>
        </section>
      )}
    </div>
  );

  const settings = (
    <div className="ud-stack">
      <div className="ud-card">
        <div className="ud-card-head">
          <span className="ud-eyebrow">Details</span>
        </div>
        <Form form={form} layout="vertical" onFinish={handleSaveDetails} requiredMark={false}>
          <Form.Item name="name" label="Name">
            <Input placeholder="Not set" />
          </Form.Item>
          <Form.Item name="note" label="Admin note">
            <Input.TextArea rows={2} placeholder="Only admins see this" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={saving}>
            Save details
          </Button>
        </Form>
      </div>

      <div className="ud-card">
        <div className="ud-card-head">
          <span className="ud-eyebrow">Access</span>
        </div>
        <SettingRow
          title="Hidden"
          text="Keep this account out of the accounts list and out of dashboard totals and charts. The extension keeps working."
          control={<Switch checked={user.hidden === true} disabled={busy} onChange={handleToggleHidden} />}
        />
        {!user.removed && (
          <>
            <SettingRow
              title="Computers at the same time"
              text="How many computers may use Easy DAT with this account at once. A new computer takes over from the one used least recently; that one shows “Use Easy DAT here”."
              control={
                <Select<number | null>
                  style={{ width: 130 }}
                  value={user.maxActiveDevices ?? null}
                  disabled={busy}
                  onChange={handleDeviceLimit}
                  options={[
                    { value: null, label: 'Default (1)' },
                    ...[1, 2, 3, 4, 5, 10].map((n) => ({ value: n, label: String(n) })),
                  ]}
                />
              }
            />
            <SettingRow
              title="Live-search relay"
              text="Use this account’s open DAT One tabs for live search. Off disconnects them; the account keeps working."
              control={
                <Switch checked={user.relayEnabled !== false} disabled={busy} onChange={handleToggleRelay} />
              }
            />
            {revealEveryone ? (
              // Open to everyone: this switch takes one account out.
              <SettingRow
                title="Block hidden-load reveal"
                text="The reveal is open to everyone right now (Users → “Hidden-load reveal for everyone”). On = this account cannot use it."
                control={
                  <Switch
                    checked={user.hiddenLoadsBlocked === true}
                    disabled={busy}
                    onChange={handleToggleRevealBlock}
                  />
                }
              />
            ) : (
              // Only allowed accounts: this switch lets one account in.
              <SettingRow
                title="Allow hidden-load reveal"
                text="“You’re missing broker requirements” in DAT One — 20 per 12 hours. The reveal is only for allowed accounts right now."
                control={
                  <Switch
                    checked={user.hiddenLoadsEnabled === true}
                    disabled={busy}
                    onChange={handleToggleHiddenLoads}
                  />
                }
              />
            )}
          </>
        )}
      </div>

      <div className="ud-card ud-card--danger">
        <div className="ud-card-head">
          <span className="ud-eyebrow">Danger zone</span>
        </div>
        {user.removed ? (
          <>
            <SettingRow
              title="Restore"
              text="Bring the account back to the list. It stays disabled until you enable it."
              control={
                <Button type="primary" onClick={handleRestore} disabled={busy}>
                  Restore
                </Button>
              }
            />
            <SettingRow
              title="Delete permanently"
              text="Erase the account, its payments, devices and notices. This cannot be undone."
              control={
                <Button danger type="primary" onClick={handleDeleteForever}>
                  Delete
                </Button>
              }
            />
          </>
        ) : (
          <>
            <SettingRow
              title={user.isActive ? 'Disable' : 'Enable'}
              text={
                user.isActive
                  ? 'Switch the account off without archiving it — useful while something is being sorted out.'
                  : 'Let this account sign in and use its plan again.'
              }
              control={
                <Button onClick={handleToggleActive} disabled={busy}>
                  {user.isActive ? 'Disable' : 'Enable'}
                </Button>
              }
            />
            <SettingRow
              title="Archive"
              text="Move the account to the Archive. It is disabled there and can be restored or deleted for good."
              control={
                <Button danger onClick={handleArchive} disabled={busy}>
                  Archive
                </Button>
              }
            />
          </>
        )}
        <SettingRow
          title="Sign out everywhere"
          text="Invalidate every token, so all installs have to sign in again."
          control={
            <Button danger onClick={handleLogoutEverywhere}>
              Sign out
            </Button>
          }
        />
      </div>
    </div>
  );

  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  const header = (
    <div className="ud-hero">
      <div className="ud-avatar" aria-hidden="true">
        {initial}
      </div>
      <div className="ud-hero-main">
        <div className="ud-hero-email" title={user.email}>
          {user.email}
        </div>
        <div className="ud-hero-tags">
          {user.removed ? (
            <Tag>archived</Tag>
          ) : (
            <Tag color={user.isActive ? 'green' : 'red'}>{user.isActive ? 'active' : 'disabled'}</Tag>
          )}
          {user.hidden && <Tag>hidden</Tag>}
          {user.easyrelayUserId && <EasyRelayTag email={user.email} color="geekblue" />}
          <span className="ud-hero-meta">
            {user.name ? `${user.name} · ` : ''}seen {formatDayTime(user.lastSeenAt)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Drawer
        title={header}
        open={open}
        onClose={closeDrawer}
        size={620}
        destroyOnHidden
      >
        {/* Tabs rather than one long scroll: payments and devices are reference
            material, and unfolding all three at once buried the controls. */}
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            { key: 'overview', label: 'Overview', children: overview },
            { key: 'settings', label: 'Settings', children: settings },
            {
              key: 'payments',
              label: `Payments${payments.length ? ` (${payments.length})` : ''}`,
              children: (
                <Spin spinning={relatedLoading}>
                  <Table
                    className="admin-table"
                    size="small"
                    rowKey="id"
                    columns={paymentColumns}
                    dataSource={payments}
                    pagination={false}
                    locale={{ emptyText: 'No payments yet' }}
                  />
                </Spin>
              ),
            },
            {
              key: 'devices',
              label: `Devices${devices.length ? ` (${devices.length})` : ''}`,
              children: (
                <Spin spinning={relatedLoading}>
                  <Table
                    className="admin-table"
                    size="small"
                    rowKey="id"
                    columns={deviceColumns}
                    dataSource={devices}
                    pagination={false}
                    locale={{ emptyText: 'No devices yet' }}
                  />
                </Spin>
              ),
            },
          ]}
        />
      </Drawer>

      <FeatureAccessModal
        open={accessOpen}
        user={user}
        planFeatures={planFeatures}
        onClose={() => setAccessOpen(false)}
        onSaved={onChanged}
      />

      <SendNotificationModal
        open={notifyOpen}
        user={user}
        onClose={() => setNotifyOpen(false)}
        onSent={() => undefined}
      />

      <GrantPlanModal
        open={grantOpen}
        user={user}
        onClose={() => setGrantOpen(false)}
        onDone={() => {
          setGrantOpen(false);
          void handlePlanGranted();
        }}
      />
    </>
  );
}

/** "12:00 PM EST" (EDT in summer) — the reveal windows follow the US Eastern clock. */
/** A used / limit counter with a bar, its details on hover and a reset. */
function UsageTile(props: {
  title: string;
  usage: { used: number; limit: number } | null;
  sub: string | null;
  details: string[];
  emptyDetails: string;
  loading: boolean;
  onReset: () => void;
}) {
  const { title, usage, sub, details, emptyDetails, loading, onReset } = props;
  const full = usage !== null && usage.used >= usage.limit;
  return (
    <div className="ud-tile">
      <span className="ud-eyebrow">{title}</span>
      {usage ? (
        <>
          <Tooltip
            title={details.length ? details.map((d) => <div key={d}>{d}</div>) : emptyDetails}
          >
            <span className="ud-tile-value">
              {usage.used}
              <small>/{usage.limit} used</small>
            </span>
          </Tooltip>
          <Progress
            percent={usage.limit > 0 ? Math.min(100, (usage.used / usage.limit) * 100) : 0}
            showInfo={false}
            size="small"
            status={full ? 'exception' : 'normal'}
          />
          <span className="ud-tile-sub ud-tile-grow">{sub}</span>
          <Button size="small" onClick={onReset} disabled={usage.used === 0}>
            Reset limit
          </Button>
        </>
      ) : (
        <span className="ud-tile-sub">{loading ? 'Loading…' : '—'}</span>
      )}
    </div>
  );
}

/** One setting: what it is on the left, its control on the right. */
function SettingRow(props: { title: string; text: string; control: ReactNode }) {
  return (
    <div className="ud-setting">
      <div className="ud-setting-text">
        <span className="ud-setting-title">{props.title}</span>
        <span className="ud-setting-desc">{props.text}</span>
      </div>
      <div className="ud-setting-control">{props.control}</div>
    </div>
  );
}

function formatEastern(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'the next 12:00 / 00:00 EST';
  return at.toLocaleTimeString('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}
