import { describe, expect, it } from "vitest";
import { vkBackspace, vkInsert, vkLayout, vkMove } from "./virtual-keyboard";

describe("virtual keyboard", () => {
  it("has letters, numbers, space, delete, confirm, cancel, shift and symbols", () => {
    const keys = vkLayout(false).flat();
    const specials = keys.flatMap((k) => ("special" in k ? [k.special] : []));
    expect(specials).toEqual(expect.arrayContaining(["space", "backspace", "done", "cancel", "shift", "symbols"]));
    expect(keys.some((k) => "char" in k && k.char === "a")).toBe(true);
    expect(keys.some((k) => "char" in k && k.char === "7")).toBe(true);
    expect(vkLayout(true).flat().some((k) => "char" in k && k.char === "@")).toBe(true);
  });
  it("inserts at the caret and respects maxLength", () => {
    expect(vkInsert({ value: "ac", caret: 1 }, "b")).toEqual({ value: "abc", caret: 2 });
    expect(vkInsert({ value: "abc", caret: 3 }, "d", 3)).toEqual({ value: "abc", caret: 3 });
  });
  it("deletes before the caret and moves within bounds", () => {
    expect(vkBackspace({ value: "abc", caret: 2 })).toEqual({ value: "ac", caret: 1 });
    expect(vkBackspace({ value: "abc", caret: 0 })).toEqual({ value: "abc", caret: 0 });
    expect(vkMove({ value: "ab", caret: 2 }, 1).caret).toBe(2);
  });
});
