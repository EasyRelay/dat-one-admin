// Three UI skins. Since admin 0.19.0 (2026-12-15, owner: "make the admin more
// modern") the v2 skin is the default for everyone. Keyboard sequences typed
// anywhere outside a text field switch this browser only (no Settings UI):
//   change1 → v3, the 2026-12-16 redesign (docs/easydat-admin-redesign-plan.md;
//             owner: "only behind change1" until it is approved)
//   change0 → classic, the old look
//   change2 → v2 again (the default)
// "classic" and "v3" are kept in localStorage; v2 is the absence of a value.

export type UiStyle = 'classic' | 'v2' | 'v3';

const STORAGE_KEY = 'dat-one-admin:uiStyle';
const CHANGE_EVENT = 'dat-one-admin-ui-style-change';

/** The Easy DAT logo with an ADMIN band: v3 only (owner, 2026-12-24). */
export const V3_LOGO = '/easydat-admin-logo.png';
/** Same file as the icon link in index.html. */
const DEFAULT_LOGO = '/one-admin.png';

let fallback: UiStyle | null = null;

export function readUiStyle(): UiStyle {
  if (fallback) return fallback;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'classic' || saved === 'v3' ? saved : 'v2';
  } catch {
    return 'v2';
  }
}

/**
 * Puts the style on <html>, where ui-style-v2.css and Ant tokens follow it,
 * and the style's logo on the browser tab.
 */
export function applyUiStyle(style: UiStyle): void {
  const root = document.documentElement;
  if (style === 'classic') {
    delete root.dataset.uiStyle;
  } else {
    root.dataset.uiStyle = style;
  }
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute('href', style === 'v3' ? V3_LOGO : DEFAULT_LOGO);
}

export function saveUiStyle(style: UiStyle): boolean {
  applyUiStyle(style);
  let kept = true;
  try {
    // v2 is the default, so only the other two are remembered.
    if (style === 'v2') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, style);
    }
    fallback = null;
  } catch {
    fallback = style;
    kept = false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return kept;
}

/** For useSyncExternalStore: this tab's switch, and another tab's via `storage`. */
export function subscribeUiStyle(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    applyUiStyle(readUiStyle());
    onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

// Before React paints, so a v2 browser never flashes classic.
applyUiStyle(readUiStyle());
