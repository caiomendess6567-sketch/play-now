// xCloud WebRTC player for the browser: peer connection, the four data channels (input, control,
// message, chat), video/audio rendering, controller input with local co-op and rumble.
// Adapted from XStreaming src/webrtc/* (github.com/Geocld/XStreaming, AGPL-3.0) — ported from
// react-native-webrtc to the standard browser WebRTC API.
import { PlayerSlots } from "./gamepad";
import { prepareRemoteCandidates, type RemoteCandidate, type VideoHealth } from "./ice";
import { clientMetadataPacket, inputPacket, parseServerInput, type FrameMetadata, type InputFrame } from "./packet";

export type ConnectionState = "new" | "connecting" | "connected" | "disconnected" | "failed" | "closed";

export interface IceCandidateWire {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:worldaz.relay.teams.microsoft.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
const CONTROL_ACCESS_KEY = "4BDB3609-C1F1-4195-9B37-FEFF45DA8B8E";
const SYSTEM_UIS = [10, 19, 31, 27, 32, -44, 40, 41, -43];
const POLL_HZ = 62.5;
/** XStreaming's control channel asks for a fresh key frame every 5 s (Control.ts). */
const KEYFRAME_MS = 5000;

function uuid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function incrementCv(cv: string | undefined): string | null {
  if (!cv) return null;
  const parts = cv.split(".");
  const last = Number(parts[parts.length - 1]);
  if (!Number.isFinite(last)) return `${cv}.1`;
  parts[parts.length - 1] = String(last + 1);
  return parts.join(".");
}

export interface PlayerEvents {
  onState?: ((s: ConnectionState) => void) | undefined;
  onPlayers?: ((connectedPads: number) => void) | undefined;
  /** First decoded video frame — the only signal that the game is really on screen. */
  onFirstFrame?: (() => void) | undefined;
  /** Autoplay with sound was blocked; the stream runs muted until the user unmutes. */
  onMuted?: (() => void) | undefined;
}

/** Live transmission figures read from WebRTC getStats(). */
export interface StreamStats {
  width: number | null;
  height: number | null;
  fps: number | null;
  rttMs: number | null;
  packetsLost: number | null;
  codec: string | null;
}

export class XcloudPlayer {
  private pc: RTCPeerConnection;
  private channels = new Map<string, RTCDataChannel>();
  private candidates: RTCIceCandidate[] = [];
  private gathering: Promise<void>;
  private sequence = 0;
  private inputTimer: number | null = null;
  private metadata: FrameMetadata[] = [];
  private lastFrames = "";
  private slots: PlayerSlots;
  private handshakeReady = false;
  private cvPrefix = uuid().replace(/-/g, "");
  private cv = 0;
  private closed = false;
  private padTimer: number | null = null;
  private stream: MediaStream | null = null;
  private firstFrame = false;
  private keyframeTimer: number | null = null;
  private playTimer: number | null = null;
  private decodeTimer: number | null = null;
  /** Audio plays from its own element so the (always muted) video can autoplay without a click. */
  private audio: HTMLAudioElement | null = typeof document !== "undefined" ? document.createElement("audio") : null;
  /** Remote candidates the browser accepted / rejected (diagnostics). */
  remoteCandidates = { added: 0, rejected: 0 };
  muted = false;

