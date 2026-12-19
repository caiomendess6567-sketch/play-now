import { describe, expect, it } from "vitest";

import type { AccountCatalogItem } from "@/services/xbox/xbox-api";
import { dedupeByTitle, filterCloudGames } from "./cloud-search";

const g = (productId: string, title: string, access: AccountCatalogItem["access"], publisher = "Xbox Game Studios"): AccountCatalogItem => ({
  productId,
  titleId: productId,
  title,
  publisher,
  poster: null,
  tile: null,
  categories: [],
  access,
});

const LIST = [
  g("9NBR2VXT87SJ", "Forza Horizon 5", "account"),
  g("9P4D0K92BM7V", "Hollow Knight", "subscription", "Team Cherry"),
  g("BT5P2X999VH2", "Fortnite", "account", "Epic Games"),
  g("9NDDH5WHFQ1M", "Pokémon Café", "subscription"),
];

describe("cloud catalogue search", () => {
  it("searches the whole real catalogue, not a fixed demo list", () => {
    expect(filterCloudGames(LIST, { query: "hollow", scope: "all" }).map((x) => x.title)).toEqual(["Hollow Knight"]);
  });

  it("only lists games the account can stream in the 'account' scope", () => {
    expect(filterCloudGames(LIST, { query: "", scope: "account" }).map((x) => x.title)).toEqual(["Forza Horizon 5", "Fortnite"]);
    expect(filterCloudGames(LIST, { query: "hollow", scope: "account" })).toEqual([]);
  });

  it("ignores accents and matches publishers", () => {
    expect(filterCloudGames(LIST, { query: "pokemon", scope: "all" }).map((x) => x.title)).toEqual(["Pokémon Café"]);
    expect(filterCloudGames(LIST, { query: "epic", scope: "all" }).map((x) => x.title)).toEqual(["Fortnite"]);
  });

  it("ranks titles that start with the query first", () => {
    const list = [...LIST, g("CCCCCCCCCCC1", "Halo: For the Win", "account")];
    expect(filterCloudGames(list, { query: "for", scope: "all" }).map((x) => x.title)).toEqual(["Fortnite", "Forza Horizon 5", "Halo: For the Win"]);
  });

  it("keeps one tile per title, preferring the edition the account can play", () => {
    const dup = [g("AAAAAAAAAAA1", "Minecraft", "subscription"), g("AAAAAAAAAAA2", "Minecraft", "account")];
    expect(dedupeByTitle(dup).map((x) => x.productId)).toEqual(["AAAAAAAAAAA2"]);
  });
});
