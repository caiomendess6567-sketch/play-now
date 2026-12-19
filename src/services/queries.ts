// React Query options for service data. Keys include the account id so profiles never share cache.
import { queryOptions } from "@tanstack/react-query";

import { getGeForceNowCompatibility } from "./geforce-now/gfn.functions";
import { getIntegrationStatus } from "./status.functions";
import {
  getSteamAchievements,
  getSteamOwnedGames,
  getSteamProfile,
  getSteamRecentGames,
  getSteamStoreApp,
  getSteamStoreCategories,
} from "./steam/steam.functions";
import { xcloudCatalog, xcloudDetails } from "./xbox/xbox.functions";
import { youtubeChannel, youtubeSearch, youtubeWatch } from "./youtube/youtube.functions";

const MIN = 60_000;

export const integrationStatusQuery = queryOptions({
  queryKey: ["integration-status"],
  queryFn: () => getIntegrationStatus(),
  staleTime: 5 * MIN,
});

export const steamProfileQuery = (steamId: string) =>
  queryOptions({ queryKey: ["steam", steamId, "profile"], queryFn: () => getSteamProfile({ data: { steamId } }), staleTime: 2 * MIN });

export const steamOwnedQuery = (steamId: string) =>
  queryOptions({ queryKey: ["steam", steamId, "owned"], queryFn: () => getSteamOwnedGames({ data: { steamId } }), staleTime: 10 * MIN });

export const steamRecentQuery = (steamId: string) =>
  queryOptions({ queryKey: ["steam", steamId, "recent"], queryFn: () => getSteamRecentGames({ data: { steamId } }), staleTime: 5 * MIN });

export const steamAchievementsQuery = (steamId: string, appId: number) =>
  queryOptions({
    queryKey: ["steam", steamId, "achievements", appId],
    queryFn: () => getSteamAchievements({ data: { steamId, appId } }),
    staleTime: 10 * MIN,
  });

export const steamStoreAppQuery = (appId: number) =>
  queryOptions({ queryKey: ["steam-store", appId], queryFn: () => getSteamStoreApp({ data: { appId } }), staleTime: 60 * MIN });

export const steamCategoriesQuery = (appIds: number[]) =>
  queryOptions({
    queryKey: ["steam-store-categories", [...appIds].sort((a, b) => a - b).join(",")],
    queryFn: () => getSteamStoreCategories({ data: { appIds } }),
    staleTime: 60 * MIN,
  });

export const geforceNowQuery = (steamAppIds: number[]) =>
  queryOptions({
    queryKey: ["geforce-now", [...steamAppIds].sort((a, b) => a - b).join(",")],
    queryFn: () => getGeForceNowCompatibility({ data: { steamAppIds } }),
    staleTime: 60 * MIN,
    enabled: steamAppIds.length > 0,
  });

export const youTubeSearchQuery = (q: string) =>
  queryOptions({
    queryKey: ["youtube", "search", q],
    queryFn: () => youtubeSearch({ data: { q } }),
    staleTime: 15 * MIN,
    enabled: q.trim().length > 0,
  });

export const youTubeChannelQuery = (id: string) =>
  queryOptions({ queryKey: ["youtube", "channel", id], queryFn: () => youtubeChannel({ data: { id } }), staleTime: 15 * MIN });

export const youTubeWatchQuery = (id: string) =>
  queryOptions({ queryKey: ["youtube", "watch", id], queryFn: () => youtubeWatch({ data: { id } }), staleTime: 15 * MIN });

export const xcloudCatalogQuery = queryOptions({
  queryKey: ["xcloud", "catalog"],
  queryFn: () => xcloudCatalog(),
  staleTime: 60 * MIN,
});

export const xcloudDetailsQuery = (ids: string[]) =>
  queryOptions({
    queryKey: ["xcloud", "details", [...ids].sort().join(",")],
    queryFn: () => xcloudDetails({ data: { ids } }),
    staleTime: 60 * MIN,
    enabled: ids.length > 0,
  });
