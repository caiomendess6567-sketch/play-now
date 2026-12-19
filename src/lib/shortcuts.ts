// Favorite shortcuts on the home screen. Ids are service ids (src/services/registry.ts) or media
// app ids (src/data/media.ts); both live in profile.shortcuts. Pure resolver — tested.
import { MEDIA_APPS } from "@/data/media";
import { SERVICES } from "@/services/registry";

export interface Shortcut {
  id: string;
  name: string;
  logo: string;
  tint: string;
  /** Dark logo drawn in white on the tile. */
  lightLogo: boolean;
  group: "Jogos" | "Entretenimento";
  /** Where the shortcut opens inside Play Now. */
  to: { kind: "youtube" } | { kind: "media"; appId: string } | { kind: "xbox" } | { kind: "service"; serviceId: string };
}

const fromMedia: Shortcut[] = MEDIA_APPS.map((a) => ({
  id: a.id,
  name: a.name,
  logo: a.logo,
  tint: a.tint,
  lightLogo: !!a.lightLogo,
  group: "Entretenimento",
  to: a.kind === "youtube" ? { kind: "youtube" } : { kind: "media", appId: a.id },
}));

const fromServices: Shortcut[] = SERVICES.filter((s) => s.id !== "youtube").map((s) => ({
  id: s.id,
  name: s.name,
  logo: s.logo,
  tint: s.tint,
  lightLogo: false,
  group: "Jogos",
  to: s.id === "xbox-cloud" ? { kind: "xbox" } : { kind: "service", serviceId: s.id },
}));

export const ALL_SHORTCUTS: Shortcut[] = [...fromServices, ...fromMedia];

export function getShortcut(id: string): Shortcut | undefined {
  return ALL_SHORTCUTS.find((s) => s.id === id);
}

/** The profile's favorites in their saved order; unknown/removed ids (e.g. Netflix) are skipped. */
export function resolveShortcuts(ids: readonly string[]): Shortcut[] {
  return ids.map(getShortcut).filter((s): s is Shortcut => !!s);
}
