import { useSyncExternalStore } from 'react';
import { readUiStyle, subscribeUiStyle, type UiStyle } from '../utils/uiStyle';

/** The skin this browser shows (change0 / change1 / change2), live. */
export function useUiStyle(): UiStyle {
  return useSyncExternalStore(subscribeUiStyle, readUiStyle);
}

/** The 2026-12-16 redesign, reached only with change1. */
export function useIsV3(): boolean {
  return useUiStyle() === 'v3';
}
