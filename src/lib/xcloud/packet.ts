// xCloud input-channel wire format. Adapted from XStreaming src/webrtc/Packet/index.ts
// (github.com/Geocld/XStreaming, AGPL-3.0). Pure — tested in packet.test.ts.

export interface InputFrame {
  GamepadIndex: number;
  Nexus: number;
  Menu: number;
  View: number;
  A: number;
  B: number;
  X: number;
  Y: number;
  DPadUp: number;
  DPadDown: number;
  DPadLeft: number;
  DPadRight: number;
  LeftShoulder: number;
  RightShoulder: number;
  LeftThumb: number;
  RightThumb: number;
  /** -1..1, browser convention (down = positive on Y). */
  LeftThumbXAxis: number;
  LeftThumbYAxis: number;
  RightThumbXAxis: number;
  RightThumbYAxis: number;
  /** 0..1 */
  LeftTrigger: number;
  RightTrigger: number;
}

export interface FrameMetadata {
  serverDataKey: number;
  firstFramePacketArrivalTimeMs: number;
  frameSubmittedTimeMs: number;
  frameDecodedTimeMs: number;
  frameRenderedTimeMs: number;
}

export const REPORT = { Metadata: 1, Gamepad: 2, ClientMetadata: 8, ServerMetadata: 16, Vibration: 128 } as const;

const BUTTON_BITS: [keyof InputFrame, number][] = [
  ["Nexus", 2],
  ["Menu", 4],
  ["View", 8],
  ["A", 16],
  ["B", 32],
  ["X", 64],
  ["Y", 128],
  ["DPadUp", 256],
  ["DPadDown", 512],
  ["DPadLeft", 1024],
  ["DPadRight", 2048],
  ["LeftShoulder", 4096],
  ["RightShoulder", 8192],
  ["LeftThumb", 16384],
  ["RightThumb", 32768],
];

// Physicality bits tell the server which inputs are physically active this frame.
const PHYS: [keyof InputFrame, number][] = [
  ["DPadUp", 0x1],
  ["DPadDown", 0x2],
  ["DPadLeft", 0x4],
  ["DPadRight", 0x8],
  ["Menu", 0x10],
  ["View", 0x20],
  ["LeftThumb", 0x40],
  ["RightThumb", 0x80],
  ["LeftShoulder", 0x100],
  ["RightShoulder", 0x200],
  ["Nexus", 0x400],
  ["A", 0x1000],
  ["B", 0x2000],
  ["X", 0x4000],
  ["Y", 0x8000],
  ["LeftTrigger", 0x10000],
  ["RightTrigger", 0x20000],
];

export function buttonMask(f: InputFrame): number {
  let m = 0;
  for (const [k, bit] of BUTTON_BITS) if ((f[k] as number) > 0) m |= bit;
  return m;
}

export function physicality(f: InputFrame): number {
  let p = 0;
  for (const [k, bit] of PHYS) if ((f[k] as number) > 0) p |= bit;
  if (Math.hypot(f.LeftThumbXAxis, f.LeftThumbYAxis) > 0) p |= 0x40000 | 0x80000;
  if (Math.hypot(f.RightThumbXAxis, f.RightThumbYAxis) > 0) p |= 0x100000 | 0x200000;
  return p >>> 0;
}

export function axis(v: number): number {
  const n = Math.round(v * 32767);
  return Math.max(-32767, Math.min(32767, n));
}

export function trigger(v: number): number {
  return Math.max(0, Math.min(65535, Math.round(v * 65535)));
}

/** First packet on the input channel: announces the client (no touch points). */
export function clientMetadataPacket(sequence: number, maxTouchPoints = 0): ArrayBuffer {
  const buf = new ArrayBuffer(15);
  const v = new DataView(buf);
  v.setUint16(0, REPORT.ClientMetadata, true);
  v.setUint32(2, sequence, true);
  v.setFloat64(6, performance.now(), true);
  v.setUint8(14, maxTouchPoints);
  return buf;
}

