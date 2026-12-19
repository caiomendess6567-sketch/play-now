import { describe, expect, it } from "vitest";

import { pickInDirection, type Box } from "./spatial-nav";

const box = (left: number, top: number, w = 100, h = 40): Box => ({ left, top, right: left + w, bottom: top + h });

describe("spatial navigation", () => {
  const from = box(0, 0);
  const right = box(120, 0);
  const below = box(0, 60);
  const farRight = box(400, 0);

  it("moves to the nearest element in the pressed direction", () => {
    expect(pickInDirection(from, [farRight, right, below], "right")).toBe(1);
    expect(pickInDirection(from, [farRight, right, below], "down")).toBe(2);
  });

  it("stays put when nothing lies in that direction", () => {
    expect(pickInDirection(from, [right, below], "left")).toBe(-1);
  });
});