  constructor(
    private video: HTMLVideoElement,
    private players: number,
    private events: PlayerEvents = {},
  ) {
    this.slots = new PlayerSlots(players);
    this.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.gathering = Promise.resolve();
    this.pc.addEventListener("icecandidate", (e) => e.candidate && this.candidates.push(e.candidate));
    this.pc.addEventListener("connectionstatechange", () => {
      const st = this.pc.connectionState;
      console.info("[xcloud] conexão WebRTC:", st, "· ICE:", this.pc.iceConnectionState);
      if (st === "failed") void this.logPairs();
      this.events.onState?.(st as ConnectionState);
    });
    this.pc.addEventListener("track", (e) => {
      if (e.track.kind === "audio") {
        this.bindAudio(e.streams[0] ?? new MediaStream([e.track]));
        return;
      }
      const stream = e.streams[0] ?? this.stream ?? new MediaStream();
      if (!stream.getTracks().includes(e.track)) stream.addTrack(e.track);
      this.stream = stream;
      this.bindVideo();
      if (e.track.kind === "video") {
        // Only reaches the Xbox once the control channel is open; the periodic request covers the rest.
        this.sendControl({ message: "videoKeyframeRequested", ifrRequested: true });
        this.watchFrames();
        this.watchDecoder();
      }
    });

    // Same order as XStreaming's player (index.ts bind()): data channels first, then audio, then
    // video. The order decides the SDP m-line layout the Xbox answers to.
    this.open("input", { ordered: true, protocol: "1.0" });
    this.open("chat", { protocol: "chatV1" });
    this.open("control", { protocol: "controlV1" });
    this.open("message", { protocol: "messageV1" });
    this.pc.addTransceiver("audio", { direction: "sendrecv" });
    const videoTx = this.pc.addTransceiver("video", { direction: "recvonly" });
    this.preferH264(videoTx);
  }

  /** True when this browser can decode H.264 over WebRTC (the codec Xbox Cloud Gaming streams). */
  static supportsH264(): boolean {
    const caps = typeof RTCRtpReceiver !== "undefined" ? RTCRtpReceiver.getCapabilities?.("video") : null;
    if (!caps) return true;
    return caps.codecs.some((c) => c.mimeType.toLowerCase() === "video/h264");
  }

  /** Moves the stream to another <video> (the page re-mounted). */
  attach(video: HTMLVideoElement) {
    if (video === this.video) return;
    this.video = video;
    this.bindVideo();
  }

  unmute() {
    this.muted = false;
    if (this.audio) {
      this.audio.muted = false;
      void this.audio.play().catch(() => undefined);
    }
  }

  /** Console dump of the ICE candidate pairs (addresses only, no secrets) for support/debugging. */
  private async logPairs() {
    const report = await this.pc.getStats().catch(() => null);
    if (!report) return;
    const cands = new Map<string, string>();
    report.forEach((r: Record<string, unknown>) => {
      if (r["type"] === "local-candidate" || r["type"] === "remote-candidate")
        cands.set(String(r["id"]), `${r["candidateType"]} ${r["address"] ?? r["ip"]}:${r["port"]}/${r["protocol"]}`);
    });
    report.forEach((r: Record<string, unknown>) => {
      if (r["type"] === "candidate-pair")
        console.info("[xcloud] par ICE:", cands.get(String(r["localCandidateId"])), "→", cands.get(String(r["remoteCandidateId"])), r["state"], "enviados", r["requestsSent"], "respostas", r["responsesReceived"]);
    });
  }