export function inputPacket(sequence: number, metadata: FrameMetadata[], gamepads: InputFrame[]): ArrayBuffer {
  let type = 0;
  let size = 14;
  if (metadata.length) {
    type |= REPORT.Metadata;
    size += 1 + 28 * metadata.length;
  }
  if (gamepads.length) {
    type |= REPORT.Gamepad;
    size += 1 + 23 * gamepads.length;
  }
  const buf = new ArrayBuffer(size);
  const v = new DataView(buf);
  v.setUint16(0, type, true);
  v.setUint32(2, sequence, true);
  v.setFloat64(6, performance.now(), true);
  let o = 14;
  if (metadata.length) {
    v.setUint8(o++, metadata.length);
    const now = performance.now();
    for (const m of metadata) {
      v.setUint32(o, m.serverDataKey >>> 0, true);
      v.setUint32(o + 4, m.firstFramePacketArrivalTimeMs >>> 0, true);
      v.setUint32(o + 8, m.frameSubmittedTimeMs >>> 0, true);
      v.setUint32(o + 12, m.frameDecodedTimeMs >>> 0, true);
      v.setUint32(o + 16, m.frameRenderedTimeMs >>> 0, true);
      v.setUint32(o + 20, now >>> 0, true);
      v.setUint32(o + 24, now >>> 0, true);
      o += 28;
    }
  }
  if (gamepads.length) {
    v.setUint8(o++, gamepads.length);
    for (const f of gamepads) {
      v.setUint8(o, f.GamepadIndex);
      v.setUint16(o + 1, buttonMask(f), true);
      v.setInt16(o + 3, axis(f.LeftThumbXAxis), true);
      v.setInt16(o + 5, axis(-f.LeftThumbYAxis), true);
      v.setInt16(o + 7, axis(f.RightThumbXAxis), true);
      v.setInt16(o + 9, axis(-f.RightThumbYAxis), true);
      v.setUint16(o + 11, trigger(f.LeftTrigger), true);
      v.setUint16(o + 13, trigger(f.RightTrigger), true);
      v.setUint32(o + 15, physicality(f), true);
      v.setUint32(o + 19, 0, true);
      o += 23;
    }
  }
  return buf;
}

export interface Rumble {
  gamepadIndex: number;
  strong: number;
  weak: number;
  durationMs: number;
}

/** Parses a server → client input message; returns a rumble request when present. */
export function parseServerInput(data: ArrayBuffer): { rumble: Rumble | null; size: { width: number; height: number } | null } {
  const v = new DataView(data);
  if (v.byteLength < 2) return { rumble: null, size: null };
  const type = v.getUint16(0, true);
  let i = 2;
  let size: { width: number; height: number } | null = null;
  if (type & REPORT.ServerMetadata) {
    if (v.byteLength >= i + 8) size = { height: v.getUint32(i, true), width: v.getUint32(i + 4, true) };
    i += 8;
  }
  if (type & REPORT.Vibration && v.byteLength >= i + 10) {
    const gamepadIndex = v.getUint8(i + 1);
    const strong = v.getUint8(i + 2) / 100;
    const weak = v.getUint8(i + 3) / 100;
    const durationMs = v.getUint16(i + 6, true);
    return { rumble: { gamepadIndex, strong, weak, durationMs }, size };
  }
  return { rumble: null, size };
}

export function emptyFrame(index: number): InputFrame {
  return {
    GamepadIndex: index,
    Nexus: 0,
    Menu: 0,
    View: 0,
    A: 0,
    B: 0,
    X: 0,
    Y: 0,
    DPadUp: 0,
    DPadDown: 0,
    DPadLeft: 0,
    DPadRight: 0,
    LeftShoulder: 0,
    RightShoulder: 0,
    LeftThumb: 0,
    RightThumb: 0,
    LeftThumbXAxis: 0,
    LeftThumbYAxis: 0,
    RightThumbXAxis: 0,
    RightThumbYAxis: 0,
    LeftTrigger: 0,
    RightTrigger: 0,
  };
}
