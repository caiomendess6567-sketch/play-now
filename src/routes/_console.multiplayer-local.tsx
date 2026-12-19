import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, CircleAlert, Gamepad2, LoaderCircle, Sofa, Users } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ButtonGlyph } from "@/components/playnow/controller/ButtonGlyph";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import { PlayerIndicator } from "@/components/playnow/controller/PlayerIndicator";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LOCAL_MULTIPLAYER, XCLOUD_COOP_SOURCE, type LocalMultiplayerGame, type LocalService } from "@/data/local-multiplayer";
import { confirmedLocalPlayers, gamesForPlayers, hasSteamLocalCategory, LOCAL_SERVICE_LABELS, XCLOUD_COOP_PRODUCT_IDS } from "@/lib/local-multiplayer";
import { cn } from "@/lib/utils";
import { openExternal } from "@/services/hooks";
import { steamCategoriesQuery, xcloudDetailsQuery } from "@/services/queries";
import type { XcloudProductDetail } from "@/services/xbox/xbox-api";
import { steamArt, steamRunUrl } from "@/services/steam/openid";

export const Route = createFileRoute("/_console/multiplayer-local")({
  head: () => ({
    meta: [
      { title: "Multiplayer Local — Play Now" },
      { name: "description", content: "Jogos com multijogador local confirmado na Steam e no Xbox Cloud Gaming, com número de jogadores e controles necessários." },
      { property: "og:title", content: "Multiplayer Local — Play Now" },
      { property: "og:description", content: "Jogue junto no mesmo sofá: jogos com multijogador local verificado por serviço." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LocalMultiplayer,
});

type ServiceFilter = "todos" | LocalService;
const APP_IDS = LOCAL_MULTIPLAYER.flatMap((g) => (g.steamAppId ? [g.steamAppId] : []));

interface Art {
  cover: string | null;
  hero: string | null;
  logo: string | null;
}

/** Steam art when the game is on Steam, else the official Xbox catalogue art. */
function artFor(g: LocalMultiplayerGame, xbox: XcloudProductDetail | undefined): Art {
  if (g.steamAppId) {
    const a = steamArt(g.steamAppId);
    return { cover: a.cover, hero: a.hero, logo: a.logo };
  }
  return { cover: xbox?.poster ? `${xbox.poster}?w=400` : null, hero: xbox?.hero ? `${xbox.hero}?w=1280` : null, logo: null };
}

function LocalMultiplayer() {
  const { pads, activeFamily } = useController();
  const [service, setService] = useState<ServiceFilter>("todos");
  const [players, setPlayers] = useState<number | null>(null);
  const [open, setOpen] = useState<LocalMultiplayerGame | null>(null);
  const categories = useQuery(steamCategoriesQuery(APP_IDS));
  const xcloud = useQuery(xcloudDetailsQuery(XCLOUD_COOP_PRODUCT_IDS));
  useConsoleBackground(null, "hero");

  /** First edition of each game that is live in the cloud catalogue right now. */
  const xboxById = useMemo(() => {
    const live = new Map((xcloud.data?.ok ? xcloud.data.data : []).map((d) => [d.productId, d]));
    const out = new Map<string, XcloudProductDetail>();
    for (const g of LOCAL_MULTIPLAYER) {
      const hit = g.xcloudProductIds?.map((id) => live.get(id)).find(Boolean);
      if (hit) out.set(g.id, hit);
    }
    return out;
  }, [xcloud.data]);
  const catalogKnown = !!xcloud.data?.ok;

  /** xCloud support only counts while the game is actually in the cloud catalogue. */
  const available = useCallback(
    (g: LocalMultiplayerGame): LocalMultiplayerGame =>
      catalogKnown && !xboxById.has(g.id) ? { ...g, support: g.support.filter((s) => s.service !== "xbox-cloud") } : g,
    [catalogKnown, xboxById],
  );

  const couch = pads.length >= 2 ? pads.length : null;
  const effectivePlayers = players ?? couch ?? 1;

  const list = useMemo(() => {
    let games = gamesForPlayers(LOCAL_MULTIPLAYER.map(available).filter((g) => g.support.length > 0), effectivePlayers);
    if (service !== "todos") games = games.filter((g) => g.support.some((s) => s.service === service));
    return games;
  }, [service, effectivePlayers, available]);

  return (
    <div className="flex animate-pn-fade flex-col gap-10 px-[4vw] pb-16 pt-4">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl">
          <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            <Users className="size-4" /> Multiplayer Local
          </p>
          <h1 className="mt-3 text-5xl font-light tracking-tight">Jogue junto, no mesmo lugar</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Só aparecem jogos com multijogador local confirmado para cada serviço. No Xbox Cloud Gaming você joga dentro do Play Now e o segundo controle entra como Jogador 2.
          </p>
        </div>
        <div className="pn-glass flex items-center gap-4 rounded-2xl px-5 py-4">
          <Sofa className="size-7 text-brand" strokeWidth={1.6} />
          <div>
            <p className="font-medium">Modo sofá</p>
            <p className="text-sm text-subtle">
              {pads.length === 0
                ? "Nenhum controle detectado — conecte e aperte um botão."
                : `${pads.length} ${pads.length === 1 ? "controle conectado" : "controles conectados"}${couch ? ` · mostrando jogos para ${couch}` : ""}`}
            </p>
          </div>
          {activeFamily && <ButtonGlyph family={activeFamily} action="confirm" />}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {(["todos", "steam", "xbox-cloud"] as const).map((s) => (
          <Button key={s} variant={service === s ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setService(s)}>
            {s === "todos" ? "Todos os serviços" : LOCAL_SERVICE_LABELS[s]}
          </Button>
        ))}
        <span className="mx-2 h-6 w-px bg-border" aria-hidden />
        {[2, 3, 4].map((n) => (
          <Button key={n} variant={effectivePlayers === n ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setPlayers(effectivePlayers === n ? 1 : n)}>
            {n === 4 ? "4 jogadores" : `${n}+ jogadores`}
          </Button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">Nenhum jogo confirmado para esse filtro ainda.</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {list.map((g, i) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setOpen(g)}
              className="group flex animate-pn-rise flex-col gap-2 text-left outline-none"
              style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            >
              <span className="pn-tile pn-tile-lift block aspect-[2/3] group-hover:shadow-[var(--shadow-selected)] group-focus-visible:shadow-[var(--shadow-selected)]">
                {artFor(g, xboxById.get(g.id)).cover ? (
                  <img src={artFor(g, xboxById.get(g.id)).cover!} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
                ) : (
                  <span className="flex h-full items-center justify-center p-3 text-center text-sm">{g.title}</span>
                )}
                <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full pn-glass-strong px-2 py-0.5 text-xs font-semibold">
                  <Gamepad2 className="size-3.5" /> 2
                </span>
              </span>
              <span className="truncate px-0.5 text-sm font-medium">{g.title}</span>
              <span className="flex flex-wrap gap-1 px-0.5">
                {g.support.map((s) => (
                  <span key={s.service} className="rounded-md bg-muted px-1.5 py-0.5 text-[0.65rem] text-muted-foreground">
                    {LOCAL_SERVICE_LABELS[s.service]}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      )}

      <p className="text-xs text-subtle">
        Verificação: na Steam, as categorias “Tela compartilhada/dividida” são consultadas ao vivo na loja; no Xbox Cloud Gaming, valem os{" "}
        <a href={XCLOUD_COOP_SOURCE} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
          testes da comunidade de co-op local no xCloud
        </a>{" "}
        e o jogo precisa estar no catálogo oficial da nuvem agora. O Play Now joga com até dois controles.
      </p>

      <LocalGameDialog
        game={open ? available(open) : null}
        art={open ? artFor(open, xboxById.get(open.id)) : null}
        xboxProductId={open ? (xboxById.get(open.id)?.productId ?? null) : null}
        categories={open?.steamAppId ? categories.data?.[open.steamAppId] : undefined}
        categoriesLoading={categories.isPending}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}

function LocalGameDialog({
  game,
  art,
  xboxProductId,
  categories,
  categoriesLoading,
  onClose,
}: {
  game: LocalMultiplayerGame | null;
  art: Art | null;
  xboxProductId: string | null;
  categories: number[] | null | undefined;
  categoriesLoading: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [service, setService] = useState<LocalService>("xbox-cloud");
  const current = game?.support.find((s) => s.service === service) ?? game?.support[0];
  const activeService = current?.service ?? "steam";
  const players = confirmedLocalPlayers(game ?? undefined, activeService, activeService === "steam" ? (categoriesLoading ? undefined : (categories ?? null)) : undefined);

  const play = () => {
    if (!game || !current) return;
    if (current.service === "steam" && game.steamAppId) openExternal(steamRunUrl(game.steamAppId));
    else if (current.service === "xbox-cloud" && xboxProductId) {
      onClose();
      void navigate({ to: "/xbox/jogar/$productId", params: { productId: xboxProductId } });
    }
  };

  return (
    <Dialog open={!!game} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="pn-glass-strong max-w-3xl overflow-hidden rounded-2xl p-0 text-foreground">
        {game && current && (
          <>
            <div className="relative h-48 overflow-hidden">
              {art?.hero && <img src={art.hero} alt="" className="h-full w-full object-cover" />}
              <div className="pn-scrim-bottom absolute inset-0" />
              {art?.logo && <img src={art.logo} alt="" className="pn-logo-shadow absolute bottom-4 left-6 max-h-20 max-w-[50%] object-contain" />}
            </div>
            <div className="flex flex-col gap-5 px-6 pb-6">
              <div>
                <DialogTitle className="text-2xl font-light">{game.title}</DialogTitle>
                <DialogDescription className="text-sm text-subtle">Multijogador local confirmado por serviço</DialogDescription>
              </div>
              {game.support.length > 1 && (
                <div className="flex gap-2" role="tablist">
                  {game.support.map((s) => (
                    <Button key={s.service} variant={activeService === s.service ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setService(s.service)}>
                      {LOCAL_SERVICE_LABELS[s.service]}
                    </Button>
                  ))}
                </div>
              )}
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
                <dt className="text-subtle">Plataforma</dt>
                <dd>{LOCAL_SERVICE_LABELS[activeService]}</dd>
                <dt className="text-subtle">Jogadores locais</dt>
                <dd>2 no Play Now (o jogo aceita até {current.maxPlayers})</dd>
                <dt className="text-subtle">Compatibilidade</dt>
                <dd>
                  <Verification service={activeService} categories={categories} loading={categoriesLoading} />
                </dd>
                <dt className="text-subtle">Controles</dt>
                <dd>
                  {activeService === "xbox-cloud"
                    ? "Dois controles Xbox ou PlayStation conectados: o primeiro é o Jogador 1, o segundo o Jogador 2 — direto no player do Play Now."
                    : "Um controle por jogador. Controles Xbox e PlayStation funcionam na Steam."}
                  {current.note && <span className="mt-1 block text-subtle">{current.note}</span>}
                </dd>
                {game.notSupported?.length ? (
                  <>
                    <dt className="text-subtle">Não funciona em</dt>
                    <dd className="text-muted-foreground">{game.notSupported.map((s) => LOCAL_SERVICE_LABELS[s]).join(", ")} (testado)</dd>
                  </>
                ) : null}
              </dl>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="selected" size="pill" className="w-48" onClick={play} autoFocus>
                  {activeService === "xbox-cloud" ? "Jogar no Play Now" : "Jogar na Steam"}
                </Button>
                <PlayerIndicator players={players} />
                {activeService === "xbox-cloud" && xboxProductId ? (
                  <Button asChild variant="consoleGhost" size="pill" className="px-5">
                    <Link to="/xbox/$productId" params={{ productId: xboxProductId }} onClick={onClose}>
                      Ver detalhes
                    </Link>
                  </Button>
                ) : game.steamAppId ? (
                  <Button asChild variant="consoleGhost" size="pill" className="px-5">
                    <Link to="/steam/$appId" params={{ appId: String(game.steamAppId) }} onClick={onClose}>
                      Ver detalhes
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Verification({ service, categories, loading }: { service: LocalService; categories: number[] | null | undefined; loading: boolean }) {
  if (service === "xbox-cloud") {
    return (
      <span className="flex items-center gap-1.5">
        <BadgeCheck className="size-4 text-brand" /> Testado pela comunidade no xCloud e disponível no catálogo da nuvem agora
      </span>
    );
  }
  if (loading) {
    return (
      <span className="flex items-center gap-1.5 text-subtle">
        <LoaderCircle className="size-4 animate-pn-spin" /> Verificando na loja Steam…
      </span>
    );
  }
  if (categories === null || categories === undefined) {
    return (
      <span className="flex items-center gap-1.5 text-warning">
        <CircleAlert className="size-4" /> Não foi possível consultar a loja agora
      </span>
    );
  }
  const ok = hasSteamLocalCategory(categories);
  return (
    <span className={cn("flex items-center gap-1.5", !ok && "text-warning")}>
      {ok ? <BadgeCheck className="size-4 text-online" /> : <CircleAlert className="size-4" />}
      {ok
        ? `Verificado agora na loja Steam (${[categories.includes(39) && "cooperativo", categories.includes(37) && "competitivo"].filter(Boolean).join(" e ") || "tela compartilhada"})`
        : "A loja Steam não lista multijogador local para este jogo"}
    </span>
  );
}
