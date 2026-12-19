// One Xbox Cloud Gaming session inside Play Now:
// play (or reuse) → queue → authorise (transfer token) → configuration → SDP/ICE → WebRTC → first frame.
// Flow follows XStreaming's src/xCloud/index.ts (github.com/Geocld/XStreaming, AGPL-3.0).
//
// The session lives OUTSIDE React (module-level controller). Pages subscribe to it; re-renders,
// React StrictMode double effects and token refreshes never cancel or duplicate a console
// request. Only an explicit exit/retry (or leaving the page) stops it.
import { diagnoseVideo, type NoPictureReason, type RemoteCandidate } from "@/lib/xcloud/ice";
import { XcloudPlayer, type ConnectionState, type StreamStats } from "@/lib/xcloud/player";
import { xcloudApi, xcloudConnect } from "./xbox.functions";
import type { XcloudOp } from "./xbox-api";
import { isActiveSessionFor, nextWaitStep, SESSION_LIMITS, type WaitDecision } from "./stream-rules";
import { playRequestExtras } from "./stream-quality";

export type StreamStatus =
  | { phase: "preparing"; detail: "request" | "reuse" | "queue" | "provisioning"; position?: number | undefined; waitSeconds?: number | undefined }
  | { phase: "connecting"; detail: "authorize" | "negotiate" }
  | { phase: "streaming" }
  | { phase: "playing"; muted: boolean }
  | { phase: "reconnecting" }
  | { phase: "ended"; reason: string }
  | { phase: "error"; message: string; signedOut?: boolean };

export interface StreamAuth {
  baseUri: string;
  gsToken: string;
  refreshToken: string;
}

export type AuthResult = ({ ok: true } & StreamAuth) | { ok: false; message: string; signedOut?: boolean };

type Body = Record<string, unknown> | null;
type Listener = (s: StreamStatus) => void;

/** Remembers the console of the last session so a reload reuses it instead of asking for a new one. */
const ACTIVE_KEY = "playnow.xcloud.active";
export interface ActiveSession {
  titleId: string;
  sessionPath: string;
  host: string;
  createdAt: number;
}

function loadActive(): ActiveSession | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(ACTIVE_KEY) ?? "null") as ActiveSession | null;
    return v && typeof v.sessionPath === "string" && typeof v.host === "string" ? v : null;
  } catch {
    return null;
  }
}
const saveActive = (s: ActiveSession) => sessionStorage.setItem(ACTIVE_KEY, JSON.stringify(s));
const clearActive = () => sessionStorage.removeItem(ACTIVE_KEY);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Abort extends Error {}

export class XcloudSession {
  private status: StreamStatus = { phase: "preparing", detail: "request" };
  private listeners = new Set<Listener>();
  private run = 0;
  private running = false;
  private host = "";
  private gsToken = "";
  private refreshToken = "";
  private sessionPath = "";
  private keepalive: number | null = null;
  private watchdog: number | null = null;
  private player: XcloudPlayer | null = null;
  private video: HTMLVideoElement | null = null;
  private onPlaying: (() => void) | null = null;
  /** Console requests made by this controller (one per start/retry; never per render). */
  playRequests = 0;
  reused = false;

  constructor(
    readonly titleId: string,
    private getAuth: (force: boolean) => Promise<AuthResult>,
    private players: 1 | 2,
  ) {}

