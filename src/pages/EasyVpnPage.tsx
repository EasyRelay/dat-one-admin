import { Tabs, Tag } from 'antd';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { AccessTab } from './easyvpn/AccessTab';
import { DomainsTab } from './easyvpn/DomainsTab';
import { RenewalsTab } from './easyvpn/RenewalsTab';
import { PoolTab } from './easyvpn/PoolTab';
import { UsageTab } from './easyvpn/UsageTab';

/** Typing this on the dashboard (outside a text field) opens the page. */
export const EASYVPN_SECRET_WORD = 'easyvpn';
export const EASYVPN_PATH = '/easyvpn';

/**
 * Each section is its own address (/easyvpn/ips …), so a browser refresh, a
 * bookmark or anything that re-renders the page stays on the same section.
 */
const SECTIONS = [
  { key: 'access', label: 'Access', element: <AccessTab /> },
  { key: 'ips', label: 'IPs', element: <PoolTab /> },
  { key: 'traffic', label: 'Traffic', element: <UsageTab /> },
  { key: 'domains', label: 'Domains', element: <DomainsTab /> },
  { key: 'renewals', label: 'Renewals', element: <RenewalsTab /> },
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
  if (!isSection(section)) return <Navigate to={`${EASYVPN_PATH}/access`} replace />;
  const current = SECTIONS.find((s) => s.key === section)!;

  return (
    <div>
      <PageHeader
        title="VPN"
        subtitle="Test phase: only the accounts listed under Access see and use the VPN in Easy DAT."
        extra={<Tag color="orange">test phase</Tag>}
      />
      <Tabs
        activeKey={section}
        onChange={(key) => navigate(`${EASYVPN_PATH}/${key}`)}
        items={SECTIONS.map((s) => ({ key: s.key, label: s.label }))}
      />
      {/* Only the open section is mounted, so only it polls the server. */}
      <div key={section}>{current.element}</div>
    </div>
  );
}
