import { SearchOutlined } from '@ant-design/icons';
import { Select, Tag } from 'antd';
import type { RefSelectProps } from 'antd/es/select';
import { useEffect, useRef, useState } from 'react';
import { listUsers } from '../../api/users.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { ExtUser } from '../../types/user';
import { useOpenUser } from './openUser';

const MAX_RESULTS = 8;

/** Header search (Ctrl+K): email or name → the account drawer, from any page. */
export function GlobalSearch() {
  const openUser = useOpenUser();
  const ref = useRef<RefSelectProps>(null);
  const [text, setText] = useState('');
  const [items, setItems] = useState<ExtUser[]>([]);
  const [loading, setLoading] = useState(false);
  const query = useDebouncedValue(text).trim();

  useEffect(() => {
    if (query.length < 2) return;
    let alive = true;
    listUsers({ search: query, limit: MAX_RESULTS })
      .then((res) => {
        if (alive) setItems(res.items);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = query.length >= 2 ? items : [];

  function onType(value: string) {
    setText(value);
    if (value.trim().length >= 2) setLoading(true);
  }

  return (
    <Select
      ref={ref}
      className="v3-search"
      showSearch={{ filterOption: false, onSearch: onType, searchValue: text }}
      value={null}
      placeholder={
        <span>
          <SearchOutlined /> Search accounts… <kbd>Ctrl K</kbd>
        </span>
      }
      loading={loading}
      notFoundContent={query.length >= 2 && !loading ? 'No account found' : null}
      suffixIcon={null}
      popupMatchSelectWidth={420}
      onSelect={(id: string | null) => {
        setText('');
        ref.current?.blur();
        if (id) openUser(id);
      }}
      options={shown.map((user) => ({
        value: user.id,
        label: (
          <div className="v3-search-option">
            <div>
              <div className="v3-search-email">{user.email}</div>
              {user.name ? <div className="v3-search-name">{user.name}</div> : null}
            </div>
            {user.plan ? <Tag color="blue">{user.plan}</Tag> : <Tag>No plan</Tag>}
          </div>
        ),
      }))}
    />
  );
}
