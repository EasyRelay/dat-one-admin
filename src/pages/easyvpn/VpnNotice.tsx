import { CloseOutlined, InfoCircleFilled, CheckCircleFilled, ExclamationCircleFilled, WarningFilled } from '@ant-design/icons';
import { useState, type ReactNode } from 'react';

type NoticeType = 'info' | 'warning' | 'error' | 'success';

const ICONS: Record<NoticeType, ReactNode> = {
  info: <InfoCircleFilled />,
  warning: <WarningFilled />,
  error: <ExclamationCircleFilled />,
  success: <CheckCircleFilled />,
};

interface Props {
  type?: NoticeType;
  title: ReactNode;
  detail?: ReactNode;
  /** Persist dismiss in sessionStorage under this key. */
  dismissKey?: string;
}

/** One-line status banner; long copy stays behind "Details". */
export function VpnNotice({ type = 'info', title, detail, dismissKey }: Props) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => {
    if (!dismissKey || typeof sessionStorage === 'undefined') return false;
    try {
      return sessionStorage.getItem(`vpn-notice:${dismissKey}`) === '1';
    } catch {
      return false;
    }
  });

  if (hidden) return null;

  function dismiss() {
    setHidden(true);
    if (!dismissKey) return;
    try {
      sessionStorage.setItem(`vpn-notice:${dismissKey}`, '1');
    } catch {
      /* ignore */
    }
  }

  return (
    <div className={`vpn-notice vpn-notice--${type}`}>
      <div className="vpn-notice-row">
        <span className="vpn-notice-icon" aria-hidden>
          {ICONS[type]}
        </span>
        <span className="vpn-notice-title">{title}</span>
        {detail ? (
          <button type="button" className="vpn-notice-link" onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide' : 'Details'}
          </button>
        ) : null}
        {dismissKey ? (
          <button type="button" className="vpn-notice-close" aria-label="Dismiss" onClick={dismiss}>
            <CloseOutlined />
          </button>
        ) : null}
      </div>
      {open && detail ? <div className="vpn-notice-detail">{detail}</div> : null}
    </div>
  );
}
