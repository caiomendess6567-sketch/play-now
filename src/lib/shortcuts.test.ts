import { describe, expect, it } from "vitest";

import { getShortcut, resolveShortcuts } from "./shortcuts";

describe("home favorite shortcuts", () => {
  it("resolves YouTube, Disney+, Pluto TV, Steam, Xbox Cloud Gaming and GeForce NOW in the saved order", () => {
    const ids = ["pluto-tv", "steam", "youtube", "xbox-cloud", "disney-plus", "geforce-now"];
    expect(resolveShortcuts(ids).map((s) => s.id)).toEqual(ids);
  });

  it("skips removed services such as Netflix and Better xCloud", () => {
    expect(resolveShortcuts(["netflix", "better-xcloud", "youtube"]).map((s) => s.id)).toEqual(["youtube"]);
  });

  it("opens each favorite inside Play Now", () => {
    expect(getShortcut("youtube")?.to).toEqual({ kind: "youtube" });
    expect(getShortcut("disney-plus")?.to).toEqual({ kind: "media", appId: "disney-plus" });
    expect(getShortcut("xbox-cloud")?.to).toEqual({ kind: "xbox" });
  });
});
