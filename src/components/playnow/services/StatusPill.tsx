import type { StatusTone } from "@/services/capability-status";
import { cn } from "@/lib/utils";

const TONES: Record<StatusTone, string> = {
  ok: "bg-online/15 text-online",
  warn: "bg-warning/15 text-warning",
  info: "bg-brand-soft text-foreground",
  muted: "bg-muted text-subtle",
};

export function StatusPill({ label, tone, className }: { label: string; tone: StatusTone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}
