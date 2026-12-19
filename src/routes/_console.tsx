import { createFileRoute, Outlet, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InterfaceSound } from "@/components/playnow/console/InterfaceSound";
import { AmbientEffects } from "@/components/playnow/console/AmbientEffects";

import { ConsoleContext, keyboardIsBusy, type ConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { DynamicBackground } from "@/components/playnow/console/DynamicBackground";
import { Navigation } from "@/components/playnow/console/Navigation";
import { SearchOverlay } from "@/components/playnow/console/SearchOverlay";
import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { BreakReminder } from "@/components/playnow/wellbeing/BreakReminder";

// Full-screen stage pages bring their own single "Voltar ao Play Now"; the layout's back button stays off there.
const STAGE_PATHS = ["/xbox/jogar/", "/assistir/", "/youtube"];

// Pathless layout: every console page (Jogos, Mídia, Biblioteca, Detalhes, Explorar, Configurações).
export const Route = createFileRoute("/_console")({
  component: ConsoleLayout,
});

function ConsoleLayout() {
  const { hydrated, activeProfile } = usePlayNow();
  const navigate = useNavigate();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [background, setBackgroundState] = useState<ConsoleBackground>({ image: null, mood: "hero", kind: "page" });
  const [searchOpen, setSearchOpen] = useState(false);

  // No profile chosen in this session → back to user selection.
  useEffect(() => {
    if (hydrated && !activeProfile) void navigate({ to: "/", replace: true });
  }, [hydrated, activeProfile, navigate]);

  const setBackground = useCallback((bg: ConsoleBackground) => {
    setBackgroundState((prev) => (prev.image === bg.image && prev.mood === bg.mood && prev.kind === bg.kind ? prev : bg));
  }, []);

  const openSearch = useCallback(() => setSearchOpen(true), []);

  // Global keys: Ctrl+K or "/" opens search, Backspace/Escape goes back from inner pages.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (keyboardIsBusy(e)) return;
      if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
      } else if ((e.key === "Escape" || e.key === "Backspace") && pathname !== "/jogos") {
        e.preventDefault();
        // Embedded services push their own history entries; leave them explicitly.
        if (pathname.startsWith("/assistir/")) void navigate({ to: "/midia" });
        else if (window.history.length > 1) router.history.back();
        else void navigate({ to: "/jogos" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, router, navigate]);


  const ctx = useMemo(() => ({ setBackground, openSearch }), [setBackground, openSearch]);

  if (!hydrated || !activeProfile) return <div className="fixed inset-0 bg-bg-deep" />;

  return (
    <ConsoleContext.Provider value={ctx}>
      {/* The wallpaper is the general background; a game's own art replaces it while that game is selected. */}
      <DynamicBackground
        background={{
          ...background,
          image: background.kind === "game" && background.image ? background.image : (activeProfile.prefs.wallpaper ?? background.image),
        }}
      />
      <AmbientEffects />
      <InterfaceSound />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navigation />
        <main className="flex flex-1 flex-col">
          {pathname !== "/jogos" && pathname !== "/midia" && !STAGE_PATHS.some((p) => pathname.startsWith(p)) && <div className="px-[4vw] pb-2"><Button variant="consoleGhost" size="sm" aria-label="Voltar" onClick={() => { if (router.history.canGoBack()) router.history.back(); else void navigate({ to: "/jogos" }); }}><ArrowLeft /> Voltar</Button></div>}
          <Outlet />
        </main>
      </div>
      <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
      <BreakReminder />
    </ConsoleContext.Provider>
  );
}
