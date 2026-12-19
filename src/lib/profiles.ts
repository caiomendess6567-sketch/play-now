// Pure profile rules for Play Now. Storage lives in PlayNowProvider; keep this file side-effect free.

export const MAX_PROFILES = 3;
export const MAX_NAME_LENGTH = 16;

export type ThemeId = "meia-noite" | "oceano" | "oled" | "floresta" | "rubi" | "grafite";
export type AccentId = "azul" | "ciano" | "vermelho" | "verde" | "dourado" | "rosa";

export interface Prefs {
  theme: ThemeId;
  accent: AccentId;
  motion: "completa" | "reduzida";
  textSize: "normal" | "grande" | "extra";
  wallpaper: string | null;
  effects: "nenhum" | "particulas" | "aurora" | "brilho";
  interfaceSound: boolean;
  effectsVolume: number;
  highContrast: boolean;
  strongFocus: boolean;
  clock24: boolean;
  /** Minutes between break reminders; 0 turns the reminder off (presets or a custom value, see break-reminder.ts). */
  breakReminder: number;
  /** When a break reminder fires, close Play Now after a cancellable countdown. */
  breakAutoClose: boolean;
  /** Strength of the background effects (particles, aurora, light). */
  effectsIntensity: "suave" | "media" | "intensa";
  /** Darkens the wallpaper behind the interface, 0–70 (%). */
  backgroundDim: number;
  /** Softly blurs the wallpaper behind the interface. */
  backgroundBlur: boolean;
  /** Slow drift of the wallpaper. */
  backgroundMotion: boolean;
  /** Menus, quick menu and dialogs: solid or translucent panels. */
  menuStyle: "solido" | "translucido";
  /** Corner shape of cards, buttons and panels. */
  corners: "arredondado" | "reto";
  /** Selection effect on focused items. */
  focusEffect: "brilho" | "contorno";
  /** Xbox Cloud Gaming stream resolution requested when a game starts (see stream-quality.ts). */
  streamResolution: "720p" | "1080p" | "1080p-hq";
}

export const DEFAULT_PREFS: Prefs = {
  theme: "meia-noite",
  accent: "azul",
  motion: "completa",
  textSize: "normal",
  wallpaper: null,
  effects: "nenhum",
  interfaceSound: true,
  effectsVolume: 25,
  highContrast: false,
  strongFocus: false,
  clock24: true,
  breakReminder: 0,
  breakAutoClose: false,
  effectsIntensity: "media",
  backgroundDim: 0,
  backgroundBlur: false,
  backgroundMotion: true,
  menuStyle: "solido",
  corners: "arredondado",
  focusEffect: "brilho",
  streamResolution: "1080p",
};

/** An account linked through the service's official sign-in. Only public identifiers are stored — never tokens. */
export interface ServiceConnection {
  accountId: string;
  connectedAt: number;
}

export interface Profile {
  id: string;
  name: string;
  /** `preset:<avatarId>` or a data URL from a custom image. */
  avatar: string;
  createdAt: number;
  prefs: Prefs;
  /** Favourite games as "xbox:<productId>". */
  favorites: string[];
  /** Real launches only, newest first ("xbox:<productId>" — written when the game shows video). */
  recent: string[];
  /** Linked accounts keyed by service id (see src/services/registry.ts). */
  connections: Record<string, ServiceConnection>;
  /** Services the user activated as shortcuts inside Play Now (home row, Explorar). */
  shortcuts: string[];
  /** Storage schema. v2 dropped demo recents seeded by v1; v3 dropped the removed demo collection ids. */
  dataVersion?: number;
}

export const PROFILE_DATA_VERSION = 3;

/** Ids that point at real games (the Etapa 1–2 demo collection used plain slugs). */
const isRealGameId = (id: unknown): id is string => typeof id === "string" && /^xbox:[A-Z0-9]{12}$/.test(id);

export class ProfileError extends Error {}

export function validateName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Digite um nome para o perfil.";
  if (name.length > MAX_NAME_LENGTH) return `Use no máximo ${MAX_NAME_LENGTH} caracteres.`;
  return null;
}

/**
 * Greeting on the user screen: first visit (no profile has entered yet on this device) vs. returning user.
 * `lastName` is the name of the last profile that entered Play Now, or null when none did.
 */
export function welcomeMessage(lastName: string | null | undefined): string {
  const name = lastName?.trim();
  return name ? `Bem-vindo de volta, ${name}, ao Play Now` : "Bem-vindo ao Play Now";
}

export function canAddProfile(list: Profile[]): boolean {
  return list.length < MAX_PROFILES;
}

