import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { keyboardIsBusy } from "./ConsoleContext";

export interface CarouselItem {
  id: string;
  label: string;
  /** Visual content of the square tile. */
  content: ReactNode;
}

// Tile geometry (rem) — small tiles + one enlarged selected tile, like a console home row.
const TILE = 4.75;
const SELECTED = 7.25;
const GAP = 0.875;

/**
 * Console home row. Mouse: click selects, click again opens. Keyboard: ←/→ select, Enter opens,
 * ↓ moves focus to the primary action (onFocusPrimary).
 */
export function GameCarousel({
  items,
  selectedId,
  onSelect,
  onOpen,
  onFocusPrimary,
}: {
  items: CarouselItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  onFocusPrimary?: () => void;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const wasSelected = useRef(false);
  const index = Math.max(0, items.findIndex((i) => i.id === selectedId));
  const shift = Math.max(0, index - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyboardIsBusy(e)) return;
      const active = document.activeElement as HTMLElement | null;
      const focusInRow = !!active?.dataset["carouselTile"];
      const focusFree = !active || active === document.body || focusInRow;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        if (!focusFree) return;
        const next = items[Math.max(0, Math.min(items.length - 1, index + (e.key === "ArrowRight" ? 1 : -1)))];
        if (!next) return;
        e.preventDefault();
        onSelect(next.id);
        if (focusInRow) refs.current.get(next.id)?.focus({ preventScroll: true });
      } else if (e.key === "ArrowDown" && focusFree) {
        e.preventDefault();
        onFocusPrimary?.();
      } else if (e.key === "ArrowUp" && !focusInRow && active?.closest("[data-carousel-primary]")) {
        e.preventDefault();
        refs.current.get(selectedId)?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (e.key === "Enter" && (!active || active === document.body)) {
        e.preventDefault();
        onOpen(selectedId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, index, selectedId, onSelect, onOpen, onFocusPrimary]);

  const selected = items[index];

  return (
    <div className="overflow-x-clip px-[4vw] py-3">
      <div
        className="relative flex items-start transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ gap: `${GAP}rem`, transform: `translateX(-${shift * (TILE + GAP)}rem)`, height: `${SELECTED + 2.5}rem` }}
        aria-label="Jogos e aplicativos"
      >
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          const size = isSelected ? SELECTED : TILE;
          const tile = (
            <button
              ref={(el) => {
                if (el) refs.current.set(item.id, el);
                else refs.current.delete(item.id);
              }}
              type="button"
              aria-current={isSelected ? "true" : undefined}
              aria-label={item.label}
              data-carousel-tile="true"
              data-selected={isSelected}
              className="pn-tile shrink-0"
              style={{ width: `${size}rem`, height: `${size}rem` }}
              onPointerDown={() => {
                wasSelected.current = isSelected;
              }}
              onFocus={() => onSelect(item.id)}
              onClick={(e) => {
                // detail === 0 → keyboard activation of the focused (already selected) tile.
                if (e.detail === 0 || wasSelected.current) onOpen(item.id);
                else onSelect(item.id);
                wasSelected.current = true;
              }}
            >
              {item.content}
            </button>
          );
          return (
            <div key={item.id} className="relative shrink-0">
              {tile}
              {isSelected && (
                <span
                  key={item.id}
                  className="pointer-events-none absolute left-full ml-4 animate-pn-fade whitespace-nowrap text-sm font-medium text-foreground pn-text-shadow"
                  style={{ top: `${TILE + 0.7}rem` }}
                >
                  {item.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {selected?.label}
      </p>
    </div>
  );
}
