import { theme, type ThemeConfig } from 'antd';
import type { ThemeMode } from '../store/theme.store';

/**
 * Enterprise skin (Linear / Stripe / Vercel lean). Only used when
 * data-ui-style="v2" is on. Classic adminTheme stays the public default.
 */
const shared: ThemeConfig = {
  token: {
    colorPrimary: '#18181b',
    colorInfo: '#0f766e',
    colorSuccess: '#047857',
    colorWarning: '#b45309',
    colorError: '#b91c1c',
    borderRadius: 6,
    borderRadiusLG: 8,
    fontFamily:
      "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 13,
    controlHeight: 32,
    boxShadowSecondary:
      '0 1px 2px rgba(24, 24, 27, 0.04), 0 1px 3px rgba(24, 24, 27, 0.06)',
  },
  components: {
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      fontWeight: 500,
      controlHeight: 32,
      paddingInline: 12,
    },
    Card: {
      paddingLG: 16,
      borderRadiusLG: 8,
    },
    Menu: {
      darkItemBg: 'transparent',
      darkItemSelectedBg: 'rgba(255, 255, 255, 0.08)',
      darkItemHoverBg: 'rgba(255, 255, 255, 0.04)',
      itemBorderRadius: 6,
      itemMarginInline: 4,
      itemHeight: 32,
      collapsedWidth: 56,
      collapsedIconSize: 16,
    },
    Input: {
      activeShadow: '0 0 0 2px rgba(24, 24, 27, 0.1)',
      controlHeight: 32,
    },
    Select: {
      optionSelectedBg: '#f4f4f5',
      controlHeight: 32,
    },
    Modal: {
      borderRadiusLG: 10,
    },
    Drawer: {
      borderRadiusLG: 10,
    },
  },
};

const light: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    ...shared.token,
    colorBgLayout: '#f4f4f5',
    colorBgContainer: '#ffffff',
    colorBorder: '#e4e4e7',
    colorBorderSecondary: '#f4f4f5',
    colorText: '#18181b',
    colorTextSecondary: '#71717a',
  },
  components: {
    ...shared.components,
    Table: {
      headerBg: '#fafafa',
      headerColor: '#71717a',
      rowHoverBg: '#fafafa',
      borderColor: '#e4e4e7',
      cellPaddingBlock: 8,
      cellPaddingBlockSM: 4,
      cellPaddingInline: 10,
      cellPaddingInlineSM: 6,
      headerBorderRadius: 0,
    },
  },
};

const dark: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    ...shared.token,
    colorPrimary: '#fafafa',
    colorInfo: '#2dd4bf',
    colorBgLayout: '#09090b',
    colorBgContainer: '#18181b',
    colorBgElevated: '#27272a',
    colorBorder: '#3f3f46',
    colorBorderSecondary: '#27272a',
    colorText: '#fafafa',
    colorTextSecondary: '#a1a1aa',
    boxShadowSecondary: '0 1px 2px rgba(0, 0, 0, 0.45), 0 4px 16px rgba(0, 0, 0, 0.35)',
  },
  components: {
    ...shared.components,
    // The primary colour is near white here, so its text has to be dark.
    Button: { ...shared.components?.Button, primaryColor: '#18181b' },
    Table: {
      headerBg: '#1c1c1f',
      headerColor: '#a1a1aa',
      rowHoverBg: '#1f1f23',
      borderColor: '#3f3f46',
      cellPaddingBlock: 8,
      cellPaddingBlockSM: 4,
      cellPaddingInline: 10,
      cellPaddingInlineSM: 6,
      headerBorderRadius: 0,
    },
    Select: {
      optionSelectedBg: 'rgba(255, 255, 255, 0.08)',
    },
    Input: {
      activeShadow: '0 0 0 2px rgba(255, 255, 255, 0.12)',
    },
  },
};

export function adminThemeV2(mode: ThemeMode): ThemeConfig {
  return mode === 'dark' ? dark : light;
}
