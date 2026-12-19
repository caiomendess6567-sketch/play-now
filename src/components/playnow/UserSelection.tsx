import { Gamepad2, LogIn, Plus, Power, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";

import { Clock } from "@/components/playnow/console/Clock";
import { ButtonGlyph } from "@/components/playnow/controller/ButtonGlyph";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canAddProfile, MAX_PROFILES, welcomeMessage, type Profile } from "@/lib/profiles";
import { cn } from "@/lib/utils";
import { ProfileAvatar } from "./ProfileAvatar";

/** Time the PS5-style "zoom into the chosen user" exit plays before entering. */
const ENTER_DELAY_MS = 900;

/** Deterministic pseudo-random helper so server and client render the same field. */
const rnd = (i: number, n: number) => (Math.sin((i + 1) * n) * 43758.5453) % 1;
const r01 = (i: number, n: number) => Math.abs(rnd(i, n));

/** Golden bokeh lights scattered along a soft wave across the lower half (PS5 "Welcome back"). */
const BOKEH = Array.from({ length: 64 }, (_, i) => {
  const x = r01(i, 12.9898) * 100;
  const wave = Math.sin((x / 100) * Math.PI * 1.6 + 0.6) * 9;
  const spread = (r01(i, 4.1414) - 0.5) * 26;
  const big = r01(i, 7.77) > 0.82;
  return {
    left: `${x.toFixed(2)}%`,
    top: `${(58 + wave + spread).toFixed(2)}%`,
    size: big ? 8 + Math.round(r01(i, 3.3) * 10) : 2 + Math.round(r01(i, 78.233) * 4),
    blur: big ? 2 + r01(i, 5.5) * 3 : r01(i, 9.9) * 1.2,
    delay: `${-(r01(i, 37.719) * 20).toFixed(2)}s`,
    duration: `${(16 + r01(i, 4.581) * 18).toFixed(2)}s`,
    twinkle: `${(2.5 + r01(i, 2.71) * 4).toFixed(2)}s`,
    dx: `${Math.round((r01(i, 9.17) - 0.5) * 160)}px`,
    dy: `${Math.round((r01(i, 1.61) - 0.5) * 60)}px`,
  };
});

function SelectBackdrop() {
  return (
    <div className="pn-select-backdrop" aria-hidden>
      <div className="pn-select-beams">
        <span className="pn-beam pn-beam-a" />
        <span className="pn-beam pn-beam-b" />
        <span className="pn-beam pn-beam-c" />
      </div>
      <svg className="pn-select-ribbons" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="pn-haze" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset=".45" stopColor="currentColor" stopOpacity=".55" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="pn-haze" d="M-100 600 C 260 470, 560 720, 880 560 S 1380 380, 1560 520 L 1560 640 C 1300 560, 1100 720, 860 690 S 260 600, -100 720 Z" fill="url(#pn-haze)" />
        <path className="pn-ribbon pn-ribbon-a" d="M-100 620 C 260 480, 520 760, 860 600 S 1380 420, 1560 560" />
        <path className="pn-ribbon pn-ribbon-b" d="M-100 680 C 300 560, 600 820, 900 660 S 1360 500, 1560 640" />
        <path className="pn-ribbon pn-ribbon-c" d="M-100 560 C 220 420, 560 700, 820 540 S 1320 360, 1560 500" />
      </svg>
      <div className="pn-select-horizon" />
      <div className="pn-select-glow" />
      <div className="pn-select-depth">
      {BOKEH.map((p, i) => (
        <span
          key={i}
          className="pn-bokeh"
          style={
            {
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              filter: `blur(${p.blur.toFixed(2)}px)`,
              animationDelay: `${p.delay}, ${p.delay}`,
              animationDuration: `${p.duration}, ${p.twinkle}`,
              "--pn-dx": p.dx,
              "--pn-dy": p.dy,
            } as CSSProperties
          }
        />
      ))}
      </div>
      <div className="pn-select-floor" />
    </div>
  );
}

function restartPlayNow() {
  window.location.reload();
}

function exitPlayNow() {
  window.close();
  // Browsers only close windows they opened; fall back to a blank page so Play Now stops running.
  window.setTimeout(() => window.location.replace("about:blank"), 150);
}

