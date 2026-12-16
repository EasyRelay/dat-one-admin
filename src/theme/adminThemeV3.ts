import { theme, type ThemeConfig } from 'antd';
import type { ThemeMode } from '../store/theme.store';

/**
 * v3 skin (2026-12-16 redesign, docs/easydat-admin-redesign-plan.md). Only
 * reached with the change1 keyboard sequence until the owner approves it.
 *
 * What changed against v2 (owner: the light theme looked washed out): a real
 * blue accent instead of black, darker secondary text (#475569, ~7:1), borders
 * that are visible, 14px body text, sentence-case table headers.
 */

/** One palette for charts, stat-card chips and sparklines. */
export const V3_CHART_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#06b6d4', '#ef4444'];

const shared: ThemeConfig = {
  token: {
    colorPrimary: '#2563eb',
    colorInfo: '#2563eb',
    colorLink: '#2563eb',
    colorSuccess: '#16a34a',
    colorWarning: '#d97706',
    colorError: '#dc2626',
    borderRadius: 8,
    borderRadiusLG: 12,
    fontFamily:
      "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 14,
    controlHeight: 36,
  },
  components: {
    Button: {
      primaryShadow: '0 1px 2px rgba(37, 99, 235, 0.25)',
      defaultShadow: 'none',
      fontWeight: 500,
    },
    Card: { paddingLG: 20 },
    Menu: {
      darkItemBg: 'transparent',
      darkSubMenuItemBg: 'transparent',
      darkItemSelectedBg: 'rgba(59, 130, 246, 0.18)',
      darkItemSelectedColor: '#ffffff',
      darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
      darkItemColor: '#cbd5e1',
      darkGroupTitleColor: '#64748b',
      itemBorderRadius: 8,
      itemMarginInline: 8,
      itemMarginBlock: 2,
      itemHeight: 32,
      collapsedWidth: 56,
      collapsedIconSize: 17,
      groupTitleFontSize: 11,
    },
    Tag: { borderRadiusSM: 6 },
    Segmented: { itemSelectedBg: '#ffffff' },
    Drawer: { paddingLG: 20 },
    Modal: { borderRadiusLG: 14 },
  },
};

const light: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    ...shared.token,
    colorBgLayout: '#eef2f7',
    colorBgContainer: '#ffffff',
    colorBorder: '#d5dbe4',
    colorBorderSecondary: '#e7ebf1',
    colorText: '#0f172a',
    colorTextSecondary: '#475569',
    colorTextTertiary: '#64748b',
    colorFillSecondary: '#eef2f7',
  },
  components: {
    ...shared.components,
    Table: {
      headerBg: '#f1f5f9',
      headerColor: '#334155',
      headerSplitColor: 'transparent',
      rowHoverBg: '#f5f8ff',
      borderColor: '#e7ebf1',
      cellPaddingBlock: 11,
      cellPaddingInline: 12,
    },
    Segmented: { itemSelectedBg: '#ffffff', trackBg: '#e2e8f0' },
  },
};

const dark: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    ...shared.token,
    colorPrimary: '#3b82f6',
    colorInfo: '#3b82f6',
    colorLink: '#60a5fa',
    colorBgLayout: '#09090b',
    colorBgContainer: '#18181b',
    colorBgElevated: '#232327',
    colorBorder: '#3f3f46',
    colorBorderSecondary: '#2a2a2e',
    colorText: '#fafafa',
    colorTextSecondary: '#a1a1aa',
  },
  components: {
    ...shared.components,
    Table: {
      headerBg: '#1f1f23',
      headerColor: '#d4d4d8',
      headerSplitColor: 'transparent',
      rowHoverBg: '#1e2330',
      borderColor: '#2a2a2e',
      cellPaddingBlock: 11,
      cellPaddingInline: 12,
    },
    Segmented: { itemSelectedBg: '#3f3f46', trackBg: '#27272a' },
  },
};

export function adminThemeV3(mode: ThemeMode): ThemeConfig {
  return mode === 'dark' ? dark : light;
}
