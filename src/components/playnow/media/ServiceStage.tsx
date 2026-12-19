// Full-screen stage for in-app services: covers the whole Play Now window (no margins, no card),
// with an exit bar that auto-hides and a real browser full-screen toggle.
import { ArrowLeft, Maximize, Minimize } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  logo?: string;
  onExit: () => void;
  /** Extra controls on the bar (search field, etc). */
  bar?: ReactNode;
  /** Keep the bar always visible (pages with their own navigation, like YouTube). */
  pinned?: boolean;
  /** The small way-out button shown while the bar is hidden carries the same "Voltar ao Play Now" label. */
  labeledHandle?: boolean;
  children: ReactNode;
  className?: string;
}

export function ServiceStage({ title, logo, onExit, bar, pinned, labeledHandle, children, className }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [full, setFull] = useState(false);
  const timer = useRef<number | null>(null);

  const wake = useCallback(() => {
    setVisible(true);
    if (timer.current) window.clearTimeout(timer.current);
    if (!pinned) timer.current = window.setTimeout(() => setVisible(false), 3500);
  }, [pinned]);

  useEffect(() => {
    wake();
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    document.documentElement.dataset["stage"] = "on";
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      delete document.documentElement.dataset["stage"];
      if (timer.current) window.clearTimeout(timer.current);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [wake]);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div ref={root} className={cn("pn-stage", className)} onPointerMove={wake} onFocusCapture={wake} role="region" aria-label={title}>
      <div className={cn("pn-stage-bar", visible || pinned ? "opacity-100" : "pointer-events-none opacity-0")}>
        <Button variant="console" size="sm" className="h-10 gap-2 px-4" onClick={onExit} data-autofocus>
          <ArrowLeft /> Voltar ao Play Now
        </Button>
        {logo ? <img src={logo} alt={title} className="h-6 max-w-28 object-contain" draggable={false} /> : <span className="font-semibold">{title}</span>}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">{bar}</div>
        <Button variant="consoleGhost" size="sm" className="h-10 gap-2 px-3" onClick={toggleFull} aria-label={full ? "Sair da tela cheia" : "Tela cheia"}>
          {full ? <Minimize /> : <Maximize />}
        </Button>
      </div>
      {/* Hot zone at the top edge brings the bar back; a small handle always offers the way out. */}
      {!pinned && <div className="absolute inset-x-0 top-0 z-[2] h-6" onPointerEnter={wake} aria-hidden />}
      {!pinned && (
        <button
          type="button"
          className={cn("pn-stage-handle", labeledHandle && "pn-stage-handle-labeled", visible && "pointer-events-none opacity-0")}
          onClick={onExit}
          // Keep the handle in place until the click lands: focusing it would wake the bar
          // and hide the handle between mousedown and mouseup.
          onPointerMove={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.preventDefault()}
          tabIndex={visible ? -1 : 0}
          aria-hidden={visible}
          aria-label={labeledHandle ? "Voltar ao Play Now" : "Sair do serviço"}
        >
          <ArrowLeft className="size-4" />
          {labeledHandle && <span>Voltar ao Play Now</span>}
        </button>
      )}
      <div className={cn("relative h-full w-full", pinned && "pt-16")}>{children}</div>
    </div>
  );
}
