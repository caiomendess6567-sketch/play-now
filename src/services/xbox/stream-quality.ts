// Stream resolution for Xbox Cloud Gaming. xCloud chooses the stream from the client OS sent when
// a session starts (the same mechanism used by Better xCloud / XStreaming): "windows" = 1080p
// (Play Now's approved default), "android" = 720p, "tizen" = 1080p with a higher bitrate profile.
// It applies when a console is requested, so changing it mid-game needs a new session.
import type { StreamOsName } from "./xbox-api";

export type StreamResolution = "720p" | "1080p" | "1080p-hq";

export const STREAM_RESOLUTIONS: { id: StreamResolution; label: string; detail: string }[] = [
  { id: "720p", label: "720p", detail: "Menos dados e mais estável em redes fracas." },
  { id: "1080p", label: "1080p", detail: "Padrão do Play Now (o mesmo do navegador no Windows)." },
  { id: "1080p-hq", label: "1080p alta qualidade", detail: "Perfil de TV com taxa de dados maior. Pode não aceitar o Jogador 2 em alguns jogos." },
];

export function osNameFor(res: StreamResolution): StreamOsName {
  return res === "720p" ? "android" : res === "1080p-hq" ? "tizen" : "windows";
}

let current: StreamResolution = "1080p";

/** Set by the play page from the profile before a session starts. */
export function setStreamResolution(res: StreamResolution) {
  current = res;
}

/** Extra fields for the "play" request. Empty for the default, so the request stays exactly as approved. */
export function playRequestExtras(): { osName?: StreamOsName } {
  const os = osNameFor(current);
  return os === "windows" ? {} : { osName: os };
}
