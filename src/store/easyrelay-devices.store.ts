import { create } from 'zustand';
import { easyrelayLastSeenByEmail } from '../api/easyrelay-devices.api';

const FRESH_MS = 60_000;

interface EasyrelayDevicesState {
  /** Accounts whose DAT works inside EasyRelay; empty until the first answer. */
  lastSeenByEmail: Map<string, string | null>;
  /** When the last read started: many tags mount at once and share one read. */
  readAt: number;
  refresh: () => Promise<void>;
}

export const useEasyrelayDevicesStore = create<EasyrelayDevicesState>((set, get) => ({
  lastSeenByEmail: new Map(),
  readAt: 0,

  async refresh() {
    if (Date.now() - get().readAt < FRESH_MS) return;
    set({ readAt: Date.now() });
    try {
      set({ lastSeenByEmail: await easyrelayLastSeenByEmail() });
    } catch {
      // The tags just stay blue; the next page visit asks again.
      set({ readAt: 0 });
    }
  },
}));
