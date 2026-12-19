import { describe, expect, it } from "vitest";

import { PlayerSlots } from "./gamepad";
import { buttonMask, emptyFrame, inputPacket, parseServerInput, REPORT } from "./packet";

const pad = (index: number, pressed: number[] = [], axes = [0, 0, 0, 0]) => ({
  index,
  connected: true,
  mapping: "standard" as GamepadMappingType,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});

describe("xCloud input packets", () => {
  it("encodes A + Menu as the xCloud button mask", () => {
    const f = emptyFrame(0);
    f.A = 1;
    f.Menu = 1;
    expect(buttonMask(f)).toBe(16 | 4);
  });

  it("writes one 23-byte report per controller after a 14-byte header", () => {
    const buf = inputPacket(7, [], [emptyFrame(0), emptyFrame(1)]);
    const v = new DataView(buf);
    expect(buf.byteLength).toBe(14 + 1 + 23 * 2);
    expect(v.getUint16(0, true)).toBe(REPORT.Gamepad);
    expect(v.getUint32(2, true)).toBe(7);
    expect(v.getUint8(14)).toBe(2);
    expect(v.getUint8(15)).toBe(0); // player 1
    expect(v.getUint8(15 + 23)).toBe(1); // player 2
  });

  it("reads a rumble request for player 2", () => {
    const buf = new ArrayBuffer(12);
    const v = new DataView(buf);
    v.setUint16(0, REPORT.Vibration, true);
    v.setUint8(3, 1);
    v.setUint8(4, 80);
    v.setUint8(5, 40);
    v.setUint16(8, 200, true);
    expect(parseServerInput(buf).rumble).toEqual({ gamepadIndex: 1, strong: 0.8, weak: 0.4, durationMs: 200 });
  });
});

describe("local co-op controller slots", () => {
  it("gives the first two controllers players 1 and 2 and keeps them stable", () => {
    const slots = new PlayerSlots(2);
    expect(slots.frames([pad(3), pad(0, [0])]).map((f) => f.GamepadIndex)).toEqual([0, 1]);
    expect(slots.padFor(0)).toBe(3);
    expect(slots.padFor(1)).toBe(0);
    expect(slots.frames([pad(3), pad(0)]).length).toBe(2);
  });

  it("in single-player mode only the first controller is sent", () => {
    const slots = new PlayerSlots(1);
    expect(slots.frames([pad(0, [0]), pad(1, [0])]).map((f) => f.GamepadIndex)).toEqual([0]);
  });

  it("frees a slot when a controller disconnects", () => {
    const slots = new PlayerSlots(2);
    slots.frames([pad(0), pad(1)]);
    slots.frames([pad(1)]);
    expect(slots.padFor(0)).toBe(null);
    expect(slots.frames([pad(1), pad(2)]).find((f) => f.GamepadIndex === 0)).toBeTruthy();
  });
});
