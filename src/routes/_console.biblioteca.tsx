import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Cloud, Download, LayoutGrid, LoaderCircle } from "lucide-react";
import { useMemo, useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { CloudGrid } from "@/components/playnow/xbox/CloudGameTile";
import { Button } from "@/components/ui/button";
import { dedupeByTitle, filterCloudGames, type CloudScope } from "@/lib/cloud-search";
import { XCLOUD_COOP_PRODUCT_IDS } from "@/lib/local-multiplayer";
import { cn } from "@/lib/utils";
import { useIntegrationStatus, useSteamId } from "@/services/hooks";
import { steamOwnedQuery, xcloudDetailsQuery } from "@/services/queries";
import { steamArt } from "@/services/steam/openid";
import { mergeRecent, xboxHistory } from "@/services/xbox/history";
import type { AccountCatalogItem } from "@/services/xbox/xbox-api";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";

const TABS = [
  { id: "xbox", label: "Xbox Cloud Gaming" },
  { id: "steam", label: "Steam" },
  { id: "recentes", label: "Recentes" },
  { id: "favoritos", label: "Favoritos" },
] as const;
type TabId = (typeof TABS)[number]["id"];

interface LibrarySearch {
  aba?: TabId;
}

export const Route = createFileRoute("/_console/biblioteca")({
  validateSearch: (search: Record<string, unknown>): LibrarySearch => {
    const aba = TABS.find((t) => t.id === search["aba"])?.id;
    return aba ? { aba } : {};
  },
  head: () => ({
    meta: [
      { title: "Biblioteca de jogos — Play Now" },
      { name: "description", content: "Jogos reais do Xbox Cloud Gaming disponíveis na sua conta, sua biblioteca Steam, recentes e favoritos." },
      { property: "og:title", content: "Biblioteca de jogos — Play Now" },
      { property: "og:description", content: "Sua coleção real de jogos organizada em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Library,
});

function Library() {
  const navigate = useNavigate({ from: "/biblioteca" });
  const search = Route.useSearch();
  const aba: TabId = search.aba ?? "xbox";
  useConsoleBackground(null, "dim");
  const setTab = (id: TabId) => void navigate({ search: { aba: id }, replace: true });

  return (
    <div className="flex flex-1 animate-pn-fade gap-6 px-[4vw] pb-16 pt-2">
      <aside className="sticky top-6 hidden h-fit flex-col gap-3 md:flex">
        <span className="flex size-11 items-center justify-center rounded-xl bg-selected text-selected-foreground" title="Biblioteca">
          <LayoutGrid className="size-5" />
        </span>
      </aside>

      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-medium">Biblioteca de jogos</h1>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={aba === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative pb-2 text-lg transition-colors outline-none",
                aba === t.id ? "text-foreground" : "text-subtle hover:text-foreground focus-visible:text-foreground",
              )}
            >
              {t.label}
              <span className={cn("absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-selected transition-opacity", aba === t.id ? "opacity-100" : "opacity-0")} />
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3 rounded-xl bg-muted px-4 py-2.5 text-sm text-muted-foreground">
          <Download className="size-4 shrink-0" />
          <span>
            <span className="font-medium text-foreground">Instalação de jogos — Em breve.</span> Instalar pelas plataformas compatíveis direto do Play Now.
          </span>
        </div>

        {aba === "xbox" && <XboxLibrary />}
        {aba === "steam" && <SteamLibrary />}
        {aba === "recentes" && <XboxList kind="recentes" />}
        {aba === "favoritos" && <XboxList kind="favoritos" />}
      </div>
    </div>
  );
}

function SignInHint() {
  return (
    <div className="pn-solid mt-8 flex flex-wrap items-center gap-4 p-6">
      <Cloud className="size-6 shrink-0" />
      <p className="min-w-0 flex-1 text-muted-foreground">Entre com sua conta Microsoft para ver quais jogos do Xbox Cloud Gaming a sua conta pode jogar.</p>
      <Button asChild variant="selected" size="pill">
        <Link to="/xbox">Entrar com Microsoft</Link>
      </Button>
    </div>
  );
}

function XboxLibrary() {
  const catalog = useCloudCatalog();
  const [filter, setFilter] = useState("");
  const [scopeChoice, setScope] = useState<CloudScope | null>(null);
  const [shown, setShown] = useState(60);
  const scope: CloudScope = scopeChoice ?? (catalog.accountChecked ? "account" : "all");
  const list = useMemo(() => dedupeByTitle(filterCloudGames(catalog.items, { query: filter, scope })), [catalog.items, filter, scope]);
  const unlocked = useMemo(() => catalog.items.filter((g) => g.access === "account").length, [catalog.items]);

  return (
    <div className="mt-8">
      {!catalog.signedIn && catalog.loaded && <SignInHint />}
      <div className="mb-4 mt-6 flex flex-wrap items-center gap-3">
        {catalog.accountChecked && (
          <Button variant={scope === "account" ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setScope("account")}>
            Disponíveis para você <span className="text-xs opacity-70">{unlocked}</span>
          </Button>
        )}
        <Button variant={scope === "all" ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setScope("all")}>
          Todo o catálogo da nuvem <span className="text-xs opacity-70">{catalog.items.length || ""}</span>
        </Button>
        <input
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setShown(60);
          }}
          placeholder="Filtrar por nome ou editora"
          aria-label="Filtrar jogos do Xbox Cloud Gaming"
          className="ml-auto h-9 w-64 rounded-full border border-input bg-muted px-4 text-sm outline-none placeholder:text-subtle focus:border-selected"
        />
      </div>
      {catalog.pending ? (
        <p className="flex items-center gap-2 text-subtle">
          <LoaderCircle className="size-5 animate-pn-spin" /> Carregando os jogos reais do Xbox Cloud Gaming…
        </p>
      ) : catalog.error && catalog.items.length === 0 ? (
        <p className="text-warning">{catalog.error}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground">Nenhum jogo encontrado.</p>
      ) : (
        <>
          <CloudGrid games={list.slice(0, shown)} coopIds={XCLOUD_COOP_PRODUCT_IDS} />
          {list.length > shown && (
            <div className="mt-8 flex justify-center">
              <Button variant="console" className="h-11 px-6" onClick={() => setShown((n) => n + 60)}>
                Mostrar mais
              </Button>
            </div>
          )}
        </>
      )}
      <p className="mt-6 text-xs text-subtle">
        {catalog.accountChecked
          ? "“Disponíveis para você” é a resposta da Microsoft para a sua conta. Jogos na nuvem não são jogos comprados: dependem da assinatura."
          : "Catálogo oficial do Xbox Cloud Gaming (Brasil)."}
      </p>
    </div>
  );
}

/** Recent (real launches in Play Now + Microsoft's recent cloud games) or favourite Xbox games. */
function XboxList({ kind }: { kind: "recentes" | "favoritos" }) {
  const profile = useActiveProfile();
  const catalog = useCloudCatalog();
  const ids = useMemo(
    () => (kind === "recentes" ? mergeRecent(xboxHistory(profile.recent), catalog.recent, 30) : xboxHistory(profile.favorites)),
    [kind, profile.recent, profile.favorites, catalog.recent],
  );
  const known = new Map(catalog.items.map((g) => [g.productId, g]));
  const missing = ids.filter((id) => !known.has(id)).slice(0, 60);
  const extra = useQuery({ ...xcloudDetailsQuery(missing), enabled: !catalog.pending && missing.length > 0 });
  const games: Pick<AccountCatalogItem, "productId" | "title" | "poster" | "access">[] = ids.flatMap((id) => {
    const g = known.get(id) ?? (extra.data?.ok ? extra.data.data.find((d) => d.productId === id) : undefined);
    return g ? [{ productId: g.productId, title: g.title, poster: g.poster, access: "access" in g ? g.access : ("unknown" as const) }] : [];
  });

  if (ids.length === 0) {
    return (
      <div className="mt-16 flex flex-col items-center gap-2 text-center text-muted-foreground">
        <p className="text-lg">{kind === "recentes" ? "Nenhum jogo iniciado ainda." : "Nenhum favorito ainda."}</p>
        <p className="text-sm text-subtle">
          {kind === "recentes"
            ? "Os jogos aparecem aqui quando realmente abrem no Play Now (ou quando a Microsoft informa seus jogos recentes na nuvem)."
            : "Abra um jogo do Xbox Cloud Gaming e toque no coração."}
        </p>
      </div>
    );
  }
  return (
    <div className="mt-8">
      <p className="mb-4 text-sm text-muted-foreground">
        {kind === "recentes" ? "Recentes" : "Favoritos"}: {ids.length}
      </p>
      {catalog.pending || extra.isLoading ? (
        <p className="flex items-center gap-2 text-subtle">
          <LoaderCircle className="size-5 animate-pn-spin" /> Carregando…
        </p>
      ) : (
        <CloudGrid games={games} coopIds={XCLOUD_COOP_PRODUCT_IDS} />
      )}
    </div>
  );
}

function SteamLibrary() {
  const steamId = useSteamId();
  const status = useIntegrationStatus();
  const owned = useQuery({ ...steamOwnedQuery(steamId ?? ""), enabled: !!steamId && status.steamKey });
  const [filter, setFilter] = useState("");

  if (!steamId) {
    return (
      <div className="pn-glass mt-8 flex flex-wrap items-center gap-4 rounded-2xl p-6">
        <p className="min-w-0 flex-1 text-muted-foreground">Conecte sua conta Steam para trazer sua biblioteca, tempo de jogo e conquistas reais.</p>
        <Button asChild variant="selected" size="pill">
          <Link to="/servicos/$serviceId" params={{ serviceId: "steam" }}>
            Conectar Steam
          </Link>
        </Button>
      </div>
    );
  }
  if (status.loaded && !status.steamKey) {
    return <p className="mt-8 text-muted-foreground">Conta conectada. A biblioteca aparece assim que a chave da Steam Web API for configurada.</p>;
  }
  if (owned.isPending) {
    return (
      <p className="mt-8 flex items-center gap-2 text-subtle">
        <LoaderCircle className="size-5 animate-pn-spin" /> Carregando sua biblioteca Steam…
      </p>
    );
  }
  if (owned.isError) return <p className="mt-8 text-warning">Não foi possível falar com a Steam agora.</p>;
  if (!owned.data.ok) return <p className="mt-8 text-warning">{owned.data.message}</p>;

  const games = owned.data.data.filter((g) => g.name.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <div className="mt-8">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm text-muted-foreground">Steam: {owned.data.data.length} jogos</p>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filtrar por nome"
          className="h-9 w-56 rounded-full border border-input bg-muted px-4 text-sm outline-none placeholder:text-subtle focus:border-selected"
        />
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
        {games.slice(0, 240).map((g) => (
          <Link key={g.appId} to="/steam/$appId" params={{ appId: String(g.appId) }} className="group flex flex-col gap-2 outline-none" aria-label={g.name}>
            <span className="pn-tile pn-tile-lift block aspect-[2/3] group-hover:shadow-[var(--shadow-selected)] group-focus-visible:shadow-[var(--shadow-selected)]">
              <img
                src={steamArt(g.appId).cover}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith("header.jpg")) img.src = steamArt(g.appId).header;
                }}
              />
            </span>
            <span className="truncate px-0.5 text-sm text-subtle group-hover:text-foreground group-focus-visible:text-foreground">{g.name}</span>
            <span className="px-0.5 text-xs text-subtle">
              {g.playtimeMinutes > 0 ? `${Math.round(g.playtimeMinutes / 6) / 10} h`.replace(".", ",") : "Nunca jogado"}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
