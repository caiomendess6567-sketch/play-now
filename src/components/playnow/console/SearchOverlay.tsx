// Top search: the REAL Xbox Cloud Gaming catalogue (marked with what this account can stream)
// plus Play Now screens. No demo games.
import { useNavigate } from "@tanstack/react-router";
import { Cloud, Compass, Film, LibraryBig, LoaderCircle, Lock, Settings } from "lucide-react";
import { useMemo, useState } from "react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { dedupeByTitle, filterCloudGames, normalize } from "@/lib/cloud-search";
import { useCloudCatalog } from "@/services/xbox/use-xcloud";

const PAGES = [
  { to: "/xbox", label: "Xbox Cloud Gaming", icon: Cloud },
  { to: "/biblioteca", label: "Biblioteca de jogos", icon: LibraryBig },
  { to: "/midia", label: "Mídia", icon: Film },
  { to: "/explorar", label: "Explorar serviços", icon: Compass },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

const MAX_RESULTS = 40;

export function SearchOverlay({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pn-glass-strong top-[14vh] max-w-2xl translate-y-0 overflow-hidden rounded-2xl p-0 text-foreground">
        <DialogTitle className="sr-only">Buscar jogos no Xbox Cloud Gaming</DialogTitle>
        {open && <SearchBody close={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function SearchBody({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const catalog = useCloudCatalog();
  const [query, setQuery] = useState("");
  const go = (fn: () => void) => {
    close();
    fn();
  };
  const results = useMemo(
    () => (query.trim() ? dedupeByTitle(filterCloudGames(catalog.items, { query, scope: "all" })).slice(0, MAX_RESULTS) : []),
    [catalog.items, query],
  );
  const pages = PAGES.filter((p) => !query.trim() || normalize(p.label).includes(normalize(query)));
  const scopeNote = catalog.accountChecked
    ? "Catálogo real do Xbox Cloud Gaming, marcado com o que a sua conta pode jogar."
    : catalog.signedIn
      ? "Catálogo real do Xbox Cloud Gaming. A Microsoft não informou o que está liberado na sua conta."
      : "Catálogo público real do Xbox Cloud Gaming. Entre com a Microsoft para ver o que a sua conta pode jogar.";

  return (
    <Command
      shouldFilter={false}
      className="bg-transparent text-foreground [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-subtle [&_[cmdk-input]]:h-14 [&_[cmdk-input]]:text-lg [&_[cmdk-item]]:rounded-lg [&_[cmdk-item]]:px-3 [&_[cmdk-item]]:py-2.5"
    >
      <CommandInput value={query} onValueChange={setQuery} placeholder="Buscar jogos do Xbox Cloud Gaming ou telas…" />
      <CommandList className="pn-thin-scrollbar max-h-[55vh] p-2">
        {catalog.pending && query.trim() ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-subtle">
            <LoaderCircle className="size-4 animate-pn-spin" /> Carregando o catálogo real…
          </p>
        ) : (
          <CommandEmpty className="py-10 text-center text-sm text-muted-foreground">
            {catalog.error ? catalog.error : `Nenhum jogo do Xbox Cloud Gaming encontrado para “${query.trim()}”.`}
          </CommandEmpty>
        )}
        {results.length > 0 && (
          <CommandGroup heading={`Xbox Cloud Gaming · ${results.length}${results.length === MAX_RESULTS ? "+" : ""}`}>
            {results.map((g) => (
              <CommandItem
                key={g.productId}
                value={g.productId}
                onSelect={() => go(() => void navigate({ to: "/xbox/$productId", params: { productId: g.productId } }))}
                className="gap-3 data-[selected=true]:bg-accent"
              >
                {g.poster ? <img src={`${g.poster}?w=80`} alt="" className="h-12 w-8 rounded-sm object-cover" loading="lazy" /> : <span className="h-12 w-8 rounded-sm bg-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{g.title}</p>
                  <p className="truncate text-xs text-subtle">{g.publisher}</p>
                </div>
                {g.access === "account" ? (
                  <span className="pn-badge-solid" data-tone="ok">Na sua conta</span>
                ) : g.access === "subscription" ? (
                  <span className="pn-badge-solid">
                    <Lock className="size-3" /> Requer assinatura
                  </span>
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {pages.length > 0 && (
          <CommandGroup heading="Telas">
            {pages.map((p) => (
              <CommandItem key={p.to} value={p.to} onSelect={() => go(() => void navigate({ to: p.to }))} className="gap-3 data-[selected=true]:bg-accent">
                <p.icon className="size-5" /> {p.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
      <p className="border-t border-border px-4 py-2.5 text-xs text-subtle">{scopeNote}</p>
    </Command>
  );
}
