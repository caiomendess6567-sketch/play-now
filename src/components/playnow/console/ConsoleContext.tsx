import { createContext, useContext, useEffect } from "react";

export type BackgroundMood = "hero" | "dim";

export interface ConsoleBackground {
  image: string | null;
  mood: BackgroundMood;
  /** "game" art (selected/recent game, details) always wins over the user's wallpaper; "page" art doesn't. */
  kind: "game" | "page";
}

interface ConsoleContextValue {
  setBackground: (bg: ConsoleBackground) => void;
  openSearch: () => void;
}

export const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) throw new Error("useConsole must be used inside the console layout");
  return ctx;
}

/** Sets the dynamic background for the current page. */
export function useConsoleBackground(
  image: string | null,
  mood: BackgroundMood = "hero",
  kind: ConsoleBackground["kind"] = image ? "game" : "page",
) {
  const { setBackground } = useConsole();
  useEffect(() => {
    setBackground({ image, mood, kind });
  }, [image, mood, kind, setBackground]);
}

/** True when a typing field, dialog or menu owns the keyboard. */
export function keyboardIsBusy(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return true;
  return !!document.querySelector('[role="dialog"], [role="menu"], [role="listbox"], [role="alertdialog"]');
}
