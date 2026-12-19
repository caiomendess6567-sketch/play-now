import { describe, expect, it } from "vitest";

import { LOCAL_MULTIPLAYER } from "@/data/local-multiplayer";
import { confirmedLocalPlayers, controllerIcons, findLocalGameBySteamId, findLocalGameByXcloudProduct, gamesForPlayers, xcloudSessionPlayers } from "./local-multiplayer";

const itTakesTwo = findLocalGameBySteamId(1426210)!;
const stardew = findLocalGameBySteamId(413150)!;

describe("local multiplayer indicators", () => {
  it("shows two controllers for a game confirmed for two local players on Steam", () => {
    expect(confirmedLocalPlayers(itTakesTwo, "steam")).toBe(2);
  });

  it("does not carry Steam compatibility over to Xbox Cloud Gaming", () => {
    expect(confirmedLocalPlayers(itTakesTwo, "xbox-cloud")).toBe(1);
  });

  it("shows a single controller for games without confirmed local multiplayer", () => {
    expect(confirmedLocalPlayers(undefined, "steam")).toBe(1);
  });

  it("drops the Steam confirmation when the live store check has no local category", () => {
    expect(confirmedLocalPlayers(itTakesTwo, "steam", [2, 28])).toBe(1);
    expect(confirmedLocalPlayers(itTakesTwo, "steam", [24, 39])).toBe(2);
  });

  it("draws at most two controller icons — Play Now plays with two controllers", () => {
    expect(confirmedLocalPlayers(stardew, "xbox-cloud")).toBe(4);
    expect(controllerIcons(4)).toEqual({ icons: 2, extra: 2 });
  });

  it("confirms EA SPORTS FC 25 and 26 for two players on Xbox Cloud Gaming", () => {
    expect(findLocalGameByXcloudProduct("9P9FTXPKQ35P")?.id).toBe("ea-sports-fc-26");
    expect(findLocalGameByXcloudProduct("9NNPSTWT06VM")?.id).toBe("ea-sports-fc-25");
    expect(xcloudSessionPlayers("9P9FTXPKQ35P", 2)).toBe(2);
  });

  it("starts an xCloud session with two players only when co-op is confirmed and two pads are connected", () => {
    expect(xcloudSessionPlayers("9P9FTXPKQ35P", 1)).toBe(1);
    expect(xcloudSessionPlayers("9NXVC0482QS5", 2)).toBe(1); // It Takes Two: tested not working on xCloud
    expect(xcloudSessionPlayers("UNKNOWN00000", 2)).toBe(1);
  });

  it("filters the couch list by number of connected controllers", () => {
    const forFour = gamesForPlayers(LOCAL_MULTIPLAYER, 4);
    expect(forFour.some((g) => g.id === "stardew-valley")).toBe(true);
    expect(forFour.some((g) => g.id === "it-takes-two")).toBe(false);
  });

  it("keeps every entry backed by at least one verified service", () => {
    for (const g of LOCAL_MULTIPLAYER) expect(g.support.length).toBeGreaterThan(0);
  });
});
