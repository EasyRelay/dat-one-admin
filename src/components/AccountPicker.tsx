import { App, Select, Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { extractApiError } from '../api/client';
import { listUsers } from '../api/users.api';
import type { ExtUser } from '../types/user';

/**
 * Searchable list of Easy DAT accounts (not archived), asked from the server
 * as you type, so it works with any number of accounts. Works as a form
 * control: `value` is the account id. `onPick` also hands back the whole row.
 * `disabledIds` greys out accounts that cannot be picked here, `note` adds a
 * word after them (e.g. "already has the VPN").
 */
export function AccountPicker({
  value,
  onChange,
  onPick,
  disabledIds,
  note = 'already added',
  placeholder = 'Search by email or name',
  style,
}: {
  value?: string;
  onChange?: (value: string) => void;
  onPick?: (user: ExtUser | null) => void;
  disabledIds?: ReadonlySet<string>;
  note?: string;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const { message } = App.useApp();
  const [rows, setRows] = useState<ExtUser[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const requestId = useRef(0);

  const search = (text: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const id = ++requestId.current;
      setLoading(true);
      try {
        const page = await listUsers({
          search: text.trim() || undefined,
          limit: 20,
          removed: false,
        });
        if (id !== requestId.current) return;
        setRows(page.items);
      } catch (err) {
        void message.error(extractApiError(err));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 300);
  };

  useEffect(() => {
    search('');
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Select
      showSearch
      allowClear
      style={style}
      value={value}
      onChange={(v?: string) => {
        onChange?.(v ?? '');
        onPick?.(rows.find((r) => r.id === v) ?? null);
      }}
      placeholder={placeholder}
      filterOption={false}
      onSearch={search}
      options={rows.map((row) => {
        const off = disabledIds?.has(row.id) ?? false;
        const who = row.name ? `${row.email} (${row.name})` : row.email;
        return {
          value: row.id,
          disabled: off,
          label: `${who}${row.plan ? ` · ${row.plan}` : ''}${off ? ` · ${note}` : ''}`,
        };
      })}
      notFoundContent={loading ? <Spin size="small" /> : 'No accounts found'}
    />
  );
}
