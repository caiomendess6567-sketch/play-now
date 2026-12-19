// Controller identification and the Play Now button map. Pure — tested in detect.test.ts.
// Browsers expose the "standard" Gamepad layout (https://w3c.github.io/gamepad/#remapping),
// so button indices are the same for Xbox and PlayStation pads; only the printed symbols differ.

export type ControllerFamily = "xbox" | "playstation" | "generic";

export function detectControllerFamily(id: string): ControllerFamily {
  const s = id.toLowerCase();
  // Sony vendor id 054c (DualShock 4, DualSense, DualSense Edge) or explicit names.
  if (/054c|dualsense|dualshock|playstation|ps5 controller|ps4 controller/.test(s)) return "playstation";
  // Microsoft vendor id 045e, or any XInput device (Windows reports every XInput pad as Xbox-style).
  if (/045e|xbox|xinput/.test(s)) return "xbox";
  return "generic";
}

export type PadAction = "confirm" | "back" | "options" | "search" | "prevTab" | "nextTab" | "home" | "menu";

/** Standard-layout button index → Play Now action. */
export const BUTTON_ACTIONS: Partial<Record<number, PadAction>> = {
  0: "confirm",
  1: "back",
  2: "options",
  3: "search",
  4: "prevTab",
  5: "nextTab",
  8: "home",
  9: "menu",
};

export const ACTION_LABELS: Record<PadAction, string> = {
  confirm: "Selecionar",
  back: "Voltar",
  options: "Opções",
  search: "Buscar",
  prevTab: "Aba anterior",
  nextTab: "Próxima aba",
  home: "Início",
  menu: "Configurações",
};

const GLYPHS: Record<Exclude<ControllerFamily, "generic">, Record<PadAction, string>> = {
  xbox: { confirm: "A", back: "B", options: "X", search: "Y", prevTab: "LB", nextTab: "RB", home: "View", menu: "Menu" },
  playstation: { confirm: "✕", back: "○", options: "□", search: "△", prevTab: "L1", nextTab: "R1", home: "Create", menu: "Options" },
};

/** Printed symbol for an action on the given controller family (generic pads use positions). */
export function glyphFor(family: ControllerFamily, action: PadAction): string {
  if (family === "generic") {
    const positions: Record<PadAction, string> = {
      confirm: "↓", back: "→", options: "←", search: "↑", prevTab: "L", nextTab: "R", home: "Sel", menu: "Start",
    };
    return positions[action];
  }
  return GLYPHS[family][action];
}

export type Direction = "up" | "down" | "left" | "right";

export const DIRECTION_KEYS: Record<Direction, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

/** Directions held on a pad: D-pad (12–15) or the left stick past the dead zone. */
export function heldDirections(buttons: readonly boolean[], axes: readonly number[], deadZone = 0.5): Direction[] {
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  const out: Direction[] = [];
  if (buttons[12] || y < -deadZone) out.push("up");
  if (buttons[13] || y > deadZone) out.push("down");
  if (buttons[14] || x < -deadZone) out.push("left");
  if (buttons[15] || x > deadZone) out.push("right");
  return out;
}
