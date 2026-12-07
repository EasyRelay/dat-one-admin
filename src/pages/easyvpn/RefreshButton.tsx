import { ReloadOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import { useState } from 'react';

/** Reads the section again now (each one also refreshes itself on a timer). */
export function RefreshButton({ onRefresh }: { onRefresh: () => Promise<unknown> | void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Tooltip title="Refresh">
      <Button
        icon={<ReloadOutlined />}
        loading={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onRefresh();
          } finally {
            setBusy(false);
          }
        }}
      >
        Refresh
      </Button>
    </Tooltip>
  );
}
