import { api } from './client';
import type {
  TollBotGroup,
  TollBotGroupAccess,
  TollBotGroupDeleteTimes,
  TollBotGroups,
  TollBotSettings,
  TollBotUser,
  TollBotUsers,
  UpdateTollBotSettings,
  UpdateTollBotUser,
} from '../types/toll-bot';

const BASE = '/ext-admin/toll-bot/users';
const SETTINGS = '/ext-admin/toll-bot/settings';
const GROUPS = '/ext-admin/toll-bot/groups';

export async function listTollBotUsers(params: {
  skip: number;
  limit: number;
  search?: string;
  blocked?: boolean;
}): Promise<TollBotUsers> {
  const { data } = await api.get<TollBotUsers>(BASE, { params });
  return data;
}

/** Block / unblock and/or set the user's own lanes per day. */
export async function updateTollBotUser(
  telegramId: number,
  body: UpdateTollBotUser,
): Promise<TollBotUser> {
  const { data } = await api.patch<TollBotUser>(`${BASE}/${telegramId}`, body);
  return data;
}

/** Give the user today back; `notify` tells them in Telegram. */
export async function resetTollBotUserToday(
  telegramId: number,
  notify: boolean,
): Promise<TollBotUser> {
  const { data } = await api.post<TollBotUser>(`${BASE}/${telegramId}/reset-today`, {
    notify,
  });
  return data;
}

/** Clear only today's free full-routes claim (lane counts unchanged). */
export async function resetTollBotUserFreeRoutes(
  telegramId: number,
): Promise<TollBotUser> {
  const { data } = await api.post<TollBotUser>(
    `${BASE}/${telegramId}/reset-free-routes`,
  );
  return data;
}

export async function getTollBotSettings(): Promise<TollBotSettings> {
  const { data } = await api.get<TollBotSettings>(SETTINGS);
  return data;
}

export async function updateTollBotSettings(
  body: UpdateTollBotSettings,
): Promise<TollBotSettings> {
  const { data } = await api.patch<TollBotSettings>(SETTINGS, body);
  return data;
}

export async function listTollBotGroups(params: {
  skip: number;
  limit: number;
  search?: string;
  access?: TollBotGroupAccess;
}): Promise<TollBotGroups> {
  const { data } = await api.get<TollBotGroups>(GROUPS, { params });
  return data;
}

/**
 * The admin's switch on a group: on / off, or auto (works while an Easy DAT
 * account has it linked). Effective on its next message.
 */
export async function setTollBotGroupAccess(
  chatId: number,
  access: TollBotGroupAccess,
): Promise<TollBotGroup> {
  const { data } = await api.patch<TollBotGroup>(`${GROUPS}/${chatId}`, { access });
  return data;
}

/**
 * A group's own auto-delete times (null = back to the Settings value) and,
 * when given, its "Delete join/left messages" switch (turning it on checks the
 * bot's rights at once; a problem comes back as serviceDeleteError).
 */
export async function setTollBotGroupDeleteTimes(
  chatId: number,
  times: TollBotGroupDeleteTimes & { deleteServiceMessages?: boolean },
): Promise<TollBotGroup> {
  const { data } = await api.patch<TollBotGroup>(`${GROUPS}/${chatId}`, times);
  return data;
}
