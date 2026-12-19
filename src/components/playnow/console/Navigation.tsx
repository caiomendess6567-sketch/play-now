import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Power, Search, Settings, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setIntroPlayed } from "@/lib/session";
import { cn } from "@/lib/utils";
import { useActiveProfile, usePlayNow } from "../PlayNowProvider";
import { ProfileAvatar } from "../ProfileAvatar";
import { NotificationBell } from "../notifications/NotificationBell";
import { Clock } from "./Clock";
import { useConsole } from "./ConsoleContext";

const GAMES_PATHS = ["/jogos", "/xbox", "/steam/", "/biblioteca", "/explorar"];

export function Navigation() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Fixed bar: stays in place while the page scrolls; gains a solid backdrop once content passes under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const profile = useActiveProfile();
  const { openSearch } = useConsole();
  const gamesActive = GAMES_PATHS.some((p) => pathname.startsWith(p));
  const mediaActive = pathname.startsWith("/midia");

  return (
    <header className="pn-navigation sticky top-0 z-40 flex h-20 shrink-0 items-center gap-10 px-[4vw]" data-scrolled={scrolled}>
      <nav className="flex items-center gap-9" aria-label="Principal">
        <TabLink to="/jogos" active={gamesActive}>
          Jogos
        </TabLink>
        <TabLink to="/midia" active={mediaActive}>
          Mídia
        </TabLink>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <Button variant="consoleGhost" size="roundSm" onClick={openSearch} aria-label="Buscar (Ctrl+K)" title="Buscar (Ctrl+K)">
          <Search />
        </Button>
        <NotificationBell />
        <Button
          asChild
          variant="consoleGhost"
          size="roundSm"
          className={cn(pathname.startsWith("/configuracoes") && "bg-accent")}
        >
          <Link to="/configuracoes" aria-label="Configurações" title="Configurações">
            <Settings />
          </Link>
        </Button>
        <ProfileMenu />
        <Clock clock24={profile.prefs.clock24} />
      </div>
    </header>
  );
}

function TabLink({ to, active, children }: { to: "/jogos" | "/midia"; active: boolean; children: string }) {
  return (
    <Link
      to={to}
      className={cn(
        "rounded-md text-xl tracking-wide transition-colors",
        active ? "font-semibold text-foreground" : "font-normal text-subtle hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

function ProfileMenu() {
  const profile = useActiveProfile();
  const { signOut } = usePlayNow();
  const navigate = useNavigate();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mx-1 rounded-full p-0.5 outline-none transition hover:shadow-[var(--shadow-selected)] focus-visible:shadow-[var(--shadow-selected)] data-[state=open]:shadow-[var(--shadow-selected)]"
          aria-label={`Perfil de ${profile.name}`}
        >
          <ProfileAvatar avatar={profile.avatar} name={profile.name} className="size-9" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="pn-glass-strong w-64 rounded-xl p-2 text-foreground">
        <div className="flex items-center gap-3 px-2 py-3">
          <ProfileAvatar avatar={profile.avatar} name={profile.name} className="size-11" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{profile.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Perfil neste dispositivo
            </p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-3 py-2.5" onSelect={() => void navigate({ to: "/configuracoes", search: { secao: "usuarios" } })}>
          <UserRound className="size-4" /> Perfil e usuários
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-3 py-2.5"
          onSelect={() => {
            signOut();
            void navigate({ to: "/" });
          }}
        >
          <Users className="size-4" /> Trocar usuário
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-3 py-2.5"
          onSelect={() => {
            setIntroPlayed(false);
            signOut();
            void navigate({ to: "/" });
          }}
        >
          <Power className="size-4" /> Reiniciar o Play Now
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
