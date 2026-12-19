import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Gamepad2, House, LoaderCircle, LogOut, Maximize, Play, RotateCcw, TriangleAlert, Users, Volume2, Wifi } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import { ServiceStage } from "@/components/playnow/media/ServiceStage";
import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { useRegisterGameQuickMenu, type QuickAction } from "@/components/playnow/quickmenu/quick-menu-store";
import { Button } from "@/components/ui/button";
import type { StreamStats } from "@/lib/xcloud/player";
import { confirmedLocalPlayers, findLocalGameByXcloudProduct } from "@/lib/local-multiplayer";
import { notify } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { xboxHistoryId } from "@/services/xbox/history";
import { xcloudDetailsQuery } from "@/services/queries";
import { pickRegion } from "@/services/xbox/account";
import { acquireSession, releaseSession, type AuthResult, type StreamStatus, type XcloudSession } from "@/services/xbox/stream";
import { setStreamResolution } from "@/services/xbox/stream-quality";
import { useXboxAccount } from "@/services/xbox/use-xbox";

export const Route = createFileRoute("/_console/xbox/jogar/$productId")({
  params: {
    parse: (p) => ({ productId: /^[A-Z0-9]{12}$/.test(p.productId) ? p.productId : "INVALID00000" }),
    stringify: (p) => p,
  },
  head: () => ({
    meta: [
      { title: "Jogando na nuvem — Play Now" },
      { name: "description", content: "Xbox Cloud Gaming em tela cheia dentro do Play Now." },
      { property: "og:title", content: "Jogando na nuvem — Play Now" },
      { property: "og:description", content: "Xbox Cloud Gaming em tela cheia dentro do Play Now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: XboxPlay,
});

const STEPS = [
  { id: "preparing", label: "Preparando sessão" },
  { id: "connecting", label: "Conectando ao jogo" },
  { id: "streaming", label: "Iniciando transmissão" },
  { id: "playing", label: "Jogo iniciado" },
] as const;

function stepIndex(s: StreamStatus): number {
  if (s.phase === "preparing") return 0;
  if (s.phase === "connecting") return 1;
  if (s.phase === "streaming") return 2;
  if (s.phase === "playing" || s.phase === "reconnecting") return 3;
  return -1;
}

function detailText(s: StreamStatus): string {
  if (s.phase === "preparing") {
    if (s.detail === "reuse") return "Reaproveitando o console que já estava pronto para este jogo…";
    if (s.detail === "queue") {
      const parts = [s.position ? `Posição ${s.position} na fila` : "Na fila do Xbox Cloud Gaming", s.waitSeconds ? `cerca de ${Math.max(1, Math.round(s.waitSeconds / 60))} min` : ""];
      return parts.filter(Boolean).join(" · ");
    }
    if (s.detail === "provisioning") return "O Xbox está ligando um console na nuvem para você…";
    return "Pedindo um console na nuvem…";
  }
  if (s.phase === "connecting") return s.detail === "authorize" ? "Autorizando sua conta Microsoft nesta sessão…" : "Combinando vídeo, áudio e controles…";
  if (s.phase === "streaming") return "Conectado. Aguardando a primeira imagem do jogo…";
  if (s.phase === "reconnecting") return "A conexão oscilou. Reconectando…";
  return "";
}

function XboxPlay() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const details = useQuery(xcloudDetailsQuery([productId]));
  const game = details.data?.ok ? details.data.data[0] : undefined;
  const xbox = useXboxAccount();
  const { markPlayed } = usePlayNow();
  const resolution = useActiveProfile().prefs.streamResolution;
  const { pads } = useController();
  const video = useRef<HTMLVideoElement>(null);
  const session = useRef<XcloudSession | null>(null);
  const [status, setStatus] = useState<StreamStatus>({ phase: "preparing", detail: "request" });
  const coopConfirmed = confirmedLocalPlayers(findLocalGameByXcloudProduct(productId), "xbox-cloud") >= 2;
  const [players, setPlayers] = useState<1 | 2>(1);
  const [stats, setStats] = useState<StreamStats | null>(null);
  useConsoleBackground(game?.hero ?? null, "dim");

  // Latest auth + history callbacks, read by the long-lived session without restarting it.
  const ensure = useRef(xbox.ensureStreaming);
  ensure.current = xbox.ensureStreaming;
  const played = useRef(() => markPlayed(xboxHistoryId(productId)));
  played.current = () => markPlayed(xboxHistoryId(productId));

  // Controllers belong to the game while the stream runs (no menu navigation underneath).
  useEffect(() => {
    document.documentElement.dataset["padCapture"] = "xcloud";
    return () => {
      delete document.documentElement.dataset["padCapture"];
    };
  }, []);

  const signedIn = !!xbox.account;
  const titleId = game?.titleId;
  useEffect(() => {
    if (!titleId || !xbox.loaded || !video.current) return;
    if (!signedIn) {
      setStatus({ phase: "error", message: "Entre com sua conta Microsoft para jogar.", signedOut: true });
      return;
    }
    const getAuth = async (force: boolean): Promise<AuthResult> => {
      const a = await ensure.current(force);
      if (!a.ok) return a;
      const baseUri = pickRegion(a.login);
      if (!baseUri) return { ok: false, message: "Nenhuma região do Xbox Cloud Gaming disponível para a sua conta." };
      return { ok: true, baseUri, gsToken: a.login.gsToken, refreshToken: a.refreshToken };
    };
    const initial: 1 | 2 = coopConfirmed && (navigator.getGamepads?.() ?? []).filter((p) => p?.connected).length >= 2 ? 2 : 1;
    // Stream profile asked of Xbox when a console is requested (default 1080p = unchanged request).
    setStreamResolution(resolution);
    const s = acquireSession(titleId, getAuth, initial);
    session.current = s;
    s.attach(video.current);
    s.setOnPlaying(() => played.current());
    const off = s.subscribe(setStatus);
    s.start();
    return () => {
      off();
      s.setOnPlaying(null);
      releaseSession(s);
    };
    // resolution is read only when a new session starts; changing it must not restart the stream
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titleId, xbox.loaded, signedIn, coopConfirmed]);

  // Real session events in the notification centre (display only; the session is untouched).
  const lastPhase = useRef<StreamStatus["phase"] | null>(null);
  const titleName = game?.title ?? "Xbox Cloud Gaming";
  useEffect(() => {
    const prev = lastPhase.current;
    lastPhase.current = status.phase;
    if (prev === status.phase) return;
    if (status.phase === "playing" && prev !== "reconnecting") notify({ kind: "game", title: "Jogo iniciado", detail: titleName });
    else if (status.phase === "error" && !status.signedOut) notify({ kind: "connection", title: "Falha de conexão", detail: status.message });
    else if (status.phase === "ended" && (prev === "playing" || prev === "reconnecting")) notify({ kind: "game", title: "Jogo encerrado", detail: titleName });
  }, [status, titleName]);

  // Live transmission figures while the game is on screen.
  const live = status.phase === "playing" || status.phase === "reconnecting";
  useEffect(() => {
    if (!live) return;
    const tick = () => void session.current?.stats().then(setStats);
    tick();
    const id = window.setInterval(tick, 2000);
    return () => window.clearInterval(id);
  }, [live]);

  const exit = useCallback(() => {
    void session.current?.stop("Você saiu do jogo.");
    void navigate({ to: "/xbox/$productId", params: { productId } });
  }, [navigate, productId]);

  const retry = () => void session.current?.retry();

  const togglePlayers = () => {
    const next: 1 | 2 = players === 2 ? 1 : 2;
    setPlayers(next);
    session.current?.setPlayers(next);
  };

  // SELECT + START in-game menu: only a layer over the existing callbacks (exit, players, full screen).
  // "Voltar ao Play Now" just leaves the page; the session module ends the stream on unmount as before.
  const quickMenu = useMemo(() => {
    const actions: QuickAction[] = [
      { id: "resume", label: "Retornar ao jogo", icon: Play, run: () => undefined },
      {
        id: "home",
        label: "Voltar ao Play Now",
        icon: House,
        run: () => {
          notify({ kind: "game", title: "Retorno ao Play Now", detail: game?.title ?? "Xbox Cloud Gaming", banner: false });
          void navigate({ to: "/jogos" });
        },
      },
      { id: "exit", label: "Sair do jogo", icon: LogOut, run: exit },
      {
        id: "full",
        label: "Tela cheia",
        icon: Maximize,
        keepOpen: true,
        run: () => {
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
          else void document.querySelector<HTMLElement>(".pn-stage")?.requestFullscreen?.().catch(() => undefined);
        },
      },
    ];
    if (coopConfirmed && (players === 2 || pads.length >= 2)) {
      actions.splice(3, 0, { id: "players", label: players === 2 ? "Voltar para 1 jogador" : "Adicionar Jogador 2", icon: Users, run: togglePlayers });
    }
    return {
      title: game?.title ?? "Xbox Cloud Gaming",
      actions,
      productId,
      stats: () => session.current?.stats() ?? Promise.resolve(null),
      // Same stop as "Sair do jogo", awaited so the next game never overlaps this one.
      endGame: async () => {
        await session.current?.stop("Você saiu do jogo.");
      },
    };
    // togglePlayers only depends on `players`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.title, exit, navigate, coopConfirmed, players, pads.length, productId]);
  useRegisterGameQuickMenu(quickMenu);

  const current = stepIndex(status);
  const bar = (
    <div className="flex items-center gap-3 text-sm">
      {game && <span className="hidden truncate text-muted-foreground md:inline">{game.title}</span>}
      {live && stats && (
        <span className="pn-stream-chip" title="Dados reais da transmissão (WebRTC)">
          <Wifi className="size-3.5" />
          {[stats.height ? `${stats.height}p` : null, stats.fps ? `${stats.fps} fps` : null, stats.rttMs !== null ? `${stats.rttMs} ms` : null].filter(Boolean).join(" · ") || "Conectado"}
        </span>
      )}
      <span className="flex items-center gap-1.5 text-subtle" title="Controles conectados">
        <Gamepad2 className="size-4" /> {pads.length}
      </span>
      {coopConfirmed && (
        <Button variant={players === 2 ? "selected" : "console"} size="sm" className="h-9 gap-2 px-3" onClick={togglePlayers} disabled={players === 1 && pads.length < 2}>
          <Users /> {players === 2 ? "2 jogadores" : "Adicionar Jogador 2"}
        </Button>
      )}
    </div>
  );

  return (
    <ServiceStage title="Xbox Cloud Gaming" onExit={exit} bar={bar} labeledHandle>
      <video ref={video} className="absolute inset-0 h-full w-full bg-bg-deep object-contain" autoPlay playsInline />
      {status.phase === "playing" && status.muted && (
        <Button variant="selected" className="absolute bottom-6 left-1/2 z-[2] -translate-x-1/2 gap-2" onClick={() => session.current?.unmute()}>
          <Volume2 /> Ativar som
        </Button>
      )}
      {status.phase !== "playing" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-bg-deep/85 p-8 text-center backdrop-blur-sm">
          {game?.titledHero || game?.hero ? <img src={`${game.titledHero ?? game.hero}?w=960`} alt="" className="w-[min(34rem,78vw)] rounded-md shadow-[var(--shadow-tile)]" /> : null}
          {status.phase === "error" || status.phase === "ended" ? (
            <div className="flex max-w-xl flex-col items-center gap-4">
              <p className={cn("flex items-start gap-2 text-lg", status.phase === "error" ? "text-warning" : "text-muted-foreground")}>
                {status.phase === "error" && <TriangleAlert className="mt-1 size-5 shrink-0" />}
                {status.phase === "error" ? status.message : status.reason}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                {status.phase === "error" && status.signedOut ? (
                  <Button variant="selected" onClick={() => void navigate({ to: "/xbox" })}>
                    Entrar com Microsoft
                  </Button>
                ) : (
                  <Button variant="selected" className="gap-2" onClick={retry} autoFocus>
                    <RotateCcw /> Tentar novamente
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              <ol className="pn-stream-steps" aria-label="Etapas para iniciar o jogo">
                {STEPS.map((st, i) => (
                  <li key={st.id} data-state={i < current ? "done" : i === current ? "active" : "todo"}>
                    <span className="pn-stream-dot">{i < current ? <Check className="size-3.5" /> : i === current ? <LoaderCircle className="size-3.5 animate-pn-spin" /> : i + 1}</span>
                    {st.label}
                  </li>
                ))}
              </ol>
              <p className="text-base text-muted-foreground" aria-live="polite">
                {detailText(status)}
              </p>
              <p className="text-xs text-subtle">
                {players === 2 ? "Jogador 1 e Jogador 2 com os dois primeiros controles." : "Um controle."} Para sair, use “Voltar ao Play Now” ou SELECT + START.
              </p>
            </>
          )}
        </div>
      )}
    </ServiceStage>
  );
}
