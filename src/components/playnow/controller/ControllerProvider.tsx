// Physical controller support: detects pads, tracks which family is in use and turns pad input
// into the same keys the app already understands (arrows, Enter, Escape, "/"), so every screen
// that works with the keyboard also works with a controller.
import { useRouter } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import {
  BUTTON_ACTIONS,
  detectControllerFamily,
  DIRECTION_KEYS,
  heldDirections,
  type ControllerFamily,
  type Direction,
  type PadAction,
} from "@/lib/gamepad/detect";
import { focusElement, installSpatialNavigation } from "@/lib/spatial-nav";
import { SELECT_BUTTON, START_BUTTON, toggleQuickMenu } from "@/components/playnow/quickmenu/quick-menu-store";

export interface PadInfo {
  index: number;
  id: string;
  family: ControllerFamily;
  canVibrate: boolean;
}

interface ControllerState {
  pads: PadInfo[];
  /** Family of the controller used most recently; null when none is in use. */
  activeFamily: ControllerFamily | null;
  /** True while the last input came from a controller (hides glyphs when mouse/keyboard take over). */
  usingPad: boolean;
}

const ControllerContext = createContext<ControllerState>({ pads: [], activeFamily: null, usingPad: false });

export function useController(): ControllerState {
  return useContext(ControllerContext);
}

const REPEAT_DELAY = 380;
const REPEAT_EVERY = 110;
const CONSOLE_TABS = ["/jogos", "/midia"] as const;

function readPads(): PadInfo[] {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return [];
  return Array.from(navigator.getGamepads())
    .filter((p): p is Gamepad => !!p && p.connected)
    .map((p) => ({ index: p.index, id: p.id, family: detectControllerFamily(p.id), canVibrate: !!p.vibrationActuator }));
}

function sendKey(key: string, target?: Element | null): KeyboardEvent {
  const el = target ?? document.activeElement ?? document.body;
  const ev = new KeyboardEvent("keydown", { key, code: key.startsWith("Arrow") ? key : key === "/" ? "Slash" : key, bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
}

function isTextField(el: Element | null): el is HTMLInputElement {
  return !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "file"].includes((el as HTMLInputElement).type)));
}

function layerOpen(): boolean {
  return !!document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
}

function confirm() {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) {
    sendKey("Enter", document.body);
    return;
  }
  const ev = sendKey("Enter", el);
  if (ev.defaultPrevented) return;
  if (isTextField(el)) {
    el.form?.requestSubmit();
    return;
  }
  el.click();
}

function openOptions() {
  const active = document.activeElement as HTMLElement | null;
  const target =
    active && active !== document.body ? active : document.querySelector<HTMLElement>('[data-carousel-tile][data-selected="true"]');
  if (target) {
    const r = target.getBoundingClientRect();
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    target.dispatchEvent(ev);
    if (ev.defaultPrevented) return;
  }
  const more = Array.from(document.querySelectorAll<HTMLElement>('[aria-label="Mais opções"]')).find((el) => el.getClientRects().length > 0);
  if (more) {
    focusElement(more);
    sendKey("Enter", more);
  }
}

