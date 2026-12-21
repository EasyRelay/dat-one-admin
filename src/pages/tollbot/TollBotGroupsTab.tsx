import { ClockCircleOutlined, LinkOutlined, WarningOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { App, Avatar, Button, Input, Segmented, Space, Table, Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useRef, useState } from 'react';
import { extractApiError } from '../../api/client';
import { listTollBotGroups, setTollBotGroupAccess } from '../../api/toll-bot.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { TollBotGroup, TollBotGroupAccess, TollBotGroups } from '../../types/toll-bot';
import { formatDayTime } from '../../utils/formatters';
import { TollBotGroupDeleteModal } from './TollBotGroupDeleteModal';
import { serviceDeleteProblem } from './serviceDelete';

const POLL_MS = 30_000;

type AccessFilter = 'all' | TollBotGroupAccess;

/** A row from an older backend has no `access`: its `enabled` was the switch. */
function accessOf(group: TollBotGroup): TollBotGroupAccess {
  return group.access ?? (group.enabled ? 'on' : 'off');
}

const ACCESS_LABEL: Record<TollBotGroupAccess, string> = {
  auto: 'Auto',
  on: 'On',
  off: 'Off',
};

/** Whether lanes are calculated there now, and why not. */
function workTag(group: TollBotGroup) {
  switch (group.status) {
    case 'active':
      return <Tag color="green">Works</Tag>;
    case 'admin_off':
      return <Tag color="red">Off (admin)</Tag>;
    case 'closed':
      return (
        <Tooltip title="Activating from Easy DAT is switched off in Settings">
          <Tag>Not on</Tag>
        </Tooltip>
      );
    case 'not_activated':
      return (
        <Tooltip title="Waiting for someone to connect it from the Easy DAT extension">
          <Tag color="orange">Not activated</Tag>
        </Tooltip>
      );
    default:
      return group.enabled ? <Tag color="green">Works</Tag> : <Tag color="red">Off</Tag>;
  }
}

/** The bot is still in the group (it was not removed or kicked). */
function botIsIn(group: TollBotGroup): boolean {
  return group.botStatus !== 'left' && group.botStatus !== 'kicked';
}

function statusTag(group: TollBotGroup) {
  switch (group.botStatus) {
    case 'administrator':
      return <Tag color="blue">Admin</Tag>;
    case 'left':
      return <Tag>Removed</Tag>;
    case 'kicked':
      return <Tag color="red">Kicked</Tag>;
    case 'member':
      return <Tag color="green">Member</Tag>;
    default:
      return <Tag>{group.botStatus ?? 'unknown'}</Tag>;
  }
}

/**
 * The Telegram groups the toll bot is in. A group appears when the bot is
 * added to it or first used there, on Auto: it works once someone connects it
 * from the Easy DAT extension (while Settings allows that). On / Off are the
 * admin's own decision and win; nobody can activate an Off group.
 */
export function TollBotGroupsTab() {
  const { message } = App.useApp();
  const [data, setData] = useState<TollBotGroups | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AccessFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<TollBotGroup | null>(null);

  function replaceRow(updated: TollBotGroup) {
    setData((prev) =>
      prev
        ? { ...prev, items: prev.items.map((row) => (row.chatId === updated.chatId ? updated : row)) }
        : prev,
    );
  }
  const debouncedSearch = useDebouncedValue(search);

  const load = useCallback(async () => {
    try {
      setData(
        await listTollBotGroups({
          skip: (page - 1) * pageSize,
          limit: pageSize,
          search: debouncedSearch.trim() || undefined,
          access: filter === 'all' ? undefined : filter,
        }),
      );
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filter, message, page, pageSize]);

  useVisiblePoll(load, POLL_MS);

  // A new search, filter or page loads at once; skipped on mount (the poll loads).
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    void load();
  }, [load]);

  async function setAccess(group: TollBotGroup, access: TollBotGroupAccess) {
    setBusyId(group.chatId);
    try {
      replaceRow(await setTollBotGroupAccess(group.chatId, access));
      void message.success(
        access === 'on'
          ? 'Group switched on'
          : access === 'off'
            ? 'Group switched off'
            : 'Group set to Auto (works while an Easy DAT account has it connected)',
      );
    } catch (err) {
      void message.error(extractApiError(err));
    } finally {
      setBusyId(null);
    }
  }

  const columns: ColumnsType<TollBotGroup> = [
    {
      title: 'Group',
      width: 300,
      render: (_, group) => (
        <Space>
          <Avatar size="small" icon={<TeamOutlined />} style={{ flex: 'none' }} />
          <div style={{ minWidth: 0 }}>
            <div>{group.title || 'Untitled group'}</div>
            <div className="cell-sub">
              {group.username ? `@${group.username}` : 'private group'} · <code>{group.chatId}</code>
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: 'Link',
      width: 100,
      render: (_, group) =>
        group.link ? (
          <Button size="small" icon={<LinkOutlined />} href={group.link} target="_blank" rel="noreferrer">
            Open
          </Button>
        ) : (
          <Tooltip title="A private group has no public link">
            <span className="cell-sub">—</span>
          </Tooltip>
        ),
    },
    {
      title: 'Bot',
      width: 110,
      render: (_, group) => statusTag(group),
    },
    {
      title: 'Lanes',
      dataIndex: 'lanesTotal',
      width: 80,
    },
    {
      title: 'Last lane',
      width: 150,
      render: (_, group) =>
        group.lastLaneAt ? formatDayTime(group.lastLaneAt) : <span className="cell-sub">—</span>,
    },
    {
      title: 'Last used',
      width: 150,
      render: (_, group) => (
        <Tooltip title={`First seen: ${formatDayTime(group.firstSeenAt)}`}>
          {group.lastSeenAt ? formatDayTime(group.lastSeenAt) : <span className="cell-sub">—</span>}
        </Tooltip>
      ),
    },
    {
      title: 'Activated by',
      width: 220,
      render: (_, group) =>
        group.linkedEmail ? (
          <div style={{ minWidth: 0 }}>
            <div>{group.linkedEmail}</div>
            <div className="cell-sub">
              {group.linkedAt ? formatDayTime(group.linkedAt) : null}
              {group.linkedByTelegramId ? (
                <>
                  {' · '}
                  <a href={`tg://user?id=${group.linkedByTelegramId}`}>Telegram</a>
                </>
              ) : null}
            </div>
          </div>
        ) : accessOf(group) === 'on' ? (
          <span className="cell-sub">Admin</span>
        ) : (
          <span className="cell-sub">—</span>
        ),
    },
    {
      title: 'Works here',
      width: 150,
      render: (_, group) => (
        <Space size={6}>
          {workTag(group)}
          {group.enabled && !botIsIn(group) ? (
            <Tooltip title="The bot is no longer in this group">
              <Tag>Not in group</Tag>
            </Tooltip>
          ) : null}
        </Space>
      ),
    },
    {
      title: 'Auto-delete',
      width: 130,
      render: (_, group) => {
        const times = group.deleteTimes;
        if (!times) return <span className="cell-sub">—</span>;
        const problem = serviceDeleteProblem(group);
        const custom = [
          times.replyDeleteMinutes !== null ? `Replies: ${times.replyDeleteMinutes} min` : null,
          times.limitDeleteSeconds !== null ? `Daily limit: ${times.limitDeleteSeconds} s` : null,
          times.inlinePickDeleteMinutes !== null ? `Inline pick: ${times.inlinePickDeleteMinutes} min` : null,
          times.activateDeleteMinutes !== null ? `Activation: ${times.activateDeleteMinutes} min` : null,
          group.deleteServiceMessages
            ? `Join/left messages: deleted (${group.serviceMessagesDeleted ?? 0} so far)`
            : null,
        ].filter((line): line is string => line !== null);
        return (
          <Tooltip
            title={
              <>
                {custom.length ? custom.map((line) => <div key={line}>{line}</div>) : 'Follows Settings → Auto-delete'}
                {problem ? <div style={{ marginTop: 6 }}>⚠ {problem}</div> : null}
              </>
            }
          >
            {/* Custom stands out (filled blue); a join/left problem turns it red. */}
            <Button
              size="small"
              color={problem ? 'danger' : custom.length ? 'primary' : 'default'}
              variant={problem || custom.length ? 'filled' : 'outlined'}
              icon={problem ? <WarningOutlined /> : <ClockCircleOutlined />}
              style={custom.length || problem ? { fontWeight: 600 } : undefined}
              onClick={() => setDeleteGroup(group)}
            >
              {custom.length ? `Custom · ${custom.length}` : 'Default'}
            </Button>
          </Tooltip>
        );
      },
    },
    {
      title: (
        <Tooltip title="Auto: works while an Easy DAT account has it connected. On / Off: your decision, always wins; nobody can activate an Off group.">
          Admin switch
        </Tooltip>
      ),
      width: 190,
      render: (_, group) => (
        <Segmented<TollBotGroupAccess>
          size="small"
          disabled={busyId === group.chatId}
          value={accessOf(group)}
          onChange={(next) => void setAccess(group, next)}
          options={(['auto', 'on', 'off'] as const).map((value) => ({
            value,
            label: ACCESS_LABEL[value],
          }))}
        />
      ),
    },
  ];

  return (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Title, @username, chat id or Easy DAT email"
          style={{ width: 280 }}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Segmented<AccessFilter>
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All' },
            { value: 'auto', label: 'Auto' },
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
        />
      </Space>
      <Table<TollBotGroup>
        rowKey="chatId"
        size="middle"
        loading={loading && !data}
        columns={columns}
        dataSource={data?.items ?? []}
        locale={{ emptyText: 'The bot has not been added to a group yet' }}
        scroll={{ x: 1580 }}
        pagination={{
          current: page,
          pageSize,
          total: data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `${total} groups`,
          onChange: (nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          },
        }}
      />
      <TollBotGroupDeleteModal group={deleteGroup} onClose={() => setDeleteGroup(null)} onSaved={replaceRow} />
    </>
  );
}
