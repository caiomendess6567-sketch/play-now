// Games with CONFIRMED local multiplayer, per service. A game only counts for a service when that
// service is verified — e.g. It Takes Two is local co-op on Steam, but does not work on xCloud.
// - Steam: re-verified live through the store's "Shared/Split Screen" categories (24, 37, 39).
// - Xbox Cloud Gaming: games reported "Supported" in the community local co-op test list for
//   xCloud (XCLOUD_COOP_SOURCE). Play Now's own cloud player registers a second controller the
//   same way (gamepad index 1), and each entry is also checked against the LIVE Game Pass cloud
//   catalogue at runtime — a game missing from the catalogue is not shown as playable.
// maxPlayers = local players stated by the game; Play Now plays with up to two controllers.

export type LocalService = "steam" | "xbox-cloud";

export interface LocalSupport {
  service: LocalService;
  maxPlayers: number;
  note?: string;
}

export interface LocalMultiplayerGame {
  id: string;
  title: string;
  /** Steam app id, when the game is on Steam (art + Steam launch). */
  steamAppId?: number;
  /** Game Pass product ids (all editions) for Xbox Cloud Gaming. */
  xcloudProductIds?: string[];
  support: LocalSupport[];
  /** Services where local play was tested and does NOT work. */
  notSupported?: LocalService[];
}

export const XCLOUD_COOP_SOURCE = "https://github.com/redphx/better-xcloud/discussions/275";

/** Steam store category ids that mean local (same screen) multiplayer. */
export const STEAM_LOCAL_CATEGORIES = [24, 37, 39] as const;

const xcloud = (maxPlayers: number, note?: string): LocalSupport => ({ service: "xbox-cloud", maxPlayers, ...(note ? { note } : {}) });
const steam = (maxPlayers: number): LocalSupport => ({ service: "steam", maxPlayers });

const GEARS_NOTE = "Entre com o 2º controle pelo menu de co-op do próprio jogo.";

