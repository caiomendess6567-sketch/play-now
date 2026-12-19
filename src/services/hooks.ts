// Client hooks shared by service screens.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { integrationStatusQuery } from "./queries";
import { buildSteamLoginUrl } from "./steam/openid";
import { verifySteamLogin } from "./steam/steam.functions";

export const STEAM_MESSAGE = "playnow:steam-openid";
export const STEAM_CHANNEL = "playnow-steam";
export const STEAM_PENDING_KEY = "playnow.steamPending";

export function useIntegrationStatus() {
  const q = useQuery(integrationStatusQuery);
  return { steamKey: q.data?.steamKey ?? false, loaded: q.isSuccess };
}

/** SteamID64 linked to the active profile, or null. */
export function useSteamId(): string | null {
  const { activeProfile } = usePlayNow();
  return activeProfile?.connections["steam"]?.accountId ?? null;
}

/** Steam sign-in through the official OpenID page in a pop-up (falls back to a full redirect). */
export function useSteamConnect() {
  const { connectService } = usePlayNow();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const handled = useRef(new Set<string>());

  const finish = useCallback(
    async (params: Record<string, string>) => {
      const nonce = params["openid.response_nonce"] ?? "";
      if (handled.current.has(nonce)) return;
      handled.current.add(nonce);
      setPending(true);
      try {
        const result = await verifySteamLogin({ data: params });
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        connectService("steam", result.steamId);
        await queryClient.invalidateQueries({ queryKey: ["steam"] });
        toast.success("Conta Steam conectada");
      } catch {
        toast.error("Não foi possível falar com a Steam agora. Tente de novo.");
      } finally {
        setPending(false);
      }
    },
    [connectService, queryClient],
  );

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== STEAM_MESSAGE) return;
      void finish(e.data.params as Record<string, string>);
    };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(STEAM_CHANNEL) : null;
    if (channel) channel.onmessage = (e) => e.data?.type === STEAM_MESSAGE && void finish(e.data.params);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      channel?.close();
    };
  }, [finish]);

  const start = useCallback(() => {
    const url = buildSteamLoginUrl(window.location.origin);
    const popup = window.open(url, "playnow-steam", "popup,width=820,height=780");
    if (!popup) {
      window.sessionStorage.setItem(STEAM_PENDING_KEY, "redirect");
      window.location.assign(url);
    }
  }, []);

  return { start, pending, finish };
}

export function openExternal(url: string) {
  if (url.startsWith("steam://")) {
    window.location.href = url;
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
