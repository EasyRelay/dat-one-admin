import { channelOf } from './campaign-channels';

export function ChannelIcon({ name }: { name: string }) {
  const channel = channelOf(name);
  return (
    <span className={`ad-icon ad-icon--${channel.tone}`} title={channel.label}>
      {channel.icon}
    </span>
  );
}
