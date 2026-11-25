import { App, Space, Switch, Tooltip } from 'antd';
import { useEffect, useState } from 'react';
import { getRevealSwitch, setRevealSwitch, type RevealSwitchState } from '../../api/users.api';
import { extractApiError } from '../../api/client';

/**
 * "Hidden-load reveal for everyone".
 * - Off: only the accounts you allowed one by one (account drawer → Settings →
 *   "Allow hidden-load reveal") can reveal.
 * - On: every account can, except the ones you blocked (account drawer →
 *   Settings → "Block hidden-load reveal").
 * Both lists are kept, so switching back and forth loses nothing.
 */
export function RevealSwitch() {
  const { message } = App.useApp();
  const [state, setState] = useState<RevealSwitchState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // An older backend without the endpoint just shows no switch.
    getRevealSwitch()
      .then(setState)
      .catch(() => setState(null));
  }, []);

  if (!state) return null;

  async function toggle(enabled: boolean) {
    setBusy(true);
    try {
      setState(await setRevealSwitch(enabled));
      void message.success(
        enabled
          ? 'Hidden-load reveal open to everyone (except blocked accounts)'
          : 'Hidden-load reveal only for allowed accounts',
      );
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setBusy(false);
    }
  }

  const blocked = state.blockedAccounts ?? 0;
  return (
    <Tooltip
      title={
        state.enabled
          ? `On: every account can reveal hidden loads, except the ${blocked} you blocked. Off: only the ${state.allowedAccounts} account(s) you allowed.`
          : `Off: only the ${state.allowedAccounts} account(s) you allowed can reveal hidden loads. On: everyone except blocked accounts.`
      }
    >
      <Space size={6}>
        <span className="cell-sub">Hidden-load reveal for everyone</span>
        <Switch
          checked={state.enabled}
          loading={busy}
          onChange={(enabled) => void toggle(enabled)}
          checkedChildren="On"
          unCheckedChildren="Off"
        />
      </Space>
    </Tooltip>
  );
}
