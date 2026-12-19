import { describe, expect, it } from "vitest";

import { capabilityStatus, serviceSummary } from "./capability-status";

const base = { keyConfigured: true, accountConnected: true, accountSupported: true };

describe("capability status", () => {
  it("only reports Ativo for key-backed data when the key and the account are both there", () => {
    expect(capabilityStatus("api-chave", base).label).toBe("Ativo");
    expect(capabilityStatus("api-chave", { ...base, keyConfigured: false }).label).toBe("Aguardando chave da API");
    expect(capabilityStatus("api-chave", { ...base, accountConnected: false }).label).toBe("Conecte a conta");
  });

  it("never marks a capability without an official API as available", () => {
    expect(capabilityStatus("sem-api", base).label).toBe("Sem API oficial");
  });

  it("keeps connecting an account separate from activating an extension", () => {
    const steam = { account: { kind: "steam-openid" } };
    const xbox = { account: { kind: "none" }, extension: { kind: "atalho" } };
    expect(serviceSummary(steam, { connected: false, shortcut: true }).label).toBe("Não conectado");
    expect(serviceSummary(xbox, { connected: false, shortcut: true }).label).toBe("Ativo no Play Now");
  });
});
