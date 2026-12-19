// Turns a documented capability + the current runtime state into the status shown to the user.
// Pure — tested in capability-status.test.ts. Never reports "Ativo" unless it really works now.
import type { Availability } from "./types";

export type StatusTone = "ok" | "warn" | "muted" | "info";

export interface RuntimeState {
  /** Server key for this service is configured (Steam Web API / YouTube Data API). */
  keyConfigured: boolean;
  /** The user's account for this service is linked. */
  accountConnected: boolean;
  /** Whether this service supports linking an account at all. */
  accountSupported: boolean;
}

export function capabilityStatus(availability: Availability, rt: RuntimeState): { label: string; tone: StatusTone } {
  switch (availability) {
    case "publico":
      return { label: "Ativo", tone: "ok" };
    case "abertura":
      return { label: "Abertura oficial", tone: "info" };
    case "sem-api":
      return { label: "Sem API oficial", tone: "muted" };
    case "em-breve":
      return { label: "Em breve", tone: "muted" };
    case "api":
      return rt.accountConnected ? { label: "Ativo", tone: "ok" } : { label: "Conecte a conta", tone: "warn" };
    case "api-chave":
      if (!rt.keyConfigured) return { label: "Aguardando chave da API", tone: "warn" };
      if (rt.accountSupported && !rt.accountConnected) return { label: "Conecte a conta", tone: "warn" };
      return { label: "Ativo", tone: "ok" };
  }
}

/** One-line state for service cards. */
export function serviceSummary(
  service: { account: { kind: string }; extension?: { kind: string } },
  state: { connected: boolean; shortcut: boolean },
): { label: string; tone: StatusTone } {
  if (service.account.kind !== "none") return state.connected ? { label: "Conectado", tone: "ok" } : { label: "Não conectado", tone: "muted" };
  if (service.extension?.kind === "externa") return { label: "Extensão do navegador", tone: "info" };
  if (state.shortcut) return { label: "Ativo no Play Now", tone: "ok" };
  return { label: "Disponível", tone: "info" };
}