  get current(): StreamStatus {
    return this.status;
  }
  get finished(): boolean {
    return this.status.phase === "ended";
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  setAuthSource(fn: (force: boolean) => Promise<AuthResult>) {
    this.getAuth = fn;
  }

  setOnPlaying(fn: (() => void) | null) {
    this.onPlaying = fn;
  }

  attach(video: HTMLVideoElement) {
    this.video = video;
    this.player?.attach(video);
  }

  setPlayers(n: 1 | 2) {
    this.players = n;
    this.player?.setPlayers(n);
  }

  unmute() {
    this.player?.unmute();
    if (this.status.phase === "playing") this.set({ phase: "playing", muted: false });
  }

  stats(): Promise<StreamStats | null> {
    return this.player?.stats() ?? Promise.resolve(null);
  }

  /** Starts once. Calling it again while a session is running does nothing. */
  start() {
    if (this.running || this.finished) return;
    this.running = true;
    const run = ++this.run;
    void this.flow(run).catch((e: unknown) => {
      if (e instanceof Abort || run !== this.run) return;
      this.fail(e instanceof Error ? e.message : "Erro inesperado ao iniciar o jogo.");
    });
  }

  /** Releases the current console and asks for a fresh one (user pressed "Tentar novamente"). */
  async retry() {
    this.run++;
    await this.teardown(true);
    this.running = false;
    this.reused = false;
    this.set({ phase: "preparing", detail: "request" });
    this.start();
  }

  /** Ends the session for good and frees the console on Microsoft's side. */
  async stop(reason = "Sessão encerrada.") {
    if (this.finished) return;
    this.run++;
    this.set({ phase: "ended", reason });
    await this.teardown(true);
    this.listeners.clear();
  }

  /* ---------- internals ---------- */

  private set(s: StreamStatus) {
    this.status = s;
    for (const l of this.listeners) l(s);
  }

  private fail(message: string, signedOut?: boolean) {
    this.run++;
    this.running = false;
    this.set({ phase: "error", message, ...(signedOut ? { signedOut } : {}) });
    // Free the console: a failed session must not block the next attempt.
    void this.teardown(true);
  }

  private guard(run: number) {
    if (run !== this.run) throw new Abort();
  }

  private async teardown(releaseConsole: boolean) {
    if (this.keepalive) window.clearInterval(this.keepalive);
    if (this.watchdog) window.clearTimeout(this.watchdog);
    this.keepalive = null;
    this.watchdog = null;
    this.player?.close();
    this.player = null;
    const path = this.sessionPath;
    this.sessionPath = "";
    if (releaseConsole && path && this.host && this.gsToken) {
      clearActive();
      await xcloudApi({ data: { baseUri: this.host, gsToken: this.gsToken, call: { op: "stop", sessionPath: path } } }).catch(() => undefined);
    }
  }

  private async auth(force: boolean, run: number) {
    const a = await this.getAuth(force);
    this.guard(run);
    if (!a.ok) {
      this.fail(a.message, a.signedOut);
      throw new Abort();
    }
    this.gsToken = a.gsToken;
    this.refreshToken = a.refreshToken;
    return a;
  }

  /** One whitelisted xCloud call; a 401 refreshes the streaming token once and retries. */
  private async call(c: XcloudOp, run: number, retried = false): Promise<{ status: number; body: Body }> {
    const r = await xcloudApi({ data: { baseUri: this.host, gsToken: this.gsToken, call: c as never } });
    this.guard(run);
    if (!r.ok) throw new Error(r.message);
    if (r.data.status === 401 && !retried) {
      await this.auth(true, run);
      return this.call(c, run, true);
    }
    return r.data as { status: number; body: Body };
  }

  private async flow(run: number) {
    const a = await this.auth(false, run);
    this.host = a.baseUri;

    // 1. Reuse the console already prepared for this game (reload, StrictMode, back/forward),
    //    or release a console left over from another game before asking for a new one.
    const saved = loadActive();
    if (saved && isActiveSessionFor(saved, this.titleId, Date.now())) {
      this.set({ phase: "preparing", detail: "reuse" });
      this.host = saved.host;
      this.sessionPath = saved.sessionPath;
      const st = await this.call({ op: "state", sessionPath: saved.sessionPath }, run).catch(() => null);
      const state = String((st?.body as { state?: string } | null)?.state ?? "");
      if (st && st.status === 200 && ["WaitingForResources", "Provisioning", "ReadyToConnect", "Provisioned"].includes(state)) {
        this.reused = true;
      } else {
        clearActive();
        this.sessionPath = "";
        this.host = a.baseUri;
      }
    } else if (saved) {
      clearActive();
      await xcloudApi({ data: { baseUri: saved.host, gsToken: this.gsToken, call: { op: "stop", sessionPath: saved.sessionPath } } }).catch(() => undefined);
      this.guard(run);
    }

    // 2. Ask for a console — exactly once per start.
    if (!this.reused) {
      this.set({ phase: "preparing", detail: "request" });
      this.playRequests++;
      const play = await this.call({ op: "play", titleId: this.titleId, locale: "pt-BR", ...playRequestExtras() }, run);
      if (play.status !== 200 && play.status !== 202) {
        const b = (play.body ?? {}) as { message?: string; code?: string; errorCode?: string };
        const detail = [b.code ?? b.errorCode, b.message].filter(Boolean).join(" — ");
        return this.fail(
          play.status === 403
            ? "Este jogo não está liberado na nuvem para a sua conta (assinatura ou região)."
            : play.status === 429
              ? "O Xbox recusou por excesso de pedidos. Aguarde um minuto e tente de novo."
              : `O Xbox recusou iniciar o jogo (${play.status})${detail ? `: ${detail}` : "."}`,
        );
      }
      const path = String((play.body as { sessionPath?: string } | null)?.sessionPath ?? "").replace(/^\/+/, "");
      if (!/^v5\/sessions\/cloud\/[A-Za-z0-9-]+$/.test(path)) return this.fail("O Xbox não devolveu uma sessão válida.");
      this.sessionPath = path;
      saveActive({ titleId: this.titleId, sessionPath: path, host: this.host, createdAt: Date.now() });
    }

    // 3. Queue / provisioning / authorisation, with deadlines so it can never spin forever.
    const started = Date.now();
    let lastState = "";
    let stateSince = started;
    let connectTries = 0;
    let lastConnect = 0;
    for (;;) {
      this.guard(run);
      const st = await this.call({ op: "state", sessionPath: this.sessionPath }, run);
      if (st.status === 404 || st.status === 410) {
        clearActive();
        return this.fail("O console desta sessão não existe mais no Xbox. Tente de novo para pedir outro.");
      }
      if (st.status >= 400) return this.fail(`O Xbox respondeu com erro ao consultar a sessão (${st.status}).`);
      const s = (st.body ?? {}) as {
        state?: string;
        transferUri?: string;
        errorDetails?: { message?: string; code?: string };
        estimatedTotalWaitTimeInSeconds?: number;
        estimatedAllocationTimeInSeconds?: number;
        waitingDetails?: { estimatedWaitInSeconds?: number; position?: number; positionInQueue?: number };
        position?: number;
        queuePosition?: number;
      };
      if (s.transferUri && /^https:\/\//.test(s.transferUri)) {
        this.host = s.transferUri.replace(/\/+$/, "");
        saveActive({ titleId: this.titleId, sessionPath: this.sessionPath, host: this.host, createdAt: Date.now() });
      }
      const state = s.state ?? "";
      const now = Date.now();
      if (state !== lastState) {
        lastState = state;
        stateSince = now;
      }
      const decision: WaitDecision = nextWaitStep({ state, now, startedAt: started, stateSince, connectTries, lastConnect });
      if (decision.kind === "ready") break;
      if (decision.kind === "fail") {
        if (state === "Failed") clearActive();
        const msg =
          decision.reason === "failed"
            ? s.errorDetails?.message
              ? `A sessão falhou no Xbox: ${s.errorDetails.message}${s.errorDetails.code ? ` (${s.errorDetails.code})` : ""}`
              : "A sessão de jogo falhou no Xbox."
            : decision.reason === "authorize"
              ? "O Xbox não aceitou a autorização da sua conta para esta sessão. Saia e entre de novo com a Microsoft."
              : decision.reason === "provisioning-timeout"
                ? "O console demorou demais para ficar pronto."
                : decision.reason === "queue-timeout"
                  ? "A fila do Xbox Cloud Gaming passou do tempo limite."
                  : `O Xbox ficou em um estado inesperado (“${state || "vazio"}”).`;
        return this.fail(msg);
      }
      if (decision.kind === "connect") {
        this.set({ phase: "connecting", detail: "authorize" });
        connectTries++;
        lastConnect = now;
        const c = await xcloudConnect({ data: { baseUri: this.host, gsToken: this.gsToken, sessionPath: this.sessionPath, refreshToken: this.refreshToken } });
        this.guard(run);
        if (!c.ok) return this.fail(c.message);
        if (c.data.status === 401 || c.data.status === 403) await this.auth(true, run);
        else if (c.data.status >= 400) return this.fail(`O Xbox recusou a autorização da sessão (${c.data.status}).`);
      } else if (decision.kind === "wait" && this.status.phase !== "connecting") {
        if (state === "WaitingForResources") {
          this.set({
            phase: "preparing",
            detail: "queue",
            position: s.position ?? s.queuePosition ?? s.waitingDetails?.position ?? s.waitingDetails?.positionInQueue,
            waitSeconds: s.estimatedTotalWaitTimeInSeconds ?? s.waitingDetails?.estimatedWaitInSeconds ?? s.estimatedAllocationTimeInSeconds,
          });
        } else if (state === "Provisioning") {
          this.set({ phase: "preparing", detail: "provisioning" });
        }
      }
      await wait(1000);
    }

    // 4. Console ready: configuration + keepalive.
    this.set({ phase: "connecting", detail: "negotiate" });
    const conf = await this.call({ op: "configuration", sessionPath: this.sessionPath }, run);
    const pulse = Math.max(5, Number((conf.body as { keepAlivePulseInSeconds?: number } | null)?.keepAlivePulseInSeconds) || 20);
    const path = this.sessionPath;
    this.keepalive = window.setInterval(() => void this.call({ op: "keepalive", sessionPath: path }, run).catch(() => undefined), pulse * 1000);

    // 5. WebRTC: offer/answer + ICE.
    if (!this.video) return this.fail("O vídeo do Play Now não está pronto.");
    if (!XcloudPlayer.supportsH264())
      return this.fail("Este navegador não decodifica vídeo H.264 pela internet, o formato usado pelo Xbox Cloud Gaming. Use Chrome ou Edge atualizados.");
    this.everConnected = false;
    const player = new XcloudPlayer(this.video, this.players, {
      onState: (state: ConnectionState) => this.onConnection(state, run),
      onFirstFrame: () => {
        if (run !== this.run) return;
        if (this.watchdog) window.clearTimeout(this.watchdog);
        this.watchdog = null;
        this.set({ phase: "playing", muted: player.muted });
        this.onPlaying?.();
      },
      onMuted: () => run === this.run && this.status.phase === "playing" && this.set({ phase: "playing", muted: true }),
    });
    this.player = player;
    const offer = await player.createOffer();
    this.guard(run);
    const sdpPost = await this.call({ op: "sdp-post", sessionPath: this.sessionPath, sdp: offer }, run);
    if (sdpPost.status >= 400) return this.fail(`O Xbox recusou a negociação de vídeo (${sdpPost.status}).`);
    let answer: string | null = null;
    for (let i = 0; i < SESSION_LIMITS.exchangeTries && !answer; i++) {
      const r = await this.call({ op: "sdp-get", sessionPath: this.sessionPath }, run);
      const ex = (r.body as { exchangeResponse?: string } | null)?.exchangeResponse;
      if (ex) {
        const parsed = JSON.parse(ex) as { sdp?: string; status?: string };
        if (parsed.status && parsed.status !== "success") return this.fail(`O Xbox recusou o vídeo (${parsed.status}).`);
        answer = parsed.sdp ?? null;
      } else await wait(1000);
    }
    if (!answer) return this.fail("O Xbox não respondeu à negociação de vídeo.");
    await player.setAnswer(answer);
    this.guard(run);

    const local = await player.localCandidates();
    this.guard(run);
    if (local.length === 0)
      return this.fail("Este aparelho não conseguiu abrir nenhum caminho de rede para o vídeo (nenhum endereço encontrado). Verifique a internet, desative VPN/proxy e tente de novo.");
    await this.call({ op: "ice-post", sessionPath: this.sessionPath, candidates: local.slice(0, 64) }, run);
    let remote: RemoteCandidate[] | null = null;
    for (let i = 0; i < SESSION_LIMITS.exchangeTries && !remote; i++) {
      const r = await this.call({ op: "ice-get", sessionPath: this.sessionPath }, run);
      const ex = (r.body as { exchangeResponse?: string } | null)?.exchangeResponse;
      if (ex) remote = JSON.parse(ex) as RemoteCandidate[];
      else await wait(1000);
    }
    if (!remote) return this.fail("O Xbox não enviou os dados de conexão.");
    await player.addRemoteCandidates(remote);
    this.guard(run);
    console.info("[xcloud] candidatos remotos:", remote.map((c) => c.candidate).join(" || "));
    console.info("[xcloud] candidatos: locais", local.length, "· remotos aceitos", player.remoteCandidates.added, "· recusados", player.remoteCandidates.rejected);
    // "streaming" is only shown once WebRTC really reports "connected" (onConnection).

    // 6. The game only counts as started when real video frames arrive.
    this.watchdog = window.setTimeout(() => {
      if (run !== this.run || this.status.phase === "playing") return;
      void player.health().then((h) => {
        if (run !== this.run || this.status.phase === "playing") return;
        const reason = diagnoseVideo(h);
        console.warn("[xcloud] sem imagem:", reason, h);
        this.fail(NO_PICTURE[reason]);
      });
    }, SESSION_LIMITS.firstFrameMs);
  }

  /** True once WebRTC reached "connected" in this attempt (tells a drop apart from never connecting). */
  private everConnected = false;

  private onConnection(state: ConnectionState, run: number) {
    if (run !== this.run) return;
    if (state === "connected" && this.status.phase === "reconnecting") this.set({ phase: "playing", muted: this.player?.muted ?? false });
    else if (state === "connected" && this.status.phase !== "playing") this.set({ phase: "streaming" });
    if (state === "connected") this.everConnected = true;
    if (state === "failed")
      this.fail(
        this.everConnected
          ? "A conexão de vídeo com o Xbox caiu."
          : "O Xbox não respondeu à conexão de vídeo. A sua rede pode estar bloqueando o tráfego do jogo (UDP) — tente de novo ou use outra rede.",
      );
    if (state === "disconnected" && this.status.phase === "playing") {
      this.set({ phase: "reconnecting" });
      window.setTimeout(() => {
        if (run === this.run && this.status.phase === "reconnecting") this.fail("A conexão com o Xbox foi perdida.");
      }, SESSION_LIMITS.reconnectMs);
    }
  }
}

/** What the user reads when the first picture never arrives, per broken stage. */
const NO_PICTURE: Record<NoPictureReason, string> = {
  ice: "O Xbox não respondeu à conexão de vídeo: nenhum caminho UDP abriu entre esta rede e o servidor. Libere UDP (ou desative VPN/proxy) e tente de novo.",
  "no-packets": "A conexão com o Xbox abriu, mas nenhum pacote de vídeo chegou. Tente de novo; se repetir, troque de rede.",
  "no-decode": "O vídeo chegou, mas este navegador não conseguiu decodificá-lo. Use Chrome ou Edge atualizados com aceleração de vídeo ativada.",
  "not-rendered": "O vídeo foi decodificado, mas não apareceu na tela. Toque na tela e tente de novo.",
  ok: "O vídeo do jogo demorou demais para começar. Tente de novo.",
};

/* ---------- one session per tab ---------- */

let active: XcloudSession | null = null;
let releaseTimer: number | null = null;

/** The running session for this game, or a new one (stopping a session of another game first). */
export function acquireSession(titleId: string, getAuth: (force: boolean) => Promise<AuthResult>, players: 1 | 2): XcloudSession {
  if (releaseTimer) window.clearTimeout(releaseTimer);
  releaseTimer = null;
  if (active && active.titleId === titleId && !active.finished) {
    active.setAuthSource(getAuth);
    return active;
  }
  if (active && !active.finished) void active.stop();
  active = new XcloudSession(titleId, getAuth, players);
  return active;
}

/** Called when the play page unmounts. A remount right after (StrictMode, fast refresh) keeps it alive. */
export function releaseSession(s: XcloudSession) {
  if (releaseTimer) window.clearTimeout(releaseTimer);
  releaseTimer = window.setTimeout(() => {
    releaseTimer = null;
    if (active === s) {
      void s.stop("Você saiu do jogo.");
      active = null;
    }
  }, 1500);
}

/** True while a cloud game session is requesting, connecting or streaming. */
export function hasActiveSession(): boolean {
  return !!active && !active.finished;
}

/** Ends the running session with its normal stop (frees the console at Microsoft). Used before closing Play Now. */
export async function endActiveSession(reason = "Você saiu do jogo."): Promise<void> {
  if (active && !active.finished) await active.stop(reason);
}
