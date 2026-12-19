// SELECT + START quick menu (inspired by the PS5 control centre, in Play Now's own style): a row of
// icons at the bottom centre of the screen, with "Jogados recentemente" above it. On console pages
// it offers system shortcuts; during a cloud game it shows the actions the play page registered
// (resume, leave…), reusing that page's own callbacks — the menu never touches the stream itself.
import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { Accessibility, ArrowLeft, Bell, Cloud, Gamepad2, House, LayoutGrid, MonitorCog, Power, Search, SlidersHorizontal, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { desktop } from "@/lib/desktop";
import { useFullscreenElement } from "@/lib/fullscreen";
import { openNotificationCenter } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import type { StreamStats } from "@/lib/xcloud/player";
import { mergeRecent, xboxHistory } from "@/services/xbox/history";
import { endActiveSession, hasActiveSession } from "@/services/xbox/stream";
import { STREAM_RESOLUTIONS, type StreamResolution } from "@/services/xbox/stream-quality";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";
import { isQuickMenuChord, QUICK_MENU_EVENT, toggleQuickMenu, useGameQuickMenu, type GameQuickMenu, type QuickAction } from "./quick-menu-store";

const MAX_RECENT = 12;

interface RecentGame {
  productId: string;
  title: string;
  image: string | null;
}

type View = "main" | "stream" | "quit";

interface Cell {
  id: string;
  label: string;
  run: () => void;
  keepOpen?: boolean;
}

export type QuickInput = "up" | "down" | "left" | "right" | "confirm" | "back";

export function QuickMenu() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const game = useGameQuickMenu();
  const fullEl = useFullscreenElement();
  const [open, setOpen] = useState(false);
  const allowed = pathname !== "/" && !pathname.startsWith("/conectar");
  const panel = useRef<((i: QuickInput) => void) | null>(null);

  const openRef = useRef(open);
  openRef.current = open;

  // SELECT + START (from the controller provider, or the in-game loop below) toggles the menu.
  useEffect(() => {
    const onToggle = () => {
      if (!allowed) return;
      setOpen((o) => !o);
    };
    window.addEventListener(QUICK_MENU_EVENT, onToggle);
    return () => window.removeEventListener(QUICK_MENU_EVENT, onToggle);
  }, [allowed]);

  // Close when the page changes (an action navigated) or the context disappears.
  useEffect(() => setOpen(false), [pathname]);

  // During a cloud game the controllers belong to the stream (the controller provider pauses menu
  // navigation), so the chord and the menu's own navigation are read here, without changing input.
  useEffect(() => {
    if (!game) return;
    const prev = new Map<number, boolean[]>();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!document.documentElement.dataset["padCapture"]) return;
      for (const pad of navigator.getGamepads?.() ?? []) {
        if (!pad || !pad.connected || pad.mapping !== "standard") continue;
        const now = pad.buttons.map((b) => b.pressed);
        const x = pad.axes[0] ?? 0;
        const y = pad.axes[1] ?? 0;
        now[12] = now[12] || y < -0.6;
        now[13] = now[13] || y > 0.6;
        now[14] = now[14] || x < -0.6;
        now[15] = now[15] || x > 0.6;
        const was = prev.get(pad.index);
        prev.set(pad.index, now);
        if (!was) continue;
        const down = (i: number) => !!now[i] && !was[i];
        if (isQuickMenuChord(now) && !isQuickMenuChord(was)) {
          toggleQuickMenu();
          continue;
        }
        if (!openRef.current) continue;
        const send = panel.current;
        if (!send) continue;
        if (down(12)) send("up");
        else if (down(13)) send("down");
        else if (down(14)) send("left");
        else if (down(15)) send("right");
        else if (down(0)) send("confirm");
        else if (down(1)) send("back");
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  if (!open || !allowed) return null;
  return createPortal(<QuickMenuPanel game={game} close={() => setOpen(false)} inputRef={panel} />, fullEl ?? document.body);
}

function useRecentGames(skip?: string): RecentGame[] {
  const { activeProfile } = usePlayNow();
  const cloud = useCloudCatalog();
  const recent = activeProfile?.recent;
  return useMemo(() => {
    const byId = new Map(cloud.items.map((g) => [g.productId, g]));
    return mergeRecent(xboxHistory(recent ?? []), cloud.recent, MAX_RECENT + 1)
      .filter((id) => id !== skip)
      .flatMap((id) => {
        const g = byId.get(id);
        if (!g) return [];
        const art = g.tile ?? g.poster;
        return [{ productId: id, title: g.title, image: art ? `${art}?w=160` : null }];
      })
      .slice(0, MAX_RECENT);
  }, [recent, cloud.items, cloud.recent, skip]);
}

function QuickMenuPanel({ game, close, inputRef }: { game: GameQuickMenu | null; close: () => void; inputRef: React.MutableRefObject<((i: QuickInput) => void) | null> }) {
  const { activeProfile } = usePlayNow();
  // Without a profile (should not happen on console pages) there is no history to read.
  return activeProfile ? <PanelWithRecents game={game} close={close} inputRef={inputRef} /> : <PanelBody game={game} close={close} inputRef={inputRef} recents={[]} />;
}

function PanelWithRecents(props: { game: GameQuickMenu | null; close: () => void; inputRef: React.MutableRefObject<((i: QuickInput) => void) | null> }) {
  const recents = useRecentGames(props.game?.productId);
  return <PanelBody {...props} recents={recents} />;
}

function PanelBody({
  game,
  close,
  inputRef,
  recents,
}: {
  game: GameQuickMenu | null;
  close: () => void;
  inputRef: React.MutableRefObject<((i: QuickInput) => void) | null>;
  recents: RecentGame[];
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const { signOut, activeProfile, updatePrefs } = usePlayNow();
  const [view, setView] = useState<View>("main");
  const [switching, setSwitching] = useState<string | null>(null);
  const restore = useRef<HTMLElement | null>(null);
  const resolution = (activeProfile?.prefs.streamResolution ?? "1080p") as StreamResolution;

  // Remember and restore focus.
  useEffect(() => {
    restore.current = document.activeElement as HTMLElement | null;
    return () => {
      const el = restore.current;
      if (el?.isConnected) el.focus({ preventScroll: true });
    };
  }, []);

  const launch = useCallback(
    async (productId: string) => {
      if (switching) return;
      // During a game: end the current session with its normal stop first, then start the new one.
      if (game || hasActiveSession()) {
        setSwitching(productId);
        if (game?.endGame) await game.endGame().catch(() => undefined);
        await endActiveSession().catch(() => undefined);
      }
      close();
      void navigate({ to: "/xbox/jogar/$productId", params: { productId } });
    },
    [game, close, navigate, switching],
  );

  const homeActions = useMemo<QuickAction[]>(
    () => [
      { id: "home", label: "Início", icon: House, run: () => void router.navigate({ to: "/jogos" }) },
      {
        id: "search",
        label: "Pesquisa",
        icon: Search,
        // The console layout owns the search overlay; Ctrl+K is its documented shortcut.
        run: () => window.setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })), 30),
      },
      { id: "library", label: "Biblioteca", icon: LayoutGrid, run: () => void router.navigate({ to: "/biblioteca" }) },
      { id: "pads", label: "Controles", icon: Gamepad2, run: () => void router.navigate({ to: "/configuracoes", search: { secao: "controles" } }) },
      { id: "quick", label: "Configurações rápidas", icon: SlidersHorizontal, run: () => void router.navigate({ to: "/configuracoes", search: { secao: "sistema" } }) },
      { id: "a11y", label: "Acessibilidade", icon: Accessibility, run: () => void router.navigate({ to: "/configuracoes", search: { secao: "acessibilidade" } }) },
      { id: "notifications", label: "Notificações", icon: Bell, run: () => window.setTimeout(openNotificationCenter, 30) },
      {
        id: "user",
        label: "Trocar usuário",
        icon: Users,
        run: () => {
          signOut();
          void router.navigate({ to: "/" });
        },
      },
      { id: "power", label: "Desligar Play Now", icon: Power, keepOpen: true, run: () => setView("quit") },
    ],
    [router, signOut],
  );

  const actions = useMemo<QuickAction[]>(() => {
    if (!game) return homeActions;
    const list = [...game.actions];
    const exitAt = list.findIndex((a) => a.id === "exit");
    const stream: QuickAction = { id: "stream", label: "Configurações de transmissão", icon: MonitorCog, keepOpen: true, run: () => setView("stream") };
    list.splice(exitAt >= 0 ? exitAt : list.length, 0, stream);
    return list;
  }, [game, homeActions]);

  // Rows of the current view: [recents?, actions] on the main view.
  const rows = useMemo<Cell[][]>(() => {
    if (view === "stream")
      return [
        STREAM_RESOLUTIONS.map((r) => ({ id: r.id, label: r.label, keepOpen: true, run: () => updatePrefs({ streamResolution: r.id }) })),
        [{ id: "back", label: "Voltar", keepOpen: true, run: () => setView("main") }],
      ];
    if (view === "quit") {
      const can = !!desktop();
      return [
        [
          ...(can
            ? [
                {
                  id: "quit-yes",
                  label: "Desligar",
                  keepOpen: true,
                  run: () =>
                    void (async () => {
                      await endActiveSession("O Play Now foi desligado.").catch(() => undefined);
                      await desktop()?.quit();
                    })(),
                },
              ]
            : []),
          { id: "quit-no", label: can ? "Cancelar" : "Voltar", keepOpen: true, run: () => setView("main") },
        ],
      ];
    }
    const main: Cell[] = actions.map((a) => ({ id: a.id, label: a.label, run: a.run, ...(a.keepOpen ? { keepOpen: true } : {}) }));
    const rec: Cell[] = recents.map((g) => ({ id: `recent:${g.productId}`, label: g.title, keepOpen: true, run: () => void launch(g.productId) }));
    return rec.length ? [rec, main] : [main];
  }, [view, actions, recents, launch, updatePrefs]);

  const mainRow = view === "main" && rows.length === 2 ? 1 : 0;
  const [pos, setPos] = useState<{ r: number; c: number }>({ r: mainRow, c: 0 });
  // Entering another view puts the cursor on its first row.
  useEffect(() => {
    if (view === "stream") setPos({ r: 0, c: Math.max(0, STREAM_RESOLUTIONS.findIndex((x) => x.id === resolution)) });
    else if (view === "quit") setPos({ r: 0, c: 0 });
    else setPos({ r: rows.length === 2 ? 1 : 0, c: 0 });
    // only on view change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const r = Math.min(pos.r, rows.length - 1);
  const c = Math.min(pos.c, (rows[r]?.length ?? 1) - 1);
  const focused = rows[r]?.[c];

  const run = useCallback(
    (cell: Cell | undefined) => {
      if (!cell) return;
      if (!cell.keepOpen) close();
      cell.run();
    },
    [close],
  );

  const back = useCallback(() => {
    if (view !== "main") setView("main");
    else close();
  }, [view, close]);

  const handle = useCallback(
    (i: QuickInput) => {
      if (i === "confirm") return run(focused);
      if (i === "back") return back();
      setPos(({ r: pr, c: pc }) => {
        const rr = Math.min(pr, rows.length - 1);
        if (i === "up" || i === "down") {
          const nr = Math.max(0, Math.min(rows.length - 1, rr + (i === "down" ? 1 : -1)));
          return { r: nr, c: Math.min(pc, (rows[nr]?.length ?? 1) - 1) };
        }
        const n = rows[rr]?.length ?? 1;
        const cc = Math.min(pc, n - 1);
        return { r: rr, c: (((cc + (i === "right" ? 1 : -1)) % n) + n) % n };
      });
    },
    [rows, focused, run, back],
  );
  inputRef.current = handle;
  useEffect(() => () => void (inputRef.current = null), [inputRef]);

  // Keyboard (and controller outside games, which arrives as keys).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, QuickInput> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "confirm", Escape: "back", Backspace: "back" };
      const i = map[e.key];
      if (!i) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      handle(i);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [handle]);

  const refs = useRef(new Map<string, HTMLButtonElement | null>());
  useEffect(() => {
    if (focused) refs.current.get(focused.id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [focused]);

  const isOn = (ri: number, ci: number) => ri === r && ci === c;
  const cellProps = (ri: number, ci: number, cell: Cell) => ({
    ref: (el: HTMLButtonElement | null) => void refs.current.set(cell.id, el),
    type: "button" as const,
    tabIndex: -1,
    "aria-label": cell.label,
    "aria-current": isOn(ri, ci) ? ("true" as const) : undefined,
    onMouseEnter: () => setPos({ r: ri, c: ci }),
    onClick: () => {
      setPos({ r: ri, c: ci });
      run(cell);
    },
  });

  return (
    <>
      <div className="pn-quick-scrim" onClick={close} aria-hidden />
      <div className="pn-quick" role="dialog" aria-label={game ? `Menu do jogo — ${game.title}` : "Menu rápido"}>
        {view === "main" && recents.length > 0 && (
          <section className="pn-quick-recents" aria-label="Jogados recentemente">
            <p className="pn-quick-heading">Jogados recentemente{game ? " · encerra o jogo atual e abre o escolhido" : ""}</p>
            <div className="pn-quick-recent-row">
              {recents.map((g, ci) => {
                const cell = rows[0]![ci]!;
                return (
                  <button key={g.productId} {...cellProps(0, ci, cell)} className={cn("pn-quick-recent", isOn(0, ci) && "pn-quick-recent-on")} title={g.title}>
                    <span className="pn-quick-recent-art">
                      {g.image ? <img src={g.image} alt="" loading="lazy" decoding="async" draggable={false} /> : <Cloud className="size-6" />}
                      {switching === g.productId && <span className="pn-quick-recent-busy">Trocando…</span>}
                    </span>
                    <span className="pn-quick-recent-name">{g.title}</span>
                    <span className="pn-quick-recent-platform">Xbox Cloud Gaming</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {view === "stream" && <StreamPanel game={game} resolution={resolution} />}
        {view === "quit" && (
          <div className="pn-quick-sheet" role="alertdialog" aria-label="Desligar Play Now">
            <p className="text-lg font-semibold">Desligar o Play Now?</p>
            <p className="text-sm text-muted-foreground">
              {!desktop()
                ? "Desligar só funciona no aplicativo do Play Now para Windows. Aqui, feche a aba do navegador."
                : hasActiveSession()
                  ? "Há um jogo em andamento: ele será encerrado antes de fechar. O computador continua ligado."
                  : "O aplicativo será fechado. O computador continua ligado."}
            </p>
          </div>
        )}

        <div className="pn-quick-label" aria-live="polite">
          {game && view === "main" && <span className="pn-quick-context">{game.title}</span>}
          <span>{focused?.label}</span>
        </div>

        {view === "main" ? (
          <div className="pn-quick-bar">
            {actions.map((a, ci) => {
              const ri = rows.length === 2 ? 1 : 0;
              const cell = rows[ri]![ci]!;
              return (
                <button key={a.id} {...cellProps(ri, ci, cell)} className={cn("pn-quick-item", isOn(ri, ci) && "pn-quick-item-on")} title={a.label}>
                  <a.icon className="size-5" strokeWidth={1.8} />
                </button>
              );
            })}
          </div>
        ) : (
          rows.map((row, ri) => (
            <div key={ri} className="pn-quick-bar pn-quick-bar-text">
              {row.map((cell, ci) => (
                <button
                  key={cell.id}
                  {...cellProps(ri, ci, cell)}
                  className={cn(
                    "pn-quick-chip",
                    isOn(ri, ci) && "pn-quick-chip-on",
                    view === "stream" && cell.id === resolution && "pn-quick-chip-active",
                    cell.id === "quit-yes" && "pn-quick-chip-danger",
                  )}
                >
                  {cell.id === "back" && <ArrowLeft className="size-4" />}
                  {cell.label}
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </>
  );
}

/** Only what Xbox Cloud Gaming really exposes: the stream profile requested when a game starts, and live WebRTC figures. */
function StreamPanel({ game, resolution }: { game: GameQuickMenu | null; resolution: StreamResolution }) {
  const [stats, setStats] = useState<StreamStats | null>(null);
  useEffect(() => {
    if (!game?.stats) return;
    let alive = true;
    const tick = () => void game.stats?.().then((s) => alive && setStats(s)).catch(() => undefined);
    tick();
    const id = window.setInterval(tick, 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [game]);
  const chosen = STREAM_RESOLUTIONS.find((r) => r.id === resolution);
  const fig = (v: number | null, unit: string) => (v === null ? "—" : `${v}${unit}`);
  return (
    <div className="pn-quick-sheet" aria-label="Configurações de transmissão do Xbox Cloud Gaming">
      <p className="pn-quick-heading">Configurações do Xbox Cloud Gaming</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
        <div><dt className="text-subtle">Resolução recebida</dt><dd className="font-semibold tabular-nums">{stats?.width && stats.height ? `${stats.width}×${stats.height}` : "—"}</dd></div>
        <div><dt className="text-subtle">Quadros</dt><dd className="font-semibold tabular-nums">{fig(stats?.fps ?? null, " fps")}</dd></div>
        <div><dt className="text-subtle">Latência</dt><dd className="font-semibold tabular-nums">{fig(stats?.rttMs ?? null, " ms")}</dd></div>
        <div><dt className="text-subtle">Vídeo</dt><dd className="font-semibold">{stats?.codec ?? "—"}{stats?.packetsLost ? ` · ${stats.packetsLost} perdidos` : ""}</dd></div>
      </dl>
      <p className="text-xs text-muted-foreground">
        Qualidade pedida ao Xbox: <strong className="text-foreground">{chosen?.label}</strong> — {chosen?.detail} A mudança vale a partir do próximo jogo iniciado; a
        transmissão atual não é reiniciada. Áudio e taxa de dados são decididos pelo Xbox e não podem ser ajustados por aplicativos.
      </p>
    </div>
  );
}
