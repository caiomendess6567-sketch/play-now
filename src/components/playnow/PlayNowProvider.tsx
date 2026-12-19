import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  addProfile as addProfileRule,
  connectService as connectServiceRule,
  DEFAULT_PREFS,
  disconnectService as disconnectServiceRule,
  markPlayed as markPlayedRule,
  parseProfiles,
  reorderShortcuts as reorderShortcutsRule,
  removeProfile as removeProfileRule,
  toggleFavorite as toggleFavoriteRule,
  toggleShortcut as toggleShortcutRule,
  updateProfile as updateProfileRule,
  type Prefs,
  type Profile,
} from "@/lib/profiles";

const PROFILES_KEY = "playnow.profiles.v1";
const ACTIVE_KEY = "playnow.active";
const INTRO_SOUND_KEY = "playnow.introSound";
/** Last profile that entered Play Now on this device (drives the "bem-vindo de volta" greeting). */
const LAST_PROFILE_KEY = "playnow.lastProfile";

import { PlayNowContext, type PlayNowContextValue } from "./playnow-context";

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function PlayNowProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [introSound, setIntroSoundState] = useState(true);
  const [lastId, setLastId] = useState<string | null>(null);

  useEffect(() => {
    const list = parseProfiles(window.localStorage.getItem(PROFILES_KEY));
    const active = window.sessionStorage.getItem(ACTIVE_KEY);
    setProfiles(list);
    setActiveId(active && list.some((p) => p.id === active) ? active : null);
    setIntroSoundState(window.localStorage.getItem(INTRO_SOUND_KEY) !== "off");
    setLastId(window.localStorage.getItem(LAST_PROFILE_KEY));
    setHydrated(true);
  }, []);

  const persist = useCallback((next: Profile[]) => {
    setProfiles(next);
    try {
      window.localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    } catch {
      // Storage full (large custom avatar) — keep the in-memory state.
    }
  }, []);

  const activeProfile = useMemo(() => profiles.find((p) => p.id === activeId) ?? null, [profiles, activeId]);
  const lastProfile = useMemo(() => profiles.find((p) => p.id === lastId) ?? null, [profiles, lastId]);

  // Apply the active profile's visual preferences to the whole document.
  useEffect(() => {
    if (!hydrated) return;
    const prefs = activeProfile?.prefs ?? DEFAULT_PREFS;
    const root = document.documentElement;
    root.dataset["theme"] = prefs.theme;
    root.dataset["accent"] = prefs.accent;
    root.dataset["motion"] = prefs.motion;
    root.dataset["text"] = prefs.textSize;
    root.dataset["contrast"] = prefs.highContrast ? "high" : "normal";
    root.dataset["focus"] = prefs.strongFocus ? "strong" : "normal";
    // Personalização (defaults keep the approved look unchanged).
    root.dataset["fx"] = prefs.effectsIntensity;
    root.dataset["bgBlur"] = prefs.backgroundBlur ? "on" : "off";
    root.dataset["bgMotion"] = prefs.backgroundMotion ? "on" : "off";
    root.dataset["menus"] = prefs.menuStyle;
    root.dataset["corners"] = prefs.corners;
    root.dataset["focusEffect"] = prefs.focusEffect;
    root.style.setProperty("--pn-bg-dim", String(Math.max(0, Math.min(70, prefs.backgroundDim)) / 100));
  }, [hydrated, activeProfile]);

  const rememberLast = useCallback((id: string) => {
    setLastId(id);
    try {
      window.localStorage.setItem(LAST_PROFILE_KEY, id);
    } catch {
      // Storage unavailable — the greeting simply stays generic.
    }
  }, []);

  const selectProfile = useCallback(
    (id: string) => {
      setActiveId(id);
      window.sessionStorage.setItem(ACTIVE_KEY, id);
      rememberLast(id);
    },
    [rememberLast],
  );

  const signOut = useCallback(() => {
    setActiveId(null);
    window.sessionStorage.removeItem(ACTIVE_KEY);
  }, []);

  const createProfile = useCallback(
    (input: { name: string; avatar: string }) => {
      const id = newId();
      const next = addProfileRule(profiles, { ...input, id, now: Date.now() });
      persist(next);
      // Select in the same update so the console never sees "no active profile" and bounces back.
      setActiveId(id);
      window.sessionStorage.setItem(ACTIVE_KEY, id);
      rememberLast(id);
      const created = next[next.length - 1];
      if (!created) throw new Error("Não foi possível criar o perfil.");
      return created;
    },
    [profiles, persist, rememberLast],
  );

  const editProfile = useCallback(
    (id: string, patch: Partial<Pick<Profile, "name" | "avatar">>) => {
      const clean = { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim() } : {}) };
      persist(updateProfileRule(profiles, id, clean));
    },
    [profiles, persist],
  );

  const deleteProfile = useCallback(
    (id: string) => {
      persist(removeProfileRule(profiles, id));
      if (id === activeId) signOut();
    },
    [profiles, persist, activeId, signOut],
  );

  const mutateActive = useCallback(
    (fn: (p: Profile) => Profile) => {
      if (!activeProfile) return;
      persist(profiles.map((p) => (p.id === activeProfile.id ? fn(p) : p)));
    },
    [activeProfile, profiles, persist],
  );

  const updatePrefs = useCallback(
    (patch: Partial<Prefs>) => mutateActive((p) => ({ ...p, prefs: { ...p.prefs, ...patch } })),
    [mutateActive],
  );
  const toggleFavorite = useCallback((gameId: string) => mutateActive((p) => toggleFavoriteRule(p, gameId)), [mutateActive]);
  const markPlayed = useCallback((gameId: string) => mutateActive((p) => markPlayedRule(p, gameId)), [mutateActive]);
  const connectService = useCallback(
    (serviceId: string, accountId: string) => mutateActive((p) => connectServiceRule(p, serviceId, accountId, Date.now())),
    [mutateActive],
  );
  const disconnectService = useCallback(
    (serviceId: string) => mutateActive((p) => disconnectServiceRule(p, serviceId)),
    [mutateActive],
  );
  const toggleShortcut = useCallback((serviceId: string) => mutateActive((p) => toggleShortcutRule(p, serviceId)), [mutateActive]);
  const reorderShortcuts = useCallback((serviceId: string, direction: -1 | 1) => mutateActive((p) => reorderShortcutsRule(p, serviceId, direction)), [mutateActive]);

  const setIntroSound = useCallback((on: boolean) => {
    setIntroSoundState(on);
    window.localStorage.setItem(INTRO_SOUND_KEY, on ? "on" : "off");
  }, []);

  const value: PlayNowContextValue = {
    hydrated,
    profiles,
    activeProfile,
    lastProfile,
    introSound,
    setIntroSound,
    createProfile,
    editProfile,
    deleteProfile,
    selectProfile,
    signOut,
    updatePrefs,
    toggleFavorite,
    markPlayed,
    connectService,
    disconnectService,
    toggleShortcut,
    reorderShortcuts,
  };

  return <PlayNowContext.Provider value={value}>{children}</PlayNowContext.Provider>;
}

export function usePlayNow(): PlayNowContextValue {
  const ctx = useContext(PlayNowContext);
  if (!ctx) throw new Error("usePlayNow must be used inside PlayNowProvider");
  return ctx;
}

/** Active profile for console pages (the console layout guarantees it exists). */
export function useActiveProfile(): Profile {
  const { activeProfile } = usePlayNow();
  if (!activeProfile) throw new Error("No active profile");
  return activeProfile;
}
