import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Clock3, Cloud, Compass, Gamepad2, Heart, LayoutGrid, Plus, Sparkles, Trophy, Users } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { GameCarousel, type CarouselItem } from "@/components/playnow/console/GameCarousel";
import { ConsoleCard } from "@/components/playnow/console/InfoCards";
import { HomeWidgets } from "@/components/playnow/console/HomeWidgets";
import { NewsHub } from "@/components/playnow/console/NewsHub";
import { useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { ServiceLogo } from "@/components/playnow/services/ServiceLogo";
import { Button } from "@/components/ui/button";
import { LOCAL_MULTIPLAYER } from "@/data/local-multiplayer";
import { openExternal, useIntegrationStatus, useSteamId } from "@/services/hooks";
import { steamRecentQuery, xcloudDetailsQuery } from "@/services/queries";
import { getService } from "@/services/registry";
import { steamArt, steamRunUrl } from "@/services/steam/openid";
import type { SteamOwnedGame } from "@/services/steam/steam.functions";
import type { ServiceDefinition } from "@/services/types";
import { mergeRecent, xboxHistory, xboxHistoryId } from "@/services/xbox/history";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";
import type { AccountCatalogItem } from "@/services/xbox/xbox-api";

export const Route = createFileRoute("/_console/jogos")({
  head: () => ({
    meta: [
      { title: "Jogos — Play Now" },
      { name: "description", content: "Seus jogos recentes, com destaque, fundo dinâmico e acesso rápido à biblioteca." },
      { property: "og:title", content: "Jogos — Play Now" },
      { property: "og:description", content: "Seus jogos recentes em uma interface de console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesHome,
});

const EXPLORE_ID = "__explorar";
const HUB_ID = "__para-voce";
const LOCAL_ID = "__multiplayer";
const LIBRARY_ID = "__biblioteca";
const STEAM_PREFIX = "steam:";
const SERVICE_PREFIX = "svc:";
const XBOX_PREFIX = "xbox:";
const MAX_RECENT = 10;

// Remembered while the app is open so returning to Jogos keeps the selection.
let lastSelectedId: string | null = null;

function GamesHome() {
  const profile = useActiveProfile();
  const navigate = useNavigate();
  const primaryRef = useRef<HTMLButtonElement>(null);

  const steamId = useSteamId();
  const status = useIntegrationStatus();
  const steamRecent = useQuery({ ...steamRecentQuery(steamId ?? ""), enabled: !!steamId && status.steamKey });
  const steamGames = useMemo(() => (steamRecent.data?.ok ? steamRecent.data.data.slice(0, MAX_RECENT) : []), [steamRecent.data]);
  const shortcuts = useMemo(
    () => profile.shortcuts.map(getService).filter((s): s is ServiceDefinition => !!s),
    [profile.shortcuts],
  );

  // Real cloud games only: launched in Play Now (written when video appeared) + Microsoft's recents.
  const cloud = useCloudCatalog();
  const cloudById = useMemo(() => new Map(cloud.items.map((g) => [g.productId, g])), [cloud.items]);
  const recent = useMemo(
    () =>
      mergeRecent(xboxHistory(profile.recent), cloud.recent, MAX_RECENT)
        .map((id) => cloudById.get(id))
        .filter((g): g is AccountCatalogItem => !!g),
    [profile.recent, cloud.recent, cloudById],
  );

  // Biblioteca hero: the user's real cloud games (favorites first, then recent) as covers.
  const libraryGames = useMemo(
    () =>
      Array.from(new Set([...xboxHistory(profile.favorites), ...recent.map((g) => g.productId)]))
        .map((id) => cloudById.get(id))
        .filter((g): g is AccountCatalogItem => !!g && !!(g.tile || g.poster))
        .slice(0, 5),
    [profile.favorites, recent, cloudById],
  );

  const items: CarouselItem[] = useMemo(
    () => [
      {
        id: EXPLORE_ID,
        label: "Explorar",
        content: (
          <span className="flex h-full w-full items-center justify-center bg-brand">
            <Compass className="size-1/2 text-primary-foreground" strokeWidth={1.5} />
          </span>
        ),
      },
      ...steamGames.map((g) => ({
        id: `${STEAM_PREFIX}${g.appId}`,
        label: g.name,
        content: <SteamCover appId={g.appId} />,
      })),
      ...recent.map((g) => ({
        id: xboxHistoryId(g.productId),
        label: g.title,
        content: g.tile || g.poster ? <img src={`${g.tile ?? g.poster}?w=240`} alt="" className="h-full w-full object-cover" draggable={false} /> : <Cloud className="size-1/2" />,
      })),
      {
        id: HUB_ID,
        label: "Para você",
        content: (
          <span className="pn-wallpaper flex h-full w-full items-center justify-center">
            <Sparkles className="size-1/2" strokeWidth={1.4} />
          </span>
        ),
      },
      ...shortcuts.map((svc) => ({
        id: `${SERVICE_PREFIX}${svc.id}`,
        label: svc.name,
        content: <ServiceLogo service={svc} className="h-full w-full" />,
      })),
      {
        id: LOCAL_ID,
        label: "Multiplayer Local",
        content: (
          <span className="flex h-full w-full items-center justify-center pn-glass">
            <Users className="size-1/2" strokeWidth={1.5} />
          </span>
        ),
      },
      {
        id: LIBRARY_ID,
        label: "Biblioteca de jogos",
        content: (
          <span className="flex h-full w-full items-center justify-center pn-glass">
            <LayoutGrid className="size-1/2" strokeWidth={1.5} />
          </span>
        ),
      },
    ],
    [recent, steamGames, shortcuts],
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (lastSelectedId && items.some((i) => i.id === lastSelectedId)) return lastSelectedId;
    return items.find((i) => i.id.startsWith(STEAM_PREFIX) || i.id.startsWith(XBOX_PREFIX))?.id ?? HUB_ID;
  });
  const select = useCallback((id: string) => {
    lastSelectedId = id;
    setSelectedId(id);
  }, []);
  // A selection can disappear (shortcut removed, demo hidden): fall back to "Para você".
  const current = items.some((i) => i.id === selectedId) ? selectedId : HUB_ID;

  const selectedCloud = current.startsWith(XBOX_PREFIX) ? recent.find((g) => xboxHistoryId(g.productId) === current) : undefined;
  const cloudDetails = useQuery(xcloudDetailsQuery(selectedCloud ? [selectedCloud.productId] : []));
  const cloudHero = cloudDetails.data?.ok ? (cloudDetails.data.data[0]?.hero ?? null) : null;
  const selectedSteam = current.startsWith(STEAM_PREFIX) ? steamGames.find((g) => `${STEAM_PREFIX}${g.appId}` === current) : undefined;
  const selectedService = current.startsWith(SERVICE_PREFIX) ? getService(current.slice(SERVICE_PREFIX.length)) : undefined;
  useConsoleBackground(selectedCloud ? cloudHero : selectedSteam ? steamArt(selectedSteam.appId).hero : null, "hero");

  const open = useCallback(
    (id: string) => {
      if (id === EXPLORE_ID) void navigate({ to: "/explorar" });
      else if (id === LIBRARY_ID) void navigate({ to: "/biblioteca" });
      else if (id === LOCAL_ID) void navigate({ to: "/multiplayer-local" });
      else if (id === HUB_ID) primaryRef.current?.focus();
      else if (id.startsWith(STEAM_PREFIX)) void navigate({ to: "/steam/$appId", params: { appId: id.slice(STEAM_PREFIX.length) } });
      else if (id.startsWith(SERVICE_PREFIX)) void navigate({ to: "/servicos/$serviceId", params: { serviceId: id.slice(SERVICE_PREFIX.length) } });
      else if (id.startsWith(XBOX_PREFIX)) void navigate({ to: "/xbox/$productId", params: { productId: id.slice(XBOX_PREFIX.length) } });
    },
    [navigate],
  );

  const focusPrimary = useCallback(() => primaryRef.current?.focus(), []);

  return (
    <div className="flex flex-col">
      <section className="flex h-[calc(100svh-5rem)] min-h-[34rem] flex-col">
        <GameCarousel items={items} selectedId={current} onSelect={select} onOpen={open} onFocusPrimary={focusPrimary} />
        <div className="mt-auto px-[4vw] pb-[clamp(6.5rem,16vh,10rem)]" data-carousel-primary>
          {selectedCloud ? (
            <CloudHero key={current} game={selectedCloud} primaryRef={primaryRef} />
          ) : selectedSteam ? (
            <SteamHero key={current} game={selectedSteam} primaryRef={primaryRef} />
          ) : selectedService ? (
            <SimpleHero
              key={current}
              title={selectedService.name}
              text={selectedService.tagline}
              action={selectedService.id === "youtube" ? "Abrir YouTube" : selectedService.id === "xbox-cloud" ? "Jogar na nuvem" : (selectedService.openLabel ?? "Abrir")}
              onAction={() =>
                selectedService.id === "youtube"
                  ? void navigate({ to: "/youtube" })
                  : selectedService.id === "xbox-cloud"
                    ? void navigate({ to: "/xbox" })
                    : selectedService.openUrl && openExternal(selectedService.openUrl)
              }
              primaryRef={primaryRef}
            />
          ) : current === HUB_ID ? (
            <WelcomeHero key="hub" name={profile.name} steamConnected={!!steamId} primaryRef={primaryRef} />
          ) : current === LOCAL_ID ? (
            <SimpleHero
              key="local"
              title="Multiplayer Local"
              text="Jogos com multijogador local confirmado — inclusive no Xbox Cloud Gaming dentro do Play Now, com dois controles."
              action="Ver jogos"
              onAction={() => open(LOCAL_ID)}
              primaryRef={primaryRef}
            />
          ) : current === LIBRARY_ID ? (
            <SimpleHero
              key="lib"
              above={<LibraryCovers games={libraryGames} onOpenLibrary={() => open(LIBRARY_ID)} />}
              title="Biblioteca de jogos"
              text={
                cloud.accountChecked
                  ? `${cloud.items.filter((g) => g.access === "account").length} jogos do Xbox Cloud Gaming liberados na sua conta${steamId ? " · sua biblioteca Steam" : ""}`
                  : steamId
                    ? "Xbox Cloud Gaming, sua biblioteca Steam e seus favoritos"
                    : "Jogos reais do Xbox Cloud Gaming e da sua Steam"
              }
              action="Abrir biblioteca"
              onAction={() => open(LIBRARY_ID)}
              primaryRef={primaryRef}
            />
          ) : (
            <SimpleHero
              key="exp"
              title="Explorar"
              text="Conecte plataformas, ative extensões e descubra o que cada serviço permite."
              action="Abrir Explorar"
              onAction={() => open(EXPLORE_ID)}
              primaryRef={primaryRef}
            />
          )}
        </div>
      </section>

      <div className="relative -mt-24 flex flex-col gap-6 pb-16">
        {current === HUB_ID ? (
          <NewsHub />
        ) : (
          <HomeWidgets
            cloudCount={cloud.accountChecked ? cloud.items.filter((g) => g.access === "account").length : null}
            libraryThumb={recent[0]?.tile || recent[0]?.poster ? `${recent[0].tile ?? recent[0].poster}?w=200` : steamGames[0] ? steamArt(steamGames[0].appId).cover : null}
          />
        )}
        {selectedSteam ? (
          <section className="px-[4vw]">
            <SteamCards key={current} game={selectedSteam} />
          </section>
        ) : current === LOCAL_ID ? (
          <section className="px-[4vw]">
            <LocalCards />
          </section>
        ) : current === LIBRARY_ID ? (
          <section className="px-[4vw]">
            <LibraryCards favorites={xboxHistory(profile.favorites).length} cloudCount={cloud.accountChecked ? cloud.items.filter((g) => g.access === "account").length : null} />
          </section>
        ) : null}
      </div>
    </div>
  );
}

function SteamCover({ appId }: { appId: number }) {
  const art = steamArt(appId);
  const [src, setSrc] = useState(art.cover);
  return (
    <img
      src={src}
      alt=""
      className="h-full w-full object-cover object-top"
      draggable={false}
      onError={() => setSrc((s) => (s === art.header ? s : art.header))}
    />
  );
}

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.round(minutes / 6) / 10} h`.replace(".", ",");
}

function SteamHero({ game, primaryRef }: { game: SteamOwnedGame; primaryRef: RefObject<HTMLButtonElement | null> }) {
  const [logoOk, setLogoOk] = useState(true);
  return (
    <div className="flex animate-pn-rise items-end justify-between gap-8">
      <div className="max-w-2xl">
        {logoOk ? (
          <img
            src={steamArt(game.appId).logo}
            alt={game.name}
            onError={() => setLogoOk(false)}
            className="pn-logo-shadow h-[clamp(5.5rem,19vh,11rem)] w-auto max-w-[min(34rem,70vw)] object-contain object-left"
          />
        ) : (
          <p className="pn-text-shadow text-5xl font-light tracking-tight">{game.name}</p>
        )}
        <p className="pn-text-shadow mt-5 text-lg text-foreground">Na sua biblioteca Steam</p>
        <div className="mt-6 flex items-center gap-3">
          <Button ref={primaryRef} variant="console" size="pill" className="w-56" onClick={() => openExternal(steamRunUrl(game.appId))}>
            Jogar
          </Button>
          <Button asChild variant="console" size="pill" className="px-6">
            <Link to="/steam/$appId" params={{ appId: String(game.appId) }}>
              Detalhes
            </Link>
          </Button>
        </div>
      </div>
      <div className="hidden gap-2 md:flex">
        <span className="pn-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">
          <Clock3 className="size-3.5" /> {hours(game.playtimeMinutes)}
        </span>
        <span className="pn-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">Steam</span>
      </div>
    </div>
  );
}

function SteamCards({ game }: { game: SteamOwnedGame }) {
  return (
    <div className="grid animate-pn-rise gap-4 sm:grid-cols-3">
      <ConsoleCard title="Tempo de jogo" icon={<Clock3 className="size-4" />}>
        <p className="text-4xl font-light tabular-nums">{hours(game.playtimeMinutes)}</p>
        <p className="mt-2 text-xs text-subtle">Total na Steam · dado real da sua conta</p>
      </ConsoleCard>
      <ConsoleCard title="Últimas 2 semanas" icon={<Gamepad2 className="size-4" />}>
        <p className="text-4xl font-light tabular-nums">{hours(game.playtime2WeeksMinutes)}</p>
        <p className="mt-2 text-xs text-subtle">Jogos recentes da Steam</p>
      </ConsoleCard>
      <Link to="/steam/$appId" params={{ appId: String(game.appId) }} className="rounded-2xl outline-none transition hover:-translate-y-1 focus-visible:shadow-[var(--shadow-selected)]">
        <ConsoleCard title="Conquistas e detalhes" icon={<Trophy className="size-4" />} className="h-full">
          <p className="text-sm text-muted-foreground">Conquistas, compatibilidade com GeForce NOW e multijogador local.</p>
        </ConsoleCard>
      </Link>
    </div>
  );
}

function WelcomeHero({ name, steamConnected, primaryRef }: { name: string; steamConnected: boolean; primaryRef: RefObject<HTMLButtonElement | null> }) {
  const navigate = useNavigate();
  return (
    <div className="max-w-2xl animate-pn-rise">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">Para você</p>
      <h1 className="mt-3 text-5xl font-light tracking-tight">Olá, {name}</h1>
      <p className="mt-4 text-lg text-muted-foreground">Novidades oficiais do Xbox: anúncios, promoções da Xbox Store e o que chega e sai do Game Pass.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button
          ref={primaryRef}
          variant="console"
          size="pill"
          className="w-56"
          onClick={() => {
            const first = document.querySelector<HTMLElement>(".pn-news .pn-news-card, .pn-news .pn-news-empty button");
            first?.focus({ preventScroll: true });
            document.querySelector(".pn-news")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          Ver novidades
        </Button>
        <Button
          variant="console"
          size="pill"
          className="px-6"
          onClick={() =>
            steamConnected ? void navigate({ to: "/biblioteca", search: { aba: "steam" } }) : void navigate({ to: "/servicos/$serviceId", params: { serviceId: "steam" } })
          }
        >
          {steamConnected ? "Biblioteca Steam" : "Conectar Steam"}
        </Button>
      </div>
    </div>
  );
}

function LocalCards() {
  const picks = LOCAL_MULTIPLAYER.filter((g): g is typeof g & { steamAppId: number } => !!g.steamAppId).slice(0, 6);
  return (
    <div className="grid animate-pn-rise grid-cols-3 gap-4 sm:grid-cols-6">
      {picks.map((g) => (
        <Link key={g.id} to="/multiplayer-local" className="pn-tile pn-tile-lift aspect-[2/3] outline-none" aria-label={g.title}>
          <img src={steamArt(g.steamAppId).cover} alt="" loading="lazy" className="h-full w-full object-cover" />
        </Link>
      ))}
    </div>
  );
}

function CloudHero({ game, primaryRef }: { game: AccountCatalogItem; primaryRef: RefObject<HTMLButtonElement | null> }) {
  const navigate = useNavigate();
  return (
    <div className="flex animate-pn-rise items-end justify-between gap-8">
      <div className="max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">Xbox Cloud Gaming</p>
        <h1 className="pn-text-shadow mt-3 text-5xl font-light tracking-tight">{game.title}</h1>
        <p className="pn-text-shadow mt-3 text-lg text-foreground">
          {game.access === "account" ? "Disponível na sua conta" : game.access === "subscription" ? "Não liberado na sua conta" : game.publisher}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Button ref={primaryRef} variant="console" size="pill" className="w-56" onClick={() => void navigate({ to: "/xbox/jogar/$productId", params: { productId: game.productId } })}>
            Jogar
          </Button>
          <Button asChild variant="console" size="pill" className="px-6">
            <Link to="/xbox/$productId" params={{ productId: game.productId }}>
              Detalhes
            </Link>
          </Button>
        </div>
      </div>
      <div className="hidden gap-2 md:flex">
        {game.categories.slice(0, 2).map((g) => (
          <span key={g} className="pn-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">
            {g}
          </span>
        ))}
      </div>
    </div>
  );
}

function SimpleHero({
  title,
  text,
  action,
  onAction,
  primaryRef,
  above,
}: {
  above?: ReactNode;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
  primaryRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className="animate-pn-rise">
      {above}
      <h1 className="max-w-2xl text-5xl font-light tracking-tight">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{text}</p>
      <Button ref={primaryRef} variant="console" size="pill" className="mt-6 w-56" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
}

function LibraryCards({ favorites, cloudCount }: { favorites: number; cloudCount: number | null }) {
  const cards = [
    { aba: "xbox" as const, title: "Xbox Cloud Gaming", value: cloudCount, unit: "liberados na sua conta", icon: Cloud },
    { aba: "favoritos" as const, title: "Favoritos", value: favorites, unit: "jogos", icon: Heart },
  ];
  return (
    <div className="grid animate-pn-rise gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <Link key={c.aba} to="/biblioteca" search={{ aba: c.aba }} className="rounded-2xl outline-none transition hover:-translate-y-1 focus-visible:shadow-[var(--shadow-selected)]">
          <ConsoleCard title={c.title} icon={<c.icon className="size-4" />}>
            <p className="text-4xl font-light tabular-nums">{c.value ?? "—"}</p>
            <p className="mt-1 text-xs text-subtle">{c.value === null ? "entre com a Microsoft para ver" : c.unit}</p>
          </ConsoleCard>
        </Link>
      ))}
    </div>
  );
}

/** Biblioteca selected on the home row: the user's real cloud game covers plus a "+" tile that opens the library. */
function LibraryCovers({ games, onOpenLibrary }: { games: AccountCatalogItem[]; onOpenLibrary: () => void }) {
  return (
    <div className="pn-library-covers" aria-label="Seus jogos">
      {games.map((g) => (
        <Link key={g.productId} to="/xbox/$productId" params={{ productId: g.productId }} className="pn-library-cover" aria-label={g.title}>
          <img src={`${g.tile ?? g.poster}?w=360`} alt="" className="h-full w-full object-cover" draggable={false} />
        </Link>
      ))}
      <button type="button" className="pn-library-cover pn-library-add" onClick={onOpenLibrary} aria-label="Abrir a biblioteca e adicionar jogos">
        <Plus className="size-12" strokeWidth={1.4} />
      </button>
    </div>
  );
}
