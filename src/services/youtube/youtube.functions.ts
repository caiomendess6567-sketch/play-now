// In-app YouTube data (search, channels, video details) — server side, so the browser never hits
// YouTube's JSON endpoints directly (they are not CORS-enabled). Playback uses the official embed.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { ytChannel, ytSearch, ytWatch, type YtChannelPage, type YtPage, type YtWatch } from "./innertube";

export type YtResult<T> = { ok: true; data: T } | { ok: false; message: string };

const FAIL = "Não foi possível carregar o YouTube agora. Tente de novo em instantes.";

export const youtubeSearch = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ q: z.string().trim().max(150).default(""), continuation: z.string().max(4000).nullish() }).parse(input),
  )
  .handler(async ({ data }): Promise<YtResult<YtPage>> => {
    if (!data.q && !data.continuation) return { ok: true, data: { items: [], continuation: null } };
    try {
      return { ok: true, data: await ytSearch(data.q, data.continuation) };
    } catch (e) {
      console.error("youtubeSearch", e);
      return { ok: false, message: FAIL };
    }
  });

export const youtubeChannel = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().regex(/^UC[\w-]{10,40}$/), continuation: z.string().max(4000).nullish() }).parse(input),
  )
  .handler(async ({ data }): Promise<YtResult<YtChannelPage>> => {
    try {
      return { ok: true, data: await ytChannel(data.id, data.continuation) };
    } catch (e) {
      console.error("youtubeChannel", e);
      return { ok: false, message: FAIL };
    }
  });

export const youtubeWatch = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ id: z.string().regex(/^[\w-]{11}$/) }).parse(input))
  .handler(async ({ data }): Promise<YtResult<YtWatch>> => {
    try {
      return { ok: true, data: await ytWatch(data.id) };
    } catch (e) {
      console.error("youtubeWatch", e);
      return { ok: false, message: FAIL };
    }
  });
