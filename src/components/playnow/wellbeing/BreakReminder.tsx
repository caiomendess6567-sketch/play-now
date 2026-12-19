// Break reminder (Configurações → Sistema → Bem-estar). Counts time since the console opened and,
// at each interval, asks to continue, be reminded later or stop. With "encerrar automaticamente"
// it shows a visible countdown that can always be cancelled — a game is never ended silently.
import { useNavigate } from "@tanstack/react-router";
import { Coffee } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { AUTO_CLOSE_SECONDS, clampBreakMinutes, formatMinutes, SNOOZE_MINUTES } from "@/lib/break-reminder";
import { desktop } from "@/lib/desktop";
import { useFullscreenElement } from "@/lib/fullscreen";
import { useCapturedPad } from "@/lib/gamepad/captured-pad";
import { notify } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { endActiveSession, hasActiveSession } from "@/services/xbox/stream";

export function BreakReminder() {
  const { activeProfile } = usePlayNow();
  const navigate = useNavigate();
  const minutes = clampBreakMinutes(activeProfile?.prefs.breakReminder ?? 0);
  const autoClose = !!activeProfile?.prefs.breakAutoClose;
  const started = useRef(Date.now());
  const dueAt = useRef(0);
  const [open, setOpen] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const fullEl = useFullscreenElement();

  // (Re)arm when the interval changes.
  useEffect(() => {
    dueAt.current = minutes ? Date.now() + minutes * 60_000 : 0;
    if (!minutes) {
      setOpen(false);
      setCountdown(null);
    }
  }, [minutes]);

  useEffect(() => {
    if (!minutes) return;
    const id = window.setInterval(() => {
      if (open || !dueAt.current || Date.now() < dueAt.current) return;
      const total = Math.round((Date.now() - started.current) / 60_000);
      notify({ kind: "system", title: "Hora de uma pausa", detail: `Você está no Play Now há ${formatMinutes(total)}.`, banner: false });
      setFocus(0);
      setOpen(true);
      setCountdown(autoClose ? AUTO_CLOSE_SECONDS : null);
    }, 5000);
    return () => window.clearInterval(id);
  }, [minutes, autoClose, open]);

  const resume = useCallback((delayMin: number) => {
    dueAt.current = Date.now() + delayMin * 60_000;
    setCountdown(null);
    setOpen(false);
  }, []);

  const stop = useCallback(async () => {
    setCountdown(null);
    setOpen(false);
    const inGame = hasActiveSession();
    if (inGame) await endActiveSession("Encerrado pelo lembrete de pausa.").catch(() => undefined);
    const d = desktop();
    if (d) await d.quit();
    else {
      if (inGame) notify({ kind: "game", title: "Jogo encerrado", detail: "Pelo lembrete de pausa." });
      dueAt.current = minutes ? Date.now() + minutes * 60_000 : 0;
      void navigate({ to: "/jogos" });
    }
  }, [minutes, navigate]);

  // Countdown of the automatic close.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      void stop();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, stop]);

  const canStop = !!desktop() || hasActiveSession();
  const stopLabel = desktop() ? "Encerrar o Play Now" : "Encerrar o jogo";
  const buttons: { label: string; run: () => void; tone?: "danger" }[] =
    countdown !== null
      ? [
          { label: "Cancelar encerramento", run: () => resume(minutes || SNOOZE_MINUTES) },
          { label: "Encerrar agora", run: () => void stop(), tone: "danger" },
        ]
      : [
          { label: "Continuar", run: () => resume(minutes) },
          { label: `Lembrar em ${SNOOZE_MINUTES} min`, run: () => resume(SNOOZE_MINUTES) },
          ...(canStop ? [{ label: stopLabel, run: () => void stop(), tone: "danger" as const }] : []),
        ];

  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (open) refs.current[Math.min(focus, buttons.length - 1)]?.focus({ preventScroll: true });
  }, [open, focus, buttons.length]);

  // Controller during a game (the stream owns the pads, so the provider sends no keys).
  useCapturedPad(open, (b) => {
    if (b === "left" || b === "up") setFocus((f) => Math.max(0, f - 1));
    else if (b === "right" || b === "down") setFocus((f) => Math.min(buttons.length - 1, f + 1));
    else if (b === "a") buttons[Math.min(focus, buttons.length - 1)]?.run();
    else if (b === "b") buttons[0]?.run();
  });

  if (!open) return null;
  const total = Math.round((Date.now() - started.current) / 60_000);
  return createPortal(
    <div className="pn-break-scrim">
      <div className="pn-break" role="alertdialog" aria-modal="true" aria-labelledby="pn-break-title" onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          e.stopPropagation();
          setFocus((f) => Math.max(0, Math.min(buttons.length - 1, f + (e.key === "ArrowRight" ? 1 : -1))));
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          buttons[0]?.run();
        }
      }}>
        <Coffee className="size-8 text-selected" />
        <h2 id="pn-break-title" className="text-2xl font-light">Hora de uma pausa</h2>
        <p className="text-sm text-muted-foreground">
          Você está no Play Now há {formatMinutes(total)}. Descanse os olhos e alongue-se um pouco.
        </p>
        {countdown !== null && (
          <p className="text-sm font-semibold text-warning" aria-live="assertive">
            {hasActiveSession() ? "O jogo e o Play Now" : desktop() ? "O Play Now" : "O jogo"} {desktop() || hasActiveSession() ? "serão encerrados" : "será encerrado"} em {countdown} s.
          </p>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {buttons.map((b, i) => (
            <button
              key={b.label}
              ref={(el) => void (refs.current[i] = el)}
              type="button"
              onClick={b.run}
              onFocus={() => setFocus(i)}
              className={cn("pn-quick-chip", i === focus && "pn-quick-chip-on", b.tone === "danger" && "pn-quick-chip-danger")}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>,
    fullEl ?? document.body,
  );
}
