// GET /api/server-status (backend v1.36.0) — what each server-watch reports.

export interface ServerDisk {
  path: string;
  total?: number;
  free?: number;
  pct?: number;
  error?: string;
}

export interface ServerMetrics {
  host?: string;
  platform?: string;
  uptimeSec?: number;
  cpus?: number;
  cpuPct?: number | null;
  load?: number[];
  memory?: { total: number; available: number; pct: number };
  disks?: ServerDisk[];
  network?: { rxRate: number; txRate: number; monthRx: number; monthTx: number; month: string } | null;
  local?: { name: string; ok: boolean | null; ms: number | null; detail: string | null }[];
  peers?: { name: string; kind: string; ok: boolean | null; down: boolean; since: string | null; ms: number | null; detail: string | null }[];
  alerts?: { disk: boolean; memory: boolean; cpu: boolean };
  thresholds?: { diskPct: number; memPct: number; cpuPct: number };
  version?: string;
}

export interface ServerStatusItem {
  name: string;
  order: number;
  kind: 'backend' | 'gateway' | 'other';
  online: boolean;
  receivedAt: string;
  metrics: ServerMetrics;
}

export interface ServerStatusResponse {
  configured: boolean;
  items: ServerStatusItem[];
  now: string;
}
