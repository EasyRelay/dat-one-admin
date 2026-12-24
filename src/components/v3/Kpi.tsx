import type { ReactNode } from 'react';

interface Props {
  icon: ReactNode;
  color: 'blue' | 'green' | 'amber' | 'violet' | 'cyan' | 'red';
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  onClick?: () => void;
}

/** One number card of the v3 pages; a button when it leads somewhere. */
export function Kpi({ icon, color, label, value, hint, onClick }: Props) {
  const body = (
    <>
      <div className={`v3-kpi-icon v3-kpi-icon--${color}`}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div className="v3-kpi-label">{label}</div>
        <div className="v3-kpi-value">{value}</div>
        {hint != null ? <div className="v3-kpi-hint">{hint}</div> : null}
      </div>
    </>
  );
  return onClick ? (
    <button type="button" className="v3-kpi" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="v3-kpi">{body}</div>
  );
}
