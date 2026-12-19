// PS5-style home widget grid under the hero: compact dark cards in fixed rows (one tall feature
// card), scrolling sideways like the console. Every number comes from real data — controllers from
// the Gamepad API, Xbox achievements from Xbox Live, connections from the profile.
import { Link, useNavigate } from "@tanstack/react-router";
import { Cloud, Compass, Film, Gamepad2, Heart, LayoutGrid, Pencil, Settings, Trophy, Unplug, Users } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";

import mediaArt from "@/assets/promotions/internet-archive-films.jpg";
import exploreArt from "@/assets/promotions/geforce-now.jpg";
import cloudArt from "@/assets/promotions/xbox-cloud.jpg";
import { controllersSummary } from "@/components/playnow/controller/ControllersCard";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import { useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { ProfileAvatar } from "@/components/playnow/ProfileAvatar";
import { ShortcutsEditor, useOpenShortcut } from "@/components/playnow/services/FavoriteShortcuts";
import { XboxSignInDialog } from "@/components/playnow/xbox/XboxSignIn";
import { LOCAL_MULTIPLAYER } from "@/data/local-multiplayer";
import { resolveShortcuts } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { SERVICES } from "@/services/registry";
import { steamArt } from "@/services/steam/openid";
import { useXboxAchievements } from "@/services/xbox/use-xcloud";

function WidgetHead({ icon, title, end }: { icon: ReactNode; title: string; end?: ReactNode }) {
  return (
    <span className="pn-widget-head">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="pn-widget-icon">{icon}</span>
        <span className="truncate">{title}</span>
      </span>
      {end}
    </span>
  );
}

/** Whole card is one focus target, like on the console. */
function WidgetLink({ to, className, children, label, style }: { to: string; className?: string; children: ReactNode; label: string; style?: CSSProperties }) {
  const navigate = useNavigate();
  return (
    <button type="button" aria-label={label} className={cn("pn-widget", className)} style={style} onClick={() => void navigate({ to })}>
      {children}
    </button>
  );
}

function ShortcutsWidget() {
  const profile = useActiveProfile();
  const openShortcut = useOpenShortcut();
  const [editing, setEditing] = useState(false);
  const favorites = resolveShortcuts(profile.shortcuts);
  const head = (
    <WidgetHead
      icon={<Heart className="size-[1.1rem]" />}
      title="Atalhos"
      end={
        favorites.length > 0 && (
          <span className="flex items-center gap-1.5 text-base font-semibold tabular-nums">
            <span className="pn-widget-dot" /> {favorites.length}
          </span>
        )
      }
    />
  );
  return (
    <>
      {favorites.length === 0 ? (
        <button type="button" className="pn-widget [grid-area:a]" aria-label="Atalhos — adicionar" onClick={() => setEditing(true)}>
          {head}
          <span className="pn-widget-sub">Nenhum atalho ainda — aperte para adicionar</span>
        </button>
      ) : (
        // Each app is its own focus target and opens the app; the pencil edits the list.
        <div className="pn-widget pn-widget-group [grid-area:a]" role="group" aria-label="Atalhos">
          {head}
          <span className="flex items-center gap-2">
            {favorites.slice(0, 6).map((s) => (
              <button
                key={s.id}
                type="button"
                className="pn-widget-chip pn-widget-chip-button"
                style={{ "--tile-tint": s.tint } as CSSProperties}
                title={`Abrir ${s.name}`}
                aria-label={`Abrir ${s.name}`}
                onClick={() => openShortcut(s)}
              >
                <img src={s.logo} alt="" className={cn("h-1/2 w-3/4 object-contain", s.lightLogo && "pn-logo-light")} draggable={false} />
              </button>
            ))}
            <button type="button" className="pn-widget-chip pn-widget-chip-button pn-widget-chip-edit" title="Editar atalhos" aria-label="Editar atalhos" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
            </button>
          </span>
        </div>
      )}
      <ShortcutsEditor open={editing} onOpenChange={setEditing} />
    </>
  );
}

function AchievementsWidget() {
  const { loaded, signedIn, xbox, query } = useXboxAchievements();
  const data = query.data?.ok ? query.data.data : null;
  const total = data?.gamerscore ?? null;
  return (
    <>
      <button
        type="button"
        className="pn-widget [grid-area:t]"
        aria-label="Conquistas Xbox"
        onClick={() => (signedIn ? undefined : void xbox.startLogin())}
      >
        <WidgetHead
          icon={<Trophy className="size-[1.1rem]" />}
          title="Conquistas"
          end={signedIn && data && <span className="text-base font-semibold tabular-nums">Total: {total !== null ? total.toLocaleString("pt-BR") : "—"}</span>}
        />
        {!loaded ? null : !signedIn ? (
          <span className="pn-widget-sub">Entre com a Microsoft para ver seu Gamerscore</span>
        ) : !data ? (
          <span className="pn-widget-sub">{query.isPending ? "Buscando no Xbox Live…" : "Indisponível agora"}</span>
        ) : (
          <span className="grid grid-cols-3 gap-2">
            <span className="pn-widget-stat">
              <Trophy className="size-5 text-trophy-gold" /> {data.missing.includes("titles") ? "—" : data.unlockedTotal.toLocaleString("pt-BR")}
            </span>
            <span className="pn-widget-stat">
              <Gamepad2 className="size-5 text-trophy-silver" /> {data.titles.length}
            </span>
            <span className="pn-widget-stat">
              <span className="text-sm font-bold text-trophy-platinum">G</span> {total !== null ? total.toLocaleString("pt-BR") : "—"}
            </span>
          </span>
        )}
      </button>
      <XboxSignInDialog state={xbox.login} onCancel={xbox.cancelLogin} onRetry={() => void xbox.startLogin()} />
    </>
  );
}

function LocalWidget() {
  const pick = LOCAL_MULTIPLAYER.find((g): g is typeof g & { steamAppId: number } => !!g.steamAppId);
  return (
    <WidgetLink to="/multiplayer-local" label="Multiplayer Local" className="pn-widget-row [grid-area:n]">
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <WidgetHead icon={<Users className="size-[1.1rem]" />} title="Multiplayer Local" />
        <span className="min-w-0">
          <span className="block truncate text-base">Jogos para jogar junto</span>
          <span className="pn-widget-sub block truncate">Play Now | 2 controles</span>
        </span>
      </span>
      {pick && <img src={steamArt(pick.steamAppId).cover} alt="" loading="lazy" className="pn-widget-thumb" draggable={false} />}
    </WidgetLink>
  );
}

function CloudFeature() {
  return (
    <WidgetLink to="/xbox" label="Xbox Cloud Gaming" className="pn-widget-feature [grid-area:f]">
      <img src={cloudArt} alt="" className="pn-widget-bg" draggable={false} />
      <span className="pn-widget-shade" />
      <span className="relative">
        <WidgetHead icon={<Cloud className="size-[1.1rem]" />} title="Xbox Cloud Gaming" />
      </span>
      <span className="relative flex items-center gap-3">
        <span className="pn-widget-badge">NUVEM</span>
        <span className="text-base font-semibold">Jogar agora</span>
      </span>
    </WidgetLink>
  );
}

function ControllerWidget() {
  const { pads } = useController();
  const on = pads.length > 0;
  return (
    <WidgetLink to="/configuracoes" label="Controles" className="pn-widget-row items-center [grid-area:c]">
      <span className="pn-widget-pad" data-on={on}>
        <Gamepad2 className="size-9" strokeWidth={1.8} />
        {on && <span className="pn-widget-pad-count">{pads.length}</span>}
      </span>
      <span className="min-w-0">
        <span className="block text-base">{on ? "Controle" : "Controles"}</span>
        <span className="pn-widget-sub block truncate">{controllersSummary(pads)}</span>
      </span>
    </WidgetLink>
  );
}

function LibraryWidget({ cloudCount, thumb }: { cloudCount: number | null; thumb: string | null }) {
  return (
    <WidgetLink to="/biblioteca" label="Biblioteca de jogos" className="pn-widget-row [grid-area:l]">
      <span className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <WidgetHead icon={<LayoutGrid className="size-[1.1rem]" />} title="Biblioteca de jogos" />
        <span className="pn-widget-sub block truncate">
          {cloudCount !== null ? `${cloudCount} jogos liberados na sua conta` : "Xbox Cloud Gaming e Steam"}
        </span>
        <span className="flex gap-1.5">
          <span className="pn-widget-badge">XBOX</span>
          <span className="pn-widget-badge">STEAM</span>
        </span>
      </span>
      {thumb ? (
        <img src={thumb} alt="" loading="lazy" className="pn-widget-thumb" draggable={false} />
      ) : (
        <span className="pn-widget-thumb flex items-center justify-center">
          <LayoutGrid className="size-8 text-subtle" strokeWidth={1.4} />
        </span>
      )}
    </WidgetLink>
  );
}

function MediaWidget() {
  return (
    <WidgetLink to="/midia" label="Mídia" className="pn-widget-feature [grid-area:m]">
      <img src={mediaArt} alt="" className="pn-widget-bg" draggable={false} />
      <span className="pn-widget-shade" />
      <span className="relative">
        <WidgetHead icon={<Film className="size-[1.1rem]" />} title="Mídia" />
      </span>
    </WidgetLink>
  );
}

const BAR_COLORS = ["var(--brand)", "var(--chart-4)", "var(--chart-1)", "var(--chart-2)", "var(--chart-5)", "var(--chart-3)"];

function PlatformsWidget() {
  const profile = useActiveProfile();
  const list = SERVICES.filter((s) => s.category !== "ferramentas");
  const connected = list.filter((s) => profile.connections[s.id]);
  const share = list.length ? 100 / list.length : 0;
  return (
    <WidgetLink to="/explorar" label="Plataformas conectadas" className="justify-between [grid-area:p]">
      <WidgetHead icon={<Unplug className="size-[1.1rem]" />} title="Plataformas conectadas" />
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-muted-foreground">
          <span className="pn-widget-dot" data-tone="muted" /> Conectadas
        </span>
        <span className="text-base font-semibold tabular-nums">
          {connected.length} de {list.length}
        </span>
      </span>
      <span className="pn-widget-bar">
        {connected.map((s, i) => (
          <span key={s.id} style={{ width: `${share}%`, background: BAR_COLORS[i % BAR_COLORS.length] }} />
        ))}
      </span>
    </WidgetLink>
  );
}

function ExploreFeature() {
  return (
    <WidgetLink to="/explorar" label="Explorar" className="pn-widget-feature [grid-area:e]">
      <img src={exploreArt} alt="" className="pn-widget-bg" draggable={false} />
      <span className="pn-widget-shade" />
      <span className="relative">
        <WidgetHead icon={<Compass className="size-[1.1rem]" />} title="Explorar" />
      </span>
      <span className="relative">
        <span className="block text-base font-semibold">Extensões e plataformas</span>
        <span className="pn-widget-sub block">Conecte e descubra novos serviços</span>
      </span>
    </WidgetLink>
  );
}

function SettingsWidget() {
  const profile = useActiveProfile();
  return (
    <Link to="/configuracoes" search={{ secao: "usuarios" }} aria-label="Perfil e configurações" className="pn-widget pn-widget-row items-center [grid-area:s]">
      <ProfileAvatar avatar={profile.avatar} name={profile.name} className="size-12 shrink-0" />
      <span className="min-w-0 flex-1">
        <WidgetHead icon={<Settings className="size-[1.1rem]" />} title="Configurações" />
        <span className="pn-widget-sub mt-1 block truncate">{profile.name} · Perfil e usuários</span>
      </span>
    </Link>
  );
}

export function HomeWidgets({ cloudCount, libraryThumb }: { cloudCount: number | null; libraryThumb: string | null }) {
  return (
    <section aria-label="Painel" className="pn-widgets pn-no-scrollbar">
      <div className="pn-widgets-grid">
        <ShortcutsWidget />
        <CloudFeature />
        <LibraryWidget cloudCount={cloudCount} thumb={libraryThumb} />
        <ExploreFeature />
        <AchievementsWidget />
        <MediaWidget />
        <LocalWidget />
        <ControllerWidget />
        <PlatformsWidget />
        <SettingsWidget />
      </div>
    </section>
  );
}
