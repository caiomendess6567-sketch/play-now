// Steam server functions. The Web API key (STEAM_WEB_API_KEY) is read only inside handlers;
// it never reaches the browser. Store endpoints are public and need no key.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { STEAM_OPENID_ENDPOINT, steamIdFromClaimedId } from "./openid";

export type SteamFailure = { ok: false; reason: "sem-chave" | "privado" | "sem-dados" | "erro"; message: string };
export type SteamResult<T> = { ok: true; data: T } | SteamFailure;

export interface SteamProfile {
  steamId: string;
  name: string;
  avatar: string;
  profileUrl: string;
  isPublic: boolean;
  status: "online" | "offline" | "ocupado" | "ausente";
  playingNow: string | null;
}

export interface SteamOwnedGame {
  appId: number;
  name: string;
  playtimeMinutes: number;
  playtime2WeeksMinutes: number;
  lastPlayed: number | null;
}

export interface SteamAchievement {
  id: string;
  name: string;
  description: string;
  icon: string | null;
  achieved: boolean;
  unlockedAt: number | null;
}

export interface SteamStoreApp {
  appId: number;
  name: string;
  shortDescription: string;
  developers: string[];
  publishers: string[];
  releaseDate: string;
  genres: string[];
  header: string;
  screenshots: string[];
  categoryIds: number[];
  controllerSupport: "completo" | "parcial" | null;
}

const steamIdSchema = z.object({ steamId: z.string().regex(/^\d{17}$/) });
const gameSchema = z.object({ steamId: z.string().regex(/^\d{17}$/), appId: z.number().int().positive() });
const API = "https://api.steampowered.com";

const NO_KEY: SteamFailure = {
  ok: false,
  reason: "sem-chave",
  message: "A chave da Steam Web API ainda não foi configurada no Play Now.",
};

async function callSteamApi(path: string, params: Record<string, string>, key: string): Promise<Response> {
  const url = new URL(`${API}/${path}`);
  url.searchParams.set("key", key);
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return fetch(url, { headers: { accept: "application/json" } });
}

function failure(status: number, body: string): SteamFailure {
  if (status === 401 || status === 403) return { ok: false, reason: "erro", message: `A Steam recusou a chave da API (${status}).` };
  return { ok: false, reason: "erro", message: `A Steam respondeu com erro ${status}: ${body.slice(0, 160)}` };
}

/** Verifies an OpenID assertion directly with Steam and returns the SteamID64. */
export const verifySteamLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.record(z.string(), z.string()).parse(input))
  .handler(async ({ data }): Promise<{ ok: true; steamId: string } | { ok: false; message: string }> => {
    if (data["openid.mode"] !== "id_res" || data["openid.op_endpoint"] !== STEAM_OPENID_ENDPOINT) {
      return { ok: false, message: "Resposta de login inválida." };
    }
    const steamId = steamIdFromClaimedId(data["openid.claimed_id"]);
    if (!steamId) return { ok: false, message: "A Steam não retornou um ID de conta válido." };
    const body = new URLSearchParams({ ...data, "openid.mode": "check_authentication" });
    const res = await fetch(STEAM_OPENID_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    const text = await res.text();
    if (!res.ok || !/is_valid\s*:\s*true/.test(text)) {
      return { ok: false, message: "A Steam não confirmou o login. Tente novamente." };
    }
    return { ok: true, steamId };
  });

export const getSteamProfile = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => steamIdSchema.parse(input))
  .handler(async ({ data }): Promise<SteamResult<SteamProfile>> => {
    const key = process.env["STEAM_WEB_API_KEY"];
    if (!key) return NO_KEY;
    const res = await callSteamApi("ISteamUser/GetPlayerSummaries/v2/", { steamids: data.steamId }, key);
    if (!res.ok) return failure(res.status, await res.text());
    const json = (await res.json()) as { response?: { players?: Record<string, unknown>[] } };
    const p = json.response?.players?.[0];
    if (!p) return { ok: false, reason: "sem-dados", message: "Conta Steam não encontrada." };
    const state = Number(p["personastate"] ?? 0);
    return {
      ok: true,
      data: {
        steamId: data.steamId,
        name: String(p["personaname"] ?? ""),
        avatar: String(p["avatarfull"] ?? ""),
        profileUrl: String(p["profileurl"] ?? ""),
        isPublic: Number(p["communityvisibilitystate"]) === 3,
        status: state === 0 ? "offline" : state === 2 ? "ocupado" : state === 3 || state === 4 ? "ausente" : "online",
        playingNow: typeof p["gameextrainfo"] === "string" ? p["gameextrainfo"] : null,
      },
    };
  });

