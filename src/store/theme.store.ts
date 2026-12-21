import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'dat-one-admin:theme';
const TRANSITION_MS = 480;

/** Saved choice, else the OS preference. */
function initialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** `data-theme` on <html> drives the CSS variables in index.css. */
function applyMode(mode: ThemeMode): void {
  document.documentElement.dataset.theme = mode;
  document.documentElement.style.colorScheme = mode;
}

function persist(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function maxRadius(x: number, y: number): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dist = (cx: number, cy: number) => Math.hypot(x - cx, y - cy);
  return Math.ceil(Math.max(dist(0, 0), dist(w, 0), dist(0, h), dist(w, h)));
}

type ViewTransition = { ready: Promise<void>; finished: Promise<void> };

function startViewTransition(update: () => void): ViewTransition | null {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => ViewTransition;
  };
  if (typeof doc.startViewTransition !== 'function') return null;
  return doc.startViewTransition(update);
}

/** Soft fade when View Transitions API is missing. */
function runCssFallback(update: () => void): void {
  const root = document.documentElement;
  root.classList.add('theme-animating');
  update();
  window.setTimeout(() => root.classList.remove('theme-animating'), TRANSITION_MS + 40);
}

async function animateThemeChange(
  next: ThemeMode,
  origin: { x: number; y: number } | undefined,
  commit: () => void,
): Promise<void> {
  const update = () => {
    persist(next);
    applyMode(next);
    commit();
  };

  if (prefersReducedMotion()) {
    update();
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const vt = startViewTransition(update);

  if (!vt) {
    runCssFallback(update);
    return;
  }

  try {
    await vt.ready;
    const radius = maxRadius(x, y);
    document.documentElement.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      },
      {
        duration: TRANSITION_MS,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        pseudoElement: '::view-transition-new(root)',
      },
    );
    await vt.finished;
  } catch {
    // Transition aborted (rapid toggles) — mode already applied.
  }
}

interface ThemeState {
  mode: ThemeMode;
  /** Optional click point so the reveal opens from the toggle button. */
  toggle: (origin?: { x: number; y: number }) => void;
}

const startMode = initialMode();
applyMode(startMode);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: startMode,

  toggle(origin) {
    const mode: ThemeMode = get().mode === 'dark' ? 'light' : 'dark';
    void animateThemeChange(mode, origin, () => set({ mode }));
  },
}));
