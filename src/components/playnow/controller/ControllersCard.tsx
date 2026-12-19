// Live controller status: one tile per real connected controller, straight from the browser
// Gamepad API, with an Xbox or PlayStation picture by detected family. Never shows a
// controller that isn't there.
import { Link } from "@tanstack/react-router";
import { Gamepad2, Vibrate } from "lucide-react";

import playstationPad from "@/assets/controllers/playstation-controller.png";
import xboxPad from "@/assets/controllers/xbox-controller.png";
import { cn } from "@/lib/utils";
import { useController, type PadInfo } from "./ControllerProvider";

const FAMILY: Record<string, string> = { xbox: "Controle Xbox", playstation: "Controle PlayStation" };
const IMAGE: Record<string, string> = { xbox: xboxPad, playstation: playstationPad };

export function controllersSummary(pads: readonly Pick<PadInfo, "family">[]): string {
  if (pads.length === 0) return "Nenhum controle conectado";
  if (pads.length === 1) return `${FAMILY[pads[0]!.family] ?? "Controle"} conectado`;
  return `${pads.length === 2 ? "Dois" : pads.length} controles conectados`;
}

export function ControllersCard({ className }: { className?: string }) {
  const { pads } = useController();
  const shown = pads.slice(0, 4);
  return (
    <section className={cn("pn-solid flex flex-col p-5", className)} aria-labelledby="pn-pads">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 id="pn-pads" className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em]">
          <Gamepad2 className="size-4" /> Controles
        </h2>
        <Link to="/configuracoes" search={{ secao: "controles" }} className="text-xs text-subtle underline-offset-4 hover:text-foreground hover:underline focus-visible:text-foreground">
          Configurar
        </Link>
      </header>
      <p className="mb-4 text-lg font-light" aria-live="polite">
        {controllersSummary(shown)}
      </p>
      {shown.length === 0 ? (
        <div className="pn-pad-tile flex-1" data-on="false">
          <Gamepad2 className="size-10 text-subtle" strokeWidth={1.3} />
          <p className="text-sm text-muted-foreground">Conecte um controle Xbox ou PlayStation e aperte qualquer botão.</p>
        </div>
      ) : (
        <div className={cn("grid flex-1 gap-3", shown.length > 1 && "grid-cols-2")}>
          {shown.map((p, i) => (
            <PadTile key={p.index} pad={p} n={i + 1} />
          ))}
        </div>
      )}
    </section>
  );
}

function PadTile({ pad, n }: { pad: PadInfo; n: number }) {
  const image = IMAGE[pad.family];
  return (
    <div className="pn-pad-tile" data-on="true" data-player={n}>
      <span className="pn-pad-num">{n}</span>
      {image ? (
        <img src={image} alt="" width={480} height={320} loading="lazy" className="h-20 w-auto object-contain" draggable={false} />
      ) : (
        <Gamepad2 className="size-14" strokeWidth={1.2} />
      )}
      <div className="text-center">
        <p className="font-medium">{FAMILY[pad.family] ?? "Controle genérico"}</p>
        <p className="mt-0.5 flex items-center justify-center gap-1.5 text-xs">
          <span className="text-online">Conectado</span>
          {pad.canVibrate && (
            <span className="flex items-center gap-1 text-subtle">
              · <Vibrate className="size-3" /> vibração
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
