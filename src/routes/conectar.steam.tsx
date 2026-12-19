import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { Button } from "@/components/ui/button";
import { STEAM_CHANNEL, STEAM_MESSAGE, STEAM_PENDING_KEY } from "@/services/hooks";
import { pickOpenIdParams } from "@/services/steam/openid";
import { verifySteamLogin } from "@/services/steam/steam.functions";

// Return page of the official Steam sign-in. In the pop-up it hands the answer back to Play Now;
// after a full-page redirect it finishes the connection itself.
export const Route = createFileRoute("/conectar/steam")({
  head: () => ({
    meta: [
      { title: "Conectando à Steam — Play Now" },
      { name: "description", content: "Concluindo o login oficial da Steam no Play Now." },
      { property: "og:title", content: "Conectando à Steam — Play Now" },
      { property: "og:description", content: "Concluindo o login oficial da Steam." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SteamReturn,
});

function SteamReturn() {
  const { hydrated, activeProfile, connectService } = usePlayNow();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Concluindo a conexão com a Steam…");
  const [done, setDone] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (!hydrated || ran.current) return;
    ran.current = true;
    const params = pickOpenIdParams(window.location.search);
    const redirected = window.sessionStorage.getItem(STEAM_PENDING_KEY) === "redirect";
    window.sessionStorage.removeItem(STEAM_PENDING_KEY);

    if (!params["openid.mode"] || params["openid.mode"] === "cancel") {
      setMessage("O login na Steam foi cancelado.");
      setDone(true);
      return;
    }

    if (!redirected) {
      const payload = { type: STEAM_MESSAGE, params };
      let delivered = false;
      try {
        if (window.opener && window.opener !== window) {
          window.opener.postMessage(payload, window.location.origin);
          delivered = true;
        }
      } catch {
        delivered = false;
      }
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(STEAM_CHANNEL);
        channel.postMessage(payload);
        channel.close();
      }
      if (delivered) {
        setMessage("Conta recebida. Você já pode fechar esta janela.");
        setDone(true);
        window.setTimeout(() => window.close(), 400);
        return;
      }
    }

    // Same-tab flow: verify here and save on the active profile.
    void (async () => {
      const result = await verifySteamLogin({ data: params }).catch(() => null);
      if (!result?.ok) {
        setMessage(result?.message ?? "Não foi possível confirmar o login com a Steam.");
        setDone(true);
        return;
      }
      if (!activeProfile) {
        setMessage("Entre em um perfil do Play Now e conecte a Steam novamente.");
        setDone(true);
        return;
      }
      connectService("steam", result.steamId);
      void navigate({ to: "/servicos/$serviceId", params: { serviceId: "steam" }, replace: true });
    })();
  }, [hydrated, activeProfile, connectService, navigate]);

  return (
    <div className="pn-wallpaper flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      {!done && <LoaderCircle className="size-8 animate-pn-spin text-muted-foreground" />}
      <p className="max-w-md text-lg">{message}</p>
      {done && (
        <Button variant="console" size="pill" onClick={() => (window.opener ? window.close() : void navigate({ to: "/" }))}>
          {window.opener ? "Fechar janela" : "Voltar ao Play Now"}
        </Button>
      )}
    </div>
  );
}