export const getSteamOwnedGames = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => steamIdSchema.parse(input))
  .handler(async ({ data }): Promise<SteamResult<SteamOwnedGame[]>> => {
    const key = process.env["STEAM_WEB_API_KEY"];
    if (!key) return NO_KEY;
    const res = await callSteamApi(
      "IPlayerService/GetOwnedGames/v1/",
      { steamid: data.steamId, include_appinfo: "1", include_played_free_games: "1" },
      key,
    );
    if (!res.ok) return failure(res.status, await res.text());
    const json = (await res.json()) as { response?: { games?: Record<string, unknown>[] } };
    const games = json.response?.games;
    if (!games) {
      return { ok: false, reason: "privado", message: "A biblioteca está privada. Deixe “Detalhes do jogo” como público na Steam." };
    }
    const list = games
      .map((g) => ({
        appId: Number(g["appid"]),
        name: String(g["name"] ?? `App ${g["appid"]}`),
        playtimeMinutes: Number(g["playtime_forever"] ?? 0),
        playtime2WeeksMinutes: Number(g["playtime_2weeks"] ?? 0),
        lastPlayed: Number(g["rtime_last_played"] ?? 0) || null,
      }))
      .sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0) || b.playtimeMinutes - a.playtimeMinutes);
    return { ok: true, data: list };
  });

export const getSteamRecentGames = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => steamIdSchema.parse(input))
  .handler(async ({ data }): Promise<SteamResult<SteamOwnedGame[]>> => {
    const key = process.env["STEAM_WEB_API_KEY"];
    if (!key) return NO_KEY;
    const res = await callSteamApi("IPlayerService/GetRecentlyPlayedGames/v1/", { steamid: data.steamId, count: "12" }, key);
    if (!res.ok) return failure(res.status, await res.text());
    const json = (await res.json()) as { response?: { total_count?: number; games?: Record<string, unknown>[] } };
    if (!json.response || json.response.total_count === undefined) {
      return { ok: false, reason: "privado", message: "Os jogos recentes estão privados nesta conta Steam." };
    }
    return {
      ok: true,
      data: (json.response.games ?? []).map((g) => ({
        appId: Number(g["appid"]),
        name: String(g["name"] ?? `App ${g["appid"]}`),
        playtimeMinutes: Number(g["playtime_forever"] ?? 0),
        playtime2WeeksMinutes: Number(g["playtime_2weeks"] ?? 0),
        lastPlayed: null,
      })),
    };
  });

