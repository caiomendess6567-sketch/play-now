import { describe, expect, it } from "vitest";

import { isQuickMenuChord } from "./quick-menu-store";

const pad = (...down: number[]) => Array.from({ length: 17 }, (_, i) => down.includes(i));

describe("SELECT + START quick menu", () => {
  it("opens only when SELECT (8) and START (9) are held together", () => {
    expect(isQuickMenuChord(pad(8, 9))).toBe(true);
    expect(isQuickMenuChord(pad(8))).toBe(false);
    expect(isQuickMenuChord(pad(9))).toBe(false);
    expect(isQuickMenuChord(pad(0, 9))).toBe(false);
  });
});
