import {
  CarOutlined,
  CloudServerOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  DollarOutlined,
  LaptopOutlined,
  LinkOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MoonOutlined,
  NotificationOutlined,
  RobotOutlined,
  SafetyOutlined,
  SunOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Badge, Button, Layout, Menu, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { useCallback, useState, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { getOnlineUsers } from '../api/online.api';
import { PaymentsBell } from '../components/PaymentsBell';
import { SwitchAdminPanelButton } from '../components/SwitchAdminPanelButton';
import { GlobalSearch } from '../components/v3/GlobalSearch';
import { GlobalUserDrawer } from '../components/v3/GlobalUserDrawer';
import { useNavBadges, type NavBadges } from '../hooks/useNavBadges';
import { useVisiblePoll } from '../hooks/useVisiblePoll';
import { OnlineUsersModal } from '../pages/dashboard/OnlineUsersModal';
import { useAuthStore } from '../store/auth.store';
import { useThemeStore } from '../store/theme.store';
import { emailFromToken } from '../utils/jwt';
import { V3_LOGO } from '../utils/uiStyle';

const { Sider, Header, Content } = Layout;

const ONLINE_POLL_MS = 30_000;

interface NavItem {
  key: string;
  label: string;
  icon: ReactNode;
  badge?: (b: NavBadges) => number;
  /** Red badge (a problem) rather than blue (something waiting). */
  danger?: boolean;
}

interface NavGroup {
  /** null = no group title (Dashboard on top). */
  title: string | null;
  items: NavItem[];
}

/**
 * v3 menu: grouped by job. The toll pages sit next to each other now — the
 * Telegram bot used to have no menu entry at all (only a button on TollGuru).
 */
const NAV: NavGroup[] = [
  { title: null, items: [{ key: '/', label: 'Dashboard', icon: <DashboardOutlined /> }] },
  {
    title: 'Customers',
    items: [
      { key: '/users', label: 'Users', icon: <TeamOutlined /> },
      { key: '/devices', label: 'Devices', icon: <LaptopOutlined /> },
    ],
  },
  {
    title: 'Money',
    items: [
      {
        key: '/payments',
        label: 'Payments',
        icon: <DollarOutlined />,
        badge: (b) => b.pendingPayments,
      },
      { key: '/plans', label: 'Plans', icon: <CreditCardOutlined /> },
      { key: '/promo-codes', label: 'Promo codes', icon: <TagsOutlined /> },
    ],
  },
  {
    title: 'Tolls',
    items: [
      {
        key: '/tollguru',
        label: 'Toll fetchers',
        icon: <CarOutlined />,
        badge: (b) => b.tollProblems,
        danger: true,
      },
      { key: '/toll-bot', label: 'Telegram bot', icon: <RobotOutlined /> },
    ],
  },
  {
    title: 'Growth',
    items: [
      { key: '/campaigns', label: 'Ad links', icon: <LinkOutlined /> },
      { key: '/notifications', label: 'Announcements', icon: <NotificationOutlined /> },
    ],
  },
  {
    title: 'System',
    items: [
      {
        key: '/servers',
        label: 'Servers',
        icon: <CloudServerOutlined />,
        badge: (b) => b.serversDown,
        danger: true,
      },
      { key: '/easyvpn', label: 'VPN', icon: <SafetyOutlined /> },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((group) => group.items.map((item) => ({ group: group.title, item })));

function findPage(pathname: string) {
  if (pathname === '/') return ALL_ITEMS[0];
  return ALL_ITEMS.find(({ item }) => item.key !== '/' && pathname.startsWith(item.key)) ?? ALL_ITEMS[0];
}

function OnlinePill() {
  const [count, setCount] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    try {
      setCount((await getOnlineUsers()).count);
    } catch {
      // The pill just keeps its last number.
    }
  }, []);
  useVisiblePoll(load, ONLINE_POLL_MS);
  return (
    <>
      <Tooltip title="Accounts with a DAT tab open now — click to see who">
        <button type="button" className="v3-online-pill" onClick={() => setOpen(true)}>
          <span className="v3-online-dot" />
          {count ?? '—'} online
        </button>
      </Tooltip>
      <OnlineUsersModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The 2026-12-16 redesign shell (change1 only). */
export function AppLayoutV3() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((state) => state.logout);
  const token = useAuthStore((state) => state.token);
  const themeMode = useThemeStore((state) => state.mode);
  const toggleTheme = useThemeStore((state) => state.toggle);
  const [collapsed, setCollapsed] = useState(false);
  const badges = useNavBadges();
  const adminEmail = emailFromToken(token);
  const current = findPage(location.pathname);

  const menuItems: MenuProps['items'] = NAV.map((group) => {
    const children = group.items.map((item) => {
      const count = item.badge?.(badges) ?? 0;
      return {
        key: item.key,
        icon: item.icon,
        label: (
          <span className="v3-nav-label">
            <span>{item.label}</span>
            {count > 0 ? (
              <Badge
                count={count}
                size="small"
                color={item.danger ? '#ef4444' : '#3b82f6'}
                overflowCount={99}
              />
            ) : null}
          </span>
        ),
      };
    });
    return group.title
      ? { type: 'group' as const, key: `g:${group.title}`, label: group.title, children }
      : children[0];
  });

  return (
    <Layout className="admin-shell v3-shell">
      <Sider
        className="admin-sidebar v3-sidebar"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={240}
        collapsedWidth={56}
      >
        <div className={`v3-logo${collapsed ? ' v3-logo--collapsed' : ''}`}>
          <img src={V3_LOGO} alt="Easy DAT Admin" />
          {!collapsed && (
            <div>
              <div className="v3-logo-title">Easy DAT</div>
              <div className="v3-logo-sub">Admin panel</div>
            </div>
          )}
        </div>
        <Menu
          className="v3-menu"
          mode="inline"
          theme="dark"
          selectedKeys={[current.item.key]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
        <div className={`v3-sidebar-foot${collapsed ? ' v3-sidebar-foot--collapsed' : ''}`}>
          {!collapsed && adminEmail ? (
            <div className="v3-sidebar-user" title={adminEmail}>
              <span className="v3-sidebar-user-avatar" aria-hidden>
                <UserOutlined />
              </span>
              <span className="v3-sidebar-user-meta">
                <span className="v3-sidebar-user-label">Signed in</span>
                <span className="v3-sidebar-user-email">{adminEmail}</span>
              </span>
            </div>
          ) : null}
          <div className="v3-sidebar-actions">
            <SwitchAdminPanelButton compact />
            <Tooltip title="Sign out" placement={collapsed ? 'right' : 'top'}>
              <Button
                icon={<LogoutOutlined />}
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                aria-label="Sign out"
              />
            </Tooltip>
          </div>
        </div>
      </Sider>

      <Layout>
        <Header className="admin-header v3-header">
          <div className="v3-header-left">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((v) => !v)}
              aria-label="Toggle menu"
            />
            <nav className="v3-crumbs" aria-label="Breadcrumb">
              {current.group ? <span className="v3-crumb-group">{current.group}</span> : null}
              {current.group ? <span className="v3-crumb-sep">/</span> : null}
              <span className="v3-crumb-page">{current.item.label}</span>
            </nav>
          </div>
          <div className="v3-header-center">
            <GlobalSearch />
          </div>
          <div className="v3-header-right">
            <OnlinePill />
            <PaymentsBell />
            <Tooltip title={themeMode === 'dark' ? 'Light mode' : 'Dark mode'}>
              <Button
                type="text"
                className="theme-toggle-btn"
                aria-label="Toggle dark mode"
                icon={themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
                onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
              />
            </Tooltip>
          </div>
        </Header>
        <Content className="admin-content v3-content">
          <Outlet />
        </Content>
      </Layout>
      <GlobalUserDrawer />
    </Layout>
  );
}
