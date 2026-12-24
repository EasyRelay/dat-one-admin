import { LinkOutlined } from '@ant-design/icons';
import { Tag, Tooltip } from 'antd';
import type { ExtPayment, PaymentSource } from '../types/payment';

const SOURCES: Record<PaymentSource, { label: string; color?: string; hint: string }> = {
  stripe: { label: 'real', color: 'green', hint: 'Paid through Stripe with a real card' },
  stripeTest: {
    label: 'test',
    color: 'orange',
    hint: 'Made with a Stripe test card. Not counted anywhere',
  },
  stripeUnknown: { label: 'Stripe', hint: 'Not checked yet whether it is real or test' },
  manual: {
    label: 'by hand',
    color: 'blue',
    hint: 'Entered by an admin. Not in Stripe, so it has no receipt there',
  },
  system: { label: 'automatic', hint: 'Given by the server: free start, trial or bonus days' },
};

/** Where a payment came from; a Stripe one opens its invoice (receipt, PDF, refund). */
export function PaymentSourceTag({ row }: { row: ExtPayment }) {
  // A backend before nest 1.77.0 does not say.
  if (!row.source) return null;
  const { label, color, hint } = SOURCES[row.source];
  const tag = (
    <Tag color={color} style={{ marginInlineEnd: 0 }}>
      {label}
      {row.invoiceUrl ? <LinkOutlined style={{ marginInlineStart: 4 }} /> : null}
    </Tag>
  );
  return (
    <Tooltip title={row.invoiceUrl ? `${hint}. Click to open it in Stripe` : hint}>
      {row.invoiceUrl ? (
        <a href={row.invoiceUrl} target="_blank" rel="noreferrer">
          {tag}
        </a>
      ) : (
        <span>{tag}</span>
      )}
    </Tooltip>
  );
}
