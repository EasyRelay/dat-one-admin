import { Tag, Tooltip } from 'antd';
import { useEffect } from 'react';
import { useIsV3 } from '../hooks/useUiStyle';
import { useEasyrelayDevicesStore } from '../store/easyrelay-devices.store';
import { formatDayTime } from '../utils/formatters';

interface Props {
  email: string;
  label?: string;
  /** Colour while no DAT works there; undefined = plain grey. */
  color?: string;
  title?: string;
}

/**
 * The EasyRelay mark of an account. Most of them only tried the switch once, so
 * in v3 the mark is green when a DAT of the account works inside EasyRelay
 * (owner, 2026-12-24: the same devices as Device Stats counts).
 */
export function EasyRelayTag({ email, label = 'EasyRelay', color, title }: Props) {
  const v3 = useIsV3();
  const lastSeenByEmail = useEasyrelayDevicesStore((s) => s.lastSeenByEmail);
  const refresh = useEasyrelayDevicesStore((s) => s.refresh);

  useEffect(() => {
    if (v3) void refresh();
  }, [v3, refresh]);

  const key = email.toLowerCase();
  if (!v3 || !lastSeenByEmail.has(key)) {
    return (
      <Tag color={color} title={title}>
        {label}
      </Tag>
    );
  }
  const seen = lastSeenByEmail.get(key);
  return (
    <Tooltip title={`DAT works inside EasyRelay${seen ? ` · last seen ${formatDayTime(seen)}` : ''}`}>
      <Tag className="er-tag--used">{label}</Tag>
    </Tooltip>
  );
}
