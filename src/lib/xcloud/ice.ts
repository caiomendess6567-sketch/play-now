// Remote ICE candidates from xCloud and the "why is there no picture" diagnosis. Pure — tested in ice.test.ts.
// Teredo handling follows XStreaming Desktop main/helpers/xcloudapi.ts checkIce()
// (github.com/Geocld/XStreamingDesktop, AGPL-3.0): for every Teredo IPv6 candidate (2001:0000::/32)
// the decoded public IPv4 is offered too, on port 9002 and on the decoded Teredo port, because
// most networks can't reach the Teredo address itself.

export interface RemoteCandidate {
  candidate: string;
  sdpMid?: string | null | undefined;
  sdpMLineIndex?: number | string | null | undefined;
}

export interface NormalizedCandidate {
  candidate: string;
  sdpMid: string;
  sdpMLineIndex: number;
}

/** Expands an IPv6 string into its 8 hextets, or null when it isn't IPv6. */
export function ipv6Groups(address: string): number[] | null {
  if (!/^[0-9a-f:]+$/i.test(address) || !address.includes(":")) return null;
  const halves = address.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const parts = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  const groups = parts.map((p) => (p.length >= 1 && p.length <= 4 ? parseInt(p, 16) : NaN));
  return groups.length === 8 && groups.every((g) => Number.isFinite(g)) ? groups : null;
}

/** Decodes a Teredo address: client public IPv4 and UDP port are stored inverted in the last 48 bits. */
export function decodeTeredo(address: string): { client4: string; udpPort: number } | null {
  const g = ipv6Groups(address);
  if (!g || g[0] !== 0x2001 || g[1] !== 0x0000) return null;
  const udpPort = ~g[5]! & 0xffff;
  const c1 = ~g[6]! & 0xffff;
  const c2 = ~g[7]! & 0xffff;
  return { client4: `${c1 >> 8}.${c1 & 0xff}.${c2 >> 8}.${c2 & 0xff}`, udpPort };
}

/** "a=candidate:…" (what xCloud sends) → "candidate:…" (what every browser accepts). */
export function stripAttr(candidate: string): string {
  return candidate.trim().replace(/^a=/, "");
}

/**
 * Remote candidates ready for addIceCandidate: drops the end marker and TCP entries Chrome rejects,
 * strips the SDP "a=" prefix and adds the decoded IPv4 of Teredo candidates.
 */
export function prepareRemoteCandidates(list: RemoteCandidate[]): NormalizedCandidate[] {
  const out: NormalizedCandidate[] = [];
  let extra = 0;
  for (const c of list) {
    if (!c || typeof c.candidate !== "string") continue;
    const raw = stripAttr(c.candidate);
    if (!raw || raw === "end-of-candidates") continue;
    if (raw.includes("UDP") && raw.includes("tcptype")) continue;
    const sdpMid = c.sdpMid != null && c.sdpMid !== "" ? String(c.sdpMid) : "0";
    const idx = Number(c.sdpMLineIndex ?? 0);
    const sdpMLineIndex = Number.isFinite(idx) ? idx : 0;
    const tokens = raw.split(/\s+/);
    const teredo = tokens.length > 5 ? decodeTeredo(tokens[4]!) : null;
    if (teredo) {
      for (const port of [9002, teredo.udpPort]) {
        extra++;
        out.push({ candidate: `candidate:${900 + extra} 1 UDP 1 ${teredo.client4} ${port} typ host`, sdpMid, sdpMLineIndex });
      }
    }
    out.push({ candidate: raw, sdpMid, sdpMLineIndex });
  }
  return out;
}

/** Counters read from getStats() when the first picture is late. */
export interface VideoHealth {
  /** A candidate pair succeeded (UDP path to the Xbox is open). */
  connected: boolean;
  packetsReceived: number;
  bytesReceived: number;
  framesDecoded: number;
  /** The <video> element reports a picture size (something reached the screen). */
  rendered: boolean;
  /** Codec the Xbox chose, e.g. "H264". */
  codec: string | null;
}

export type NoPictureReason = "ice" | "no-packets" | "no-decode" | "not-rendered" | "ok";

/** Pinpoints the stage that broke between "connected" and "picture on screen". */
export function diagnoseVideo(h: VideoHealth): NoPictureReason {
  if (!h.connected) return "ice";
  if (h.packetsReceived === 0 && h.bytesReceived === 0) return "no-packets";
  if (h.framesDecoded === 0) return "no-decode";
  if (!h.rendered) return "not-rendered";
  return "ok";
}
