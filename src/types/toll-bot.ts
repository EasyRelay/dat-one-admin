/** One lane a bot user was shown. */
export interface TollBotRecentLane {
  lane: string;
  at: string;
  /** Served from the lane cache (TollGuru was not asked). */
  cached: boolean;
}

/** Someone who uses the Telegram toll bot. */
export interface TollBotUser {
  telegramId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  languageCode: string | null;
  /** https://t.me/<username> — only when the user has a @username. */
  profileUrl: string | null;
  /** tg://user?id=… — opens the profile in the Telegram app. */
  appUrl: string;
  blocked: boolean;
  lanesTotal: number;
  lanesToday: number;
  /**
   * Today's free full-routes card already claimed (first successful calc).
   * False = their next calc can still open every route.
   */
  freeRoutesUsedToday: boolean;
  /** Lanes per day in force: their own limit, else the bot-wide default. */
  dailyLimit: number;
  /** Their own limit; null = the bot-wide default. */
  dailyLimitOverride: number | null;
  /** Admin switch: may calculate in the bot's private chat whatever else is set. */
  privateAllowed: boolean;
  /** Easy DAT account that linked this Telegram (private chat); null = none. */
  linkedEmail?: string | null;
  linkedAt?: string | null;
  lastLaneAt: string | null;
  recentLanes: TollBotRecentLane[];
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface TollBotUsers {
  items: TollBotUser[];
  total: number;
  botConfigured: boolean;
  botUsername: string | null;
}

/** The bot-wide limits (Toll bot → Limits). */
export interface TollBotSettings {
  /** Lanes per user per day, in force. */
  dailyLaneLimit: number;
  /** TollGuru requests per day for all Telegram users, in force. */
  dailyFetchCap: number;
  /** false = no daily TollGuru cap for Telegram. */
  dailyFetchCapEnabled: boolean;
  /** Set here; null = the server's env default. */
  dailyLaneLimitSet: number | null;
  dailyFetchCapSet: number | null;
  envDailyLaneLimit: number;
  envDailyFetchCap: number;
  /** TollGuru requests the bot caused today. */
  fetchCapUsedToday: number;
  /** Promo button under every card, in force; '' = no button. */
  promoText: string;
  promoUrl: string;
  /** Set here; null = the default. */
  promoTextSet: string | null;
  promoUrlSet: string | null;
  promoDefaultText: string;
  promoDefaultUrl: string;
  /**
   * Groups may be activated from the Easy DAT extension (one per account);
   * false = only groups an admin switched on work.
   */
  newGroupsEnabled: boolean;
  /**
   * The private chat may be activated from the Easy DAT extension (one
   * Telegram per account); false = only users allowed here.
   */
  privateChatEnabled: boolean;
  /**
   * true = only the first calc of the day may open every route;
   * false = every result may open every route.
   */
  fullRoutesDailyLimitEnabled: boolean;
  /** What "Get directions" on a card does. */
  directionsMode: TollBotDirectionsMode;
  /** Look of the "Get directions" page on map.easydat.us. */
  directionsPageStyle: TollBotDirectionsPageStyle;
  /** Map on that page. */
  directionsMap: TollBotDirectionsMap;
  /** Auto-delete in force (0 = never): result card + other group replies, minutes. */
  replyDeleteMinutes: number;
  /** The daily-limit message, seconds. */
  limitDeleteSeconds: number;
  /** A lane picked from the inline list (the user's own message), minutes. */
  inlinePickDeleteMinutes: number;
  replyDeleteMinutesDefault: number;
  limitDeleteSecondsDefault: number;
  inlinePickDeleteMinutesDefault: number;
  /** Group messages about activating from Easy DAT, minutes (backend 1.38.0+). */
  activateDeleteMinutes?: number;
  activateDeleteMinutesDefault?: number;
}

/** `classic` = the original copy page; `modern` = the Easy DAT site look. */
export type TollBotDirectionsPageStyle = 'classic' | 'modern';

/** `google` = Google's free embedded map; `osm` = OpenStreetMap with the exact TollGuru line. */
export type TollBotDirectionsMap = 'google' | 'osm';

/**
 * "Get directions" on a result card: `link` = a link in the caption (the copy
 * page, or the bot's private chat); `chat` = a button, and the bot posts the
 * directions in that chat — the first lines shown, the rest collapsed.
 */
export type TollBotDirectionsMode = 'link' | 'chat';

/** Omitted = unchanged; null = back to the env default. */
export interface UpdateTollBotSettings {
  dailyLaneLimit?: number | null;
  dailyFetchCap?: number | null;
  dailyFetchCapEnabled?: boolean | null;
  /** null = the default, '' = no button. */
  promoText?: string | null;
  promoUrl?: string | null;
  newGroupsEnabled?: boolean | null;
  privateChatEnabled?: boolean | null;
  fullRoutesDailyLimitEnabled?: boolean | null;
  directionsMode?: TollBotDirectionsMode | null;
  directionsPageStyle?: TollBotDirectionsPageStyle | null;
  directionsMap?: TollBotDirectionsMap | null;
  /** 0 = never delete, null = back to the default. */
  replyDeleteMinutes?: number | null;
  limitDeleteSeconds?: number | null;
  inlinePickDeleteMinutes?: number | null;
  activateDeleteMinutes?: number | null;
}

/** A Telegram group the toll bot is in (or was). */
export interface TollBotGroup {
  chatId: number;
  title: string;
  username: string | null;
  /** https://t.me/<username> for a public group. */
  link: string | null;
  type: string;
  /** Lanes are calculated here now (status = active). */
  enabled: boolean;
  /** The admin's switch: on / off win; auto = while an Easy DAT account has it linked. */
  access?: TollBotGroupAccess;
  status?: TollBotGroupStatus;
  /** Easy DAT account that activated it. */
  linkedEmail?: string | null;
  linkedByTelegramId?: number | null;
  linkedAt?: string | null;
  /** This group's own auto-delete values; null each = the Settings value. */
  deleteTimes?: TollBotGroupDeleteTimes;
  /** The bot deletes "X joined / left the group" messages here (backend 1.46.0+). */
  deleteServiceMessages?: boolean;
  /** Why join / left messages cannot be deleted, as last found; null = none known. */
  serviceDeleteError?: TollBotServiceDeleteError | null;
  /** Telegram's own error text for it. */
  serviceDeleteErrorText?: string | null;
  serviceDeleteErrorAt?: string | null;
  /** Join / left messages the bot deleted here. */
  serviceMessagesDeleted?: number;
  lastServiceDeleteAt?: string | null;
  /** member / administrator / left / kicked… */
  botStatus: string | null;
  lanesTotal: number;
  lastLaneAt: string | null;
  lastSeenAt: string | null;
  firstSeenAt: string;
}

/** A group's own auto-delete values: null = the Settings value, 0 = never. */
export interface TollBotGroupDeleteTimes {
  replyDeleteMinutes: number | null;
  limitDeleteSeconds: number | null;
  inlinePickDeleteMinutes: number | null;
  activateDeleteMinutes: number | null;
}

/**
 * Why the bot cannot delete join / left messages in a group: not a group
 * admin; an admin without "Delete messages"; no longer in the group; another
 * Telegram refusal (text in serviceDeleteErrorText).
 */
export type TollBotServiceDeleteError = 'not_admin' | 'no_delete_right' | 'not_in_group' | 'failed';

/** The admin's switch on a group. */
export type TollBotGroupAccess = 'on' | 'off' | 'auto';

/**
 * active; admin_off; not_activated (auto, nobody activated it, activation
 * open); closed (auto, activation from Easy DAT switched off in Settings).
 */
export type TollBotGroupStatus = 'active' | 'admin_off' | 'not_activated' | 'closed';

export interface TollBotGroups {
  items: TollBotGroup[];
  total: number;
}

/** Omitted = unchanged; dailyLimit null = the bot-wide default. */
export interface UpdateTollBotUser {
  blocked?: boolean;
  dailyLimit?: number | null;
  privateAllowed?: boolean;
}
