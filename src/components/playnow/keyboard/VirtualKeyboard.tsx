// On-screen keyboard for controllers. It never opens by itself: with a text field focused, press
// Y (or A on fields outside lists) to open it. DOM focus stays in the field — the keyboard uses a
// virtual cursor, so dialogs (search) keep working and the physical keyboard types as usual.
import { Keyboard } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useFullscreenElement } from "@/lib/fullscreen";
import { cn } from "@/lib/utils";
import { vkBackspace, vkInsert, vkLayout, vkMove, type VkKey, type VkText } from "@/lib/virtual-keyboard";

type Field = HTMLInputElement | HTMLTextAreaElement;

const TEXT_TYPES = ["text", "search", "email", "url", "tel", "password", ""];
function isTextField(el: EventTarget | null): el is Field {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  return el instanceof HTMLInputElement && TEXT_TYPES.includes(el.type) && !el.readOnly && !el.disabled;
}

/** Writes into React-controlled fields the way typing does (native setter + input event). */
function writeField(el: Field, t: VkText) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, t.value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  try {
    el.setSelectionRange(t.caret, t.caret);
  } catch {
    // email/number fields don't support selection ranges
  }
}

export function VirtualKeyboard() {
  const [field, setField] = useState<Field | null>(null);
  const [hint, setHint] = useState<DOMRect | null>(null);
  const [text, setText] = useState<VkText>({ value: "", caret: 0 });
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const [pos, setPos] = useState({ r: 1, c: 0 });
  const original = useRef("");
  const panel = useRef<HTMLDivElement>(null);
  const fullEl = useFullscreenElement();
  const rows = vkLayout(symbols);

  const openFor = useCallback((el: Field) => {
    original.current = el.value;
    setText({ value: el.value, caret: el.selectionStart ?? el.value.length });
    setPos({ r: 1, c: 0 });
    setField(el);
    setHint(null);
  }, []);

  const close = useCallback(
    (cancel: boolean) => {
      if (field && cancel) writeField(field, { value: original.current, caret: original.current.length });
      setField(null);
      field?.focus({ preventScroll: true });
    },
    [field],
  );

  const apply = useCallback(
    (t: VkText) => {
      if (!field) return;
      const max = field.maxLength >= 0 ? field.maxLength : undefined;
      if (max !== undefined && t.value.length > max) return;
      setText(t);
      writeField(field, t);
    },
    [field],
  );

  const press = useCallback(
    (k: VkKey | undefined) => {
      if (!k || !field) return;
      if ("char" in k) {
        const ch = shift ? k.char.toUpperCase() : k.char;
        apply(vkInsert(text, ch, field.maxLength >= 0 ? field.maxLength : undefined));
        return;
      }
      switch (k.special) {
        case "shift":
          return setShift((s) => !s);
        case "symbols":
          return setSymbols((s) => !s);
        case "space":
          return apply(vkInsert(text, " ", field.maxLength >= 0 ? field.maxLength : undefined));
        case "backspace":
          return apply(vkBackspace(text));
        case "left":
        case "right":
          return apply(vkMove(text, k.special === "left" ? -1 : 1));
        case "done":
          return close(false);
        case "cancel":
          return close(true);
      }
    },
    [field, shift, text, apply, close],
  );

  // Opening: Y ("/" sent by the controller provider) on a focused text field, or A on fields that
  // aren't a list's search box (there A picks the highlighted result). Trusted (physical) keys never open it.
  useEffect(() => {
    if (field) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isTrusted || !isTextField(e.target)) return;
      const inList = !!(e.target as HTMLElement).closest("[cmdk-root]");
      if (e.key === "/" || (e.key === "Enter" && !inList && !(e.target as Field).value)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        openFor(e.target as Field);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [field, openFor]);

  // Hint chip next to a focused text field while a controller is in use.
  useEffect(() => {
    const update = () => {
      const el = document.activeElement;
      setHint(!field && isTextField(el) && document.documentElement.dataset["input"] === "gamepad" ? el.getBoundingClientRect() : null);
    };
    const later = () => window.setTimeout(update, 0);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", later);
    const id = window.setInterval(update, 800);
    return () => {
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", later);
      window.clearInterval(id);
    };
  }, [field]);

  // While open: arrows move the virtual cursor; A (synthetic Enter) presses; B (Escape) cancels;
  // Y deletes; physical typing still works.
  useEffect(() => {
    if (!field) return;
    const onKey = (e: KeyboardEvent) => {
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      const move = (dr: number, dc: number) =>
        setPos(({ r, c }) => {
          const nr = Math.max(0, Math.min(rows.length - 1, r + dr));
          const len = rows[nr]!.length;
          const base = dr ? Math.round((c / Math.max(1, rows[r]!.length - 1)) * (len - 1)) : c + dc;
          return { r: nr, c: dr ? base : ((base % len) + len) % len };
        });
      if (e.key === "ArrowUp") return stop(), move(-1, 0);
      if (e.key === "ArrowDown") return stop(), move(1, 0);
      if (e.key === "ArrowLeft") return stop(), move(0, -1);
      if (e.key === "ArrowRight") return stop(), move(0, 1);
      if (e.key === "Escape") return stop(), close(true);
      if (e.key === "Enter") return stop(), e.isTrusted ? close(false) : press(rows[pos.r]?.[pos.c]);
      if (!e.isTrusted && e.key === "/") return stop(), apply(vkBackspace(text));
      if (e.isTrusted && e.key === "Backspace") return stop(), apply(vkBackspace(text));
      if (e.isTrusted && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return stop(), apply(vkInsert(text, e.key));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [field, rows, pos, press, close, apply, text]);

  // Mouse: keep focus in the field and don't let a surrounding dialog treat clicks as "outside".
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const stopDown = (e: Event) => e.stopPropagation();
    const keepFocus = (e: Event) => e.preventDefault();
    el.addEventListener("pointerdown", stopDown);
    el.addEventListener("mousedown", keepFocus);
    return () => {
      el.removeEventListener("pointerdown", stopDown);
      el.removeEventListener("mousedown", keepFocus);
    };
  }, [field]);

  const host = fullEl ?? (typeof document !== "undefined" ? document.body : null);
  if (!host) return null;
  if (!field) {
    if (!hint) return null;
    return createPortal(
      <span className="pn-vk-hint" style={{ top: Math.min(window.innerHeight - 40, hint.bottom + 6), left: Math.max(8, hint.right - 190) }}>
        <Keyboard className="size-3.5" /> Y · Teclado virtual
      </span>,
      host,
    );
  }

  const shown = text.value.slice(0, text.caret) + "│" + text.value.slice(text.caret);
  return createPortal(
    <div ref={panel} className="pn-vk" role="group" aria-label="Teclado virtual" data-spatial-skip>
      <div className="pn-vk-preview" aria-live="polite">
        {field.type === "password" ? "•".repeat(text.value.length) : shown || <span className="text-subtle">{field.placeholder || "Digite…"}</span>}
      </div>
      <div className="pn-vk-keys">
        {rows.map((row, r) => (
          <div key={r} className="pn-vk-row">
            {row.map((k, c) => {
              const label = "char" in k ? (shift ? k.char.toUpperCase() : k.char) : k.label;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  tabIndex={-1}
                  className={cn("pn-vk-key", pos.r === r && pos.c === c && "pn-vk-key-on", "special" in k && "pn-vk-key-special", "special" in k && k.special === "shift" && shift && "pn-vk-key-active", "special" in k && k.special === "done" && "pn-vk-key-done")}
                  style={"special" in k && k.wide ? { flexGrow: k.wide } : undefined}
                  onMouseEnter={() => setPos({ r, c })}
                  onClick={() => {
                    setPos({ r, c });
                    press(k);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="pn-vk-legend">A digitar · B cancelar · Y apagar · teclado físico também funciona</p>
    </div>,
    host,
  );
}
