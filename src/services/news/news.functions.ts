// Server function for the "Novidades" hub: the official Xbox sources don't allow browser
// cross-origin requests from this app, so they are read on the server. Public data only.
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";

import { loadXboxNews, type XboxNews } from "./xbox-news";

export const getXboxNews = createServerFn({ method: "GET" }).handler(async (): Promise<XboxNews> => loadXboxNews());

export const xboxNewsQuery = queryOptions({
  queryKey: ["xbox-news"],
  queryFn: () => getXboxNews(),
  staleTime: 15 * 60_000,
  refetchOnWindowFocus: false,
});
