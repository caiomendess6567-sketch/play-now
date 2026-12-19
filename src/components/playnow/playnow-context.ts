import { createContext } from "react";

import type { Prefs, Profile } from "@/lib/profiles";

// Lives in its own module so editing PlayNowProvider during development never recreates the
// context object (a recreated context makes usePlayNow lose the provider and blanks the screen).
export interface PlayNowContextValue {
  /** False during SSR and the first client render; storage-backed values are only valid when true. */
  hydrated: boolean;
  profiles: Profile[];
  activeProfile: Profile | null;
  /** Last profile that entered on this device, or null on a first visit. */
  lastProfile: Profile | null;
  introSound: boolean;
  setIntroSound: (on: boolean) => void;
  /** Creates the profile, saves it and makes it the active one in a single step. */
  createProfile: (input: { name: string; avatar: string }) => Profile;
  editProfile: (id: string, patch: Partial<Pick<Profile, "name" | "avatar">>) => void;
  deleteProfile: (id: string) => void;
  selectProfile: (id: string) => void;
  signOut: () => void;
  updatePrefs: (patch: Partial<Prefs>) => void;
  toggleFavorite: (gameId: string) => void;
  markPlayed: (gameId: string) => void;
  connectService: (serviceId: string, accountId: string) => void;
  disconnectService: (serviceId: string) => void;
  toggleShortcut: (serviceId: string) => void;
  reorderShortcuts: (serviceId: string, direction: -1 | 1) => void;
}

export const PlayNowContext = createContext<PlayNowContextValue | null>(null);
