import type { ExtPayment, PaymentStatus } from '../types/payment';

export function paymentStatusColor(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'green';
    case 'failed':
      return 'red';
    case 'refunded':
      return 'orange';
    default:
      return 'default';
  }
}

/** A trial Stripe opened with a zero invoice: a card is on file, nothing charged. */
export function isCardTrial(row: ExtPayment): boolean {
  return row.amount === 0 && !!row.stripeInvoiceId;
}
