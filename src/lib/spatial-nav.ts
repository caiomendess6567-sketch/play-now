// Spatial focus navigation for arrows (keyboard and controller D-pad). Runs after every other
// keydown handler and only acts when none of them handled the key, so carousels, menus and
// dialogs keep their own arrow behaviour.
import type { Direction } from "./gamepad/detect";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const KEY_DIR: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [role="menuitem"], [role="option"]';
const LAYERS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** Index of the best candidate in a direction from `from`, or -1. Pure (tested). */
export function pickInDirection(from: Box, candidates: Box[], dir: Direction): number {
  let best = -1;
  let bestScore = Infinity;
  const EPS = 6;
  candidates.forEach((c, i) => {
    let primary: number;
    let ortho: number;
    if (dir === "right" || dir === "left") {
      primary = dir === "right" ? c.left - from.right : from.left - c.right;
      ortho = Math.max(0, Math.max(from.top, c.top) - Math.min(from.bottom, c.bottom));
    } else {
      primary = dir === "down" ? c.top - from.bottom : from.top - c.bottom;
      ortho = Math.max(0, Math.max(from.left, c.left) - Math.min(from.right, c.right));
    }
    if (primary < -EPS) return;
    const fromCenter = dir === "left" || dir === "right" ? (from.top + from.bottom) / 2 : (from.left + from.right) / 2;
    const cCenter = dir === "left" || dir === "right" ? (c.top + c.bottom) / 2 : (c.left + c.right) / 2;
    const score = Math.max(0, primary) + ortho * 3 + Math.abs(cCenter - fromCenter) * 0.1;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

function visible(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"], [inert], [data-spatial-skip]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

function scope(): ParentNode {
  const layers = Array.from(document.querySelectorAll<HTMLElement>(LAYERS)).filter(visible);
  return layers.at(-1) ?? document.body;
}

export function focusableIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
}

function inViewport(r: DOMRect): boolean {
  return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}

export function focusElement(el: HTMLElement) {
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  const smooth = document.documentElement.dataset["motion"] !== "reduzida";
  el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: smooth ? "smooth" : "auto" });
}

/** Moves focus one step in a direction. Returns true when focus moved. */
export function moveFocus(dir: Direction): boolean {
  const root = scope();
  const all = focusableIn(root);
  const active = document.activeElement as HTMLElement | null;
  const current = active && active !== document.body && root.contains(active) ? active : null;
  if (!current) {
    const first = all.find((el) => el.hasAttribute("data-autofocus") && inViewport(el.getBoundingClientRect())) ??
      all.find((el) => inViewport(el.getBoundingClientRect()));
    if (!first) return false;
    focusElement(first);
    return true;
  }
  const others = all.filter((el) => el !== current && !current.contains(el) && !el.contains(current));
  const i = pickInDirection(current.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), dir);
  const next = others[i];
  if (!next) return false;
  focusElement(next);
  return true;
}

function isTextField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el) return false;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  const type = (el as HTMLInputElement).type;
  return !["checkbox", "radio", "button", "submit", "range", "file", "color"].includes(type);
}

function lateHandler(e: KeyboardEvent) {
  const dir = KEY_DIR[e.key];
  if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const active = document.activeElement;
  if (isTextField(active)) {
    // Text fields keep ←/→ for the caret unless it is already at the edge.
    if (dir === "left" && (active.selectionStart ?? 0) > 0) return;
    if (dir === "right" && (active.selectionEnd ?? 0) < active.value.length) return;
  }
  if (moveFocus(dir)) e.preventDefault();
}

/** Installs spatial navigation; returns the cleanup. */
export function installSpatialNavigation(): () => void {
  // Capture phase runs first and (re)appends the bubble handler so it is the LAST window listener.
  const capture = (e: KeyboardEvent) => {
    if (!KEY_DIR[e.key]) return;
    window.removeEventListener("keydown", lateHandler);
    window.addEventListener("keydown", lateHandler);
  };
  window.addEventListener("keydown", capture, true);
  return () => {
    window.removeEventListener("keydown", capture, true);
    window.removeEventListener("keydown", lateHandler);
  };
}
