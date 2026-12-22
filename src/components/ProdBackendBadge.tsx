import { useEffect, useState, type CSSProperties } from 'react';
import { api } from '../api/client';

/**
 * Owner 2026-12-21: the admin run on this computer (localhost) talks to the
 * PRODUCTION backend unless VITE_API_BASE_URL points at a local one, so End /
 * Block / Buy pressed here touch real customers. Then a red "PRODUCTION" pill
 * stays in a corner and the tab title starts with [PROD]. Nothing shows on
 * the real admin site, or when the backend is local.
 *
 * Owner 2026-12-22: the corner can be picked (it covered the sidebar's account
 * box), and the pill folds into a small red dot and opens again. Both choices
 * are kept per browser.
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const PREFIX = '[PROD] ';
const STORAGE_KEY = 'admin:prod-badge';
const GAP = 12;

type Corner = 'tl' | 'tr' | 'bl' | 'br';
interface BadgeState {
  corner: Corner;
  small: boolean;
}

const CORNERS: { key: Corner; arrow: string; label: string }[] = [
  { key: 'tl', arrow: '↖', label: 'Move to the top left corner' },
  { key: 'tr', arrow: '↗', label: 'Move to the top right corner' },
  { key: 'bl', arrow: '↙', label: 'Move to the bottom left corner' },
  { key: 'br', arrow: '↘', label: 'Move to the bottom right corner' },
];

const isCorner = (v: unknown): v is Corner => CORNERS.some((c) => c.key === v);

function backendHost(): string {
  try {
    return new URL(String(api.defaults.baseURL ?? '')).hostname;
  } catch {
    return '';
  }
}

function localAdminOnProd(): boolean {
  if (!LOCAL_HOSTS.has(window.location.hostname)) return false;
  const host = backendHost();
  return !!host && !LOCAL_HOSTS.has(host);
}

function readState(): BadgeState {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (raw && typeof raw === 'object') {
      const corner = 'corner' in raw ? raw.corner : undefined;
      const small = 'small' in raw ? raw.small : undefined;
      return { corner: isCorner(corner) ? corner : 'bl', small: small === true };
    }
  } catch {
    // a broken value falls back to the default
  }
  return { corner: 'bl', small: false };
}

function placeAt(corner: Corner): CSSProperties {
  return {
    [corner[0] === 't' ? 'top' : 'bottom']: GAP,
    [corner[1] === 'l' ? 'left' : 'right']: GAP,
  };
}

const TIP =
  'This admin runs on your computer but talks to the PRODUCTION backend: actions change real customers. Set VITE_API_BASE_URL to a local backend to test safely.';

const controlStyle: CSSProperties = {
  width: 22,
  height: 22,
  display: 'inline-grid',
  placeItems: 'center',
  padding: 0,
  border: 'none',
  borderRadius: 6,
  background: 'rgba(255, 255, 255, 0.16)',
  color: '#fff',
  font: '600 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif',
  cursor: 'pointer',
};

export function ProdBackendBadge() {
  const on = localAdminOnProd();
  const [state, setState] = useState<BadgeState>(readState);
  const [hover, setHover] = useState(false);

  const update = (patch: Partial<BadgeState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // private mode: the choice lasts until reload
      }
      return next;
    });
  };

  useEffect(() => {
    if (!on) return;
    const mark = () => {
      if (!document.title.startsWith(PREFIX)) document.title = PREFIX + document.title;
    };
    mark();
    // Pages set their own titles: keep the mark on.
    const titleEl = document.querySelector('title');
    const watch = titleEl ? new MutationObserver(mark) : null;
    if (titleEl) watch?.observe(titleEl, { childList: true, characterData: true, subtree: true });
    return () => watch?.disconnect();
  }, [on]);

  if (!on) return null;

  const base: CSSProperties = {
    position: 'fixed',
    ...placeAt(state.corner),
    zIndex: 2147483000,
    background: '#dc2626',
    color: '#fff',
    boxShadow: '0 6px 20px rgba(220, 38, 38, 0.35)',
    userSelect: 'none',
  };

  if (state.small) {
    return (
      <button
        type="button"
        aria-label={`PRODUCTION backend ${backendHost()}: show the full badge`}
        title={`PRODUCTION · ${backendHost()}\n${TIP}\nClick to open.`}
        onClick={() => update({ small: false })}
        style={{
          ...base,
          width: 26,
          height: 26,
          padding: 0,
          border: '2px solid rgba(255, 255, 255, 0.85)',
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
      </button>
    );
  }

  return (
    <div
      role="status"
      aria-label="This local admin uses the production backend"
      title={TIP}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        ...base,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '5px 6px 5px 12px',
        borderRadius: 999,
        font: '600 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif',
        letterSpacing: '0.04em',
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff', flexShrink: 0 }} />
      <span style={{ whiteSpace: 'nowrap' }}>PRODUCTION · {backendHost()}</span>
      {/* Corner arrows show on hover only, so the pill stays short. */}
      {hover
        ? CORNERS.filter((c) => c.key !== state.corner).map((c) => (
            <button
              key={c.key}
              type="button"
              aria-label={c.label}
              title={c.label}
              onClick={() => update({ corner: c.key })}
              style={controlStyle}
            >
              {c.arrow}
            </button>
          ))
        : null}
      <button
        type="button"
        aria-label="Make the badge a small dot"
        title="Make it a small dot"
        onClick={() => {
          setHover(false);
          update({ small: true });
        }}
        style={controlStyle}
      >
        –
      </button>
    </div>
  );
}
