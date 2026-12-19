// Poster tile for a real Xbox Cloud Gaming game, with an honest availability badge.
import { Link } from "@tanstack/react-router";
import { Lock, Users } from "lucide-react";

import type { AccountCatalogItem } from "@/services/xbox/xbox-api";

export function CloudGameTile({ game, coop }: { game: Pick<AccountCatalogItem, "productId" | "title" | "poster" | "access">; coop?: boolean }) {
  return (
    <Link to="/xbox/$productId" params={{ productId: game.productId }} className="group flex flex-col gap-2 outline-none" aria-label={game.title}>
      <span className="pn-tile pn-tile-lift relative block aspect-[2/3] group-hover:shadow-[var(--shadow-selected)] group-focus-visible:shadow-[var(--shadow-selected)]">
        {game.poster ? (
          <img src={`${game.poster}?w=360`} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <span className="flex h-full items-center justify-center p-3 text-center text-sm">{game.title}</span>
        )}
        {coop && (
          <span className="pn-badge-solid absolute right-2 top-2">
            <Users className="size-3" /> 2
          </span>
        )}
        {game.access === "subscription" && (
          <span className="pn-badge-solid absolute inset-x-2 bottom-2 justify-center" title="Está no catálogo da nuvem, mas não liberado na sua conta">
            <Lock className="size-3" /> Requer assinatura
          </span>
        )}
      </span>
      <span className="truncate px-0.5 text-sm text-subtle transition-colors group-hover:text-foreground group-focus-visible:text-foreground">{game.title}</span>
    </Link>
  );
}

export function CloudGrid({ games, coopIds }: { games: Pick<AccountCatalogItem, "productId" | "title" | "poster" | "access">[]; coopIds?: readonly string[] }) {
  return (
    <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
      {games.map((g) => (
        <CloudGameTile key={g.productId} game={g} coop={!!coopIds?.includes(g.productId)} />
      ))}
    </div>
  );
}
