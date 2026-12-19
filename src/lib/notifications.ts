// Play Now notifications: real system events only (controllers, accounts, games, settings, disk).
// A small store outside React (like the quick menu) so any module can post without contexts.
// Kept in localStorage on this device; never stores tokens or credentials — only short texts.
import { useSyncExternalStore } from "react";

export type NotificationKind =
  | "controller"
  | "account"
  | "game"
  | "settings"
  | "connection"
  | "storage"
  | "system";

export interface PlayNowNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  detail?: string;
  at: number;
  read: boolean;
}

export const MAX_NOTIFICATIONS = 60;
const STORAGE_KEY = "playnow.notifications";

/* ---------- Pure rules (tested) ---------- */

/** Newest first, capped. Same title+detail within `dedupeMs` replaces the older one instead of piling up. */
export function addNotification(
  list: readonly PlayNowNotification[],
  n: PlayNowNotification,
  max = MAX_NOTIFICATIONS,
  dedupeMs = 4000,
): PlayNowNotification[] {
  const rest = list.filter((o) => !(o.title === n.title && o.detail === n.detail && n.at - o.at < dedupeMs));
  return [n, ...rest].slice(0, max);
}

export const markAllRead = (list: readonly PlayNowNotification[]) => list.map((n) => (n.read ? n : { ...n, read: true }));
export const markRead = (list: readonly PlayNowNotification[], id: string) => list.map((n) => (n.id === id && !n.read ? { ...n, read: true } : n));
export const unreadCount = (list: readonly PlayNowNotification[]) => list.reduce((c, n) => c + (n.read ? 0 : 1), 0);

export function parseNotifications(raw: string | null): PlayNowNotification[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((n): n is PlayNowNotification => !!n && typeof n === "object" && typeof n.id === "string" && typeof n.title === "string" && typeof n.at === "number")
      .slice(0, MAX_NOTIFICATIONS);
  } catch {
    return [];
  }
}

/* ---------- Store ---------- */

let items: PlayNowNotification[] = [];
let loaded = false;
/** The notification currently shown as a banner at the top (null when none). */
let banner: PlayNowNotification | null = null;
let bannerTimer: number | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    items = parseNotifications(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    items = [];
  }
}

function save() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage full or blocked — the list stays in memory for this session.
  }
}

function set(next: PlayNowNotification[]) {
  items = next;
  save();
  emit();
}

export const BANNER_MS = 4500;

/** Posts a real event. `banner: false` records it in the centre without the top banner. */
export function notify(n: { kind: NotificationKind; title: string; detail?: string; banner?: boolean }) {
  if (typeof window === "undefined") return;
  ensureLoaded();
  const entry: PlayNowNotification = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    kind: n.kind,
    title: n.title,
    ...(n.detail ? { detail: n.detail } : {}),
    at: Date.now(),
    read: false,
  };
  items = addNotification(items, entry);
  save();
  if (n.banner !== false) {
    banner = entry;
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => {
      banner = null;
      emit();
    }, BANNER_MS);
  }
  emit();
}

export function dismissBanner() {
  window.clearTimeout(bannerTimer);
  banner = null;
  emit();
}

export const readAllNotifications = () => set(markAllRead(items));
export const readNotification = (id: string) => set(markRead(items, id));
export const clearNotifications = () => set([]);

const subscribe = (l: () => void) => {
  ensureLoaded();
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useNotifications(): PlayNowNotification[] {
  return useSyncExternalStore(subscribe, () => (ensureLoaded(), items), () => EMPTY);
}
const EMPTY: PlayNowNotification[] = [];

export function useNotificationBanner(): PlayNowNotification | null {
  return useSyncExternalStore(subscribe, () => banner, () => null);
}

/** Opening/closing the notification centre (bell, quick menu). */
export const NOTIFICATION_CENTER_EVENT = "playnow:notification-center";
export const openNotificationCenter = () => window.dispatchEvent(new CustomEvent(NOTIFICATION_CENTER_EVENT));
