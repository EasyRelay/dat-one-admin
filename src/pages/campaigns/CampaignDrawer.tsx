import { BarChartOutlined, CopyOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { Button, Drawer, Switch } from 'antd';
import { campaignPublicUrl } from '../../api/campaigns.api';
import type { ExtCampaign } from '../../types/campaign';
import { formatDayTime } from '../../utils/formatters';
import { ChannelIcon } from './ChannelIcon';
import { destinationLabel, formatRate, installRate } from './campaign-numbers';

interface Props {
  campaign: ExtCampaign | null;
  onClose: () => void;
  onCopy: (slug: string) => void;
  onEdit: (row: ExtCampaign) => void;
  onToggle: (row: ExtCampaign, enabled: boolean) => void;
  onDelete: (row: ExtCampaign) => void;
  onStats: (row: ExtCampaign) => void;
}

/** v3: everything about one ad that the list leaves out. */
export function CampaignDrawer({ campaign, onClose, onCopy, onEdit, onToggle, onDelete, onStats }: Props) {
  return (
    <Drawer
      open={!!campaign}
      onClose={onClose}
      size={420}
      title={
        campaign ? (
          <div className="ad-name">
            <ChannelIcon name={campaign.name} />
            <span className="ad-name-text">{campaign.name}</span>
          </div>
        ) : null
      }
    >
      {campaign ? (
        <div className="ad-drawer">
          <div className="v3-card ad-link">
            <span className="ad-link-url">{campaignPublicUrl(campaign.slug).replace('https://', '')}</span>
            <Button type="primary" icon={<CopyOutlined />} onClick={() => onCopy(campaign.slug)}>
              Copy link
            </Button>
          </div>

          <div className="v3-card ad-numbers">
            {[
              ['Visitors', campaign.uniqueClickCount],
              ['Clicks', campaign.clickCount],
              ['Installs', campaign.installCount ?? 0],
              ['Install rate', formatRate(installRate(campaign))],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="v3-kpi-label">{label}</div>
                <div className="ad-number">{value}</div>
              </div>
            ))}
          </div>

          <div className="v3-card ad-rows">
            <div>
              <span>Counting</span>
              <Switch
                size="small"
                checked={campaign.enabled}
                onChange={(checked) => onToggle(campaign, checked)}
              />
            </div>
            <div>
              <span>Opens</span>
              <a href={campaign.destinationUrl} target="_blank" rel="noreferrer" title={campaign.destinationUrl}>
                {destinationLabel(campaign.destinationUrl)}
              </a>
            </div>
            <div>
              <span>Last click</span>
              <b>{campaign.lastClickAt ? formatDayTime(campaign.lastClickAt) : 'none yet'}</b>
            </div>
            <div>
              <span>Created</span>
              <b>{formatDayTime(campaign.createdAt)}</b>
            </div>
          </div>

          <div className="ad-drawer-actions">
            <Button icon={<BarChartOutlined />} onClick={() => onStats(campaign)}>
              Statistics
            </Button>
            <Button icon={<EditOutlined />} onClick={() => onEdit(campaign)}>
              Edit
            </Button>
            <Button danger icon={<DeleteOutlined />} onClick={() => onDelete(campaign)}>
              Delete
            </Button>
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
