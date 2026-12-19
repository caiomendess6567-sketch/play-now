import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { LoaderCircle, Search, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useConsoleBackground } from "@/components/playnow/console/ConsoleContext";
import { ServiceStage } from "@/components/playnow/media/ServiceStage";
import { Button } from "@/components/ui/button";
import { getMediaApp } from "@/data/media";
import { cn } from "@/lib/utils";
import { youTubeWatchQuery } from "@/services/queries";
import type { YtChannel, YtItem, YtVideo } from "@/services/youtube/innertube";
import { parseYouTubeVideoId, youTubeEmbedUrl } from "@/services/youtube/parse";
import { youtubeChannel, youtubeSearch } from "@/services/youtube/youtube.functions";

interface YouTubeSearch {
  q?: string;
  c?: string;
  v?: string;
}

export const Route = createFileRoute("/_console/youtube")({
  validateSearch: (search: Record<string, unknown>): YouTubeSearch => ({
    ...(typeof search["q"] === "string" && search["q"].trim() ? { q: search["q"].slice(0, 150) } : {}),
    ...(typeof search["c"] === "string" && /^UC[\w-]{10,40}$/.test(search["c"]) ? { c: search["c"] } : {}),
    ...(typeof search["v"] === "string" && /^[\w-]{11}$/.test(search["v"]) ? { v: search["v"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "YouTube — Play Now" },
      { name: "description", content: "Pesquise, entre em canais e assista vídeos do YouTube em tela cheia, dentro do Play Now." },
      { property: "og:title", content: "YouTube — Play Now" },
      { property: "og:description", content: "YouTube em tela cheia, com busca, canais e o player oficial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: YouTubePage,
});

/** Home shelves: each chip is a YouTube search, so results are always real and current. */
const CHIPS: { label: string; q: string }[] = [
  { label: "Em alta", q: "em alta hoje brasil" },
  { label: "Jogos", q: "gameplay jogos lançamentos" },
  { label: "Trailers", q: "trailer oficial jogo 2026" },
  { label: "Música", q: "música clipe oficial" },
  { label: "Ao vivo", q: "ao vivo agora" },
  { label: "Futebol", q: "futebol melhores momentos" },
  { label: "Notícias", q: "notícias hoje" },
  { label: "Podcasts", q: "podcast episódio completo" },
];

function YouTubePage() {
  const { q, c, v } = Route.useSearch();
  const navigate = useNavigate({ from: "/youtube" });
  const router = useRouter();
  const app = getMediaApp("youtube")!;
  const [text, setText] = useState(q ?? "");
  useConsoleBackground(null, "dim");
  useEffect(() => setText(q ?? ""), [q]);

  const exit = () => void router.navigate({ to: "/midia" });
  const submit = () => {
    const id = parseYouTubeVideoId(text);
    if (id) return void navigate({ search: { v: id } });
    if (text.trim()) void navigate({ search: { q: text.trim() } });
  };

  const bar = (
    <form
      className="flex w-full max-w-2xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="relative flex-1">
        <span className="sr-only">Pesquisar no YouTube</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Pesquisar no YouTube ou colar um link"
          className="h-10 w-full rounded-full border border-input bg-muted pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-subtle focus:border-selected focus:bg-accent"
        />
      </label>
      <Button type="submit" variant="selected" size="sm" className="h-10 px-5">
        Buscar
      </Button>
    </form>
  );

  return (
    <ServiceStage title="YouTube" logo={app.logo} onExit={exit} bar={bar} pinned>
      <div className="h-full overflow-y-auto">
        {v ? <Watch id={v} /> : c ? <Channel id={c} /> : <Results query={q ?? null} />}
      </div>
    </ServiceStage>
  );
}

function Results({ query }: { query: string | null }) {
  const navigate = useNavigate({ from: "/youtube" });
  const [chip, setChip] = useState(0);
  const q = query ?? CHIPS[chip]!.q;
  const feed = useInfiniteQuery({
    queryKey: ["youtube", "search", q],
    queryFn: ({ pageParam }) => youtubeSearch({ data: { q, continuation: pageParam } }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.ok ? last.data.continuation : null),
    staleTime: 10 * 60_000,
  });
  const items = (feed.data?.pages ?? []).flatMap((p) => (p.ok ? p.data.items : []));
  const error = feed.data?.pages.find((p) => !p.ok);

  return (
    <div className="mx-auto w-full max-w-[110rem] px-[3vw] pb-16 pt-5">
      {query ? (
        <div className="mb-5 flex items-center gap-3">
          <h1 className="text-2xl font-light">Resultados para “{query}”</h1>
          <Button variant="consoleGhost" size="sm" className="h-9 px-3" onClick={() => void navigate({ search: {} })}>
            Início
          </Button>
        </div>
      ) : (
        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Categorias">
          {CHIPS.map((ch, i) => (
            <Button key={ch.label} role="tab" aria-selected={i === chip} variant={i === chip ? "selected" : "console"} size="sm" className="h-9 px-4" onClick={() => setChip(i)}>
              {ch.label}
            </Button>
          ))}
        </div>
      )}
      {feed.isPending ? (
        <Loading />
      ) : error && !error.ok && items.length === 0 ? (
        <ErrorNote message={error.message} />
      ) : items.length === 0 ? (
        <p className="text-muted-foreground">Nenhum resultado.</p>
      ) : (
        <Grid items={items} />
      )}
      {feed.hasNextPage && (
        <div className="mt-8 flex justify-center">
          <Button variant="console" className="h-11 px-6" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
            {feed.isFetchingNextPage ? <LoaderCircle className="animate-pn-spin" /> : null} Carregar mais
          </Button>
        </div>
      )}
    </div>
  );
}

function Channel({ id }: { id: string }) {
  const feed = useInfiniteQuery({
    queryKey: ["youtube", "channel", id],
    queryFn: ({ pageParam }) => youtubeChannel({ data: { id, continuation: pageParam } }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.ok ? last.data.continuation : null),
    staleTime: 10 * 60_000,
  });
  const first = feed.data?.pages[0];
  const info = first?.ok ? first.data.channel : null;
  const items = (feed.data?.pages ?? []).flatMap((p) => (p.ok ? p.data.items : []));

  if (feed.isPending) return <Loading />;
  if (first && !first.ok) return <ErrorNote message={first.message} />;
  return (
    <div className="pb-16">
      {info?.banner && <img src={info.banner} alt="" className="h-[clamp(7rem,18vw,14rem)] w-full object-cover" />}
      <div className="mx-auto w-full max-w-[110rem] px-[3vw]">
        <header className="flex items-center gap-5 py-6">
          {info?.avatar && <img src={info.avatar} alt="" className="size-20 rounded-full object-cover" />}
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-light">{info?.title}</h1>
            <p className="mt-1 text-sm text-subtle">{info?.meta.join(" · ")}</p>
          </div>
        </header>
        <Grid items={items} />
        {feed.hasNextPage && (
          <div className="mt-8 flex justify-center">
            <Button variant="console" className="h-11 px-6" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
              Carregar mais
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Watch({ id }: { id: string }) {
  const navigate = useNavigate({ from: "/youtube" });
  const watch = useQuery(youTubeWatchQuery(id));
  const [blocked, setBlocked] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : undefined;
  const w = watch.data?.ok ? watch.data.data : null;

  // The official player posts errors (101/150 = owner disabled embedding) via postMessage.
  useEffect(() => {
    setBlocked(false);
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== "https://www.youtube.com" || typeof e.data !== "string") return;
      try {
        const d = JSON.parse(e.data) as { event?: string; info?: number };
        if (d.event === "onError" && (d.info === 101 || d.info === 150 || d.info === 100)) setBlocked(true);
      } catch {
        // not a player message
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [id]);

  const listen = () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "https://www.youtube.com");

  return (
    <div className="mx-auto grid w-full max-w-[120rem] gap-6 px-[2vw] pb-16 pt-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-bg-deep">
          <iframe
            ref={frame}
            key={id}
            src={youTubeEmbedUrl(id, origin)}
            title={w?.title ?? "Vídeo do YouTube"}
            className="absolute inset-0 h-full w-full"
            onLoad={listen}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
          {blocked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg-deep/95 p-6 text-center">
              <TriangleAlert className="size-8 text-warning" />
              <p className="max-w-md text-muted-foreground">O dono deste vídeo não permite que ele seja reproduzido fora do site do YouTube.</p>
            </div>
          )}
        </div>
        {w && (
          <div className="mt-4">
            <h1 className="text-2xl font-medium">{w.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {w.channelId ? (
                <button type="button" onClick={() => void navigate({ search: { c: w.channelId! } })} className="flex items-center gap-3 rounded-full outline-none focus-visible:shadow-[var(--shadow-selected)]">
                  {w.channelAvatar && <img src={w.channelAvatar} alt="" className="size-10 rounded-full" />}
                  <span className="font-medium">{w.channel}</span>
                </button>
              ) : (
                <span className="font-medium">{w.channel}</span>
              )}
              <span className="text-sm text-subtle">{w.meta.join(" · ")}</span>
            </div>
            {w.description && <p className="pn-glass mt-4 line-clamp-4 whitespace-pre-line rounded-2xl p-4 text-sm text-muted-foreground">{w.description}</p>}
          </div>
        )}
      </div>
      <aside className="min-w-0">
        <h2 className="mb-3 text-sm font-semibold">A seguir</h2>
        {watch.isPending ? (
          <Loading />
        ) : (
          <div className="flex flex-col gap-3">
            {(w?.related ?? []).map((r) => (
              <VideoTile key={r.id} video={r} compact />
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

function Grid({ items }: { items: YtItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {items.map((it) => (it.kind === "video" ? <VideoTile key={`v${it.id}`} video={it} /> : <ChannelTile key={`c${it.id}`} channel={it} />))}
    </div>
  );
}

function VideoTile({ video, compact }: { video: YtVideo; compact?: boolean }) {
  const navigate = useNavigate({ from: "/youtube" });
  return (
    <button
      type="button"
      onClick={() => {
        void navigate({ search: { v: video.id } });
        document.querySelector(".pn-stage .overflow-y-auto")?.scrollTo({ top: 0 });
      }}
      className={cn("group flex gap-3 text-left outline-none", compact ? "flex-row" : "flex-col")}
    >
      <span className={cn("pn-tile pn-tile-lift relative block aspect-video shrink-0 group-hover:shadow-[var(--shadow-selected)] group-focus-visible:shadow-[var(--shadow-selected)]", compact ? "w-40" : "w-full")}>
        <img src={video.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
        {(video.duration || video.live) && (
          <span className={cn("absolute bottom-1.5 right-1.5 rounded px-1.5 py-0.5 text-[0.7rem] font-semibold", video.live ? "bg-destructive text-destructive-foreground" : "bg-bg-deep/85")}>
            {video.live ? "AO VIVO" : video.duration}
          </span>
        )}
      </span>
      <span className="flex min-w-0 gap-3">
        {!compact && video.channelAvatar && <img src={video.channelAvatar} alt="" className="size-9 shrink-0 rounded-full" loading="lazy" />}
        <span className="min-w-0">
          <span className={cn("line-clamp-2 font-medium", compact ? "text-sm" : "text-[0.95rem]")}>{video.title}</span>
          {video.channel && <span className="mt-1 block truncate text-xs text-subtle">{video.channel}</span>}
          {video.meta.length > 0 && <span className="block truncate text-xs text-subtle">{video.meta.join(" · ")}</span>}
        </span>
      </span>
    </button>
  );
}

function ChannelTile({ channel }: { channel: YtChannel }) {
  const navigate = useNavigate({ from: "/youtube" });
  return (
    <button type="button" onClick={() => void navigate({ search: { c: channel.id } })} className="group flex flex-col items-center justify-center gap-3 rounded-2xl p-4 text-center outline-none transition hover:bg-accent focus-visible:shadow-[var(--shadow-selected)]">
      {channel.avatar && <img src={channel.avatar} alt="" loading="lazy" className="size-28 rounded-full object-cover" />}
      <span className="font-medium">{channel.title}</span>
      {channel.subtitle && <span className="text-xs text-subtle">{channel.subtitle}</span>}
      <span className="rounded-full bg-muted px-3 py-1 text-xs">Canal</span>
    </button>
  );
}

function Loading() {
  return (
    <p className="flex items-center gap-2 p-6 text-subtle">
      <LoaderCircle className="size-5 animate-pn-spin" /> Carregando…
    </p>
  );
}

function ErrorNote({ message }: { message: string }) {
  return <p className="p-6 text-warning">{message}</p>;
}
