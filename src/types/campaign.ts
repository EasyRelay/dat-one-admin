export interface ExtCampaign {
  id: string;
  name: string;
  slug: string;
  destinationUrl: string;
  enabled: boolean;
  clickCount: number;
  uniqueClickCount: number;
  installCount: number;
  lastClickAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExtCampaignList {
  items: ExtCampaign[];
}

/** GET /ext-admin/campaigns/stats (backend 1.79.0): one value per UTC day, oldest first. */
export interface ExtCampaignStats {
  days: string[];
  /** Ads with nothing in either window are left out. */
  items: {
    id: string;
    visits: number[];
    installs: number[];
    /** The window before this one, same length. */
    prevVisits: number[];
    prevInstalls: number[];
  }[];
}

export interface CreateExtCampaignPayload {
  name: string;
  destinationUrl?: string;
  enabled?: boolean;
}

export interface UpdateExtCampaignPayload {
  name?: string;
  destinationUrl?: string;
  enabled?: boolean;
}
