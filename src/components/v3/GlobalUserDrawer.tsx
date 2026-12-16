import { App } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { extractApiError } from '../../api/client';
import { getUser } from '../../api/users.api';
import { UserDrawer } from '../../pages/users/UserDrawer';
import type { ExtUser } from '../../types/user';
import { USER_PARAM } from './openUser';

/**
 * v3: one account drawer for every page. The header search, the dashboard
 * lists and any email link put `?user=<id>` in the address, so Back closes it
 * and the link can be shared.
 */
export function GlobalUserDrawer() {
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const id = params.get(USER_PARAM);
  const [user, setUser] = useState<ExtUser | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    getUser(id)
      .then((found) => {
        if (alive) setUser(found);
      })
      .catch((err: unknown) => {
        if (alive) void message.error(extractApiError(err));
      });
    return () => {
      alive = false;
    };
  }, [id, message]);

  const close = useCallback(() => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete(USER_PARAM);
      return next;
    });
  }, [setParams]);

  const shown = id && user?.id === id ? user : null;

  return (
    <UserDrawer
      open={!!shown}
      user={shown}
      onClose={close}
      onChanged={setUser}
      onDeleted={close}
    />
  );
}
