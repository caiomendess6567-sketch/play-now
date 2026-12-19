// Break reminder rules (Configurações → Sistema → Bem-estar). Pure and tested.

export const BREAK_PRESETS = [30, 45, 60, 90, 120] as const;
export const BREAK_MIN = 5;
export const BREAK_MAX = 600;
/** Seconds of warning before an automatic close; the user can always cancel. */
export const AUTO_CLOSE_SECONDS = 60;
/** "Lembrar depois" delay. */
export const SNOOZE_MINUTES = 10;

/** 0 = off; anything else is clamped to 5–600 minutes. */
export function clampBreakMinutes(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.min(BREAK_MAX, Math.max(BREAK_MIN, Math.round(v)));
}

export const isPreset = (v: number) => (BREAK_PRESETS as readonly number[]).includes(v);

/** "45 min", "1 h", "1 h 30 min". */
export function formatMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
