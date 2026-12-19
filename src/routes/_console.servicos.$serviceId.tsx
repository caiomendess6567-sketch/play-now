import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck,
  ExternalLink,
  KeyRound,
  Link2,
  Link2Off,
  ListChecks,
  LoaderCircle,
  Puzzle,
  ShieldCheck,
  SquareArrowOutUpRight,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { ServiceLogo } from "@/components/playnow/services/ServiceLogo";
import { StatusPill } from "@/components/playnow/services/StatusPill";
import { Button } from "@/components/ui/button";
import { capabilityStatus, serviceSummary } from "@/services/capability-status";
import { openExternal, useIntegrationStatus, useSteamConnect, useSteamId } from "@/services/hooks";
import { geforceNowQuery, steamOwnedQuery, steamProfileQuery } from "@/services/queries";
import { CATEGORY_LABELS, getService } from "@/services/registry";
import type { ServiceDefinition } from "@/services/types";

export const Route = createFileRoute("/_console/servicos/$serviceId")({
  loader: ({ params }) => {
    const service = getService(params.serviceId);
    if (!service) throw notFound();
    return { serviceId: service.id };
  },
  head: ({ loaderData }) => {
    const service = loaderData ? getService(loaderData.serviceId) : undefined;
    const title = service ? `${service.name} — Play Now` : "Serviço — Play Now";
    const description = service?.tagline ?? "Integração de serviço no Play Now.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      <p className="text-2xl font-light">Serviço não encontrado</p>
      <Button asChild variant="console" size="pill">
        <Link to="/explorar">Ver extensões</Link>
      </Button>
    </div>
  ),
  component: ServicePage,
});