export function ControllerProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pads, setPads] = useState<PadInfo[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [usingPad, setUsingPad] = useState(false);
  const usingPadRef = useRef(false);
  const activeIndexRef = useRef<number | null>(null);

  useEffect(() => installSpatialNavigation(), []);

  useEffect(() => {
    if (!navigator.getGamepads) return;
    const root = document.documentElement;
    const refresh = () => setPads(readPads());
    const setMode = (pad: boolean) => {
      if (usingPadRef.current === pad) return;
      usingPadRef.current = pad;
      setUsingPad(pad);
      root.dataset["input"] = pad ? "gamepad" : "pointer";
    };
    const leavePad = (e: Event) => {
      if (e.isTrusted) setMode(false);
    };

    const go = (to: string) => {
      const path = router.state.location.pathname;
      if (path === "/" || path.startsWith("/conectar") || layerOpen()) return;
      if (path !== to) void router.navigate({ to });
    };

    const perform = (action: PadAction) => {
      switch (action) {
        case "confirm":
          return confirm();
        case "back":
          return void sendKey("Escape");
        case "search":
          return void sendKey("/");
        case "options":
          return openOptions();
        case "prevTab":
        case "nextTab": {
          const path = router.state.location.pathname;
          const i = path.startsWith("/midia") ? 1 : 0;
          const next = CONSOLE_TABS[Math.max(0, Math.min(CONSOLE_TABS.length - 1, i + (action === "nextTab" ? 1 : -1)))]!;
          return go(next);
        }
        case "home":
          return go("/jogos");
        case "menu":
          return go("/configuracoes");
      }
    };

    // chordUsed: SELECT + START opened the quick menu, so releasing them must not also run Início/Configurações.
    const state = new Map<number, { buttons: boolean[]; dirs: Map<Direction, { since: number; last: number }>; chordUsed: boolean }>();
    let raf = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState !== "visible") return;
      // A cloud game owns the controllers while it streams (see XcloudStage): no menu navigation.
      if (root.dataset["padCapture"]) {
        state.clear();
        return;
      }
      const list = navigator.getGamepads();
      for (const pad of list) {
        if (!pad || !pad.connected || pad.mapping !== "standard") continue;
        let s = state.get(pad.index);
        if (!s) {
          s = { buttons: pad.buttons.map((b) => b.pressed), dirs: new Map(), chordUsed: false };
          state.set(pad.index, s);
          continue; // ignore buttons already held when the pad appears
        }
        const pressed = pad.buttons.map((b) => b.pressed);
        let used = false;
        const st = s;
        pressed.forEach((down, i) => {
          const chordButton = i === SELECT_BUTTON || i === START_BUTTON;
          if (down && !st.buttons[i]) {
            used = true;
            if (chordButton) {
              // SELECT/START alone keep their action, decided on release; together they open the quick menu.
              const other = i === SELECT_BUTTON ? START_BUTTON : SELECT_BUTTON;
              if (pressed[other] && !st.chordUsed) {
                st.chordUsed = true;
                toggleQuickMenu();
              }
              return;
            }
            const action = BUTTON_ACTIONS[i];
            if (action) perform(action);
          } else if (!down && st.buttons[i] && chordButton) {
            const action = BUTTON_ACTIONS[i];
            if (!st.chordUsed && action) perform(action);
            if (!pressed[SELECT_BUTTON] && !pressed[START_BUTTON]) st.chordUsed = false;
          }
        });
        s.buttons = pressed;

        const held = heldDirections(pressed, pad.axes);
        for (const dir of ["up", "down", "left", "right"] as Direction[]) {
          const on = held.includes(dir);
          const rec = s.dirs.get(dir);
          if (!on) {
            s.dirs.delete(dir);
            continue;
          }
          used = true;
          if (!rec) {
            s.dirs.set(dir, { since: t, last: t });
            sendKey(DIRECTION_KEYS[dir]);
          } else if (t - rec.since > REPEAT_DELAY && t - rec.last > REPEAT_EVERY) {
            rec.last = t;
            sendKey(DIRECTION_KEYS[dir]);
          }
        }

        const scrollY = pad.axes[3] ?? 0;
        if (Math.abs(scrollY) > 0.25) {
          used = true;
          window.scrollBy({ top: scrollY * 22 });
        }

        if (used) {
          setMode(true);
          if (activeIndexRef.current !== pad.index) {
            activeIndexRef.current = pad.index;
            setActiveIndex(pad.index);
          }
        }
      }
    };

    const onConnect = () => refresh();
    const onDisconnect = (e: GamepadEvent) => {
      state.delete(e.gamepad.index);
      if (activeIndexRef.current === e.gamepad.index) {
        activeIndexRef.current = null;
        setActiveIndex(null);
        setMode(false);
      }
      refresh();
    };

    refresh();
    raf = requestAnimationFrame(loop);
    window.addEventListener("gamepadconnected", onConnect);
    window.addEventListener("gamepaddisconnected", onDisconnect);
    window.addEventListener("keydown", leavePad, true);
    window.addEventListener("pointerdown", leavePad, true);
    window.addEventListener("wheel", leavePad, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("gamepadconnected", onConnect);
      window.removeEventListener("gamepaddisconnected", onDisconnect);
      window.removeEventListener("keydown", leavePad, true);
      window.removeEventListener("pointerdown", leavePad, true);
      window.removeEventListener("wheel", leavePad, true);
    };
  }, [router]);

  const active = pads.find((p) => p.index === activeIndex) ?? null;
  const value: ControllerState = { pads, activeFamily: active?.family ?? null, usingPad: usingPad && !!active };
  return <ControllerContext.Provider value={value}>{children}</ControllerContext.Provider>;
}
