import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { CreateUser } from "@/components/playnow/CreateUser";
import { Intro } from "@/components/playnow/Intro";
import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { UserSelection } from "@/components/playnow/UserSelection";
import { canAddProfile, welcomeMessage } from "@/lib/profiles";
import { hasPlayedIntro, setIntroPlayed } from "@/lib/session";
import { cn } from "@/lib/utils";

interface StartSearch {
  novo?: boolean;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): StartSearch =>
    search["novo"] === true || search["novo"] === "1" || search["novo"] === 1 ? { novo: true } : {},
  head: () => ({
    meta: [
      { title: "Play Now — Jogue agora" },
      { name: "description", content: "Abertura e seleção de usuário do Play Now, seu launcher pessoal de jogos." },
      { property: "og:title", content: "Play Now — Jogue agora" },
      { property: "og:description", content: "Seu launcher pessoal de jogos com experiência de console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StartScreen,
});

type Stage = "select" | "create";

function StartScreen() {
  const { hydrated, profiles, lastProfile, introSound, createProfile, selectProfile, deleteProfile } = usePlayNow();
  const { novo } = Route.useSearch();
  const navigate = useNavigate();
  const [showIntro, setShowIntro] = useState(() => !hasPlayedIntro());
  const [revealed, setRevealed] = useState(() => hasPlayedIntro());
  const [stage, setStage] = useState<Stage>(novo ? "create" : "select");

  useEffect(() => {
    if (novo) setStage("create");
  }, [novo]);

  const onReveal = useCallback(() => {
    setIntroPlayed(true);
    setRevealed(true);
  }, []);
  const onIntroDone = useCallback(() => setShowIntro(false), []);

  const enter = (id: string) => {
    const profile = profiles.find((p) => p.id === id);
    selectProfile(id);
    if (profile) toast.success(welcomeMessage(profile.name));
    void navigate({ to: "/jogos", replace: true });
  };

  const startCreate = () => {
    if (!canAddProfile(profiles)) {
      toast.error("Limite de 3 usuários atingido.");
      return;
    }
    setStage("create");
  };

  return (
    <div className="pn-wallpaper relative min-h-screen overflow-hidden">
      <div className="pn-wave pointer-events-none" aria-hidden />
      <div
        className={cn(
          "relative transition-all duration-1000 ease-out",
          revealed && hydrated ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
        )}
      >
        {hydrated &&
          (stage === "create" ? (
            <CreateUser
              profileNumber={profiles.length + 1}
              onCancel={() => {
                setStage("select");
                if (novo) void navigate({ to: "/", search: {}, replace: true });
              }}
              onCreate={(input) => {
                // createProfile saves and activates the profile; go straight into Play Now.
                const profile = createProfile(input);
                toast.success(`Bem-vindo ao Play Now, ${profile.name}`);
                void navigate({ to: "/jogos", replace: true });
              }}
            />
          ) : (
            <UserSelection
              profiles={profiles}
              lastProfile={lastProfile}
              onSelect={enter}
              onAdd={startCreate}
              onDelete={(id) => {
                deleteProfile(id);
                toast.success("Usuário removido.");
              }}
              onRestart={() => {
                setIntroPlayed(false);
                window.location.reload();
              }}
            />
          ))}
      </div>
      {showIntro &&
        (hydrated ? (
          <Intro sound={introSound} onReveal={onReveal} onDone={onIntroDone} />
        ) : (
          <div className="fixed inset-0 z-50 bg-bg-deep" aria-hidden />
        ))}
    </div>
  );
}
