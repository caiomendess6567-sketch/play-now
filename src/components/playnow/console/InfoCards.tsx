import { Trophy } from "lucide-react";
import type { ReactNode } from "react";

import type { TrophyCount } from "@/data/types";
import { cn } from "@/lib/utils";

export function ConsoleCard({ title, icon, children, className }: { title: string; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("pn-solid p-5", className)}>
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

const TROPHIES: { key: keyof TrophyCount; label: string; color: string }[] = [
  { key: "platinum", label: "Platina", color: "text-trophy-platinum" },
  { key: "gold", label: "Ouro", color: "text-trophy-gold" },
  { key: "silver", label: "Prata", color: "text-trophy-silver" },
  { key: "bronze", label: "Bronze", color: "text-trophy-bronze" },
];

export function TrophyRow({ trophies }: { trophies: TrophyCount }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {TROPHIES.map((t) => (
        <div key={t.key} className="flex flex-col items-center gap-1.5" title={t.label}>
          <Trophy className={cn("size-7", t.color)} strokeWidth={1.6} />
          <span className="text-lg font-light tabular-nums">{trophies[t.key]}</span>
          <span className="text-[0.65rem] uppercase tracking-wider text-subtle">{t.label}</span>
        </div>
      ))}
    </div>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-selected transition-[width] duration-700" style={{ width: `${value}%` }} />
    </div>
  );
}
