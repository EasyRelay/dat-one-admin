import { useEffect, useSyncExternalStore } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router-dom';
import { ProdBackendBadge } from './components/ProdBackendBadge';
import { useSecretWord } from './hooks/useSecretWord';
import { router } from './router';
import { useAuthStore } from './store/auth.store';
import { usePlansStore } from './store/plans.store';
import { useThemeStore } from './store/theme.store';
import { adminTheme } from './theme/adminTheme';
import { adminThemeV2 } from './theme/adminThemeV2';
import { adminThemeV3 } from './theme/adminThemeV3';
import {
  readUiStyle,
  saveUiStyle,
  subscribeUiStyle,
  type UiStyle,
} from './utils/uiStyle';

function StoreBootstrap() {
  const token = useAuthStore((state) => state.token);
  const hydratePlans = usePlansStore((state) => state.hydrate);
  const { message } = AntdApp.useApp();

  useEffect(() => {
    if (!token) return;
    void hydratePlans();
  }, [token, hydratePlans]);

  // change1 = the redesign (v3), change2 = back to the default v2, change0 = old.
  const switchTo = (style: UiStyle, label: string) => {
    if (readUiStyle() === style) return;
    saveUiStyle(style);
    void message.info({ content: `UI style: ${label}`, duration: 1.4, key: 'admin-ui-style' });
  };
  useSecretWord('change1', () => switchTo('v3', 'new (v3)'));
  useSecretWord('change2', () => switchTo('v2', 'v2'));
  useSecretWord('change0', () => switchTo('classic', 'classic'));

  return null;
}

function resolveTheme(mode: 'light' | 'dark', uiStyle: UiStyle) {
  if (uiStyle === 'v3') return adminThemeV3(mode);
  return uiStyle === 'v2' ? adminThemeV2(mode) : adminTheme(mode);
}

export function App() {
  const mode = useThemeStore((state) => state.mode);
  const uiStyle = useSyncExternalStore(subscribeUiStyle, readUiStyle);

  return (
    <ConfigProvider theme={resolveTheme(mode, uiStyle)}>
      <AntdApp>
        <StoreBootstrap />
        <RouterProvider router={router} />
        <ProdBackendBadge />
      </AntdApp>
    </ConfigProvider>
  );
}
