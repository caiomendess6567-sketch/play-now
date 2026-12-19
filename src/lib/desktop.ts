// Bridge to the Windows app (desktop/preload.cjs). In the browser preview it is absent and every
// helper reports "not available" — features that need Windows say so instead of pretending.

export interface DriveInfo {
  drive: string;
  roles: ("app" | "data")[];
  path: string;
  total: number;
  free: number;
  used: number;
}

export interface DiskReport {
  drives: DriveInfo[];
  appSize: number | null;
  installDir: string;
}

export type ServiceKind = "geforce" | "store";

export interface ServiceState {
  url: string;
  kind: ServiceKind;
  title: string;
  visible: boolean;
}

export interface DesktopBridge {
  isDesktop: true;
  info(): Promise<{ version: string; electron: string; chrome: string; platform: string; arch: string } | null>;
  quit(): Promise<boolean>;
  disk(): Promise<DiskReport | null>;
  fullscreen(on?: boolean): Promise<boolean>;
  openService(url: string, kind: ServiceKind, title: string): Promise<boolean>;
  showService(): Promise<boolean>;
  hideService(): Promise<boolean>;
  closeService(): Promise<boolean>;
  serviceState(): Promise<ServiceState | null>;
  onServiceState(cb: (s: ServiceState | null) => void): () => void;
}

export function desktop(): DesktopBridge | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { playnowDesktop?: DesktopBridge }).playnowDesktop ?? null;
}

export const isDesktopApp = () => !!desktop();

/** Human-readable size in GB/MB (pt-BR). Pure (tested). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1000) return `${(gb / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} TB`;
  if (gb >= 1) return `${gb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB`;
  return `${(bytes / 1024 ** 2).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} MB`;
}

/** Free space under this share counts as "low" (notification + warning). */
export const LOW_DISK_RATIO = 0.1;
export const isLowDisk = (d: Pick<DriveInfo, "free" | "total">) => d.total > 0 && d.free / d.total < LOW_DISK_RATIO;
