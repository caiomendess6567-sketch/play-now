import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ServiceStage } from "@/components/playnow/media/ServiceStage";
import { Button } from "@/components/ui/button";
import { getMediaApp } from "@/data/media";

// Full-screen, in-app view of an entertainment service (Disney+, Pluto TV, Kick, Looke).
export const Route = createFileRoute("/_console/assistir/$appId")({
  loader: ({ params }) => {
    const app = getMediaApp(params.appId);
    if (!app || app.kind !== "embed") throw notFound();
    return { appId: app.id };
  },
  head: ({ loaderData }) => {
    const app = loaderData ? getMediaApp(loaderData.appId) : undefined;
    const title = app ? `${app.name} — Play Now` : "Assistir — Play Now";
    const description = app ? `${app.name} em tela cheia dentro do Play Now. ${app.note}` : "Serviço de entretenimento no Play Now.";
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
        <Link to="/midia">Ir para Mídia</Link>
      </Button>
    </div>
  ),
  component: Watch,
});

function Watch() {
  const { appId } = Route.useLoaderData();
  const app = getMediaApp(appId)!;
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  useConsoleBackground(null, "dim");

  // Never history.back(): pages inside the iframe add their own history entries,
  // so "back" would only move the embedded site instead of leaving it.
  const exit = () => void router.navigate({ to: "/midia" });

  return (
    <ServiceStage title={app.name} logo={app.logo} onExit={exit}>
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-muted-foreground">
          <img src={app.logo} alt="" className="h-14 max-w-[40%] object-contain" />
          <LoaderCircle className="size-6 animate-pn-spin" />
        </div>
      )}
      <iframe
        key={app.id}
        src={app.url}
        title={app.name}
        className="pn-stage-frame"
        onLoad={() => setLoaded(true)}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </ServiceStage>
  );
}
