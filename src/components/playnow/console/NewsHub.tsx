// "Para você" → NOVIDADES: a console-style news centre fed only by official Xbox sources
// (Xbox Wire, Xbox Store deals, Game Pass lists). Nothing here is invented: when a source can't be
// reached the section says so instead of showing stale or made-up content.
import { useQuery } from "@tanstack/react-query";
import { Cloud, ExternalLink, Gamepad2, LoaderCircle, Newspaper, RotateCcw, Tag, TimerReset, TrendingDown } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { openExternal } from "@/services/hooks";
import { xboxNewsQuery } from "@/services/news/news.functions";
import type { NewsArticle, PassGame, Section, StoreDeal } from "@/services/news/xbox-news";

const brl = (v: number, currency: string) => v.toLocaleString("pt-BR", { style: "currency", currency });
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
const until = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const sized = (url: string | null, w: number) => (url ? (url.includes("store-images.s-microsoft.com") ? `${url}?w=${w}` : url) : null);

function Rail({ id, icon, title, source, children }: { id: string; icon: ReactNode; title: string; source: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="pn-news-section">
      <header className="pn-news-head">
        <h3 id={id} className="flex items-center gap-2.5">
          <span className="pn-widget-icon">{icon}</span>
          {title}
        </h3>
        <span className="pn-news-source">{source}</span>
      </header>
      {children}
    </section>
  );
}

function Unavailable({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="pn-news-empty">
      <span>{message}</span>
      <Button variant="consoleGhost" size="sm" className="h-9 gap-2 px-3" onClick={onRetry}>
        <RotateCcw /> Tentar de novo
      </Button>
    </div>
  );
}

function SectionBody<T>({ section, empty, onRetry, children }: { section: Section<T>; empty: string; onRetry: () => void; children: (items: T[]) => ReactNode }) {
  if (!section.ok) return <Unavailable message={section.message} onRetry={onRetry} />;
  if (section.items.length === 0) return <div className="pn-news-empty">{empty}</div>;
  return <div className="pn-news-rail pn-no-scrollbar">{children(section.items)}</div>;
}

function ArticleCard({ a, featured }: { a: NewsArticle; featured?: boolean }) {
  return (
    <button type="button" className={cn("pn-news-card pn-news-article", featured && "pn-news-featured")} onClick={() => openExternal(a.url)} aria-label={`${a.title} — abrir no Xbox Wire`}>
      {a.image ? <img src={a.image} alt="" loading="lazy" className="pn-news-art" draggable={false} /> : <span className="pn-news-art flex items-center justify-center"><Newspaper className="size-10 text-subtle" /></span>}
      <span className="pn-widget-shade" />
      <span className="relative mt-auto flex flex-col gap-2 p-4">
        <span className="flex flex-wrap items-center gap-2">
          {a.categories[0] && <span className="pn-widget-badge">{a.categories[0].toUpperCase()}</span>}
          {a.date && <span className="text-xs text-muted-foreground">{day(a.date)}</span>}
        </span>
        <span className={cn("line-clamp-3 font-semibold leading-snug", featured ? "text-2xl" : "text-base")}>{a.title}</span>
      </span>
    </button>
  );
}

function DealCard({ d }: { d: StoreDeal }) {
  return (
    <button type="button" className="pn-news-card pn-news-deal" onClick={() => openExternal(d.url)} aria-label={`${d.title}: ${brl(d.price, d.currency)}, ${d.discount}% de desconto — abrir na Xbox Store`}>
      <span className="relative block aspect-square overflow-hidden">
        {d.image ? <img src={sized(d.image, 360)!} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} /> : <Gamepad2 className="m-auto size-10" />}
        <span className="pn-news-discount">-{d.discount}%</span>
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="line-clamp-2 text-sm font-medium leading-snug">{d.title}</span>
        <span className="mt-auto flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-semibold tabular-nums">{brl(d.price, d.currency)}</span>
          <span className="text-xs text-subtle line-through tabular-nums">{brl(d.previousPrice, d.currency)}</span>
        </span>
        {d.endsAt && <span className="text-xs text-muted-foreground">Oferta até {until(d.endsAt)}</span>}
      </span>
    </button>
  );
}

function PassCard({ g, label }: { g: PassGame; label: string }) {
  return (
    <button type="button" className="pn-news-card pn-news-poster" onClick={() => openExternal(g.url)} aria-label={`${g.title} — ${label}`}>
      <span className="relative block aspect-[2/3] overflow-hidden">
        {g.image ? <img src={sized(g.image, 300)!} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} /> : <Gamepad2 className="m-auto size-10" />}
        {g.cloud && (
          <span className="pn-news-cloud" title="Disponível no Xbox Cloud Gaming">
            <Cloud className="size-3.5" /> NUVEM
          </span>
        )}
      </span>
      <span className="line-clamp-2 px-2.5 py-2 text-sm leading-snug">{g.title}</span>
    </button>
  );
}

