import { ClockCircleOutlined, LinkOutlined, WarningOutlined, SearchOutlined, TeamOutlined } from '@ant-design/icons';
import { App, Avatar, Button, Input, Segmented, Space, Table, Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useRef, useState } from 'react';
import { extractApiError } from '../../api/client';
import { listTollBotGroups, setTollBotGroupAccess } from '../../api/toll-bot.api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useIsV3 } from '../../hooks/useUiStyle';
import { useVisiblePoll } from '../../hooks/useVisiblePoll';
import type { TollBotGroup, TollBotGroupAccess, TollBotGroups } from '../../types/toll-bot';
import { formatAgo, formatDayTime } from '../../utils/formatters';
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

/** v3: what the bot is in the group, in words under the status. */
function botRole(group: TollBotGroup) {
  switch (group.botStatus) {
    case 'administrator':
      return 'bot is admin';
    case 'member':
      return 'bot is member';
    case 'left':
      return 'bot removed';
    case 'kicked':
      return <span className="tb-bad">bot kicked</span>;
    default:
      return group.botStatus ?? 'unknown';
  }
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
  const v3 = useIsV3();
  const [data, setData] = useState<TollBotGroups | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AccessFilter>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(v3 ? 50 : 20);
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

  const activatedColumn: ColumnsType<TollBotGroup>[number] = {
    title: 'Activated by',
    width: 220,
    render: (_, group) =>
      group.linkedEmail ? (
        <div style={{ minWidth: 0 }}>
          <div className="tb-text" title={group.linkedEmail}>
            {group.linkedEmail}
          </div>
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
  };
  const autoDeleteColumn: ColumnsType<TollBotGroup>[number] = {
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
  };
  const switchColumn: ColumnsType<TollBotGroup>[number] = {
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
  };

  const classicColumns: ColumnsType<TollBotGroup> = [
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
    activatedColumn,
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
    autoDeleteColumn,
    switchColumn,
  ];

  /**
   * v3 (owner, 2026-12-24: "too much scrolling to the right"): the same facts in
   * seven columns. What was mostly "—" sits under the value it belongs to.
   */
  const v3Columns: ColumnsType<TollBotGroup> = [
    {
      title: 'Group',
      render: (_, group) => (
        <div className="tb-cell">
          <div className="tb-main">
            <span className="tb-text" title={group.title || undefined}>
              {group.title || 'Untitled group'}
            </span>
            {group.link ? (
              <Tooltip title="Open the group in Telegram">
                <a href={group.link} target="_blank" rel="noreferrer" aria-label={`Open ${group.title} in Telegram`}>
                  <LinkOutlined />
                </a>
              </Tooltip>
            ) : null}
          </div>
          <div className="cell-sub tb-text">
            {group.username ? `@${group.username}` : 'private'} · <code>{group.chatId}</code>
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      width: 130,
      render: (_, group) => (
        <div className="tb-cell">
          {workTag(group)}
          <div className="cell-sub">{botRole(group)}</div>
        </div>
      ),
    },
    {
      title: 'Lanes',
      width: 105,
      render: (_, group) => (
        <div className="tb-cell">
          <div className={group.lanesTotal ? undefined : 'cell-sub'}>{group.lanesTotal}</div>
          {group.lastLaneAt ? (
            <div className="cell-sub" title={`Last lane: ${formatDayTime(group.lastLaneAt)}`}>
              {formatAgo(group.lastLaneAt)}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Last used',
      width: 110,
      render: (_, group) => (
        <Tooltip
          title={
            <>
              {group.lastSeenAt ? <div>Last used: {formatDayTime(group.lastSeenAt)}</div> : null}
              <div>First seen: {formatDayTime(group.firstSeenAt)}</div>
            </>
          }
        >
          {group.lastSeenAt ? formatAgo(group.lastSeenAt) : <span className="cell-sub">—</span>}
        </Tooltip>
      ),
    },
    { ...activatedColumn, width: 185 },
    { ...autoDeleteColumn, width: 125 },
    { ...switchColumn, width: 150 },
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
        className={v3 ? 'tb-table' : undefined}
        size={v3 ? 'small' : 'middle'}
        tableLayout={v3 ? 'fixed' : undefined}
        loading={loading && !data}
        columns={v3 ? v3Columns : classicColumns}
        dataSource={data?.items ?? []}
        locale={{ emptyText: 'The bot has not been added to a group yet' }}
        scroll={{ x: v3 ? 1000 : 1580 }}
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
