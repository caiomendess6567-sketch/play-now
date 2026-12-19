// Browser Gamepad API → xCloud input frames, with local co-op: each physical controller gets its
// own player slot (GamepadIndex 0, 1, …), like XStreaming's "coop" mode. Pure — tested.
import { emptyFrame, type InputFrame } from "./packet";

export const MAX_LOCAL_PLAYERS = 2;
const DEADZONE = 0.12;

function dz(v: number | undefined): number {
  const x = v ?? 0;
  if (Math.abs(x) < DEADZONE) return 0;
  return Math.sign(x) * ((Math.abs(x) - DEADZONE) / (1 - DEADZONE));
}

type PadLike = Pick<Gamepad, "index" | "connected" | "mapping" | "axes"> & { buttons: readonly { pressed: boolean; value: number }[] };

/** Standard-mapping gamepad → frame for player `slot`. */
export function frameFromPad(pad: PadLike, slot: number): InputFrame {
  const b = (i: number) => (pad.buttons[i]?.pressed ? 1 : 0);
  const val = (i: number) => pad.buttons[i]?.value ?? 0;
  const f = emptyFrame(slot);
  f.A = b(0);
  f.B = b(1);
  f.X = b(2);
  f.Y = b(3);
  f.LeftShoulder = b(4);
  f.RightShoulder = b(5);
  f.LeftTrigger = val(6);
  f.RightTrigger = val(7);
  f.View = b(8);
  f.Menu = b(9);
  f.LeftThumb = b(10);
  f.RightThumb = b(11);
  f.DPadUp = b(12);
  f.DPadDown = b(13);
  f.DPadLeft = b(14);
  f.DPadRight = b(15);
  f.Nexus = b(16);
  f.LeftThumbXAxis = dz(pad.axes[0]);
  f.LeftThumbYAxis = dz(pad.axes[1]);
  f.RightThumbXAxis = dz(pad.axes[2]);
  f.RightThumbYAxis = dz(pad.axes[3]);
  return f;
}

/**
 * Keeps controller → player assignment stable: the first pad seen is Player 1, the next Player 2.
 * `players` caps how many slots are handed out (1 = single player, 2 = local co-op).
 */
export class PlayerSlots {
  private slots = new Map<number, number>();
  constructor(private players: number) {}

  setPlayers(n: number) {
    this.players = Math.max(1, Math.min(MAX_LOCAL_PLAYERS, n));
    for (const [pad, slot] of this.slots) if (slot >= this.players) this.slots.delete(pad);
  }

  slotFor(padIndex: number): number | null {
    const known = this.slots.get(padIndex);
    if (known !== undefined) return known;
    const used = new Set(this.slots.values());
    for (let s = 0; s < this.players; s++) {
      if (!used.has(s)) {
        this.slots.set(padIndex, s);
        return s;
      }
    }
    return null;
  }

  release(padIndex: number) {
    this.slots.delete(padIndex);
  }

  padFor(slot: number): number | null {
    for (const [pad, s] of this.slots) if (s === slot) return pad;
    return null;
  }

  frames(pads: readonly (PadLike | null)[]): InputFrame[] {
    const out: InputFrame[] = [];
    const seen = new Set<number>();
    for (const pad of pads) {
      if (!pad || !pad.connected || pad.mapping !== "standard") continue;
      seen.add(pad.index);
      const slot = this.slotFor(pad.index);
      if (slot !== null) out.push(frameFromPad(pad, slot));
    }
    for (const pad of [...this.slots.keys()]) if (!seen.has(pad)) this.release(pad);
    return out.sort((a, b) => a.GamepadIndex - b.GamepadIndex);
  }
}
