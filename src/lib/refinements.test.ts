import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, addProfile, reorderShortcuts, type Profile } from "./profiles";
import { WALLPAPERS } from "@/data/wallpapers";
import { getService } from "@/services/registry";
import { serviceSummary } from "@/services/capability-status";
import { MAX_NEW_MEDIA, MEDIA_APPS, VERIFIED_MEDIA_IDS } from "@/data/media";

describe("requested console refinements", () => {
  it("offers exactly 50 distinct landscape backgrounds, not game covers", () => {
    expect(WALLPAPERS).toHaveLength(50);
    expect(new Set(WALLPAPERS.map(w => w.url)).size).toBe(50);
    expect(WALLPAPERS.every(w => w.source.includes('ss_') && !w.source.includes('library_600x900'))).toBe(true);
  });
  it("keeps favorites independent of real account connections", () => {
    const service = getService('xbox-cloud');
    if (!service) throw new Error('Missing Xbox');
    expect(service.account.kind).toBe('microsoft');
    // Favoriting Xbox never pretends the Microsoft account is connected.
    expect(serviceSummary(service, { connected: false, shortcut: true }).label).toBe('Não conectado');
    expect(serviceSummary(service, { connected: true, shortcut: false }).label).toBe('Conectado');
  });
  it("reorders service favorites without modifying account state", () => {
    const list = addProfile([], { name: 'Ana', avatar: 'preset:kratos', id: 'a', now: 1 });
    const first = list[0];
    if (!first) throw new Error('Missing profile');
    const profile: Profile = { ...first, shortcuts: ['steam', 'xbox-cloud', 'geforce-now'] };
    const moved = reorderShortcuts(profile, 'xbox-cloud', -1);
    expect(moved.shortcuts).toEqual(['xbox-cloud', 'steam', 'geforce-now']);
    expect(moved.connections).toEqual({});
    expect(reorderShortcuts(moved, 'xbox-cloud', -1).shortcuts).toEqual(moved.shortcuts);
  });
  it("media keeps only services that open inside Play Now (YouTube, Disney+, Pluto TV + verified extras)", () => {
    const ids: string[] = MEDIA_APPS.map(a => a.id);
    expect(ids).toEqual(expect.arrayContaining(['youtube', 'disney-plus', 'pluto-tv']));
    for (const blocked of ['netflix', 'prime-video', 'max', 'apple-tv', 'crunchyroll', 'google-play', 'galeria']) expect(ids).not.toContain(blocked);
  });
  it("keeps the five verified media services and adds at most three new ones", () => {
    const ids: string[] = MEDIA_APPS.map(a => a.id);
    expect(VERIFIED_MEDIA_IDS).toEqual(['youtube', 'disney-plus', 'pluto-tv', 'kick', 'looke']);
    for (const kept of VERIFIED_MEDIA_IDS) expect(ids).toContain(kept);
    expect(MAX_NEW_MEDIA).toBe(3);
    expect(ids.length - VERIFIED_MEDIA_IDS.length).toBeLessThanOrEqual(3);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("allows silent effects and motion-free defaults independently of intro audio", () => {
    expect(DEFAULT_PREFS.effects).toBe('nenhum');
    expect(DEFAULT_PREFS.effectsVolume).toBe(25);
    expect(DEFAULT_PREFS.interfaceSound).toBe(true);
  });
});