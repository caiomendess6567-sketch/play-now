import { createFileRoute } from "@tanstack/react-router";
import { Cloud, LoaderCircle, LogOut, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { FavoriteToggle } from "@/components/playnow/services/FavoriteShortcuts";
import { XboxSignInDialog } from "@/components/playnow/xbox/XboxSignIn";
import { CloudGrid } from "@/components/playnow/xbox/CloudGameTile";
import { Button } from "@/components/ui/button";
import { dedupeByTitle, filterCloudGames, type CloudScope } from "@/lib/cloud-search";
import { findLocalGameByXcloudProduct, XCLOUD_COOP_PRODUCT_IDS } from "@/lib/local-multiplayer";
import { getService } from "@/services/registry";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";
import { useXboxAccount } from "@/services/xbox/use-xbox";
import xboxArt from "@/assets/promotions/xbox-cloud.jpg";

export const Route = createFileRoute("/_console/xbox/")({
  head: () => ({
    meta: [
      { title: "Xbox Cloud Gaming — Play Now" },
      { name: "description", content: "Jogue Game Pass na nuvem dentro do Play Now, com login oficial da Microsoft e multijogador local com dois controles." },
      { property: "og:title", content: "Xbox Cloud Gaming — Play Now" },
      { property: "og:description", content: "Catálogo oficial do Xbox Cloud Gaming e streaming dentro do Play Now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: XboxHub,
});

const PAGE = 48;

function XboxHub() {
  const service = getService("xbox-cloud")!;
  const xbox = useXboxAccount();
  const catalog = useCloudCatalog();
  const [filter, setFilter] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [scopeChoice, setScope] = useState<CloudScope | null>(null);
  // Default to "what I can play" once Microsoft confirmed it for this account.
  const scope: CloudScope = scopeChoice ?? (catalog.accountChecked ? "account" : "all");
  useConsoleBackground(xboxArt, "dim", "game");

  const all = catalog.items;
  const unlocked = useMemo(() => all.filter((g) => g.access === "account").length, [all]);
  const coop = useMemo(() => {
    // One tile per game: the Series X|S and Xbox One editions are separate products.
    const seen = new Set<string>();
    return all
      .filter((g) => XCLOUD_COOP_PRODUCT_IDS.includes(g.productId))
      .sort((x, y) => XCLOUD_COOP_PRODUCT_IDS.indexOf(x.productId) - XCLOUD_COOP_PRODUCT_IDS.indexOf(y.productId))
      .filter((g) => {
        const key = findLocalGameByXcloudProduct(g.productId)?.id ?? g.productId;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [all]);
  const list = useMemo(() => dedupeByTitle(filterCloudGames(all, { query: filter, scope })), [all, filter, scope]);

  return (
    <div className="flex animate-pn-fade flex-col gap-10 px-[4vw] pb-16 pt-2">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <img src={service.logo} alt="Xbox Cloud Gaming" className="pn-logo-shadow h-14 w-auto object-contain object-left" />
          <h1 className="sr-only">Xbox Cloud Gaming</h1>
          <p className="pn-text-shadow mt-4 text-lg">Jogue o Game Pass na nuvem sem sair do Play Now — em tela cheia, com seus controles.</p>
        </div>
        <div className="pn-glass flex flex-wrap items-center gap-3 rounded-2xl p-4">
          {!xbox.loaded ? (
            <LoaderCircle className="size-5 animate-pn-spin" />
          ) : xbox.account ? (
            <>
              <span className="flex size-10 items-center justify-center rounded-full bg-online/20">
                <Cloud className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-medium">{xbox.account.gamertag ?? "Conta Microsoft"}</span>
                <span className="block text-xs text-subtle">Conectado neste navegador</span>
              </span>
              <Button variant="consoleGhost" size="sm" className="h-9 gap-2 px-3" onClick={xbox.signOut}>
                <LogOut /> Sair
              </Button>
            </>
          ) : (
            <>
              <span className="text-sm text-muted-foreground">Entre para jogar</span>
              <Button variant="selected" className="h-10 px-5" onClick={() => void xbox.startLogin()}>
                Entrar com Microsoft
              </Button>
            </>
          )}
          <FavoriteToggle id="xbox-cloud" name="Xbox Cloud Gaming" className="size-10" />
        </div>
      </header>

      {coop.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4" /> Multijogador local com dois controles
          </h2>
          <CloudGrid games={coop} coopIds={XCLOUD_COOP_PRODUCT_IDS} />
        </section>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Quais jogos mostrar">
            {catalog.accountChecked && (
              <Button variant={scope === "account" ? "selected" : "console"} size="sm" className="h-9 px-4" role="tab" aria-selected={scope === "account"} onClick={() => { setScope("account"); setShown(PAGE); }}>
                Disponíveis para você <span className="text-xs opacity-70">{unlocked}</span>
              </Button>
            )}
            <Button variant={scope === "all" ? "selected" : "console"} size="sm" className="h-9 px-4" role="tab" aria-selected={scope === "all"} onClick={() => { setScope("all"); setShown(PAGE); }}>
              Todo o catálogo da nuvem <span className="text-xs opacity-70">{all.length || ""}</span>
            </Button>
          </div>
          <label className="relative w-full max-w-sm">
            <span className="sr-only">Filtrar jogos</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <input
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setShown(PAGE);
              }}
              placeholder="Buscar jogo ou editora"
              className="h-10 w-full rounded-full border border-input bg-muted pl-11 pr-4 text-sm outline-none focus:border-selected focus:bg-accent"
            />
          </label>
        </div>
        {catalog.pending ? (
          <p className="flex items-center gap-2 text-subtle">
            <LoaderCircle className="size-5 animate-pn-spin" /> Carregando o catálogo oficial…
          </p>
        ) : catalog.error && all.length === 0 ? (
          <p className="text-warning">{catalog.error}</p>
        ) : list.length === 0 ? (
          <p className="text-muted-foreground">{filter.trim() ? `Nenhum jogo encontrado para “${filter.trim()}”.` : "Nenhum jogo liberado nesta conta."}</p>
        ) : (
          <>
            <CloudGrid games={list.slice(0, shown)} coopIds={XCLOUD_COOP_PRODUCT_IDS} />
            {list.length > shown && (
              <div className="mt-8 flex justify-center">
                <Button variant="console" className="h-11 px-6" onClick={() => setShown((n) => n + PAGE)}>
                  Mostrar mais
                </Button>
              </div>
            )}
          </>
        )}
        <p className="mt-6 text-xs text-subtle">
          {catalog.accountChecked
            ? "“Disponíveis para você” vem da própria Microsoft para a sua conta (assinatura e jogos liberados). Jogos marcados “Requer assinatura” estão na nuvem, mas não liberados para você — não são jogos comprados."
            : catalog.signedIn
              ? `Catálogo oficial do Xbox Cloud Gaming (Brasil).${catalog.error ? ` ${catalog.error}` : ""}`
              : "Catálogo público oficial do Xbox Cloud Gaming (Brasil). Entre com a Microsoft para ver o que a sua conta pode jogar."}{" "}
          Streaming baseado no projeto de código aberto{" "}
          <a href="https://github.com/Geocld/XStreaming" target="_blank" rel="noreferrer" className="underline underline-offset-4">
            XStreaming
          </a>{" "}
          (AGPL-3.0).
        </p>
      </section>

      <XboxSignInDialog state={xbox.login} onCancel={xbox.cancelLogin} onRetry={() => void xbox.startLogin()} />
    </div>
  );
}
