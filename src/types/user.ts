import type { ExtFeatureMap } from './features';
import type { ExtPayment } from './payment';

export interface ExtUser {
  id: string;
  email: string;
  name: string | null;
  createdVia: string;
  plan: string | null;
  planExpiresAt: string | null;
  isActive: boolean;
  removed: boolean;
  hidden: boolean;
  relayEnabled: boolean;
  /** Admin switch: the account may use the hidden-load Reveal in DAT One. */
  hiddenLoadsEnabled?: boolean;
  /** Admin switch: blocked from the reveal while it is open to everyone. */
  hiddenLoadsBlocked?: boolean;
  /** Admin override of computers at the same time; null = default (1). */
  maxActiveDevices?: number | null;
  /** Computers at the same time in effect (backend v1.36.0). */
  activeDeviceLimit?: number;
  note: string | null;
  /** Per-account tri-state: true = forced on, false = forced off, absent = plan decides. */
  featureOverrides: Partial<ExtFeatureMap> | null;
  /** What the account actually resolves to, plan + overrides applied. */
  features: ExtFeatureMap;
  canUseCredit: boolean;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
  /** Filled by the list endpoint only. */
  latestPayment: ExtPayment | null;
  /**
   * Installs (computers) of this account with a one.dat.com tab open right
   * now; 0 = DAT closed everywhere. Live — the list re-reads it on a timer.
   */
  datOpenDevices: number;
  /**
   * Installs of the account and how many Chrome reported uninstalled. null =
   * no install row yet, or an older backend (absent).
   */
  installs?: ExtInstallSummary | null;
  /** 'easyrelay' = opened by the EasyRelay extension's EasyDAT switch. */
  source?: 'direct' | 'easyrelay';
  /** Tied to this EasyRelay account (absent on older backends). */
  easyrelayUserId?: string | null;
  /** provision = from inside EasyRelay; otp = standalone account that proved an EasyRelay Pro email. */
  easyrelayLinkKind?: 'provision' | 'otp' | null;
  easyrelayLinkedAt?: string | null;
  easyrelayVerifiedEmail?: string | null;
  /** On the Easy DAT VPN list (backend v1.46.0). */
  vpnAccess?: boolean;
  /** Last call from Easy DAT Pro, at most hourly; null = never (backend v1.46.0). */
  proSeenAt?: string | null;
  /** Last call from LogistVPN, at most hourly; null = never (backend v1.46.0). */
  logistvpnSeenAt?: string | null;
  /** When the one-time EasyRelay link bonus (+30 days) was given. */
  easyrelayBonusAt?: string | null;
}

export interface ExtInstallSummary {
  installs: number;
  uninstalled: number;
  lastUninstalledAt: string | null;
}

export interface PaginatedExtUsers {
  items: ExtUser[];
  total: number;
}

/**
 * No `plan` / `planExpiresAt`. A plan is granted by creating a payment and
 * removed with `revokePlan`, so there is exactly one place it can change.
 */
export interface UpdateExtUserPayload {
  name?: string | null;
  note?: string | null;
  isActive?: boolean;
  removed?: boolean;
  hidden?: boolean;
  relayEnabled?: boolean;
  hiddenLoadsEnabled?: boolean;
  hiddenLoadsBlocked?: boolean;
  maxActiveDevices?: number | null;
  featureOverrides?: Partial<ExtFeatureMap> | null;
}
