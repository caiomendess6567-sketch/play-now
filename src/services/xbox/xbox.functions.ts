// Xbox Cloud Gaming server functions. The Microsoft refresh token lives only in the user's browser
// and is sent per call; nothing is stored server-side. xCloud calls are proxied because the
// streaming hosts don't allow browser cross-origin requests from this app.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  accountCatalog,
  achievements,
  cloudCatalog,
  getTransferToken,
  pollDeviceCode,
  productDetails,
  signInWithRefreshToken,
  startDeviceCode,
  xcloudCall,
  XboxError,
  type AccountCatalog,
  type DeviceCode,
  type XboxAchievements,
  type Json,
  type XboxSession,
  type XcloudCatalogItem,
  type XcloudProductDetail,
} from "./xbox-api";

export type XResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

function fail(e: unknown, fallback: string): { ok: false; code: string; message: string } {
  if (e instanceof XboxError) return { ok: false, code: e.code, message: e.code === "http" ? fallback : e.message };
  console.error("xbox", e instanceof Error ? e.message : e);
  return { ok: false, code: "http", message: fallback };
}

const refresh = z.string().min(20).max(8000);
const gsToken = z.string().min(20).max(8000);
const baseUri = z.string().url().max(200);
const sessionPath = z.string().regex(/^v5\/sessions\/cloud\/[A-Za-z0-9-]+$/);
const titleId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);

export const xboxStartLogin = createServerFn({ method: "POST" }).handler(async (): Promise<XResult<DeviceCode>> => {
  try {
    return { ok: true, data: await startDeviceCode() };
  } catch (e) {
    return fail(e, "Não foi possível falar com a Microsoft agora.");
  }
});

export const xboxPollLogin = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ deviceCode: z.string().min(10).max(4000) }).parse(i))
  .handler(async ({ data }): Promise<XResult<XboxSession> | { ok: false; code: "pending"; message: string }> => {
    try {
      const ms = await pollDeviceCode(data.deviceCode);
      return { ok: true, data: await signInWithRefreshToken(ms.refresh_token) };
    } catch (e) {
      if (e instanceof XboxError && e.code === "pending") return { ok: false, code: "pending", message: "" };
      return fail(e, "Não foi possível concluir o login.");
    }
  });

export const xboxSignIn = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ refreshToken: refresh }).parse(i))
  .handler(async ({ data }): Promise<XResult<XboxSession>> => {
    try {
      return { ok: true, data: await signInWithRefreshToken(data.refreshToken) };
    } catch (e) {
      return fail(e, "Não foi possível renovar o acesso ao Xbox.");
    }
  });

const ice = z.object({ candidate: z.string().max(1000), sdpMid: z.string().max(20).nullable(), sdpMLineIndex: z.number().int().min(0).max(20).nullable() });
const call = z.discriminatedUnion("op", [
  z.object({ op: z.literal("titles") }),
  z.object({ op: z.literal("mru") }),
  z.object({ op: z.literal("play"), titleId, locale: z.string().regex(/^[a-z]{2}-[A-Z]{2}$/), osName: z.enum(["windows", "android", "tizen"]).optional() }),
  z.object({ op: z.literal("waittime"), titleId }),
  z.object({ op: z.enum(["state", "configuration", "sdp-get", "ice-get", "keepalive", "stop"]), sessionPath }),
  z.object({ op: z.literal("sdp-post"), sessionPath, sdp: z.string().min(10).max(60_000) }),
  z.object({ op: z.literal("ice-post"), sessionPath, candidates: z.array(ice).max(64) }),
]);

export const xcloudApi = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ baseUri, gsToken, call }).parse(i))
  .handler(async ({ data }): Promise<XResult<{ status: number; body: Json }>> => {
    try {
      return { ok: true, data: await xcloudCall(data.baseUri, data.gsToken, data.call) };
    } catch (e) {
      return fail(e, "O Xbox Cloud Gaming não respondeu.");
    }
  });

/** Sent when a session reaches ReadyToConnect: authorises the stream with a Microsoft transfer token. */
export const xcloudConnect = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ baseUri, gsToken, sessionPath, refreshToken: refresh }).parse(i))
  .handler(async ({ data }): Promise<XResult<{ status: number }>> => {
    try {
      const userToken = await getTransferToken(data.refreshToken);
      const r = await xcloudCall(data.baseUri, data.gsToken, { op: "connect", sessionPath: data.sessionPath, userToken });
      return { ok: true, data: { status: r.status } };
    } catch (e) {
      return fail(e, "Não foi possível autorizar a sessão de jogo.");
    }
  });

export const xcloudCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<XResult<XcloudCatalogItem[]>> => {
  try {
    return { ok: true, data: await cloudCatalog() };
  } catch (e) {
    return fail(e, "Não foi possível carregar o catálogo do Xbox Cloud Gaming.");
  }
});

export const xcloudDetails = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ ids: z.array(z.string().regex(/^[A-Z0-9]{12}$/)).min(1).max(60) }).parse(i))
  .handler(async ({ data }): Promise<XResult<XcloudProductDetail[]>> => {
    try {
      return { ok: true, data: await productDetails(data.ids) };
    } catch (e) {
      return fail(e, "Não foi possível carregar os detalhes do jogo.");
    }
  });

/** The cloud catalogue marked with what THIS account can stream, plus Microsoft's recent cloud games. */
export const xcloudAccountCatalog = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ baseUri, gsToken, offering: z.enum(["xgpuweb", "xgpuwebf2p"]) }).parse(i))
  .handler(async ({ data }): Promise<XResult<AccountCatalog>> => {
    try {
      return { ok: true, data: await accountCatalog(data.baseUri, data.gsToken, data.offering) };
    } catch (e) {
      return fail(e, "Não foi possível consultar os jogos da sua conta no Xbox Cloud Gaming.");
    }
  });

/** Real Xbox achievements of the signed-in account (gamerscore, per-game progress, recent unlocks). */
export const xboxAchievements = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ refreshToken: refresh }).parse(i))
  .handler(async ({ data }): Promise<XResult<XboxAchievements>> => {
    try {
      return { ok: true, data: await achievements(data.refreshToken) };
    } catch (e) {
      return fail(e, "Não foi possível carregar as conquistas do Xbox agora.");
    }
  });
