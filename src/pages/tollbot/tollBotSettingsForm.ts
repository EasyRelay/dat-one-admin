import type {
  TollBotDirectionsMap,
  TollBotDirectionsMode,
  TollBotDirectionsPageStyle,
  TollBotSettings,
  UpdateTollBotSettings,
} from '../../types/toll-bot';

/**
 * The toll bot settings form, shared by the classic modal and the v3 one so
 * both read and save exactly the same way.
 */
export interface TollBotSettingsFormValues {
  dailyLaneLimit: number | null;
  dailyFetchCap: number | null;
  dailyFetchCapEnabled: boolean;
  promoOn: boolean;
  promoText: string;
  promoUrl: string;
  newGroupsEnabled: boolean;
  privateChatEnabled: boolean;
  fullRoutesDailyLimitEnabled: boolean;
  directionsMode: TollBotDirectionsMode;
  directionsPageStyle: TollBotDirectionsPageStyle;
  directionsMap: TollBotDirectionsMap;
  replyDeleteMinutes: number | null;
  limitDeleteSeconds: number | null;
  inlinePickDeleteMinutes: number | null;
  activateDeleteMinutes: number | null;
}

/** A number to store: null when empty or just the default, so a later default change applies. */
function numberOrDefault(value: number | null | undefined, fallback: number): number | null {
  return value == null || value === fallback ? null : value;
}

/** The value to store: null when it is just the default, so a later default change applies. */
function orDefault(value: string, fallback: string): string | null {
  const trimmed = value.trim();
  return trimmed === fallback ? null : trimmed;
}

/** "5 min", "never", "1 h", "1 h 30 min" — what an auto-delete value means. */
export function minutesText(minutes: number): string {
  if (minutes === 0) return 'never';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export function toTollBotFormValues(loaded: TollBotSettings): TollBotSettingsFormValues {
  return {
    dailyLaneLimit: loaded.dailyLaneLimitSet,
    dailyFetchCap: loaded.dailyFetchCapSet,
    dailyFetchCapEnabled: loaded.dailyFetchCapEnabled,
    promoOn: loaded.promoText !== '',
    promoText: loaded.promoText || loaded.promoDefaultText,
    promoUrl: loaded.promoUrl,
    newGroupsEnabled: loaded.newGroupsEnabled,
    privateChatEnabled: loaded.privateChatEnabled,
    fullRoutesDailyLimitEnabled: loaded.fullRoutesDailyLimitEnabled,
    directionsMode: loaded.directionsMode,
    directionsPageStyle: loaded.directionsPageStyle,
    directionsMap: loaded.directionsMap,
    replyDeleteMinutes: loaded.replyDeleteMinutes,
    limitDeleteSeconds: loaded.limitDeleteSeconds,
    inlinePickDeleteMinutes: loaded.inlinePickDeleteMinutes,
    activateDeleteMinutes: loaded.activateDeleteMinutes ?? null,
  };
}

export function toTollBotSettingsPayload(
  values: TollBotSettingsFormValues,
  settings: TollBotSettings,
): UpdateTollBotSettings {
  return {
    dailyLaneLimit: values.dailyLaneLimit ?? null,
    dailyFetchCap: values.dailyFetchCap ?? null,
    dailyFetchCapEnabled: values.dailyFetchCapEnabled,
    promoText: values.promoOn ? orDefault(values.promoText, settings.promoDefaultText) : '',
    promoUrl: values.promoOn ? orDefault(values.promoUrl, settings.promoDefaultUrl) : settings.promoUrlSet,
    newGroupsEnabled: values.newGroupsEnabled,
    privateChatEnabled: values.privateChatEnabled,
    fullRoutesDailyLimitEnabled: values.fullRoutesDailyLimitEnabled,
    directionsMode: values.directionsMode,
    directionsPageStyle: values.directionsPageStyle,
    directionsMap: values.directionsMap,
    replyDeleteMinutes: numberOrDefault(values.replyDeleteMinutes, settings.replyDeleteMinutesDefault),
    limitDeleteSeconds: numberOrDefault(values.limitDeleteSeconds, settings.limitDeleteSecondsDefault),
    inlinePickDeleteMinutes: numberOrDefault(
      values.inlinePickDeleteMinutes,
      settings.inlinePickDeleteMinutesDefault,
    ),
    // Sent only to a backend that knows it (older ones refuse unknown fields).
    ...(settings.activateDeleteMinutesDefault !== undefined
      ? {
          activateDeleteMinutes: numberOrDefault(
            values.activateDeleteMinutes,
            settings.activateDeleteMinutesDefault,
          ),
        }
      : {}),
  };
}
