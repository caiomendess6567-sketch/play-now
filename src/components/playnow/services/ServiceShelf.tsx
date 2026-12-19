import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Gamepad2, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { useController } from "@/components/playnow/controller/ControllerProvider";
import { serviceSummary } from "@/services/capability-status";
import { SERVICES } from "@/services/registry";
import { StatusPill } from "./StatusPill";
import { ServiceArtwork } from "./ServiceArtwork";

export function ServiceShelf() {
  const profile = useActiveProfile();
  const { toggleShortcut, reorderShortcuts } = usePlayNow();
  const { pads } = useController();
  const services = SERVICES.filter(s => s.category === "nuvem" || s.category === "lojas");
  const ordered = [...services].sort((a, b) => {
    const ai = profile.shortcuts.indexOf(a.id), bi = profile.shortcuts.indexOf(b.id);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
  return <section className="pn-service-shelf">
    <header className="flex flex-wrap items-center justify-between gap-4 mb-5">
      <h2 className="text-xl font-light">Suas plataformas</h2>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {pads.map((p, i) => <span key={p.index} className="flex items-center gap-2"><Gamepad2 className="size-4 text-online" />Controle {i + 1} — Conectado</span>)}
        {!pads.length && <Link to="/configuracoes" search={{ secao: "controles" }} className="flex items-center gap-2"><Gamepad2 className="size-4" />Nenhum controle conectado</Link>}
      </div>
    </header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {ordered.map(s => {
        const favorite = profile.shortcuts.includes(s.id);
        return <article key={s.id} className="pn-service-card">
          <Link to="/servicos/$serviceId" params={{ serviceId: s.id }} className="block outline-none"><ServiceArtwork service={s} /></Link>
          <div className="pn-service-body">
            <Link to="/servicos/$serviceId" params={{ serviceId: s.id }} className="text-base font-semibold">{s.name}</Link>
            <p className="mt-2 text-xs text-muted-foreground">{s.tagline}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-4">
              <StatusPill {...serviceSummary(s, { connected: !!profile.connections[s.id], shortcut: favorite })} />
              <Button variant="consoleGhost" size="icon" aria-label={`${favorite ? "Remover" : "Adicionar"} ${s.name} ${favorite ? "dos" : "aos"} favoritos`} title="Favorito" aria-pressed={favorite} onClick={() => toggleShortcut(s.id)}><Heart className={favorite ? "fill-current text-brand" : ""} /></Button>
            </div>
            {favorite && <div className="flex gap-2 mt-2">
              <Button variant="consoleGhost" size="icon" title="Mover para esquerda" aria-label={`Mover ${s.name} para esquerda`} onClick={() => reorderShortcuts(s.id, -1)}><ArrowLeft /></Button>
              <Button variant="consoleGhost" size="icon" title="Mover para direita" aria-label={`Mover ${s.name} para direita`} onClick={() => reorderShortcuts(s.id, 1)}><ArrowRight /></Button>
            </div>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}