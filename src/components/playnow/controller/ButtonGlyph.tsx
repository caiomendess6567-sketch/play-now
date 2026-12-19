import { glyphFor, type ControllerFamily, type PadAction } from "@/lib/gamepad/detect";
import { cn } from "@/lib/utils";

const FACE: PadAction[] = ["confirm", "back", "options", "search"];

const XBOX_COLOR: Partial<Record<PadAction, string>> = {
  confirm: "text-pad-a",
  back: "text-pad-b",
  options: "text-pad-x",
  search: "text-pad-y",
};
const PS_COLOR: Partial<Record<PadAction, string>> = {
  confirm: "text-pad-cross",
  back: "text-pad-circle",
  options: "text-pad-square",
  search: "text-pad-triangle",
};

function PsShape({ action }: { action: PadAction }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className="size-[62%]" aria-hidden>
      {action === "confirm" && <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" {...common} />}
      {action === "back" && <circle cx="12" cy="12" r="6.2" {...common} />}
      {action === "options" && <rect x="6.3" y="6.3" width="11.4" height="11.4" rx="0.8" {...common} />}
      {action === "search" && <path d="M12 5.5l6.6 11.5H5.4z" {...common} />}
    </svg>
  );
}

/** Button symbol for the controller in use — Xbox letters, PlayStation shapes or neutral positions. */
export function ButtonGlyph({ family, action, className }: { family: ControllerFamily; action: PadAction; className?: string }) {
  const label = glyphFor(family, action);
  if (!FACE.includes(action) || family === "generic") {
    return (
      <span
        className={cn(
          "inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-input bg-muted px-1.5 text-[0.65rem] font-bold leading-none text-foreground",
          FACE.includes(action) && "rounded-full",
          className,
        )}
        aria-label={label}
      >
        {label}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-full bg-bg-deep text-xs font-extrabold leading-none ring-1 ring-input",
        family === "xbox" ? XBOX_COLOR[action] : PS_COLOR[action],
        className,
      )}
      aria-label={label}
    >
      {family === "xbox" ? label : <PsShape action={action} />}
    </span>
  );
}
