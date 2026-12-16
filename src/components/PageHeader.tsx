import type { ReactNode } from 'react';
import { useIsV3 } from '../hooks/useUiStyle';

interface Props {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
}

/**
 * v3 (change1) renames, from docs/easydat-admin-redesign-plan.md — the same
 * words as the v3 menu, so a page is called what its menu entry is called.
 */
const V3_TITLES: Record<string, string> = {
  TollGuru: 'Toll fetchers',
  'Toll bot': 'Telegram toll bot',
  'Campaign links': 'Ad links',
  Notifications: 'Announcements',
};

export function PageHeader({ title, subtitle, extra }: Props) {
  const v3 = useIsV3();
  const shownTitle = v3 ? (V3_TITLES[title] ?? title) : title;
  return (
    <div className="page-header">
      <div className="page-header-text">
        <h1>{shownTitle}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {extra ? <div className="page-header-extra">{extra}</div> : null}
    </div>
  );
}
