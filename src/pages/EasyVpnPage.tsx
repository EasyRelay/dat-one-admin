import { Tabs } from 'antd';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { AccessTab } from './easyvpn/AccessTab';
import { ConnectedTab } from './easyvpn/ConnectedTab';
import { OverviewTab } from './easyvpn/OverviewTab';
import { SectionHelp, VpnLangSwitch } from './easyvpn/VpnHelp';
import { useVpnText } from './easyvpn/vpnI18n';
import { DomainsTab } from './easyvpn/DomainsTab';
import { RenewalsTab } from './easyvpn/RenewalsTab';
import { PoolTab } from './easyvpn/PoolTab';
import { UsageTab } from './easyvpn/UsageTab';
import { OfficesTab } from './easyvpn/OfficesTab';
import { PricesTab } from './easyvpn/PricesTab';
import { BuyIpsTab } from './easyvpn/BuyIpsTab';
import { ProductsTab } from './easyvpn/ProductsTab';
import { PromoCodesTab } from './easyvpn/PromoCodesTab';

/** Typing this on the dashboard (outside a text field) opens the page. */
export const EASYVPN_SECRET_WORD = 'easyvpn';
export const EASYVPN_PATH = '/easyvpn';

/**
 * Each section is its own address (/easyvpn/ips …), so a browser refresh, a
 * bookmark or anything that re-renders the page stays on the same section.
 */
// Order (owner 2026-12-18): people and offices first, then IPs and money, then tools.
const SECTIONS = [
  { key: 'overview', label: 'Overview', element: <OverviewTab basePath={EASYVPN_PATH} /> },
  { key: 'access', label: 'Accounts', element: <AccessTab /> },
  { key: 'offices', label: 'Offices', element: <OfficesTab /> },
  { key: 'connected', label: 'Connected now', element: <ConnectedTab /> },
  { key: 'logistvpn', label: 'LogistVPN', element: <ProductsTab /> },
  { key: 'ips', label: 'IPs', element: <PoolTab /> },
  { key: 'buy', label: 'Buy IPs', element: <BuyIpsTab /> },
  { key: 'renewals', label: 'Renewals', element: <RenewalsTab /> },
  { key: 'prices', label: 'Prices', element: <PricesTab /> },
  { key: 'promo', label: 'Promo codes', element: <PromoCodesTab /> },
  { key: 'traffic', label: 'Traffic', element: <UsageTab /> },
  { key: 'domains', label: 'Domains', element: <DomainsTab /> },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

const isSection = (v: string | undefined): v is SectionKey => SECTIONS.some((s) => s.key === v);

/**
 * Easy DAT VPN control while it is being tested. In the menu since 2026-12-07
 * (owner); typing "easyvpn" on the dashboard still opens it too. Who may see and use the VPN
 * in Easy DAT is decided under Access — nobody else gets it.
 */
export function EasyVpnPage() {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const t = useVpnText();
  if (!isSection(section)) return <Navigate to={`${EASYVPN_PATH}/overview`} replace />;
  const current = SECTIONS.find((s) => s.key === section)!;

  return (
    <div>
      <PageHeader
        title="VPN"
        subtitle="Easy DAT Pro VPN and LogistVPN: accounts, offices (one IP each), IPs and prices."
        extra={<VpnLangSwitch />}
      />
      <Tabs
        activeKey={section}
        onChange={(key) => navigate(`${EASYVPN_PATH}/${key}`)}
        items={SECTIONS.map((s) => ({ key: s.key, label: s.label }))}
        tabBarExtraContent={
          <span style={{ fontSize: 12, opacity: 0.75 }}>
            {t(`hint.${current.key}`)}
            <SectionHelp text={t(`help.${current.key}`)} />
          </span>
        }
      />
      {/* Only the open section is mounted, so only it polls the server. */}
      <div key={section}>{current.element}</div>
    </div>
  );
}