  /** Counters that tell which stage is missing when no picture shows up. */
  async health(): Promise<VideoHealth> {
    const h: VideoHealth = { connected: false, packetsReceived: 0, bytesReceived: 0, framesDecoded: 0, rendered: this.video.videoWidth > 0, codec: null };
    const report = await this.pc.getStats().catch(() => null);
    if (!report) return h;
    let codecId: string | null = null;
    report.forEach((r: Record<string, unknown>) => {
      if (r["type"] === "candidate-pair" && r["state"] === "succeeded" && (r["nominated"] || r["selected"])) h.connected = true;
      if (r["type"] === "transport" && r["dtlsState"] === "connected") h.connected = true;
      if (r["type"] === "inbound-rtp" && r["kind"] === "video") {
        h.packetsReceived += Number(r["packetsReceived"] ?? 0);
        h.bytesReceived += Number(r["bytesReceived"] ?? 0);
        h.framesDecoded += Number(r["framesDecoded"] ?? 0);
        codecId = (r["codecId"] as string | undefined) ?? codecId;
      }
    });
    if (codecId) h.codec = ((report.get(codecId) as { mimeType?: string } | undefined)?.mimeType ?? "").replace(/^video\//, "") || null;
    return h;
  }

  async stats(): Promise<StreamStats | null> {
    if (this.closed) return null;
    const report = await this.pc.getStats().catch(() => null);
    if (!report) return null;
    const out: StreamStats = { width: null, height: null, fps: null, rttMs: null, packetsLost: null, codec: null };
    let codecId: string | null = null;
    report.forEach((r: Record<string, unknown>) => {
      if (r["type"] === "inbound-rtp" && r["kind"] === "video") {
        out.width = (r["frameWidth"] as number | undefined) ?? null;
        out.height = (r["frameHeight"] as number | undefined) ?? null;
        out.fps = typeof r["framesPerSecond"] === "number" ? Math.round(r["framesPerSecond"] as number) : null;
        out.packetsLost = (r["packetsLost"] as number | undefined) ?? null;
        codecId = (r["codecId"] as string | undefined) ?? null;
      }
      if (r["type"] === "candidate-pair" && r["state"] === "succeeded" && typeof r["currentRoundTripTime"] === "number") {
        out.rttMs = Math.round((r["currentRoundTripTime"] as number) * 1000);
      }
    });
    if (codecId) {
      const c = report.get(codecId) as { mimeType?: string } | undefined;
      out.codec = c?.mimeType?.replace(/^video\//, "") ?? null;
    }
    return out;
  }

  /** Changes 1 ↔ 2 local players during a session (gamepadChanged messages). */
  setPlayers(n: number) {
    const before = this.players;
    this.players = n;
    this.slots.setPlayers(n);
    for (let i = 0; i < Math.max(before, n); i++) this.sendControl({ message: "gamepadChanged", gamepadIndex: i, wasAdded: i < n });
  }

  async createOffer(): Promise<string> {
    const offer = await this.pc.createOffer();
    // Gathering starts with setLocalDescription: wait for "complete" (or 8 s) before sending candidates.
    this.gathering = new Promise((resolve) => {
      const done = () => resolve();
      this.pc.addEventListener("icegatheringstatechange", () => this.pc.iceGatheringState === "complete" && done());
      window.setTimeout(done, 8000);
    });
    await this.pc.setLocalDescription(offer);
    return offer.sdp ?? "";
  }

  async setAnswer(sdp: string) {
    await this.pc.setRemoteDescription({ type: "answer", sdp });
  }

  async localCandidates(): Promise<IceCandidateWire[]> {
    await this.gathering;
    return this.candidates.map((c) => ({ candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex }));
  }

  async addRemoteCandidates(list: RemoteCandidate[]) {
    for (const c of prepareRemoteCandidates(list)) {
      try {
        await this.pc.addIceCandidate(c);
        this.remoteCandidates.added++;
      } catch (e) {
        this.remoteCandidates.rejected++;
        console.warn("[xcloud] candidato recusado pelo navegador:", c.candidate, e instanceof Error ? e.message : e);
      }
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.inputTimer) window.clearInterval(this.inputTimer);
    if (this.padTimer) window.clearInterval(this.padTimer);
    if (this.keyframeTimer) window.clearInterval(this.keyframeTimer);
    if (this.playTimer) window.clearInterval(this.playTimer);
    if (this.decodeTimer) window.clearInterval(this.decodeTimer);
    for (let i = 0; i < this.players; i++) this.sendControl({ message: "gamepadChanged", gamepadIndex: i, wasAdded: false });
    for (const ch of this.channels.values()) ch.close();
    this.pc.close();
    this.video.srcObject = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.srcObject = null;
    }
  }

  /* ---------- internals ---------- */

  private markFirstFrame() {
    if (this.firstFrame || this.closed) return;
    this.firstFrame = true;
    this.events.onFirstFrame?.();
  }

  private bindVideo() {
    const v = this.video;
    if (!this.stream) return;
    if (v.srcObject !== this.stream) v.srcObject = this.stream;
    // Like XStreaming's Video component: the picture element is always muted (sound has its own
    // element), so browsers let it autoplay and frames are never held back by the autoplay policy.
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
    const markFrame = () => v.videoWidth > 0 && this.markFirstFrame();
    v.addEventListener("loadeddata", markFrame, { once: true });
    v.addEventListener("resize", markFrame);
    void v.play().catch(() => undefined);
    // Keep nudging play() while paused (XStreaming does the same) — a paused element shows no frames.
    if (!this.playTimer) {
      this.playTimer = window.setInterval(() => {
        if (this.closed) return;
        if (this.video.paused) void this.video.play().catch(() => undefined);
        if (this.audio && this.audio.paused && !this.muted && this.audio.srcObject) void this.audio.play().catch(() => undefined);
      }, 1000);
    }
  }

  private bindAudio(stream: MediaStream) {
    const a = this.audio;
    if (!a) return;
    a.srcObject = stream;
    a.autoplay = true;
    a.play().catch(() => {
      // Sound needs a user gesture (e.g. after a reload): the picture keeps running, offer "Ativar som".
      this.muted = true;
      a.muted = true;
      this.events.onMuted?.();
    });
  }

  /** Fallback first-frame signal from the decoder counters (covers browsers without frame callbacks). */
  private watchDecoder() {
    if (this.decodeTimer) return;
    this.decodeTimer = window.setInterval(() => {
      if (this.closed || this.firstFrame) {
        if (this.decodeTimer) window.clearInterval(this.decodeTimer);
        this.decodeTimer = null;
        return;
      }
      void this.health().then((h) => {
        if (h.framesDecoded > 0 && this.video.videoWidth > 0) this.markFirstFrame();
      });
    }, 1000);
  }

  private preferH264(transceiver: RTCRtpTransceiver) {
    const caps = typeof RTCRtpReceiver !== "undefined" ? RTCRtpReceiver.getCapabilities?.("video") : null;
    if (!caps || !transceiver.setCodecPreferences) return;
    const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === "video/h264");
    const high = h264.filter((c) => /profile-level-id=4d/i.test(c.sdpFmtpLine ?? ""));
    const rest = caps.codecs.filter((c) => !h264.includes(c));
    try {
      transceiver.setCodecPreferences([...high, ...h264.filter((c) => !high.includes(c)), ...rest]);
    } catch {
      // Browser refused the order — keep its defaults.
    }
  }

