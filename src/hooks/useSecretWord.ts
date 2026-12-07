import { useEffect, useRef } from 'react';

/**
 * Calls `onMatch` when `word` is typed anywhere on the page outside a text
 * field (case-insensitive, letters only). Used to open pages that are not in
 * the menu, e.g. the EasyVPN test page from the dashboard.
 */
export function useSecretWord(word: string, onMatch: () => void): void {
  const onMatchRef = useRef(onMatch);
  useEffect(() => {
    onMatchRef.current = onMatch;
  }, [onMatch]);

  useEffect(() => {
    const target = word.toLowerCase();
    let typed = '';
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-target.length);
      if (typed === target) {
        typed = '';
        onMatchRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [word]);
}
