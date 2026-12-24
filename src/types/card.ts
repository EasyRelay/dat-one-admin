export type StripeAccount = 'main' | 'logistvpn';

/** A bank card linked in Stripe (backend 1.78.0). */
export interface ExtUserCard {
  account: StripeAccount;
  /** Stripe's brand code: visa, mastercard, amex … */
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  /** A running subscription takes its next payment from it. */
  charged: boolean;
  /** false = test card. */
  live: boolean;
}

export interface ExtUserCards {
  items: ExtUserCard[];
  /** Stripe accounts that did not answer: their cards are not known. */
  unchecked: StripeAccount[];
}
