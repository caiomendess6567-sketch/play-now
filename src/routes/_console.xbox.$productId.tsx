import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, Heart, Images, Info, LoaderCircle, Lock, Users } from "lucide-react";
import { useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ConsoleCard } from "@/components/playnow/console/InfoCards";
import { Lightbox } from "@/components/playnow/console/Lightbox";
import { PlayerIndicator } from "@/components/playnow/controller/PlayerIndicator";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import { XboxSignInDialog } from "@/components/playnow/xbox/XboxSignIn";
import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { Button } from "@/components/ui/button";
import { XCLOUD_COOP_SOURCE } from "@/data/local-multiplayer";
import { confirmedLocalPlayers, findLocalGameByXcloudProduct } from "@/lib/local-multiplayer";
import { xcloudDetailsQuery } from "@/services/queries";
import { cn } from "@/lib/utils";
import { xboxHistoryId } from "@/services/xbox/history";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";
import { useXboxAccount } from "@/services/xbox/use-xbox";

export const Route = createFileRoute("/_console/xbox/$productId")({
  params: {
    parse: (p) => ({ productId: /^[A-Z0-9]{12}$/.test(p.productId) ? p.productId : "INVALID00000" }),
    stringify: (p) => p,
  },
  head: () => ({
    meta: [
      { title: "Jogo no Xbox Cloud Gaming — Play Now" },
      { name: "description", content: "Detalhes do jogo e streaming do Xbox Cloud Gaming dentro do Play Now." },
      { property: "og:title", content: "Jogo no Xbox Cloud Gaming — Play Now" },
      { property: "og:description", content: "Jogue na nuvem dentro do Play Now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: XboxGame,
});

function XboxGame() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const details = useQuery(xcloudDetailsQuery([productId]));
  const game = details.data?.ok ? details.data.data[0] : undefined;
  const xbox = useXboxAccount();
  const catalog = useCloudCatalog();
  const access = catalog.items.find((g) => g.productId === productId)?.access ?? "unknown";
  const profile = useActiveProfile();
  const { toggleFavorite } = usePlayNow();
  const favId = xboxHistoryId(productId);
  const favorite = profile.favorites.includes(favId);
  const { pads } = useController();
  const [shot, setShot] = useState<number | null>(null);
  const local = findLocalGameByXcloudProduct(productId);
  const coopPlayers = confirmedLocalPlayers(local, "xbox-cloud");
  const coopNote = local?.support.find((s) => s.service === "xbox-cloud")?.note;
  useConsoleBackground(game?.hero ?? game?.titledHero ?? null, "hero");

  if (details.isPending)
    return (
      <p className="flex flex-1 items-center justify-center gap-2 text-subtle">
        <LoaderCircle className="size-5 animate-pn-spin" /> Carregando…
      </p>
    );
  if (!game)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <p className="text-2xl font-light">Jogo não encontrado no Xbox Cloud Gaming</p>
        <Button asChild variant="console" size="pill">
          <Link to="/xbox">Ver catálogo</Link>
        </Button>
      </div>
    );

  const play = () => {
    if (!xbox.account) return void xbox.startLogin();
    void navigate({ to: "/xbox/jogar/$productId", params: { productId } });
  };
  const images = game.screenshots.map((src, i) => ({ src, caption: `${game.title} — imagem ${i + 1}` }));

  return (
    <div className="flex flex-col">
      <section className="flex min-h-[calc(100svh-8rem)] flex-col px-[4vw] pb-12">
        <div className="mt-auto max-w-2xl animate-pn-rise">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">Xbox Cloud Gaming</p>
          <h1 className="pn-text-shadow mt-3 text-5xl font-light tracking-tight">{game.title}</h1>
          <p className="pn-text-shadow mt-3 text-muted-foreground">{[game.publisher, ...game.categories.slice(0, 2)].filter(Boolean).join(" · ")}</p>
          <div className="mt-6 flex items-center gap-3">
            <Button variant="console" size="pill" className="w-56" onClick={play} autoFocus>
              {xbox.account ? "Jogar" : "Entrar e jogar"}
            </Button>
            <Button
              variant="console"
              size="round"
              aria-pressed={favorite}
              aria-label={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              title={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              onClick={() => toggleFavorite(favId)}
            >
              <Heart className={cn(favorite && "fill-current text-brand")} />
            </Button>
            <PlayerIndicator players={coopPlayers} />
          </div>
          {access === "account" ? (
            <p className="pn-text-shadow mt-4 flex items-center gap-2 text-sm">
              <BadgeCheck className="size-4 text-online" /> Disponível na sua conta para jogar na nuvem
            </p>
          ) : access === "subscription" ? (
            <p className="pn-text-shadow mt-4 flex items-center gap-2 text-sm text-warning">
              <Lock className="size-4" /> Está no Xbox Cloud Gaming, mas não está liberado na sua conta (requer assinatura com jogos na nuvem).
            </p>
          ) : null}
          {coopPlayers >= 2 && (
            <p className="pn-text-shadow mt-4 flex items-center gap-2 text-sm">
              <Users className="size-4" />
              {pads.length >= 2 ? "Dois controles conectados: o Jogador 2 entra junto." : `Conecte um segundo controle para jogar a dois (${pads.length} conectado${pads.length === 1 ? "" : "s"}).`}
            </p>
          )}
        </div>
      </section>

      <div className="relative flex flex-col gap-8 bg-gradient-to-b from-transparent to-background px-[4vw] pb-20">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <ConsoleCard title="Sobre o jogo" icon={<Info className="size-4" />}>
            <p className="whitespace-pre-line text-base leading-relaxed text-muted-foreground">{game.description || "Sem descrição."}</p>
            {game.rating && <p className="mt-4 text-xs text-subtle">Classificação: {game.rating}</p>}
          </ConsoleCard>
          <ConsoleCard title="Multijogador local" icon={<Users className="size-4" />}>
            {coopPlayers >= 2 ? (
              <>
                <p className="flex items-center gap-2 text-sm">
                  <BadgeCheck className="size-4 text-brand" /> Confirmado para 2 controles no Xbox Cloud Gaming
                </p>
                {coopNote && <p className="mt-2 text-sm text-muted-foreground">{coopNote}</p>}
                <p className="mt-3 text-xs text-subtle">
                  Fonte:{" "}
                  <a href={XCLOUD_COOP_SOURCE} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    testes da comunidade no xCloud
                  </a>
                  . Jogos que pedem um segundo perfil Xbox não aceitam o Jogador 2.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {local?.notSupported?.includes("xbox-cloud")
                  ? "Testado: o multijogador local deste jogo não funciona pela nuvem."
                  : "Sem confirmação de multijogador local pela nuvem. O jogo abre com um controle."}
              </p>
            )}
            {game.attributes.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {game.attributes.slice(0, 10).map((a) => (
                  <span key={a.name} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
                    {a.label}
                  </span>
                ))}
              </div>
            )}
          </ConsoleCard>
        </div>

        {images.length > 0 && (
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Images className="size-4" /> Imagens
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {images.map((img, i) => (
                <button key={img.src} type="button" onClick={() => setShot(i)} className="pn-tile pn-tile-lift aspect-video" aria-label={`Abrir ${img.caption}`}>
                  <img src={`${img.src}?w=640`} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="text-xs text-subtle">Arte e informações: catálogo oficial do Xbox Cloud Gaming (Microsoft).</p>
      </div>
      <Lightbox images={images} index={shot} onIndexChange={setShot} onClose={() => setShot(null)} />
      <XboxSignInDialog state={xbox.login} onCancel={xbox.cancelLogin} onRetry={() => void xbox.startLogin()} />
    </div>
  );
}
