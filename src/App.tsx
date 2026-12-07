import { useEffect, useSyncExternalStore } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router-dom';
import { useSecretWord } from './hooks/useSecretWord';
import { router } from './router';
import { useAuthStore } from './store/auth.store';
import { usePlansStore } from './store/plans.store';
import { useThemeStore } from './store/theme.store';
import { adminTheme } from './theme/adminTheme';
import { adminThemeV2 } from './theme/adminThemeV2';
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

  useSecretWord('change1', () => {
    if (readUiStyle() === 'v2') return;
    saveUiStyle('v2');
    void message.info({ content: 'UI style: v2', duration: 1.4, key: 'admin-ui-style' });
  });

  useSecretWord('change0', () => {
    if (readUiStyle() === 'classic') return;
    saveUiStyle('classic');
    void message.info({
      content: 'UI style: classic',
      duration: 1.4,
      key: 'admin-ui-style',
    });
  });

  return null;
}

function resolveTheme(mode: 'light' | 'dark', uiStyle: UiStyle) {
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
      </AntdApp>
    </ConfigProvider>
  );
}
