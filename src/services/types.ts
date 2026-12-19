// Shared shapes for Play Now service modules. Each service lives in src/services/<id>/ and is
// described once in src/services/registry.ts, so a new service only needs a registry entry
// (plus its own module when it has a real API).

export type ServiceId = "steam" | "xbox-cloud" | "geforce-now" | "nebula" | "youtube";

export type ServiceCategory = "nuvem" | "lojas" | "video" | "ferramentas";

/**
 * How a capability can be reached, decided from the service's official documentation:
 * - "api"        official API, works once the account is connected
 * - "api-chave"  official API that also needs a server key configured for Play Now
 * - "publico"    official public data, no account or key needed
 * - "abertura"   only by opening the service's official site/app
 * - "sem-api"    no official way for a third-party app (clearly marked, never simulated)
 * - "em-breve"   possible, planned for a later stage
 */
export type Availability = "api" | "api-chave" | "publico" | "abertura" | "sem-api" | "em-breve";

export interface Capability {
  id: string;
  label: string;
  availability: Availability;
  detail: string;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface ServiceDefinition {
  id: ServiceId;
  name: string;
  category: ServiceCategory;
  tagline: string;
  description: string;
  logo: string;
  /** "mark" logos sit on a brand tile; "wordmark" logos already contain the name. */
  logoKind: "mark" | "wordmark";
  /** Brand colour (oklch) used for the tile behind the logo. */
  tint: string;
  website: string;
  /** Official page that opens the service to play/watch. */
  openUrl?: string;
  openLabel?: string;
  /** Account connection through the service's own sign-in. "none" = no official way exists. */
  account: { kind: "steam-openid" | "microsoft" | "none"; note: string };
  /**
   * Extension:
   * - "atalho"  activates the service inside Play Now (home row shortcut / built-in player)
   * - "externa" an extension installed outside Play Now (browser/app); Play Now cannot detect it
   */
  extension?: { kind: "atalho" | "externa"; label: string; url?: string; note: string };
  capabilities: Capability[];
  compatibility: string[];
  sources: SourceLink[];
}
