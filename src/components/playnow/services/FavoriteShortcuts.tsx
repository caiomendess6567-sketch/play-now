// Home "ATALHOS": square, solid tiles for the services the user marked as favorite (heart buttons
// in Mídia, Explorar and service pages). Replaces the old fixed Steam/Xbox/GeForce NOW cards.
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Heart, Plus } from "lucide-react";
import { useState, type CSSProperties } from "react";

import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ALL_SHORTCUTS, resolveShortcuts, type Shortcut } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";

export function useOpenShortcut() {
  const navigate = useNavigate();
  return (s: Shortcut) => {
    if (s.to.kind === "youtube") void navigate({ to: "/youtube" });
    else if (s.to.kind === "media") void navigate({ to: "/assistir/$appId", params: { appId: s.to.appId } });
    else if (s.to.kind === "xbox") void navigate({ to: "/xbox" });
    else void navigate({ to: "/servicos/$serviceId", params: { serviceId: s.to.serviceId } });
  };
}

export function FavoriteToggle({ id, name, className }: { id: string; name: string; className?: string }) {
  const profile = useActiveProfile();
  const { toggleShortcut } = usePlayNow();
  const on = profile.shortcuts.includes(id);
  return (
    <Button
      variant="console"
      size="round"
      className={className}
      aria-pressed={on}
      aria-label={on ? `Remover ${name} dos atalhos favoritos` : `Adicionar ${name} aos atalhos favoritos`}
      title={on ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      onClick={() => toggleShortcut(id)}
    >
      <Heart className={cn(on && "fill-current text-brand")} />
    </Button>
  );
}

export function FavoriteShortcuts() {
  const profile = useActiveProfile();
  const open = useOpenShortcut();
  const [editing, setEditing] = useState(false);
  const favorites = resolveShortcuts(profile.shortcuts);

  return (
    <section aria-labelledby="pn-favs">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2 id="pn-favs" className="text-sm font-semibold uppercase tracking-[0.22em]">
          Atalhos
        </h2>
        <Button variant="consoleGhost" size="sm" className="h-9 gap-2 px-4" onClick={() => setEditing(true)}>
          <Plus /> {favorites.length ? "Editar atalhos" : "Adicionar atalhos"}
        </Button>
      </header>

      {favorites.length === 0 ? (
        <button type="button" onClick={() => setEditing(true)} className="pn-solid flex w-full items-center gap-5 p-6 text-left outline-none transition hover:-translate-y-0.5 focus-visible:shadow-[var(--shadow-selected)]">
          <span className="pn-shortcut-empty">
            <Heart className="size-6" strokeWidth={1.6} />
          </span>
          <span>
            <span className="block font-medium">Nenhum atalho ainda</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              Marque o coração em YouTube, Disney+, Pluto TV, Steam, Xbox Cloud Gaming ou GeForce NOW para acessá-los daqui.
            </span>
          </span>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
          {favorites.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => open(s)}
              className="group flex flex-col gap-2 text-left outline-none"
              aria-label={`Abrir ${s.name}`}
            >
              <span className="pn-shortcut-tile" style={{ "--tile-tint": s.tint } as CSSProperties}>
                <img src={s.logo} alt="" className={cn("relative h-[36%] w-[68%] object-contain", s.lightLogo && "pn-logo-light")} draggable={false} />
              </span>
              <span className="truncate px-0.5 text-sm text-subtle transition-colors group-hover:text-foreground group-focus-visible:text-foreground">{s.name}</span>
            </button>
          ))}
        </div>
      )}

      <ShortcutsEditor open={editing} onOpenChange={setEditing} />
    </section>
  );
}

/** Dialog to choose and order the home shortcuts (used by the "Atalhos" home widget). */
export function ShortcutsEditor({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const profile = useActiveProfile();
  const { reorderShortcuts } = usePlayNow();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="pn-glass-strong max-h-[85svh] w-[min(92vw,44rem)] max-w-none overflow-y-auto rounded-2xl border-0 text-foreground">
        <DialogTitle className="text-2xl font-light">Atalhos</DialogTitle>
        <DialogDescription className="text-muted-foreground">Escolha o que aparece na tela inicial. Use as setas para mudar a ordem.</DialogDescription>
        {(["Entretenimento", "Jogos"] as const).map((group) => (
          <div key={group} className="mt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-subtle">{group}</p>
            <ul className="space-y-2">
              {ALL_SHORTCUTS.filter((s) => s.group === group).map((s) => {
                const on = profile.shortcuts.includes(s.id);
                return (
                  <li key={s.id} className="flex items-center gap-3 rounded-sm bg-muted/40 px-3 py-2">
                    <span className="pn-shortcut-tile size-10 shrink-0" style={{ "--tile-tint": s.tint } as CSSProperties}>
                      <img src={s.logo} alt="" className={cn("relative h-1/2 w-3/4 object-contain", s.lightLogo && "pn-logo-light")} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                    {on && (
                      <>
                        <Button variant="consoleGhost" size="icon" aria-label={`Mover ${s.name} para a esquerda`} onClick={() => reorderShortcuts(s.id, -1)}>
                          <ArrowLeft />
                        </Button>
                        <Button variant="consoleGhost" size="icon" aria-label={`Mover ${s.name} para a direita`} onClick={() => reorderShortcuts(s.id, 1)}>
                          <ArrowRight />
                        </Button>
                      </>
                    )}
                    <FavoriteToggle id={s.id} name={s.name} className="size-10" />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="mt-2 text-xs text-subtle">
          Você também pode favoritar em <Link to="/midia" className="underline underline-offset-4" onClick={() => onOpenChange(false)}>Mídia</Link> e{" "}
          <Link to="/explorar" className="underline underline-offset-4" onClick={() => onOpenChange(false)}>Explorar</Link>.
        </p>
      </DialogContent>
    </Dialog>
  );
}
