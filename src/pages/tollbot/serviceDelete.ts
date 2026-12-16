import type { TollBotGroup, TollBotServiceDeleteError } from '../../types/toll-bot';
import { formatDayTime } from '../../utils/formatters';

/** Under the "Delete join/left messages" switch. */
export const SERVICE_DELETE_HINT =
  'Deletes "X joined the group" / "X left the group" messages here. The bot must be an admin of this group with the "Delete messages" right (Telegram → group → Administrators → the bot).';

const SERVICE_DELETE_ERROR: Record<TollBotServiceDeleteError, string> = {
  not_admin: 'The bot is not an admin of this group. Make it an admin with "Delete messages".',
  no_delete_right: 'The bot is an admin but without the "Delete messages" right. Turn that right on.',
  not_in_group: 'The bot is no longer in this group.',
  failed: 'Telegram refused to delete the message.',
};

/** Why join / left messages are not deleted in a group where it is on; null = fine. */
export function serviceDeleteProblem(group: TollBotGroup): string | null {
  if (!group.deleteServiceMessages || !group.serviceDeleteError) return null;
  const text = group.serviceDeleteErrorText ? ` Telegram: ${group.serviceDeleteErrorText}` : '';
  const at = group.serviceDeleteErrorAt ? ` (${formatDayTime(group.serviceDeleteErrorAt)})` : '';
  return `${SERVICE_DELETE_ERROR[group.serviceDeleteError]}${text}${at}`;
}
