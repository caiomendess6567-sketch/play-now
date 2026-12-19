// Tells the UI which server-side keys are configured — booleans only, never the values.
import { createServerFn } from "@tanstack/react-start";

export interface IntegrationStatus {
  steamKey: boolean;
}

export const getIntegrationStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<IntegrationStatus> => ({
    steamKey: !!process.env["STEAM_WEB_API_KEY"],
  }),
);