export const LOCAL_MULTIPLAYER: LocalMultiplayerGame[] = [
  // Xbox Cloud Gaming — playable inside Play Now
  { id: "ea-sports-fc-26", title: "EA SPORTS FC 26", xcloudProductIds: ["9P9FTXPKQ35P", "9NK13T4QFPQW"], support: [xcloud(4, "Partidas locais (Pontapé inicial) com dois controles.")] },
  { id: "ea-sports-fc-25", title: "EA SPORTS FC 25", xcloudProductIds: ["9NNPSTWT06VM", "9N436FQM30HX"], support: [xcloud(4, "Partidas locais (Pontapé inicial) com dois controles.")] },
  { id: "mortal-kombat-1", title: "Mortal Kombat 1", steamAppId: 1971870, xcloudProductIds: ["9N7271QN4SGB"], support: [steam(2), xcloud(2, "Modo versus local.")] },
  { id: "killer-instinct", title: "Killer Instinct: Anniversary Edition", xcloudProductIds: ["9N2HB4MWG7HM"], support: [xcloud(2, "Versus local.")] },
  { id: "ufc-5", title: "UFC 5", xcloudProductIds: ["9NH8K4B707H0"], support: [xcloud(2)] },
  { id: "nickelodeon-all-star-brawl-2", title: "Nickelodeon All-Star Brawl 2", xcloudProductIds: ["9PN0LC4CNLPT"], support: [xcloud(4)] },
  { id: "madden-nfl-26", title: "Madden NFL 26", xcloudProductIds: ["9NVD16NP4J8T"], support: [xcloud(4)] },
  { id: "madden-nfl-25", title: "Madden NFL 25", xcloudProductIds: ["9N0FWWQ94X62", "9NL9QN69HCL7"], support: [xcloud(4)] },
  { id: "nhl-26", title: "NHL 26", xcloudProductIds: ["9PC1KTWW5PB5"], support: [xcloud(4)] },
  { id: "nhl-25", title: "NHL 25", xcloudProductIds: ["9PB3GGBSG27C"], support: [xcloud(4)] },
  { id: "stardew-valley", title: "Stardew Valley", steamAppId: 413150, xcloudProductIds: ["C3D891Z6TNQM"], support: [steam(4), xcloud(4)] },
  { id: "gang-beasts", title: "Gang Beasts", xcloudProductIds: ["BPQZT43FWD49"], support: [xcloud(4)] },
  { id: "fuzion-frenzy", title: "Fuzion Frenzy", xcloudProductIds: ["C2P985H1H42H"], support: [xcloud(4)] },
  { id: "goldeneye-007", title: "GoldenEye 007", xcloudProductIds: ["9N6639H7VGH4"], support: [xcloud(4)] },
  { id: "gears-of-war-2", title: "Gears of War 2", xcloudProductIds: ["C1SDBNRFXT1D"], support: [xcloud(2, GEARS_NOTE)] },
  { id: "gears-of-war-3", title: "Gears of War 3", xcloudProductIds: ["BPKDQSSFQ9WV"], support: [xcloud(2, GEARS_NOTE)] },
  { id: "gears-of-war-judgment", title: "Gears of War: Judgment", xcloudProductIds: ["BSHMMGRP84N4"], support: [xcloud(2, GEARS_NOTE)] },
  { id: "joy-ride-turbo", title: "Joy Ride Turbo", xcloudProductIds: ["C1ZWH2BZ9TSF"], support: [xcloud(4)] },
  { id: "rush-disney-pixar", title: "Rush: Uma Aventura da Disney • Pixar", xcloudProductIds: ["9P3PL76N0KWZ"], support: [xcloud(2)] },
  { id: "totally-reliable-delivery-service", title: "Totally Reliable Delivery Service", xcloudProductIds: ["9NZG72SH3H4W"], support: [xcloud(4)] },
  { id: "vampire-survivors", title: "Vampire Survivors", xcloudProductIds: ["9PD5BM2Z8C4L"], support: [xcloud(4)] },
  { id: "kingdom-two-crowns", title: "Kingdom Two Crowns", steamAppId: 701160, xcloudProductIds: ["BWT2GPVWCH2F"], support: [steam(2), xcloud(2)] },
  // Steam (PC) — confirmed by the Steam store; tested NOT working on xCloud where marked
  { id: "it-takes-two", title: "It Takes Two", steamAppId: 1426210, support: [steam(2)], notSupported: ["xbox-cloud"] },
  { id: "split-fiction", title: "Split Fiction", steamAppId: 2001120, support: [steam(2)] },
  { id: "cuphead", title: "Cuphead", steamAppId: 268910, support: [steam(2)] },
  { id: "overcooked-2", title: "Overcooked! 2", steamAppId: 728880, support: [steam(4)], notSupported: ["xbox-cloud"] },
  { id: "sackboy", title: "Sackboy: Uma Grande Aventura", steamAppId: 1599660, support: [steam(4)] },
  { id: "lego-star-wars-skywalker", title: "LEGO Star Wars: A Saga Skywalker", steamAppId: 920210, support: [steam(2)] },
  { id: "portal-2", title: "Portal 2", steamAppId: 620, support: [steam(2)] },
  { id: "a-way-out", title: "A Way Out", steamAppId: 1222700, support: [steam(2)] },
  { id: "unravel-two", title: "Unravel Two", steamAppId: 1225570, support: [steam(2)], notSupported: ["xbox-cloud"] },
  { id: "castle-crashers", title: "Castle Crashers", steamAppId: 204360, support: [steam(4)] },
  { id: "moving-out", title: "Moving Out", steamAppId: 996770, support: [steam(4)] },
  { id: "broforce", title: "Broforce", steamAppId: 274190, support: [steam(4)] },
  { id: "chicory", title: "Chicory: A Colorful Tale", steamAppId: 1123450, support: [steam(2)] },
  { id: "pikuniku", title: "Pikuniku", steamAppId: 572890, support: [steam(2)] },
  { id: "enter-the-gungeon", title: "Enter the Gungeon", steamAppId: 311690, support: [steam(2)] },
  { id: "spiritfarer", title: "Spiritfarer", steamAppId: 972660, support: [steam(2)] },
];
