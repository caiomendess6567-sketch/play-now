import { createFileRoute, Link } from "@tanstack/react-router";
import { Clapperboard, Compass, Gamepad2, Users } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { FavoriteToggle } from "@/components/playnow/services/FavoriteShortcuts";
import { ServiceArtwork } from "@/components/playnow/services/ServiceArtwork";
import { StatusPill } from "@/components/playnow/services/StatusPill";
import { MEDIA_APPS } from "@/data/media";
import { WALLPAPERS } from "@/data/wallpapers";
import { serviceSummary } from "@/services/capability-status";
import { SERVICES } from "@/services/registry";

export const Route = createFileRoute("/_console/explorar")({
  head: () => ({
    meta: [
      { title: "Explorar serviços — Play Now" },
      {
        name: "description",
        content: "Steam, Xbox Cloud Gaming dentro do app, GeForce NOW, Nebula, YouTube, Disney+, Pluto TV e multijogador local: veja o que cada serviço permite.",
      },
      { property: "og:title", content: "Explorar serviços — Play Now" },
      { property: "og:description", content: "Conecte sua Steam, jogue Xbox Cloud Gaming e assista YouTube, Disney+ e Pluto TV no Play Now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Explore,
});

const GAME_SERVICES = ["steam", "xbox-cloud", "geforce-now", "nebula"] as const;

function Explore() {
  const profile = useActiveProfile();
  useConsoleBackground(WALLPAPERS[4]?.url ?? null, "hero", "page");

  return (
    <div className="flex animate-pn-fade flex-col gap-12 px-[4vw] pb-16 pt-4">
      <header className="max-w-3xl">
        <p className="flex items-center gap-2 text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <Compass className="size-4" /> Explorar
        </p>
        <h1 className="mt-3 text-5xl font-light tracking-tight">Serviços</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Conecte contas pelo login oficial de cada serviço e veja exatamente o que funciona dentro do Play Now. Toque no coração para criar um atalho na tela inicial.
        </p>
      </header>

      <Section icon={<Gamepad2 className="size-4" />} title="Jogos">
        {GAME_SERVICES.map((id) => {
          const s = SERVICES.find((x) => x.id === id)!;
          const summary = serviceSummary(s, { connected: !!profile.connections[s.id], shortcut: profile.shortcuts.includes(s.id) });
          return (
            <ServiceCard
              key={s.id}
              id={s.id}
              name={s.name}
              text={s.tagline}
              art={<ServiceArtwork service={s} />}
              status={<StatusPill {...summary} />}
              link={s.id === "xbox-cloud" ? { to: "/xbox" } : { to: "/servicos/$serviceId", params: { serviceId: s.id } }}
              badge={s.id === "xbox-cloud" ? "Joga dentro do Play Now" : undefined}
            />
          );
        })}
      </Section>

      <Section icon={<Clapperboard className="size-4" />} title="Entretenimento — abre dentro do Play Now" wide>
        {MEDIA_APPS.map((a) => (
          <ServiceCard
            key={a.id}
            id={a.id}
            name={a.name}
            text={a.description}
            art={
              <span className="pn-service-art block w-full" style={{ background: a.tint } as CSSProperties}>
                <img src={a.art} alt={a.name} loading="lazy" className="h-full w-full object-cover" draggable={false} />
              </span>
            }
            status={<StatusPill label="Em tela cheia" tone="ok" />}
            link={a.kind === "youtube" ? { to: "/youtube" } : { to: "/assistir/$appId", params: { appId: a.id } }}
          />
        ))}
      </Section>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Users className="size-4" /> Ferramentas
        </h2>
        <Link
          to="/multiplayer-local"
          className="pn-glass flex max-w-2xl items-center gap-4 rounded-2xl p-5 outline-none transition hover:-translate-y-1 hover:shadow-[var(--shadow-selected)] focus-visible:shadow-[var(--shadow-selected)]"
        >
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand text-primary-foreground">
            <Users className="size-7" />
          </span>
          <span>
            <span className="block font-semibold">Multiplayer Local</span>
            <span className="block text-sm text-muted-foreground">
              Dois controles no mesmo jogo — na Steam e no Xbox Cloud Gaming dentro do Play Now, só em jogos confirmados.
            </span>
          </span>
        </Link>
      </section>

    </div>
  );
}

function Section({ icon, title, children, wide }: { icon: ReactNode; title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section>
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        {icon} {title}
      </h2>
      <div className={wide ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-4"}>{children}</div>
    </section>
  );
}

type CardLink =
  | { to: "/xbox" | "/youtube" }
  | { to: "/servicos/$serviceId"; params: { serviceId: string } }
  | { to: "/assistir/$appId"; params: { appId: string } };

function ServiceCard({ id, name, text, art, status, link, badge }: { id: string; name: string; text: string; art: ReactNode; status: ReactNode; link: CardLink; badge?: string | undefined }) {
  return (
    <article className="pn-service-card group flex flex-col transition hover:-translate-y-1 focus-within:shadow-[var(--shadow-selected)]">
      <Link {...(link as { to: "/xbox" })} className="block outline-none" aria-label={`Abrir ${name}`}>
        {art}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <Link {...(link as { to: "/xbox" })} className="font-semibold outline-none">
          {name}
        </Link>
        <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{text}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            {status}
            {badge && <StatusPill label={badge} tone="ok" />}
          </span>
          <FavoriteToggle id={id} name={name} className="size-10" />
        </div>
      </div>
    </article>
  );
}
