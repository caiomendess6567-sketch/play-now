import { describe, expect, it } from "vitest";
import { BREAK_PRESETS, clampBreakMinutes, formatMinutes } from "./break-reminder";

describe("break reminder", () => {
  it("offers 30 min, 45 min, 1 h, 1 h 30 and 2 h", () => {
    expect([...BREAK_PRESETS]).toEqual([30, 45, 60, 90, 120]);
  });
  it("0 turns it off and custom values stay between 5 and 600 minutes", () => {
    expect(clampBreakMinutes(0)).toBe(0);
    expect(clampBreakMinutes(2)).toBe(5);
    expect(clampBreakMinutes(75)).toBe(75);
    expect(clampBreakMinutes(10_000)).toBe(600);
  });
  it("formats durations", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(90)).toBe("1 h 30 min");
  });
});
