import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BadgeCheck, Clock3, CloudCog, ExternalLink, Gamepad2, Images, LoaderCircle, Lock, Trophy, Users } from "lucide-react";
import { useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ConsoleCard, ProgressBar } from "@/components/playnow/console/InfoCards";
import { Lightbox } from "@/components/playnow/console/Lightbox";
import { PlayerIndicator } from "@/components/playnow/controller/PlayerIndicator";
import { Button } from "@/components/ui/button";
import { confirmedLocalPlayers, findLocalGameBySteamId } from "@/lib/local-multiplayer";
import { openExternal, useIntegrationStatus, useSteamId } from "@/services/hooks";
import { geforceNowQuery, steamAchievementsQuery, steamOwnedQuery, steamStoreAppQuery } from "@/services/queries";
import { steamArt, steamRunUrl } from "@/services/steam/openid";

export const Route = createFileRoute("/_console/steam/$appId")({
  loader: async ({ params, context }) => {
    const appId = Number(params.appId);
    if (!Number.isInteger(appId) || appId <= 0) throw notFound();
    const app = await context.queryClient.ensureQueryData(steamStoreAppQuery(appId));
    if (!app) throw notFound();
    return { appId, name: app.name, description: app.shortDescription };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Play Now` : "Jogo Steam — Play Now";
    const description = loaderData?.description || "Detalhes do jogo na Steam.";
    const image = loaderData ? steamArt(loaderData.appId).hero : null;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <p className="text-2xl font-light">Jogo não encontrado na loja Steam</p>
      <Button asChild variant="console" size="pill">
        <Link to="/biblioteca">Ir para a biblioteca</Link>
      </Button>
    </div>
  ),
  component: SteamGame,
});

function formatHours(minutes: number): string {
  if (minutes <= 0) return "Nunca jogado";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.round(minutes / 6) / 10} h`.replace(".", ",");
}

function SteamGame() {
  const { appId } = Route.useLoaderData();
  const { data: app } = useSuspenseQuery(steamStoreAppQuery(appId));
  const steamId = useSteamId();
  const status = useIntegrationStatus();
  const art = steamArt(appId);
  const [logoOk, setLogoOk] = useState(true);
  const [shot, setShot] = useState<number | null>(null);
  useConsoleBackground(art.hero, "hero");

  const canRead = !!steamId && status.steamKey;
  const owned = useQuery({ ...steamOwnedQuery(steamId ?? ""), enabled: canRead });
  const mine = owned.data?.ok ? owned.data.data.find((g) => g.appId === appId) : undefined;
  const achievements = useQuery({ ...steamAchievementsQuery(steamId ?? "", appId), enabled: canRead && !!mine });
  const gfn = useQuery(geforceNowQuery([appId]));
  const local = findLocalGameBySteamId(appId);
  const players = confirmedLocalPlayers(local, "steam", app?.categoryIds ?? null);

  if (!app) return null;
  const images = app.screenshots.map((src, i) => ({ src, caption: `${app.name} — imagem ${i + 1}` }));
  const unlocked = achievements.data?.ok ? achievements.data.data.filter((a) => a.achieved).length : 0;
  const total = achievements.data?.ok ? achievements.data.data.length : 0;

  return (
    <div className="flex flex-col">
      <section className="flex min-h-[calc(100svh-5rem)] flex-col px-[4vw] pb-12">
        <div className="mt-auto flex animate-pn-rise flex-wrap items-end justify-between gap-8">
          <div className="max-w-2xl">
            {logoOk ? (
              <img
                src={art.logo}
                alt={app.name}
                onError={() => setLogoOk(false)}
                className="pn-logo-shadow h-[clamp(6rem,22vh,13rem)] w-auto max-w-[min(38rem,80vw)] object-contain object-left"
              />
            ) : (
              <p className="pn-text-shadow text-6xl font-light tracking-tight">{app.name}</p>
            )}
            <h1 className="sr-only">{app.name}</h1>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="pn-glass rounded-md px-2 py-0.5 text-xs font-semibold">Steam</span>
              {mine && <span className="pn-glass rounded-md px-2 py-0.5 text-xs font-semibold">Na sua biblioteca</span>}
              <span className="pn-text-shadow text-muted-foreground">{app.genres.join(" · ")}</span>
            </div>
            <p className="pn-text-shadow mt-4 text-lg">{app.shortDescription}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button variant="console" size="pill" className="w-56" onClick={() => openExternal(steamRunUrl(appId))} data-autofocus>
                Jogar
              </Button>
              <PlayerIndicator players={players} />
              <Button variant="console" size="round" aria-label="Ver na loja Steam" title="Ver na loja Steam" onClick={() => openExternal(`https://store.steampowered.com/app/${appId}`)}>
                <ExternalLink />
              </Button>
            </div>
            <p className="pn-text-shadow mt-3 text-xs text-subtle">“Jogar” abre o aplicativo Steam deste computador.</p>
          </div>
        </div>
      </section>

      <div className="relative flex flex-col gap-10 bg-gradient-to-b from-transparent to-background px-[4vw] pb-20">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <ConsoleCard title="Tempo de jogo" icon={<Clock3 className="size-4" />}>
            {mine ? (
              <>
                <p className="text-4xl font-light tabular-nums">{formatHours(mine.playtimeMinutes)}</p>
                <p className="mt-2 text-xs text-subtle">
                  {mine.playtime2WeeksMinutes > 0 ? `${formatHours(mine.playtime2WeeksMinutes)} nas últimas 2 semanas · ` : ""}Dados reais da Steam
                </p>
              </>
            ) : (
              <SteamDataHint steamId={steamId} keyConfigured={status.steamKey} loading={owned.isFetching} ownedOk={owned.data?.ok} />
            )}
          </ConsoleCard>
          <ConsoleCard title="Conquistas" icon={<Trophy className="size-4" />}>
            {achievements.data?.ok ? (
              <>
                <p className="text-4xl font-light tabular-nums">
                  {unlocked}
                  <span className="text-lg text-subtle">/{total}</span>
                </p>
                <div className="mt-4">
                  <ProgressBar value={total ? Math.round((unlocked / total) * 100) : 0} />
                </div>
              </>
            ) : achievements.data && !achievements.data.ok ? (
              <p className="text-sm text-muted-foreground">{achievements.data.message}</p>
            ) : achievements.isFetching ? (
              <LoaderCircle className="size-5 animate-pn-spin text-subtle" />
            ) : (
              <SteamDataHint steamId={steamId} keyConfigured={status.steamKey} loading={owned.isFetching} ownedOk={owned.data?.ok} owned={!!mine} />
            )}
          </ConsoleCard>
          <ConsoleCard title="Multijogador local" icon={<Users className="size-4" />}>
            {players > 1 ? (
              <>
                <p className="text-4xl font-light tabular-nums">{players}</p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
                  <BadgeCheck className="size-3.5 text-online" /> jogadores locais · verificado na loja
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Sem multijogador local confirmado na Steam.</p>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-subtle">
              <Gamepad2 className="size-3.5" />
              {app.controllerSupport === "completo" ? "Suporte completo a controle" : app.controllerSupport === "parcial" ? "Suporte parcial a controle" : "Suporte a controle não informado"}
            </p>
          </ConsoleCard>
          <ConsoleCard title="GeForce NOW" icon={<CloudCog className="size-4" />}>
            {gfn.isPending ? (
              <LoaderCircle className="size-5 animate-pn-spin text-subtle" />
            ) : gfn.data ? (
              <p className="text-sm text-muted-foreground">
                {gfn.data.steamApps[appId] ? "Disponível para jogar na nuvem (versão Steam)." : "Não está na lista oficial de jogos suportados."}
              </p>
            ) : (
              <p className="text-sm text-warning">Não foi possível consultar a lista agora.</p>
            )}
            <p className="mt-3 text-xs text-subtle">Lista pública da NVIDIA</p>
          </ConsoleCard>
        </div>

        {achievements.data?.ok && (
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Trophy className="size-4" /> Conquistas da Steam
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {[...achievements.data.data]
                .sort((a, b) => Number(b.achieved) - Number(a.achieved) || (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0))
                .slice(0, 24)
                .map((a) => (
                  <div key={a.id} className="pn-glass flex items-center gap-3 rounded-xl p-3">
                    {a.icon ? <img src={a.icon} alt="" className="size-11 rounded-md" loading="lazy" /> : <Lock className="size-6 text-subtle" />}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{a.name}</p>
                      <p className="truncate text-xs text-subtle">
                        {a.achieved && a.unlockedAt ? new Date(a.unlockedAt * 1000).toLocaleDateString("pt-BR") : a.description || "Bloqueada"}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

        <ConsoleCard title="Sobre o jogo" icon={<Gamepad2 className="size-4" />}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
            <dt className="text-subtle">Desenvolvedora</dt>
            <dd>{app.developers.join(", ") || "—"}</dd>
            <dt className="text-subtle">Publicadora</dt>
            <dd>{app.publishers.join(", ") || "—"}</dd>
            <dt className="text-subtle">Lançamento</dt>
            <dd>{app.releaseDate || "—"}</dd>
          </dl>
        </ConsoleCard>

        {images.length > 0 && (
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Images className="size-4" /> Imagens
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {images.map((img, i) => (
                <button key={img.src} type="button" onClick={() => setShot(i)} className="pn-tile pn-tile-lift aspect-video" aria-label={`Abrir ${img.caption}`}>
                  <img src={img.src} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="text-xs text-subtle">Descrição, imagens e categorias: loja Steam. Tempo de jogo e conquistas: sua conta Steam (quando conectada).</p>
      </div>
      <Lightbox images={images} index={shot} onIndexChange={setShot} onClose={() => setShot(null)} />
    </div>
  );
}

function SteamDataHint({
  steamId,
  keyConfigured,
  loading,
  ownedOk,
  owned,
}: {
  steamId: string | null;
  keyConfigured: boolean;
  loading: boolean;
  ownedOk: boolean | undefined;
  owned?: boolean;
}) {
  if (!steamId) {
    return (
      <p className="text-sm text-muted-foreground">
        <Link to="/servicos/$serviceId" params={{ serviceId: "steam" }} className="underline underline-offset-4 hover:text-foreground">
          Conecte sua conta Steam
        </Link>{" "}
        para ver seus dados.
      </p>
    );
  }
  if (!keyConfigured) return <p className="text-sm text-muted-foreground">Aguardando a chave da Steam Web API.</p>;
  if (loading) return <LoaderCircle className="size-5 animate-pn-spin text-subtle" />;
  if (ownedOk === false) return <p className="text-sm text-muted-foreground">Biblioteca privada na Steam.</p>;
  if (owned === false || ownedOk) return <p className="text-sm text-muted-foreground">Este jogo não está na sua biblioteca Steam.</p>;
  return null;
}
