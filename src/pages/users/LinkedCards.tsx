import { CreditCardOutlined } from '@ant-design/icons';
import { isAxiosError } from 'axios';
import { Tag, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { getUserCards } from '../../api/users.api';
import type { ExtUserCard, ExtUserCards, StripeAccount } from '../../types/card';

const BRANDS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay',
};

const ACCOUNT_NAMES: Record<StripeAccount, string> = { main: 'Easy DAT', logistvpn: 'LogistVPN' };

/** A card works until the last day of its month. */
function isExpired(card: ExtUserCard): boolean {
  return new Date(card.expYear, card.expMonth, 1).getTime() <= Date.now();
}

/** Bank cards the account linked in Stripe. Give it the user id as `key`. */
export function LinkedCards({ userId }: { userId: string }) {
  const [cards, setCards] = useState<ExtUserCards | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    getUserCards(userId)
      .then((data) => {
        if (!stale) setCards(data);
      })
      .catch((err: unknown) => {
        if (stale) return;
        const missing = isAxiosError(err) && err.response?.status === 404;
        setProblem(missing ? 'Needs the backend update (1.78.0)' : 'Could not check');
      });
    return () => {
      stale = true;
    };
  }, [userId]);

  if (problem) return <span className="ud-card-none">{problem}</span>;
  if (!cards) return <>…</>;

  return (
    <div className="ud-cards">
      {cards.items.map((card) => (
        <div key={`${card.account}-${card.brand}-${card.last4}-${card.expMonth}-${card.expYear}`} className="ud-cards-row">
          <CreditCardOutlined />
          <b>
            {BRANDS[card.brand] ?? card.brand} •••• {card.last4}
          </b>
          <span className="ud-card-none">
            {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
          </span>
          {card.account === 'logistvpn' && <Tag>LogistVPN</Tag>}
          {!card.live && <Tag color="orange">Test card</Tag>}
          {isExpired(card) && <Tag color="red">Expired</Tag>}
          {card.charged && (
            <Tooltip title="The next subscription payment is taken from this card">
              <Tag color="green">Pays the subscription</Tag>
            </Tooltip>
          )}
        </div>
      ))}
      {cards.unchecked.length > 0 ? (
        <span className="ud-card-none">
          Could not check: {cards.unchecked.map((account) => ACCOUNT_NAMES[account]).join(', ')}
        </span>
      ) : cards.items.length === 0 ? (
        <span className="ud-card-none">No card linked</span>
      ) : null}
    </div>
  );
}
