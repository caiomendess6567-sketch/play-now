// On-screen keyboard for controllers: layout and pure text editing (tested).

export type VkSpecial = "shift" | "symbols" | "space" | "backspace" | "done" | "cancel" | "left" | "right";
export type VkKey = { char: string } | { special: VkSpecial; label: string; wide?: number };

const row = (s: string): VkKey[] => Array.from(s).map((char) => ({ char }));

export function vkLayout(symbols: boolean): VkKey[][] {
  const base = symbols
    ? [row("1234567890"), row("@#$%&*-+()"), row("!?\"':;/_=."), row("[]{}<>~^\\|")]
    : [row("1234567890"), row("qwertyuiop"), row("asdfghjklç"), row("zxcvbnm,.-")];
  return [
    ...base,
    [
      { special: "shift", label: "Maiúsc." },
      { special: "symbols", label: symbols ? "ABC" : "?123" },
      { special: "left", label: "◀" },
      { special: "space", label: "Espaço", wide: 3 },
      { special: "right", label: "▶" },
      { special: "backspace", label: "Apagar" },
      { special: "cancel", label: "Cancelar" },
      { special: "done", label: "Confirmar" },
    ],
  ];
}

export interface VkText {
  value: string;
  caret: number;
}

export function vkInsert(t: VkText, s: string, maxLength?: number): VkText {
  if (maxLength !== undefined && maxLength >= 0 && t.value.length + s.length > maxLength) return t;
  return { value: t.value.slice(0, t.caret) + s + t.value.slice(t.caret), caret: t.caret + s.length };
}

export function vkBackspace(t: VkText): VkText {
  if (t.caret <= 0) return t;
  return { value: t.value.slice(0, t.caret - 1) + t.value.slice(t.caret), caret: t.caret - 1 };
}

export const vkMove = (t: VkText, d: -1 | 1): VkText => ({ ...t, caret: Math.max(0, Math.min(t.value.length, t.caret + d)) });
