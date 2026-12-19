// SELECT + START quick menu: shared state kept outside React components so the controller
// provider, the menu and the play page can talk without re-creating contexts on hot reload.
import { useEffect, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";

import type { StreamStats } from "@/lib/xcloud/player";

export interface QuickAction {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
  /** Keep the menu open after running (toggles like full screen). */
  keepOpen?: boolean;
}

export interface GameQuickMenu {
  title: string;
  actions: QuickAction[];
  /** Product being played (so "Jogados recentemente" skips it). */
  productId?: string;
  /** Live WebRTC figures of the running stream, for "Configurações de transmissão". */
  stats?: () => Promise<StreamStats | null>;
  /** Ends the running game through the page's own exit (same as "Sair do jogo"). */
  endGame?: () => Promise<void>;
}

export const QUICK_MENU_EVENT = "playnow:quick-menu";

/** Opens (or closes, when already open) the quick menu. */
export function toggleQuickMenu() {
  window.dispatchEvent(new CustomEvent(QUICK_MENU_EVENT));
}

/** SELECT (View/Create, standard button 8) + START (Menu/Options, button 9). Pure (tested). */
export const SELECT_BUTTON = 8;
export const START_BUTTON = 9;
export function isQuickMenuChord(pressed: readonly boolean[]): boolean {
  return !!pressed[SELECT_BUTTON] && !!pressed[START_BUTTON];
}

let gameMenu: GameQuickMenu | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** While a game page is mounted, the quick menu shows that game's actions instead of the home ones. */
export function useRegisterGameQuickMenu(menu: GameQuickMenu) {
  useEffect(() => {
    gameMenu = menu;
    emit();
    return () => {
      if (gameMenu === menu) {
        gameMenu = null;
        emit();
      }
    };
  }, [menu]);
}

export function useGameQuickMenu(): GameQuickMenu | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => gameMenu,
    () => null,
  );
}
