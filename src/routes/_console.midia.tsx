import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Maximize, Tv } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { GameCarousel, type CarouselItem } from "@/components/playnow/console/GameCarousel";
import { FavoriteToggle } from "@/components/playnow/services/FavoriteShortcuts";
import { Button } from "@/components/ui/button";
import { MEDIA_APPS, type MediaApp } from "@/data/media";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_console/midia")({
  head: () => ({
    meta: [
      { title: "Mídia — Play Now" },
      { name: "description", content: "YouTube, Disney+, Pluto TV, Kick e Looke abrindo em tela cheia dentro do Play Now." },
      { property: "og:title", content: "Mídia — Play Now" },
      { property: "og:description", content: "Filmes, séries, TV ao vivo e vídeos em tela cheia, sem sair do Play Now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Media,
});

let lastMediaId: string = MEDIA_APPS[0]!.id;

function Media() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(lastMediaId);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const app = MEDIA_APPS.find((a) => a.id === selectedId) ?? MEDIA_APPS[0]!;

  // Photo art becomes the background; YouTube's art is just its logo, so it keeps the wallpaper.
  useConsoleBackground(app.kind === "youtube" ? null : app.art, "hero");

  const select = useCallback((id: string) => {
    lastMediaId = id;
    setSelectedId(id);
  }, []);

  const open = useCallback(
    (a: MediaApp) => {
      if (a.kind === "youtube") void navigate({ to: "/youtube" });
      else void navigate({ to: "/assistir/$appId", params: { appId: a.id } });
    },
    [navigate],
  );

  const items: CarouselItem[] = useMemo(
    () =>
      MEDIA_APPS.map((a) => ({
        id: a.id,
        label: a.name,
        content: (
          <span className="pn-brand-tile h-full w-full" style={{ "--tile-tint": a.tint } as CSSProperties}>
            <img src={a.logo} alt="" className={cn("relative h-[34%] w-[66%] object-contain drop-shadow-[0_6px_18px_oklch(0_0_0/0.45)]", a.lightLogo && "pn-logo-light")} draggable={false} />
          </span>
        ),
      })),
    [],
  );

  return (
    <div className="relative flex flex-col">
      <div
        key={app.id}
        className="pointer-events-none fixed inset-0 animate-pn-fade"
        style={{ background: `radial-gradient(70% 60% at 75% 35%, color-mix(in oklch, ${app.tint} 40%, transparent), transparent 70%)` }}
        aria-hidden
      />
      <section className="relative flex h-[calc(100svh-5rem)] min-h-[34rem] flex-col">
        <GameCarousel
          items={items}
          selectedId={selectedId}
          onSelect={select}
          onOpen={(id) => open(MEDIA_APPS.find((a) => a.id === id) ?? app)}
          onFocusPrimary={() => primaryRef.current?.focus()}
        />
        <div className="mt-auto px-[4vw] pb-[clamp(6.5rem,16vh,10rem)]" data-carousel-primary>
          <div key={app.id} className="max-w-2xl animate-pn-rise">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">{app.category}</p>
            <img src={app.logo} alt={app.name} className={cn("pn-logo-shadow mt-4 h-[clamp(3rem,9vh,5rem)] w-auto max-w-[min(22rem,70vw)] object-contain object-left", app.lightLogo && "pn-logo-light")} />
            <h1 className="sr-only">{app.name}</h1>
            <p className="pn-text-shadow mt-5 text-lg">{app.description}</p>
            <div className="mt-6 flex items-center gap-3">
              <Button ref={primaryRef} variant="console" size="pill" className="w-56" onClick={() => open(app)}>
                Abrir
              </Button>
              <FavoriteToggle id={app.id} name={app.name} />
              <span className="pn-glass hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium sm:flex">
                <Maximize className="size-3.5" /> Tela cheia no Play Now
              </span>
            </div>
            <p className="pn-text-shadow mt-4 text-sm text-muted-foreground">{app.note}</p>
          </div>
        </div>
      </section>

      <section className="relative -mt-20 px-[4vw] pb-16">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Tv className="size-4" /> Todos os serviços de entretenimento
        </h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {MEDIA_APPS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => open(a)}
              className="pn-tile pn-tile-lift group aspect-video outline-none hover:shadow-[var(--shadow-selected)] focus-visible:shadow-[var(--shadow-selected)]"
              aria-label={`Abrir ${a.name}`}
            >
              <img src={a.art} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-subtle">
          Netflix, Prime Video, Max, Apple TV, Crunchyroll e Google Play bloqueiam a abertura dentro de outros aplicativos, por isso não aparecem aqui.
        </p>
      </section>
    </div>
  );
}
