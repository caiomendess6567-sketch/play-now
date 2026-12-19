import { describe, expect, it } from "vitest";
import {
  addProfile,
  canAddProfile,
  connectService,
  disconnectService,
  markPlayed,
  parseProfiles,
  ProfileError,
  toggleFavorite,
  toggleShortcut,
  type Profile,
} from "./profiles";

const make = (list: Profile[], name: string) =>
  addProfile(list, { name, avatar: "preset:kratos", id: name, now: 0 });

describe("profile rules", () => {
  it("allows up to three profiles and rejects a fourth", () => {
    let list: Profile[] = [];
    list = make(list, "Ana");
    list = make(list, "Bia");
    list = make(list, "Caio");
    expect(list).toHaveLength(3);
    expect(canAddProfile(list)).toBe(false);
    expect(() => make(list, "Davi")).toThrow(ProfileError);
  });

  it("requires a non-empty name", () => {
    expect(() => make([], "   ")).toThrow(ProfileError);
  });

  it("requires an avatar", () => {
    expect(() => addProfile([], { name: "Ana", avatar: "", id: "x", now: 0 })).toThrow(ProfileError);
  });

  it("never loads more than three stored profiles", () => {
    const stored = JSON.stringify(["1", "2", "3", "4"].map((id) => ({ id, name: id, avatar: "x" })));
    expect(parseProfiles(stored)).toHaveLength(3);
  });

  it("toggles favorites and moves played games to the front of recents", () => {
    const [p] = make([], "Ana");
    const fav = toggleFavorite(p!, "b");
    expect(fav.favorites).toEqual(["b"]);
    expect(toggleFavorite(fav, "b").favorites).toEqual([]);
    expect(p!.recent).toEqual([]);
    expect(markPlayed(markPlayed(p!, "a"), "b").recent).toEqual(["b", "a"]);
    expect(markPlayed(markPlayed(p!, "b"), "b").recent).toEqual(["b"]);
  });

  it("drops demo recents seeded by old (v1) profiles", () => {
    const v1 = JSON.stringify([{ id: "1", name: "Ana", avatar: "x", recent: ["god-of-war-ragnarok"] }]);
    expect(parseProfiles(v1)[0]!.recent).toEqual([]);
  });

  it("drops the removed demo collection from recents and favorites but keeps real Xbox games", () => {
    const v2 = JSON.stringify([
      { id: "1", name: "Ana", avatar: "x", recent: ["hades", "xbox:9NBR2VXT87SJ"], favorites: ["elden-ring", "xbox:9P4D0K92BM7V"], dataVersion: 2 },
    ]);
    const [p] = parseProfiles(v2);
    expect(p!.recent).toEqual(["xbox:9NBR2VXT87SJ"]);
    expect(p!.favorites).toEqual(["xbox:9P4D0K92BM7V"]);
  });
});


describe("service links on a profile", () => {
  it("stores only the public account id and removes it on disconnect", () => {
    const [p] = make([], "Ana");
    const linked = connectService(p!, "steam", "76561197960435530", 5);
    expect(linked.connections["steam"]).toEqual({ accountId: "76561197960435530", connectedAt: 5 });
    expect(disconnectService(linked, "steam").connections["steam"]).toBeUndefined();
  });

  it("activating a shortcut does not connect an account", () => {
    const [p] = make([], "Ana");
    const withShortcut = toggleShortcut(p!, "xbox-cloud");
    expect(withShortcut.shortcuts).toEqual(["xbox-cloud"]);
    expect(withShortcut.connections).toEqual({});
  });

  it("loads profiles saved before Etapa 2 with empty connections", () => {
    const stored = JSON.stringify([{ id: "1", name: "Ana", avatar: "preset:kratos" }]);
    const [p] = parseProfiles(stored);
    expect(p!.connections).toEqual({});
    expect(p!.shortcuts).toEqual([]);
    expect("showDemo" in p!.prefs).toBe(false);
  });
});