  private open(name: string, init: RTCDataChannelInit) {
    const ch = this.pc.createDataChannel(name, init);
    ch.binaryType = "arraybuffer";
    this.channels.set(name, ch);
    ch.addEventListener("open", () => this.onOpen(name));
    ch.addEventListener("message", (e) => this.onMessage(name, e.data));
  }

  private send(name: string, data: string | ArrayBuffer) {
    const ch = this.channels.get(name);
    if (!ch || ch.readyState !== "open") return false;
    if (typeof data === "string") ch.send(new TextEncoder().encode(data));
    else ch.send(data);
    return true;
  }

  private sendControl(msg: Record<string, unknown>) {
    this.send("control", JSON.stringify(msg));
  }

  private nextCv() {
    this.cv += 1;
    return `${this.cvPrefix}.${this.cv}`;
  }

  private sendMessage(target: string, content: unknown) {
    this.send("message", JSON.stringify({ type: "Message", content: JSON.stringify(content), id: uuid(), target, cv: this.nextCv() }));
  }

  private onOpen(name: string) {
    if (name === "message") {
      this.send("message", JSON.stringify({ type: "Handshake", version: "messageV1", id: uuid(), cv: this.nextCv() }));
    }
  }

  private onMessage(name: string, data: unknown) {
    if (name === "input" && data instanceof ArrayBuffer) {
      const { rumble } = parseServerInput(data);
      if (rumble) this.rumble(rumble.gamepadIndex, rumble.strong, rumble.weak, rumble.durationMs);
      return;
    }
    if (name !== "message") return;
    const raw = typeof data === "string" ? data : data instanceof ArrayBuffer ? new TextDecoder().decode(data) : "";
    let msg: { type?: string; version?: string; id?: string; target?: string; cv?: string } | null = null;
    try {
      msg = JSON.parse(raw.split(String.fromCharCode(0)).join("").trim());
    } catch {
      return;
    }
    if (!msg) return;
    if (msg.type === "HandshakeAck" && !this.handshakeReady) {
      this.handshakeReady = true;
      this.startControl();
      this.startInput();
      this.sendMessage("/streaming/systemUi/configuration", { version: [0, 2, 0], systemUis: SYSTEM_UIS });
      this.sendMessage("/streaming/properties/clientappinstallidchanged", { clientAppInstallId: uuid() });
      this.sendMessage("/streaming/characteristics/orientationchanged", { orientation: 0 });
      this.sendMessage("/streaming/characteristics/touchinputenabledchanged", { touchInputEnabled: false });
      this.sendMessage("/streaming/characteristics/clientdevicecapabilities", {});
      this.sendMessage("/streaming/characteristics/dimensionschanged", {
        horizontal: 1920,
        vertical: 1080,
        preferredWidth: 1920,
        preferredHeight: 1080,
        safeAreaLeft: 0,
        safeAreaTop: 0,
        safeAreaRight: 1920,
        safeAreaBottom: 1080,
        supportsCustomResolution: true,
      });
    } else if ((msg.type === "Message" || msg.type === "TransactionStart") && msg.id && msg.target) {
      // System UI requests (keyboard, dialogs) aren't supported: tell the server so it moves on.
      this.send("message", JSON.stringify({ type: "Unhandled", id: msg.id, target: msg.target, cv: incrementCv(msg.cv) ?? this.nextCv() }));
    }
  }

