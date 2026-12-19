import { describe, expect, it } from "vitest";

import { buildSteamLoginUrl, pickOpenIdParams, steamIdFromClaimedId } from "./openid";

describe("Steam OpenID", () => {
  it("returns to the Play Now callback on the same origin", () => {
    const url = new URL(buildSteamLoginUrl("https://playnow.example"));
    expect(url.origin + url.pathname).toBe("https://steamcommunity.com/openid/login");
    expect(url.searchParams.get("openid.return_to")).toBe("https://playnow.example/conectar/steam");
    expect(url.searchParams.get("openid.realm")).toBe("https://playnow.example");
  });

  it("accepts only Steam claimed ids", () => {
    expect(steamIdFromClaimedId("https://steamcommunity.com/openid/id/76561197960435530")).toBe("76561197960435530");
    expect(steamIdFromClaimedId("https://evil.example/openid/id/76561197960435530")).toBeNull();
    expect(steamIdFromClaimedId("https://steamcommunity.com/openid/id/123")).toBeNull();
  });

  it("keeps only openid parameters from the callback", () => {
    expect(pickOpenIdParams("?openid.mode=id_res&x=1")).toEqual({ "openid.mode": "id_res" });
  });
});
