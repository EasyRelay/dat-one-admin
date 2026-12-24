import {
  CopyOutlined,
  DownloadOutlined,
  LinkOutlined,
  PercentageOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Button, Input, Segmented, Table, Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { Kpi } from '../../components/v3/Kpi';
import type { ExtCampaign } from '../../types/campaign';
import { formatAgo, formatDayTime } from '../../utils/formatters';
import { CampaignDrawer } from './CampaignDrawer';
import { ChannelIcon } from './ChannelIcon';
import { formatRate, installRate } from './campaign-numbers';

type Shown = 'all' | 'on' | 'off';

interface Props {
  items: ExtCampaign[];
  loading: boolean;
  onCopy: (slug: string) => void;
  onEdit: (row: ExtCampaign) => void;
  onToggle: (row: ExtCampaign, enabled: boolean) => void;
  onDelete: (row: ExtCampaign) => void;
  onStats: (row: ExtCampaign) => void;
}

/**
 * v3 Ad links (owner, 2026-12-24: "too much text, hard on the eyes"). The list
 * answers one question, which ad brings people; the link, the address it opens
 * and the switch are the same on every row, so they live in the drawer.
 */
export function CampaignListV3({ items, loading, onCopy, onEdit, onToggle, onDelete, onStats }: Props) {
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState<Shown>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const totals = useMemo(() => {
    const sum = { on: 0, clickCount: 0, uniqueClickCount: 0, installCount: 0, best: 0 };
    for (const row of items) {
      if (row.enabled) sum.on += 1;
      sum.clickCount += row.clickCount;
      sum.uniqueClickCount += row.uniqueClickCount;
      sum.installCount += row.installCount ?? 0;
      sum.best = Math.max(sum.best, row.uniqueClickCount);
    }
    return sum;
  }, [items]);
  const off = items.length - totals.on;

  const query = search.trim().toLowerCase();
  const rows = items.filter(
    (row) =>
      (shown === 'all' || row.enabled === (shown === 'on')) &&
      (!query || row.name.toLowerCase().includes(query) || row.slug.includes(query)),
  );

  const columns: ColumnsType<ExtCampaign> = [
    {
      title: 'Ad',
      render: (_, row) => (
        <div className="ad-name">
          <ChannelIcon name={row.name} />
          <span className="ad-name-text" title={row.name}>
            {row.name}
          </span>
          {row.enabled ? null : <Tag>off</Tag>}
        </div>
      ),
    },
    {
      title: 'Visitors',
      width: 240,
      sorter: (a, b) => a.uniqueClickCount - b.uniqueClickCount,
      defaultSortOrder: 'descend',
      sortDirections: ['descend', 'ascend'],
      render: (_, row) => (
        <Tooltip title={`${row.clickCount} clicks by ${row.uniqueClickCount} people`}>
          <div className="ad-visitors">
            <span>{row.uniqueClickCount}</span>
            <div className="v3-bar-track">
              <div
                className="v3-bar-fill"
                style={{ width: `${totals.best ? (row.uniqueClickCount / totals.best) * 100 : 0}%` }}
              />
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: 'Installs',
      width: 110,
      align: 'right',
      sorter: (a, b) => (a.installCount ?? 0) - (b.installCount ?? 0),
      sortDirections: ['descend', 'ascend'],
      render: (_, row) => (
        <span className={row.installCount ? 'ad-installs' : 'ad-quiet'}>{row.installCount ?? 0}</span>
      ),
    },
    {
      title: 'Install rate',
      width: 130,
      align: 'right',
      sorter: (a, b) => (installRate(a) ?? -1) - (installRate(b) ?? -1),
      sortDirections: ['descend', 'ascend'],
      render: (_, row) => <span className="ad-quiet">{formatRate(installRate(row))}</span>,
    },
    {
      title: 'Last click',
      width: 140,
      align: 'right',
      render: (_, row) => (
        <span className="ad-quiet" title={row.lastClickAt ? formatDayTime(row.lastClickAt) : undefined}>
          {row.lastClickAt ? formatAgo(row.lastClickAt) : 'none yet'}
        </span>
      ),
    },
    {
      key: 'copy',
      width: 60,
      align: 'right',
      render: (_, row) => (
        <Tooltip title="Copy link">
          <Button
            type="text"
            size="small"
            aria-label={`Copy the link of ${row.name}`}
            icon={<CopyOutlined />}
            onClick={(event) => {
              event.stopPropagation();
              onCopy(row.slug);
            }}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <>
      <div className="v3-kpis v3-kpis--4">
        <Kpi icon={<LinkOutlined />} color="blue" label="Ads running" value={totals.on} hint={off ? `${off} turned off` : 'All turned on'} />
        <Kpi icon={<TeamOutlined />} color="violet" label="Visitors" value={totals.uniqueClickCount.toLocaleString()} hint={`${totals.clickCount.toLocaleString()} clicks`} />
        <Kpi icon={<DownloadOutlined />} color="green" label="Installs" value={totals.installCount.toLocaleString()} hint="After opening an ad link" />
        <Kpi icon={<PercentageOutlined />} color="amber" label="Install rate" value={formatRate(installRate(totals))} hint="Installs per 100 visitors" />
      </div>

      <div className="panel-card ad-panel">
        <div className="ad-toolbar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search ads"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ width: 260 }}
          />
          {off > 0 || shown !== 'all' ? (
            <Segmented<Shown>
              value={shown}
              onChange={setShown}
              options={[
                { value: 'all', label: 'All' },
                { value: 'on', label: 'On' },
                { value: 'off', label: 'Off' },
              ]}
            />
          ) : null}
        </div>
        <Table
          className="admin-table ad-table"
          rowKey="id"
          loading={loading && items.length === 0}
          columns={columns}
          dataSource={rows}
          tableLayout="fixed"
          scroll={rows.length ? { x: 920 } : undefined}
          pagination={false}
          rowClassName={(row) => (row.enabled ? '' : 'ad-row--off')}
          onRow={(row) => ({ onClick: () => setOpenId(row.id) })}
          locale={{ emptyText: items.length ? 'No ad matches' : 'No ad links yet' }}
        />
      </div>

      <CampaignDrawer
        campaign={items.find((row) => row.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onCopy={onCopy}
        onEdit={onEdit}
        onToggle={onToggle}
        onDelete={onDelete}
        onStats={onStats}
      />
    </>
  );
}
