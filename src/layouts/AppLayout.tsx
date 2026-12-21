import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Button, Tooltip } from 'antd';
import {
  DashboardOutlined,
  DollarOutlined,
  CarOutlined,
  CreditCardOutlined,
  TeamOutlined,
  LaptopOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MoonOutlined,
  SunOutlined,
  NotificationOutlined,
  TagsOutlined,
  LinkOutlined,
  CloudServerOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { PaymentsBell } from '../components/PaymentsBell';
import { SwitchAdminPanelButton } from '../components/SwitchAdminPanelButton';
import { useAuthStore } from '../store/auth.store';
import { useThemeStore } from '../store/theme.store';
import { emailFromToken } from '../utils/jwt';
import { useIsV3 } from '../hooks/useUiStyle';
import { AppLayoutV3 } from './AppLayoutV3';

const { Sider, Header, Content } = Layout;

// Icons only when collapsed — antd's default 80px left a wide empty rail.
const SIDEBAR_COLLAPSED_WIDTH = 56;

/**
 * Ordered the way the work flows: who is signed up, what they run it on, what
 * is for sale, what was paid. "Subscriptions" used to sit between them showing
 * the same accounts as Users — it is now a column on the Users table.
 */
const NAV_ITEMS = [
  { key: '/', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/users', icon: <TeamOutlined />, label: 'Users' },
  { key: '/devices', icon: <LaptopOutlined />, label: 'Devices' },
  { key: '/tollguru', icon: <CarOutlined />, label: 'TollGuru' },
  { key: '/plans', icon: <CreditCardOutlined />, label: 'Plans' },
  { key: '/payments', icon: <DollarOutlined />, label: 'Payments' },
  { key: '/promo-codes', icon: <TagsOutlined />, label: 'Promo codes' },
  { key: '/campaigns', icon: <LinkOutlined />, label: 'Campaign links' },
  {
    key: '/notifications',
    icon: <NotificationOutlined />,
    label: 'Notifications',
  },
  { key: '/servers', icon: <CloudServerOutlined />, label: 'Servers' },
  { key: '/easyvpn', icon: <SafetyOutlined />, label: 'VPN' },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/users': 'Users',
  '/devices': 'Devices',
  '/tollguru': 'TollGuru',
  '/toll-bot': 'Toll bot',
  '/plans': 'Plans',
  '/payments': 'Payments',
  '/promo-codes': 'Promo codes',
  '/campaigns': 'Campaign links',
  '/notifications': 'Notifications',
  '/servers': 'Servers',
  '/easyvpn': 'VPN',
};

/**
 * Pages with no menu entry of their own, reached from another page; the menu
 * keeps that page highlighted. Toll bot opens from the TollGuru page.
 */
const NAV_PARENT: Record<string, string> = {
  '/toll-bot': '/tollguru',
};

/** v3 (change1) gets the redesigned shell; v2 and classic keep this one. */
export function AppLayout() {
  return useIsV3() ? <AppLayoutV3 /> : <ClassicAppLayout />;
}

function ClassicAppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useAuthStore((state) => state.logout);
  const token = useAuthStore((state) => state.token);
  const [collapsed, setCollapsed] = useState(false);
  const themeMode = useThemeStore((state) => state.mode);
  const toggleTheme = useThemeStore((state) => state.toggle);

  const adminEmail = emailFromToken(token);

  const pageKey =
    location.pathname === '/'
      ? '/'
      : (Object.keys(PAGE_TITLES).find(
          (key) => key !== '/' && location.pathname.startsWith(key),
        ) ?? '/');
  const selectedKey = NAV_PARENT[pageKey] ?? pageKey;

  return (
    <Layout className="admin-shell">
      <Sider
        className="admin-sidebar"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={220}
        collapsedWidth={SIDEBAR_COLLAPSED_WIDTH}
      >
        <div
          className={`admin-sidebar-logo${collapsed ? ' admin-sidebar-logo--collapsed' : ''}`}
        >
          <div className="admin-sidebar-logo-mark">
            <img src="/one-admin.png" alt="Easy DAT Admin" />
          </div>
          {!collapsed && (
            <div className="admin-sidebar-logo-text">
              <div className="admin-sidebar-logo-title">Easy DAT</div>
              <div className="admin-sidebar-logo-sub">Admin</div>
            </div>
          )}
        </div>
        <Menu
          className="admin-sidebar-menu"
          mode="inline"
          theme="dark"
          selectedKeys={[selectedKey]}
          items={NAV_ITEMS}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>

      <Layout>
        <Header className="admin-header">
          <div className="admin-header-left">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((v) => !v)}
            />
            <h2>{PAGE_TITLES[pageKey] ?? 'Admin'}</h2>
          </div>
          <div className="admin-header-right">
            <SwitchAdminPanelButton />
            <Tooltip title={themeMode === 'dark' ? 'Light mode' : 'Dark mode'}>
              <Button
                type="text"
                className="theme-toggle-btn"
                aria-label="Toggle dark mode"
                icon={themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
                onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
              />
            </Tooltip>
            <PaymentsBell />
            {adminEmail && <span className="admin-header-user">{adminEmail}</span>}
            <Tooltip title="Sign out">
              <Button
                type="text"
                icon={<LogoutOutlined />}
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Sign out
              </Button>
            </Tooltip>
          </div>
        </Header>
        <Content className="admin-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