export function UserSelection({
  profiles,
  lastProfile,
  onSelect,
  onAdd,
  onDelete,
  onRestart,
}: {
  profiles: Profile[];
  lastProfile: Profile | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onRestart?: () => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const { activeFamily } = useController();
  const family = activeFamily ?? "playstation";
  const canAdd = canAddProfile(profiles);
  // Slot order follows the PS5: "Add user" first, then the profiles.
  const offset = canAdd ? 1 : 0;
  const lastIndex = lastProfile ? profiles.findIndex((p) => p.id === lastProfile.id) : -1;
  const initial = profiles.length === 0 ? 0 : offset + Math.max(0, lastIndex);
  const [focused, setFocused] = useState(initial);
  const [chosen, setChosen] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const chosenRef = useRef(false);

  const slots = () => Array.from(rowRef.current?.querySelectorAll<HTMLButtonElement>("[data-user-slot]") ?? []);

  // Keyboard/controller: arrows move between circles, Enter activates (native button behaviour).
  useEffect(() => {
    slots()[initial]?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (chosenRef.current) return;
      if (document.querySelector('[role="menu"]')) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const list = slots();
      const i = list.indexOf(document.activeElement as HTMLButtonElement);
      const next = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? initial : i) + (e.key === "ArrowRight" ? 1 : -1)))];
      next?.focus();
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles.length]);

  const choose = (id: string) => {
    if (chosenRef.current) return;
    chosenRef.current = true;
    setChosen(id);
    window.setTimeout(() => onSelect(id), ENTER_DELAY_MS);
  };

  const openMenu = (id: string) => {
    if (chosenRef.current) return;
    setConfirmDelete(false);
    setMenuFor(id);
  };

  const closeMenu = (refocusId?: string) => {
    setMenuFor(null);
    setConfirmDelete(false);
    if (refocusId) {
      window.requestAnimationFrame(() =>
        rowRef.current?.querySelector<HTMLButtonElement>(`[data-user-slot="${refocusId}"]`)?.focus({ preventScroll: true }),
      );
    }
  };

  const leaving = chosen !== null;
  const returningName = lastProfile?.name?.trim() || null;

  // Subtle depth: background layers drift a few pixels with the pointer and with the focused slot.
  const rootRef = useRef<HTMLDivElement>(null);
  const slotCount = profiles.length + offset;
  useEffect(() => {
    const el = rootRef.current;
    if (!el || slotCount < 2) return;
    el.style.setProperty("--pn-fx", String((focused / (slotCount - 1)) * 2 - 1));
  }, [focused, slotCount]);
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty("--pn-px", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
    el.style.setProperty("--pn-py", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
  };

  return (
    <div
      ref={rootRef}
      className="pn-select relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6"
      data-leaving={leaving}
      onPointerMove={onPointerMove}
    >
      <SelectBackdrop />

      <div className="pn-select-top absolute right-[4vw] top-7">
        <Clock clock24={lastProfile?.prefs.clock24 ?? true} />
      </div>

      <div className="pn-select-heading relative mb-14 flex flex-col items-center gap-3 text-center">
        <h1 className="pn-welcome text-3xl font-light tracking-wide text-foreground sm:text-[2.6rem]" aria-label={welcomeMessage(lastProfile?.name)}>
          {returningName ? (
            <span aria-hidden>
              <span className="pn-welcome-lead">Bem-vindo de volta, </span>
              <span className="pn-welcome-name">
                {Array.from(returningName).map((ch, i) => (
                  <span key={i} style={{ animationDelay: `${620 + i * 55}ms` }}>
                    {ch === " " ? "\u00a0" : ch}
                  </span>
                ))}
              </span>
              <span className="pn-welcome-lead pn-welcome-tail">, ao Play Now</span>
            </span>
          ) : (
            <span aria-hidden className="pn-welcome-lead">{welcomeMessage(null)}</span>
          )}
        </h1>
        <span className="pn-welcome-line" aria-hidden />
        <p className="pn-welcome-sub text-lg font-light text-muted-foreground">
          {profiles.length > 0 ? "Quem está usando este controle?" : "Crie seu perfil para começar."}
        </p>
      </div>

      <div ref={rowRef} className="relative flex flex-wrap items-start justify-center gap-10 sm:gap-16">
        {canAdd && (
          <div className="pn-user-slot" data-focused={focused === 0} style={{ animationDelay: "250ms" }}>
            <span className="pn-user-pad" aria-hidden />
            <button
              type="button"
              data-user-slot="add"
              onClick={() => !leaving && onAdd()}
              onFocus={() => setFocused(0)}
              onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })}
              data-focused={focused === 0}
              data-chosen={false}
              className="pn-user pn-user-add group flex w-40 flex-col items-center gap-5 outline-none"
            >
              <span className="pn-user-ring rounded-full">
                <span className="pn-add-circle flex size-36 items-center justify-center rounded-full">
                  <Plus className="size-12 stroke-[1.6]" />
                  <span className="pn-add-spark" />
                </span>
              </span>
              <span className="pn-user-name text-lg">Adicionar usuário</span>
            </button>
          </div>
        )}

        {profiles.map((p, i) => {
          const slot = offset + i;
          const isFocused = focused === slot;
          return (
            <div
              key={p.id}
              className="pn-user-slot"
              data-focused={isFocused}
              data-chosen={chosen === p.id}
              style={{ animationDelay: `${330 + i * 110}ms` }}
            >
              <span className="pn-user-pad" aria-hidden>
                <Gamepad2 className="size-5" strokeWidth={1.8} />
                <span className="pn-user-pad-num">1</span>
              </span>
              <button
                type="button"
                data-user-slot={p.id}
                onClick={() => choose(p.id)}
                onFocus={() => setFocused(slot)}
                onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openMenu(p.id);
                }}
                data-focused={isFocused}
                data-chosen={chosen === p.id}
                className="pn-user group flex w-40 flex-col items-center gap-5 outline-none"
              >
                <span className="pn-user-ring rounded-full">
                  <ProfileAvatar avatar={p.avatar} name={p.name} className="size-36" />
                </span>
                <span className="pn-user-name text-lg">{p.name}</span>
              </button>

              <DropdownMenu open={menuFor === p.id} onOpenChange={(open) => (open ? openMenu(p.id) : closeMenu(p.id))}>
                <DropdownMenuTrigger asChild>
                  <button type="button" tabIndex={-1} className="pn-user-options" aria-label={`Opções de ${p.name}`}>
                    <ButtonGlyph family={family} action="options" className="size-5" />
                    Opções
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" sideOffset={10} className="pn-glass-strong w-60 rounded-xl p-2 text-foreground">
                  <div className="flex items-center gap-3 px-2 py-2.5">
                    <ProfileAvatar avatar={p.avatar} name={p.name} className="size-10" />
                    <p className="truncate font-semibold">{p.name}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-3 py-2.5" onSelect={() => choose(p.id)}>
                    <LogIn className="size-4" /> Entrar
                  </DropdownMenuItem>
                  {confirmDelete ? (
                    <DropdownMenuItem
                      className="gap-3 py-2.5 text-destructive focus:text-destructive"
                      onSelect={() => {
                        closeMenu();
                        onDelete(p.id);
                      }}
                    >
                      <Trash2 className="size-4" /> Confirmar remoção
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-3 py-2.5"
                      onSelect={(e) => {
                        e.preventDefault();
                        setConfirmDelete(true);
                      }}
                    >
                      <Trash2 className="size-4" /> Remover usuário
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        })}
      </div>

      <div className="pn-select-power absolute bottom-8 left-1/2 -translate-x-1/2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="pn-power-button" aria-label="Energia">
              <Power className="size-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="center" sideOffset={12} className="pn-glass-strong w-60 rounded-xl p-2 text-foreground">
            <DropdownMenuItem className="gap-3 py-2.5" onSelect={() => (onRestart ? onRestart() : restartPlayNow())}>
              <RotateCcw className="size-4" /> Reiniciar o Play Now
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-3 py-2.5" onSelect={exitPlayNow}>
              <X className="size-4" /> Sair do Play Now
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="pn-select-footer absolute bottom-9 left-[4vw] text-xs text-subtle">
        {profiles.length > 0 && `${profiles.length} de ${MAX_PROFILES} usuários`}
      </div>

      <div className="pn-select-footer absolute bottom-9 right-[4vw] flex items-center gap-2 text-sm text-foreground">
        <ButtonGlyph family={family} action="confirm" />
        Selecionar
      </div>

      <div className="pn-select-curtain pointer-events-none absolute inset-0" aria-hidden />
    </div>
  );
}