function ServicePage() {
  const { serviceId } = Route.useLoaderData();
  const service = getService(serviceId)!;
  const profile = useActiveProfile();
  const status = useIntegrationStatus();
  useConsoleBackground(null, "dim");

  const connected = !!profile.connections[service.id];
  const shortcut = profile.shortcuts.includes(service.id);
  const keyConfigured = service.id === "steam" ? status.steamKey : true;
  const summary = serviceSummary(service, { connected, shortcut });

  return (
    <div className="mx-auto flex w-full max-w-6xl animate-pn-fade flex-col gap-8 px-[4vw] pb-20 pt-2">

      <header className="flex flex-wrap items-end gap-8">
        <ServiceLogo service={service} className="h-40 w-64 shrink-0 rounded-3xl shadow-[var(--shadow-tile)]" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">{CATEGORY_LABELS[service.category]}</p>
          <h1 className="mt-2 text-5xl font-light tracking-tight">{service.name}</h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{service.tagline}</p>
          <div className="mt-4">
            <StatusPill {...summary} />
          </div>
        </div>
      </header>

      <ServiceActions service={service} connected={connected} shortcut={shortcut} />

      {service.id === "steam" && connected && <SteamAccountPanel steamId={profile.connections["steam"]!.accountId} keyConfigured={status.steamKey} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="pn-glass rounded-2xl p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Link2 className="size-4" /> Conta
          </h2>
          <p className="mb-3 text-xs text-subtle">Conectar uma conta = entrar pelo login oficial do serviço.</p>
          <p className="text-sm text-muted-foreground">{service.account.note}</p>
          <div className="mt-4">
            {service.account.kind === "none" ? (
              <StatusPill label="Conexão de conta indisponível" tone="muted" />
            ) : connected ? (
              <StatusPill label="Conta conectada" tone="ok" />
            ) : (
              <StatusPill label="Não conectada" tone="muted" />
            )}
          </div>
        </section>
        <section className="pn-glass rounded-2xl p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Puzzle className="size-4" /> Extensão
          </h2>
          <p className="mb-3 text-xs text-subtle">Ativar ou instalar uma extensão não conecta nenhuma conta.</p>
          {service.extension ? (
            <>
              <p className="text-sm text-muted-foreground">{service.extension.note}</p>
              <div className="mt-4">
                {service.extension.kind === "externa" ? (
                  <StatusPill label="Instalação não verificável" tone="muted" />
                ) : shortcut ? (
                  <StatusPill label="Ativa no Play Now" tone="ok" />
                ) : (
                  <StatusPill label="Desativada" tone="muted" />
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {service.id === "steam"
                ? "A Steam não precisa de extensão: depois de conectar a conta, seus jogos aparecem na tela inicial e na biblioteca."
                : "Este serviço não tem extensão."}
            </p>
          )}
        </section>
      </div>

      <section id="recursos" className="scroll-mt-24">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <ListChecks className="size-4" /> O que o Play Now consegue acessar
        </h2>
        <div className="pn-group">
          {service.capabilities.map((c) => {
            const st = capabilityStatus(c.availability, {
              keyConfigured,
              accountConnected: connected,
              accountSupported: service.account.kind !== "none",
            });
            return (
              <div key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{c.label}</p>
                  <p className="text-sm text-subtle">{c.detail}</p>
                </div>
                <StatusPill {...st} />
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section id="compatibilidade" className="pn-glass scroll-mt-24 rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="size-4" /> Compatibilidade
          </h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {service.compatibility.map((c) => (
              <li key={c} className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand" /> {c}
              </li>
            ))}
          </ul>
          {service.id === "geforce-now" && <GeForceNowCheck />}
        </section>
        <section id="configurar" className="pn-glass scroll-mt-24 rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="size-4" /> Configuração
          </h2>
          <ServiceConfig service={service} keyConfigured={keyConfigured} loaded={status.loaded} />
          <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-subtle">Documentação oficial</h3>
          <ul className="space-y-1.5 text-sm">
            {service.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  {s.label} <ExternalLink className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ServiceActions({ service, connected, shortcut }: { service: ServiceDefinition; connected: boolean; shortcut: boolean }) {
  const { disconnectService, toggleShortcut } = usePlayNow();
  const steam = useSteamConnect();
  const navigate = useNavigate();

  return (
    <div className="flex flex-wrap items-center gap-3" data-autofocus-group>
      {service.account.kind === "steam-openid" &&
        (connected ? (
          <Button
            variant="console"
            size="pill"
            className="gap-2"
            onClick={() => {
              disconnectService(service.id);
              toast(`${service.name} desconectada deste perfil`);
            }}
          >
            <Unplug /> Desconectar
          </Button>
        ) : (
          <Button variant="selected" size="pill" className="gap-2" onClick={steam.start} disabled={steam.pending} data-autofocus>
            {steam.pending ? <LoaderCircle className="animate-pn-spin" /> : <Link2 />} Conectar conta Steam
          </Button>
        ))}
      {service.account.kind === "none" && (
        <Button variant="console" size="pill" className="gap-2" disabled title={service.account.note}>
          <Link2Off /> Conectar conta — indisponível
        </Button>
      )}
      {service.id === "youtube" && (
        <Button variant="selected" size="pill" className="gap-2" onClick={() => void navigate({ to: "/youtube" })} data-autofocus>
          Abrir no Play Now
        </Button>
      )}
      {service.extension?.kind === "atalho" && (
        <Button
          variant="console"
          size="pill"
          onClick={() => {
            toggleShortcut(service.id);
            toast(shortcut ? `${service.name} saiu da tela inicial` : `${service.name} foi adicionado à tela inicial`);
          }}
        >
          {shortcut ? "Desativar atalho" : service.extension.label}
        </Button>
      )}
      {service.extension?.kind === "externa" && service.extension.url && (
        <Button variant="selected" size="pill" className="gap-2" onClick={() => openExternal(service.extension!.url!)} data-autofocus>
          <SquareArrowOutUpRight /> {service.extension.label}
        </Button>
      )}
      {service.openUrl && service.id !== "youtube" && (
        <Button variant="console" size="pill" className="gap-2" onClick={() => openExternal(service.openUrl!)}>
          <SquareArrowOutUpRight /> {service.openLabel}
        </Button>
      )}
      <Button variant="consoleGhost" size="pill" className="px-5" onClick={() => document.getElementById("compatibilidade")?.scrollIntoView({ behavior: "smooth" })}>
        Consultar compatibilidade
      </Button>
      <Button variant="consoleGhost" size="pill" className="px-5" onClick={() => document.getElementById("configurar")?.scrollIntoView({ behavior: "smooth" })}>
        Configurar
      </Button>
    </div>
  );
}

function ServiceConfig({ service, keyConfigured, loaded }: { service: ServiceDefinition; keyConfigured: boolean; loaded: boolean }) {
  if (service.id === "steam" || service.id === "youtube") {
    const keyName = service.id === "steam" ? "Chave da Steam Web API" : "Chave da YouTube Data API";
    return (
      <div className="space-y-3 text-sm text-muted-foreground">
        <div className="flex items-center justify-between gap-4">
          <span>{keyName}</span>
          {loaded ? (
            <StatusPill label={keyConfigured ? "Configurada" : "Não configurada"} tone={keyConfigured ? "ok" : "warn"} />
          ) : (
            <LoaderCircle className="size-4 animate-pn-spin" />
          )}
        </div>
        <p className="text-xs text-subtle">
          A chave fica guardada com segurança no servidor do Play Now e nunca é enviada ao navegador.
          {service.id === "steam" && " Na Steam, deixe “Perfil” e “Detalhes do jogo” como públicos para liberar biblioteca e conquistas."}
        </p>
      </div>
    );
  }
  return <p className="text-sm text-muted-foreground">Nada para configurar: o Play Now abre o serviço oficial, onde você entra com a sua própria conta.</p>;
}

function SteamAccountPanel({ steamId, keyConfigured }: { steamId: string; keyConfigured: boolean }) {
  const profile = useQuery({ ...steamProfileQuery(steamId), enabled: keyConfigured });
  const owned = useQuery({ ...steamOwnedQuery(steamId), enabled: keyConfigured });
  const p = profile.data?.ok ? profile.data.data : null;
  return (
    <section className="pn-glass flex flex-wrap items-center gap-5 rounded-2xl p-5">
      {p?.avatar ? (
        <img src={p.avatar} alt="" className="size-16 rounded-xl object-cover" />
      ) : (
        <span className="flex size-16 items-center justify-center rounded-xl bg-muted text-subtle">
          <Link2 className="size-6" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-lg font-medium">{p?.name ?? "Conta Steam conectada"}</p>
        <p className="text-sm text-subtle">
          ID {steamId}
          {p && ` · ${p.isPublic ? "perfil público" : "perfil privado"}`}
          {p?.playingNow && ` · jogando ${p.playingNow}`}
        </p>
        {!keyConfigured && <p className="mt-1 text-sm text-warning">Os dados da conta aparecem assim que a chave da Steam Web API for configurada.</p>}
        {profile.data && !profile.data.ok && <p className="mt-1 text-sm text-warning">{profile.data.message}</p>}
        {owned.data && !owned.data.ok && <p className="mt-1 text-sm text-warning">{owned.data.message}</p>}
      </div>
      {owned.data?.ok && (
        <Link
          to="/biblioteca"
          search={{ aba: "steam" }}
          className="pn-glass rounded-xl px-4 py-2 text-center outline-none transition hover:bg-selected hover:text-selected-foreground focus-visible:bg-selected focus-visible:text-selected-foreground"
        >
          <span className="block text-2xl font-light tabular-nums">{owned.data.data.length}</span>
          <span className="text-xs">jogos na biblioteca</span>
        </Link>
      )}
      {p?.profileUrl && (
        <Button variant="consoleGhost" className="h-10 gap-2 px-4" onClick={() => openExternal(p.profileUrl)}>
          Perfil na Steam <ExternalLink />
        </Button>
      )}
    </section>
  );
}

/** Which games of the user's REAL Steam library are on NVIDIA's public GeForce NOW list. */
function GeForceNowCheck() {
  const steamId = useSteamId();
  const status = useIntegrationStatus();
  const owned = useQuery({ ...steamOwnedQuery(steamId ?? ""), enabled: !!steamId && status.steamKey });
  const games = owned.data?.ok ? owned.data.data : [];
  const q = useQuery(geforceNowQuery(games.map((g) => g.appId).slice(0, 500)));
  if (!steamId) return <p className="mt-4 text-sm text-muted-foreground">Conecte sua Steam para ver quais jogos da sua biblioteca estão no GeForce NOW.</p>;
  if (owned.isPending || (games.length > 0 && q.isPending)) {
    return (
      <p className="mt-4 flex items-center gap-2 text-sm text-subtle">
        <LoaderCircle className="size-4 animate-pn-spin" /> Consultando a lista pública da NVIDIA…
      </p>
    );
  }
  if (games.length === 0) return <p className="mt-4 text-sm text-muted-foreground">Nenhum jogo da sua biblioteca Steam para conferir.</p>;
  if (q.isError || !q.data) return <p className="mt-4 text-sm text-warning">Não foi possível consultar a lista do GeForce NOW agora.</p>;
  const ok = games.filter((g) => q.data.steamApps[g.appId]);
  return (
    <div className="mt-5">
      <p className="text-sm">
        <span className="font-semibold">{ok.length}</span> de {Math.min(games.length, 500)} jogos verificados da sua biblioteca Steam estão na lista oficial ({q.data.totalGames} jogos no total).
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ok.slice(0, 60).map((g) => (
          <span key={g.appId} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
            {g.name}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs text-subtle">Fonte: lista pública de jogos suportados publicada pela NVIDIA. Atualizada a cada 6 horas.</p>
    </div>
  );
}