export function NewsHub() {
  const news = useQuery(xboxNewsQuery);
  const retry = () => void news.refetch();

  if (news.isPending) {
    return (
      <section aria-label="Novidades" className="pn-news px-[4vw]">
        <h2 className="pn-news-title">Novidades</h2>
        <div className="pn-news-empty">
          <LoaderCircle className="size-4 animate-pn-spin" /> Buscando as novidades oficiais do Xbox…
        </div>
      </section>
    );
  }
  if (news.isError || !news.data) {
    return (
      <section aria-label="Novidades" className="pn-news px-[4vw]">
        <h2 className="pn-news-title">Novidades</h2>
        <Unavailable message="Não foi possível atualizar as novidades agora. Verifique a conexão e tente de novo." onRetry={retry} />
      </section>
    );
  }

  const n = news.data;
  const articles = n.articles.ok ? n.articles.items : [];
  const cloudNews = articles.filter((a) => a.categories.some((c) => /cloud|nuvem/i.test(c)));

  return (
    <section aria-label="Novidades" className="pn-news">
      <div className="flex flex-wrap items-end justify-between gap-3 px-[4vw]">
        <h2 className="pn-news-title">Novidades</h2>
        <span className="pn-news-source flex items-center gap-2">
          {news.isFetching && <LoaderCircle className="size-3.5 animate-pn-spin" />}
          Atualizado às {new Date(n.fetchedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · fontes oficiais Xbox
        </span>
      </div>

      <Rail id="pn-news-wire" icon={<Newspaper className="size-[1.1rem]" />} title="Notícias e anúncios" source="Xbox Wire">
        <SectionBody section={n.articles} empty="Nenhuma notícia publicada no Xbox Wire agora." onRetry={retry}>
          {(items) => items.map((a, i) => <ArticleCard key={a.id} a={a} featured={i === 0} />)}
        </SectionBody>
      </Rail>

      <Rail id="pn-news-deals" icon={<Tag className="size-[1.1rem]" />} title="Promoções da Xbox Store" source="Xbox Store · preços em reais">
        <SectionBody section={n.deals} empty="A Xbox Store não está com jogos em promoção agora." onRetry={retry}>
          {(items) => items.map((d) => <DealCard key={d.productId} d={d} />)}
        </SectionBody>
      </Rail>

      <Rail id="pn-news-coming" icon={<TimerReset className="size-[1.1rem]" />} title="Chegando ao Game Pass" source="Catálogo oficial do Game Pass">
        <SectionBody section={n.comingToPass} empty="A Microsoft não anunciou novos jogos chegando ao Game Pass agora." onRetry={retry}>
          {(items) => items.map((g) => <PassCard key={g.productId} g={g} label="chegando ao Game Pass" />)}
        </SectionBody>
      </Rail>

      <Rail id="pn-news-added" icon={<Gamepad2 className="size-[1.1rem]" />} title="Adicionados recentemente ao Game Pass" source="Catálogo oficial do Game Pass">
        <SectionBody section={n.recentlyAdded} empty="Nenhum jogo adicionado recentemente." onRetry={retry}>
          {(items) => items.map((g) => <PassCard key={g.productId} g={g} label="adicionado ao Game Pass" />)}
        </SectionBody>
      </Rail>

      <Rail id="pn-news-leaving" icon={<TrendingDown className="size-[1.1rem]" />} title="Saindo do Game Pass" source="Catálogo oficial do Game Pass">
        <SectionBody section={n.leavingSoon} empty="A Microsoft não listou jogos saindo do catálogo no momento." onRetry={retry}>
          {(items) => items.map((g) => <PassCard key={g.productId} g={g} label="saindo do Game Pass" />)}
        </SectionBody>
      </Rail>

      {cloudNews.length > 0 && (
        <Rail id="pn-news-cloud" icon={<Cloud className="size-[1.1rem]" />} title="Xbox Cloud Gaming" source="Xbox Wire">
          <div className="pn-news-rail pn-no-scrollbar">
            {cloudNews.map((a) => (
              <ArticleCard key={a.id} a={a} />
            ))}
          </div>
        </Rail>
      )}

      <p className="flex items-center gap-1.5 px-[4vw] text-xs text-subtle">
        <ExternalLink className="size-3.5" /> Cada item abre a página oficial no Xbox Wire ou na Xbox Store.
      </p>
    </section>
  );
}
