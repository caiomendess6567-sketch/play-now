import type { CSSProperties } from "react";

import type { ServiceDefinition } from "@/services/types";
import { cn } from "@/lib/utils";

/** Official service logo on its brand tile. */
export function ServiceLogo({ service, className, imgClassName }: { service: ServiceDefinition; className?: string; imgClassName?: string }) {
  return (
    <span className={cn("pn-brand-tile", className)} style={{ "--tile-tint": service.tint } as CSSProperties}>
      {service.logo ? <img
        src={service.logo}
        alt={service.name}
        draggable={false}
        className={cn(
          "relative object-contain drop-shadow-[0_6px_18px_oklch(0_0_0/0.45)]",
          service.logoKind === "wordmark" ? "h-[46%] w-[74%]" : "size-[46%]",
          imgClassName,
        )}
      /> : <span className="relative px-3 text-base font-semibold">{service.name}</span>}
    </span>
  );
}
