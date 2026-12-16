import { useIsV3 } from '../../hooks/useUiStyle';
import { EasyVpnPage } from '../EasyVpnPage';
import { EasyVpnPageV3 } from './EasyVpnPageV3';

/** v3 (change1) gets the redesigned VPN page; v2 and classic keep EasyVpnPage. */
export function EasyVpnRoute() {
  return useIsV3() ? <EasyVpnPageV3 /> : <EasyVpnPage />;
}