  private startControl() {
    this.sendControl({ message: "authorizationRequest", accessKey: CONTROL_ACCESS_KEY });
    this.sendControl({ message: "videoKeyframeRequested", ifrRequested: true });
    if (this.keyframeTimer) window.clearInterval(this.keyframeTimer);
    this.keyframeTimer = window.setInterval(() => this.sendControl({ message: "videoKeyframeRequested", ifrRequested: true }), KEYFRAME_MS);
    for (let i = 0; i < this.players; i++) this.sendControl({ message: "gamepadChanged", gamepadIndex: i, wasAdded: false });
    window.setTimeout(() => {
      for (let i = 0; i < this.players; i++) this.sendControl({ message: "gamepadChanged", gamepadIndex: i, wasAdded: true });
    }, 500);
  }

  private startInput() {
    this.send("input", clientMetadataPacket(this.sequence));
    this.inputTimer = window.setInterval(() => this.tick(), 1000 / POLL_HZ);
    this.padTimer = window.setInterval(() => {
      const n = Array.from(navigator.getGamepads?.() ?? []).filter((p) => p?.connected).length;
      this.events.onPlayers?.(n);
    }, 1000);
  }

  private tick() {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    const frames: InputFrame[] = this.slots.frames(pads);
    const key = JSON.stringify(frames);
    const changed = key !== this.lastFrames;
    // Send controller state when it changes (and a heartbeat every ~0.5 s while held).
    const heartbeat = this.sequence % 30 === 0;
    const meta = this.metadata.splice(0, 29);
    if (!changed && !heartbeat && meta.length === 0) {
      this.sequence += 1;
      return;
    }
    this.lastFrames = key;
    this.sequence += 1;
    this.send("input", inputPacket(this.sequence, meta, changed || heartbeat ? frames : []));
  }

  private watchFrames() {
    const v = this.video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, m: { rtpTimestamp?: number; receiveTime?: number; expectedDisplayTime: number }) => void) => number;
    };
    if (!v.requestVideoFrameCallback) return;
    let last = 0;
    const cb = (now: number, m: { rtpTimestamp?: number; receiveTime?: number; expectedDisplayTime: number }) => {
      if (this.closed) return;
      v.requestVideoFrameCallback!(cb);
      if (!this.firstFrame && v.videoWidth > 0) this.markFirstFrame();
      if (now - last < 1000 / 30) return;
      last = now;
      this.metadata.push({
        serverDataKey: m.rtpTimestamp ?? 0,
        firstFramePacketArrivalTimeMs: m.receiveTime ?? now,
        frameSubmittedTimeMs: m.receiveTime ?? now,
        frameDecodedTimeMs: m.expectedDisplayTime,
        frameRenderedTimeMs: performance.now(),
      });
      if (this.metadata.length > 60) this.metadata.splice(0, this.metadata.length - 30);
    };
    v.requestVideoFrameCallback(cb);
  }

  private rumble(slot: number, strong: number, weak: number, durationMs: number) {
    const padIndex = this.slots.padFor(slot);
    if (padIndex === null) return;
    const pad = navigator.getGamepads?.()[padIndex] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null;
    void pad?.vibrationActuator?.playEffect?.("dual-rumble", { duration: Math.min(durationMs, 1000), strongMagnitude: strong, weakMagnitude: weak }).catch(() => undefined);
  }
}
