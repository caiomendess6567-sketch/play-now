import { Gamepad2 } from "lucide-react";

import { controllerIcons } from "@/lib/local-multiplayer";
import { cn } from "@/lib/utils";

/**
 * Two controller icons next to "Jogar" — shown ONLY when local multiplayer with two controllers is
 * confirmed for that game AND service (see confirmedLocalPlayers). Single player shows nothing.
 */
export function PlayerIndicator({ players, className }: { players: number; className?: string }) {
  if (players < 2) return null;
  const { icons } = controllerIcons(players);
  const label = "2 jogadores locais confirmados — dois controles";
  return (
    <span className={cn("pn-glass flex h-12 items-center gap-1 rounded-full px-4", className)} title={label} aria-label={label} role="img">
      {Array.from({ length: icons }, (_, i) => (
        <Gamepad2 key={i} className={cn("size-5", i > 0 && "text-brand")} strokeWidth={1.8} />
      ))}
    </span>
  );
}
