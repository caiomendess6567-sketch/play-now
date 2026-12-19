// Xbox Cloud Gaming data for the UI: the catalogue marked with what the signed-in account can
// stream, Microsoft's recent cloud games and the account's real achievements.
import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";

import { useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { xcloudCatalogQuery } from "@/services/queries";
import { pickRegion } from "./account";
import type { AccountCatalogItem } from "./xbox-api";
import { xboxAchievements, xcloudAccountCatalog } from "./xbox.functions";
import { useXboxAccount } from "./use-xbox";

const MIN = 60_000;

export interface CloudCatalogView {
  loaded: boolean;
  signedIn: boolean;
  pending: boolean;
  items: AccountCatalogItem[];
  /** Microsoft's recent cloud games for this account (product ids, newest first). */
  recent: string[];
  /** True when the list says which games this account can actually stream. */
  accountChecked: boolean;
  error: string | null;
}

export function useCloudCatalog(): CloudCatalogView {
  const profile = useActiveProfile();
  const xbox = useXboxAccount();
  const ensure = useRef(xbox.ensureStreaming);
  ensure.current = xbox.ensureStreaming;
  const signedIn = !!xbox.account;

  const account = useQuery({
    queryKey: ["xcloud", "account-catalog", profile.id, xbox.account?.gamertag ?? (xbox.account ? "conta" : "")],
    enabled: xbox.loaded && signedIn,
    staleTime: 30 * MIN,
    queryFn: async () => {
      for (const force of [false, true]) {
        const a = await ensure.current(force);
        if (!a.ok) return { ok: false as const, code: "auth", message: a.message };
        const baseUri = pickRegion(a.login);
        if (!baseUri) return { ok: false as const, code: "no-xcloud", message: "Nenhuma região do Xbox Cloud Gaming disponível para a sua conta." };
        const r = await xcloudAccountCatalog({ data: { baseUri, gsToken: a.login.gsToken, offering: a.login.offering } });
        if (r.ok || r.code !== "auth" || force) return r;
      }
      return { ok: false as const, code: "auth", message: "Acesso ao Xbox Cloud Gaming expirou." };
    },
  });
  const accountOk = account.data?.ok ? account.data.data : null;
  const usePublic = xbox.loaded && (!signedIn || (account.data !== undefined && !account.data.ok));
  const pub = useQuery({ ...xcloudCatalogQuery, enabled: usePublic });

  if (accountOk) {
    return {
      loaded: true,
      signedIn,
      pending: false,
      items: accountOk.items,
      recent: accountOk.recent,
      accountChecked: accountOk.entitlementKnown,
      error: null,
    };
  }
  const items: AccountCatalogItem[] = pub.data?.ok ? pub.data.data.map((g) => ({ ...g, access: "unknown" as const })) : [];
  return {
    loaded: xbox.loaded,
    signedIn,
    pending: !xbox.loaded || (signedIn && account.isPending) || (usePublic && pub.isPending),
    items,
    recent: [],
    accountChecked: false,
    error: account.data && !account.data.ok ? account.data.message : pub.data && !pub.data.ok ? pub.data.message : null,
  };
}

export function useXboxAchievements() {
  const profile = useActiveProfile();
  const xbox = useXboxAccount();
  const refreshToken = xbox.account?.refreshToken;
  const q = useQuery({
    queryKey: ["xbox", "achievements", profile.id, xbox.account?.gamertag ?? (xbox.account ? "conta" : "")],
    enabled: !!refreshToken,
    staleTime: 15 * MIN,
    retry: 1,
    queryFn: () => xboxAchievements({ data: { refreshToken: refreshToken! } }),
  });
  return { loaded: xbox.loaded, signedIn: !!xbox.account, startLogin: xbox.startLogin, xbox, query: q };
}
