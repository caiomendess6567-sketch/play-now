import { describe, expect, it } from "vitest";
import { welcomeMessage } from "./profiles";

describe("welcome greeting", () => {
  it("greets a first visit with 'Bem-vindo ao Play Now'", () => {
    expect(welcomeMessage(null)).toBe("Bem-vindo ao Play Now");
  });

  it("greets a returning user by name", () => {
    expect(welcomeMessage("Marcos")).toBe("Bem-vindo de volta, Marcos, ao Play Now");
  });
});