export function addProfile(
  list: Profile[],
  input: { name: string; avatar: string; id: string; now: number },
): Profile[] {
  if (!canAddProfile(list)) {
    throw new ProfileError(`O Play Now permite até ${MAX_PROFILES} usuários.`);
  }
  const error = validateName(input.name);
  if (error) throw new ProfileError(error);
  if (!input.avatar) throw new ProfileError("Escolha uma foto de perfil.");
  const profile: Profile = {
    id: input.id,
    name: input.name.trim(),
    avatar: input.avatar,
    createdAt: input.now,
    prefs: { ...DEFAULT_PREFS },
    favorites: [],
    recent: [],
    connections: {},
    shortcuts: [],
    dataVersion: PROFILE_DATA_VERSION,
  };
  return [...list, profile];
}

export function updateProfile(list: Profile[], id: string, patch: Partial<Omit<Profile, "id">>): Profile[] {
  return list.map((p) => (p.id === id ? { ...p, ...patch } : p));
}

export function removeProfile(list: Profile[], id: string): Profile[] {
  return list.filter((p) => p.id !== id);
}

export function toggleFavorite(profile: Profile, gameId: string): Profile {
  const has = profile.favorites.includes(gameId);
  return {
    ...profile,
    favorites: has ? profile.favorites.filter((g) => g !== gameId) : [gameId, ...profile.favorites],
  };
}

/** Moves a game to the front of the profile's recent list. */
export function markPlayed(profile: Profile, gameId: string): Profile {
  return { ...profile, recent: [gameId, ...profile.recent.filter((g) => g !== gameId)] };
}

/** Old effect names (bolhas/gotas, removed) fall back to the refined particles. */
function migratePrefs(raw: Prefs & { showDemo?: unknown }): Prefs {
  const { showDemo: _removed, ...prefs } = raw;
  const ok: Prefs["effects"][] = ["nenhum", "particulas", "aurora", "brilho"];
  const out = ok.includes(prefs.effects) ? prefs : { ...prefs, effects: "particulas" as const };
  const minutes = Number(out.breakReminder);
  const dim = Number(out.backgroundDim);
  return {
    ...out,
    breakReminder: Number.isFinite(minutes) && minutes > 0 ? Math.min(600, Math.max(5, Math.round(minutes))) : 0,
    backgroundDim: Number.isFinite(dim) ? Math.min(70, Math.max(0, Math.round(dim))) : 0,
    streamResolution: ["720p", "1080p", "1080p-hq"].includes(out.streamResolution) ? out.streamResolution : "1080p",
  };
}

/** Parses stored profiles defensively; never returns more than MAX_PROFILES. */
export function parseProfiles(raw: string | null): Profile[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (p): p is Profile =>
          typeof p === "object" && p !== null && typeof p.id === "string" && typeof p.name === "string",
      )
      .slice(0, MAX_PROFILES)
      .map((p) => ({
        ...p,
        avatar: typeof p.avatar === "string" ? p.avatar : "",
        prefs: migratePrefs({ ...DEFAULT_PREFS, ...(p.prefs ?? {}) }),
        // Demo-collection ids (removed in Etapa 3) are dropped; real Xbox ids are kept.
        favorites: Array.isArray(p.favorites) ? p.favorites.filter(isRealGameId) : [],
        // v1 profiles were seeded with demo recents; they can't be told apart from real ones, so reset.
        recent: (p.dataVersion ?? 1) >= 2 && Array.isArray(p.recent) ? p.recent.filter(isRealGameId) : [],
        dataVersion: PROFILE_DATA_VERSION,
        connections: p.connections && typeof p.connections === "object" ? p.connections : {},
        shortcuts: Array.isArray(p.shortcuts) ? p.shortcuts : [],
      }));
  } catch {
    return [];
  }
}

export function connectService(profile: Profile, serviceId: string, accountId: string, now: number): Profile {
  return { ...profile, connections: { ...profile.connections, [serviceId]: { accountId, connectedAt: now } } };
}

export function disconnectService(profile: Profile, serviceId: string): Profile {
  const { [serviceId]: _removed, ...rest } = profile.connections;
  return { ...profile, connections: rest };
}

/** Activating a shortcut is not connecting an account: it only adds the service to Play Now. */
export function toggleShortcut(profile: Profile, serviceId: string): Profile {
  const has = profile.shortcuts.includes(serviceId);
  return { ...profile, shortcuts: has ? profile.shortcuts.filter((s) => s !== serviceId) : [...profile.shortcuts, serviceId] };
}

export function reorderShortcuts(profile: Profile, serviceId: string, direction: -1 | 1): Profile {
  const shortcuts = [...profile.shortcuts];
  const index = shortcuts.indexOf(serviceId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= shortcuts.length) return profile;
  const other = shortcuts[target];
  if (!other) return profile;
  shortcuts[index] = other;
  shortcuts[target] = serviceId;
  return { ...profile, shortcuts };
}
