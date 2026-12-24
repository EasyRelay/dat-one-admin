import type { Currency } from './plan';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

/** Why the account was given a plan. A trial or a free start is a zero-amount row. */
export type GrantKind = 'sale' | 'trial' | 'free';

/** Part of the ledger to list; no view = every row (nest 1.76.0). */
export type PaymentView = 'money' | 'cardTrials';

/** Where a row came from (nest 1.77.0). Only `stripe` and `manual` money is counted. */
export type PaymentSource = 'stripe' | 'stripeTest' | 'stripeUnknown' | 'manual' | 'system';

export interface ExtPayment {
  id: string;
  userId: string;
  userEmail: string | null;
  amount: number;
  currency: Currency;
  plan: string;
  status: PaymentStatus;
  note: string | null;
  kind: GrantKind;
  /** The Stripe invoice behind the row; null = granted, not bought (nest 1.76.0). */
  stripeInvoiceId?: string | null;
  source?: PaymentSource;
  /** The invoice in the Stripe dashboard. */
  invoiceUrl?: string | null;
  /** By-hand and test rows may go on the live server; real ones are refunded in Stripe. */
  canDelete?: boolean;
  /** Paid money of the last 31 days: may be marked refunded on the live server. */
  canRefund?: boolean;
  appliedPlanExpiresAt: string | null;
  /**
   * When this payment last became paid. The account holds whichever paid
   * payment applied most recently, so this is what decides the current plan.
   */
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedExtPayments {
  items: ExtPayment[];
  total: number;
}

/**
 * Send `durationDays` for a normal sale or renewal — the backend adds it to
 * whatever time the account has left on the same plan, so renewing early does
 * not burn the remainder. `expiresAt` is the escape hatch for setting an exact
 * date; exactly one of the two is required.
 */
export interface CreateExtPaymentPayload {
  userId?: string;
  email?: string;
  amount: number;
  currency?: Currency;
  plan: string;
  durationDays?: number;
  expiresAt?: string;
  status?: PaymentStatus;
  note?: string;
}
