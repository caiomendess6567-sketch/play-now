import type { ServiceId } from "./types";

// Etapa 3: the demo game collection was removed. Games come only from real sources
// (Xbox Cloud Gaming catalogue + account, Steam library).
export const SERVICE_LABELS: Record<ServiceId, string> = {
  steam: "Steam",
  "xbox-cloud": "Xbox Cloud Gaming",
  "geforce-now": "GeForce NOW",
};
