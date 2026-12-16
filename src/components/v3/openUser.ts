import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** The address parameter GlobalUserDrawer listens to (`?user=<id>`). */
export const USER_PARAM = 'user';

/** Opens an account's drawer on whatever page is showing (v3). */
export function useOpenUser(): (id: string) => void {
  const [, setParams] = useSearchParams();
  return useCallback(
    (id: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set(USER_PARAM, id);
        return next;
      }),
    [setParams],
  );
}
