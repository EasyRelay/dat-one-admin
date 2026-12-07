/**
 * Turns off Chrome's "previously typed" suggestions on every field of the
 * panel. They are never useful here and covered the panel's own dropdowns
 * (e.g. DAT dates and equipment showing up under EasyVPN → IPs → State).
 *
 * antd's Select writes autocomplete="new-password" on its search box, which
 * Chrome does not treat as "no history", and plain inputs carry no attribute
 * at all. Fields that ask for something specific (the login page's username,
 * current-password, one-time-code) keep it, so password managers still work.
 */
const KEEP = new Set(['username', 'current-password', 'one-time-code', 'email']);

function fix(el: Element): void {
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  const v = el.getAttribute('autocomplete');
  if (v === 'off' || (v !== null && KEEP.has(v))) return;
  el.setAttribute('autocomplete', 'off');
}

function sweep(root: ParentNode): void {
  for (const el of root.querySelectorAll('input, textarea')) fix(el);
}

export function disableBrowserSuggestions(): void {
  sweep(document);
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes') fix(r.target as Element);
      for (const n of r.addedNodes) {
        if (n instanceof Element) {
          fix(n);
          sweep(n);
        }
      }
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['autocomplete'],
  });
}
