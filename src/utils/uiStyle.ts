// Secret second UI skin for gradual redesign work. Classic is the default for
// everyone; v2 is only reached via the change1 keyboard sequence. Kept in
// localStorage on this browser only — no Settings UI.

export type UiStyle = 'classic' | 'v2';

const STORAGE_KEY = 'dat-one-admin:uiStyle';
const CHANGE_EVENT = 'dat-one-admin-ui-style-change';

let fallback: UiStyle | null = null;

export function readUiStyle(): UiStyle {
  if (fallback) return fallback;
  try {
    return localStorage.getItem(STORAGE_KEY) === 'v2' ? 'v2' : 'classic';
  } catch {
    return 'classic';
  }
}

/** Puts the style on <html>, where ui-style-v2.css and Ant tokens follow it. */
export function applyUiStyle(style: UiStyle): void {
  const root = document.documentElement;
  if (style === 'classic') {
    delete root.dataset.uiStyle;
  } else {
    root.dataset.uiStyle = style;
  }
}

export function saveUiStyle(style: UiStyle): boolean {
  applyUiStyle(style);
  let kept = true;
  try {
    if (style === 'classic') {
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
