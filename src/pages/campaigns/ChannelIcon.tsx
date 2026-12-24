import {
  ChromeOutlined,
  FacebookOutlined,
  InstagramOutlined,
  LinkOutlined,
  SendOutlined,
  TikTokOutlined,
  YoutubeOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';

interface Channel {
  match: RegExp;
  label: string;
  tone: string;
  icon: ReactNode;
}

/** Where an ad runs is only written in its name, so the icon is read from it. */
const CHANNELS: Channel[] = [
  { match: /instagram|\binsta\b/i, label: 'Instagram', tone: 'pink', icon: <InstagramOutlined /> },
  { match: /facebook|\bfb\b/i, label: 'Facebook', tone: 'blue', icon: <FacebookOutlined /> },
  { match: /youtube/i, label: 'YouTube', tone: 'red', icon: <YoutubeOutlined /> },
  { match: /tik\s?tok/i, label: 'TikTok', tone: 'violet', icon: <TikTokOutlined /> },
  { match: /telegram|\btg\b|\bbot\b/i, label: 'Telegram', tone: 'cyan', icon: <SendOutlined /> },
  { match: /chrome/i, label: 'Chrome', tone: 'green', icon: <ChromeOutlined /> },
];
const OTHER_CHANNEL: Channel = { match: /$/, label: 'Link', tone: 'gray', icon: <LinkOutlined /> };

export function ChannelIcon({ name }: { name: string }) {
  const channel = CHANNELS.find((c) => c.match.test(name)) ?? OTHER_CHANNEL;
  return (
    <span className={`ad-icon ad-icon--${channel.tone}`} title={channel.label}>
      {channel.icon}
    </span>
  );
}