export const getSteamAchievements = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => gameSchema.parse(input))
  .handler(async ({ data }): Promise<SteamResult<SteamAchievement[]>> => {
    const key = process.env["STEAM_WEB_API_KEY"];
    if (!key) return NO_KEY;
    const [playerRes, schemaRes] = await Promise.all([
      callSteamApi("ISteamUserStats/GetPlayerAchievements/v1/", { steamid: data.steamId, appid: String(data.appId), l: "brazilian" }, key),
      callSteamApi("ISteamUserStats/GetSchemaForGame/v2/", { appid: String(data.appId), l: "brazilian" }, key),
    ]);
    const playerJson = (await playerRes.json().catch(() => ({}))) as {
      playerstats?: { success?: boolean; error?: string; achievements?: Record<string, unknown>[] };
    };
    const stats = playerJson.playerstats;
    if (!playerRes.ok || !stats?.success) {
      const msg = stats?.error ?? "";
      if (/no stats/i.test(msg)) return { ok: false, reason: "sem-dados", message: "Este jogo não tem conquistas Steam." };
      if (playerRes.status === 403 || /not public/i.test(msg)) {
        return { ok: false, reason: "privado", message: "As conquistas estão privadas nesta conta Steam." };
      }
      return failure(playerRes.status, msg);
    }
    const schemaJson = (await schemaRes.json().catch(() => ({}))) as {
      game?: { availableGameStats?: { achievements?: Record<string, unknown>[] } };
    };
    const icons = new Map(
      (schemaJson.game?.availableGameStats?.achievements ?? []).map((a) => [String(a["name"]), a] as const),
    );
    const list = (stats.achievements ?? []).map((a) => {
      const id = String(a["apiname"]);
      const schema = icons.get(id);
      const achieved = Number(a["achieved"]) === 1;
      return {
        id,
        name: String(a["name"] ?? schema?.["displayName"] ?? id),
        description: String(a["description"] ?? schema?.["description"] ?? ""),
        icon: schema ? String(achieved ? schema["icon"] : schema["icongray"]) : null,
        achieved,
        unlockedAt: Number(a["unlocktime"]) || null,
      };
    });
    if (list.length === 0) return { ok: false, reason: "sem-dados", message: "Este jogo não tem conquistas Steam." };
    return { ok: true, data: list };
  });

// Public store data — no key. Cached per worker instance to stay well inside Steam's rate limits.
const storeCache = new Map<number, { at: number; app: SteamStoreApp | null }>();
const STORE_TTL = 6 * 60 * 60 * 1000;

async function fetchStoreApp(appId: number): Promise<SteamStoreApp | null> {
  const hit = storeCache.get(appId);
  if (hit && Date.now() - hit.at < STORE_TTL) return hit.app;
  const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=brazilian&cc=br`);
  if (!res.ok) throw new Error(`Loja Steam respondeu ${res.status}`);
  const json = (await res.json()) as Record<string, { success: boolean; data?: Record<string, unknown> }>;
  const entry = json[String(appId)];
  let app: SteamStoreApp | null = null;
  if (entry?.success && entry.data) {
    const d = entry.data;
    const categories = (d["categories"] as { id: number }[] | undefined) ?? [];
    const ids = categories.map((c) => c.id);
    app = {
      appId,
      name: String(d["name"] ?? ""),
      shortDescription: String(d["short_description"] ?? "").replace(/<[^>]+>/g, ""),
      developers: (d["developers"] as string[] | undefined) ?? [],
      publishers: (d["publishers"] as string[] | undefined) ?? [],
      releaseDate: String((d["release_date"] as { date?: string } | undefined)?.date ?? ""),
      genres: ((d["genres"] as { description: string }[] | undefined) ?? []).map((g) => g.description),
      header: String(d["header_image"] ?? ""),
      screenshots: ((d["screenshots"] as { path_full: string }[] | undefined) ?? []).slice(0, 6).map((s) => s.path_full),
      categoryIds: ids,
      controllerSupport: ids.includes(28) ? "completo" : ids.includes(18) ? "parcial" : null,
    };
  }
  storeCache.set(appId, { at: Date.now(), app });
  return app;
}

export const getSteamStoreApp = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ appId: z.number().int().positive() }).parse(input))
  .handler(async ({ data }) => fetchStoreApp(data.appId));

/** Store categories for several apps at once (used to verify local multiplayer live). */
export const getSteamStoreCategories = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ appIds: z.array(z.number().int().positive()).max(30) }).parse(input))
  .handler(async ({ data }) => {
    const entries = await Promise.all(
      data.appIds.map(async (id) => {
        try {
          const app = await fetchStoreApp(id);
          return [id, app ? app.categoryIds : null] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    );
    return Object.fromEntries(entries) as Record<number, number[] | null>;
  });
