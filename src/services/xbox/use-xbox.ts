// React hooks for the Xbox Cloud Gaming account: Microsoft device-code sign-in, token refresh,
// sign-out. Mirrors the account link on the profile (connections["xbox-cloud"]) for status pills.
import { useCallback, useEffect, useRef, useState } from "react";

import { useActiveProfile, usePlayNow } from "@/components/playnow/PlayNowProvider";
import { clearXboxAccount, loadXboxAccount, XBOX_ACCOUNT_EVENT, loadXcloudLogin, saveXboxAccount, saveXcloudLogin, type XboxAccount } from "./account";
import { xboxPollLogin, xboxSignIn, xboxStartLogin } from "./xbox.functions";
import type { DeviceCode, XboxSession, XcloudLogin } from "./xbox-api";

export type LoginState =
  | { step: "idle" }
  | { step: "starting" }
  | { step: "code"; code: DeviceCode; expiresAt: number }
  | { step: "finishing" }
  | { step: "error"; message: string };

export function useXboxAccount() {
  const profile = useActiveProfile();
  const { connectService, disconnectService } = usePlayNow();
  const [account, setAccount] = useState<XboxAccount | null>(null);
  const [login, setLogin] = useState<LoginState>({ step: "idle" });
  const [loaded, setLoaded] = useState(false);
  const cancelled = useRef(false);

  useEffect(() => {
    const read = () =>
      setAccount((prev) => {
        const next = loadXboxAccount(profile.id);
        return prev && next && prev.refreshToken === next.refreshToken && prev.signedInAt === next.signedInAt ? prev : next;
      });
    read();
    setLoaded(true);
    window.addEventListener(XBOX_ACCOUNT_EVENT, read);
    return () => window.removeEventListener(XBOX_ACCOUNT_EVENT, read);
  }, [profile.id]);

  const store = useCallback(
    (s: XboxSession) => {
      const next: XboxAccount = { refreshToken: s.refreshToken, gamertag: s.gamertag, signedInAt: Date.now() };
      saveXboxAccount(profile.id, next);
      saveXcloudLogin(profile.id, s.xcloud);
      setAccount(next);
      connectService("xbox-cloud", s.gamertag ?? "Conta Microsoft");
    },
    [profile.id, connectService],
  );

  const startLogin = useCallback(async () => {
    cancelled.current = false;
    setLogin({ step: "starting" });
    const r = await xboxStartLogin().catch(() => null);
    if (!r || !r.ok) {
      setLogin({ step: "error", message: r?.message ?? "Não foi possível falar com a Microsoft agora." });
      return;
    }
    const code = r.data;
    const expiresAt = Date.now() + code.expiresIn * 1000;
    setLogin({ step: "code", code, expiresAt });
    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    while (!cancelled.current && Date.now() < expiresAt) {
      await wait(Math.max(code.interval, 3) * 1000);
      if (cancelled.current) return;
      const p = await xboxPollLogin({ data: { deviceCode: code.deviceCode } }).catch(() => null);
      if (!p) continue;
      if (p.ok) {
        store(p.data);
        setLogin({ step: "idle" });
        return;
      }
      if (p.code === "pending") continue;
      setLogin({ step: "error", message: p.message });
      return;
    }
    if (!cancelled.current) setLogin({ step: "error", message: "O código expirou. Gere um novo para entrar." });
  }, [store]);

  const cancelLogin = useCallback(() => {
    cancelled.current = true;
    setLogin({ step: "idle" });
  }, []);

  useEffect(() => () => void (cancelled.current = true), []);

  const signOut = useCallback(() => {
    clearXboxAccount(profile.id);
    setAccount(null);
    disconnectService("xbox-cloud");
  }, [profile.id, disconnectService]);

  /** A valid xCloud streaming token (refreshing through Microsoft when needed). */
  const ensureStreaming = useCallback(async (force = false): Promise<{ ok: true; login: XcloudLogin; refreshToken: string } | { ok: false; message: string; signedOut?: boolean }> => {
    const acc = loadXboxAccount(profile.id);
    if (!acc) return { ok: false, message: "Entre com sua conta Microsoft para jogar.", signedOut: true };
    const cached = force ? null : loadXcloudLogin(profile.id);
    if (cached) return { ok: true, login: cached, refreshToken: acc.refreshToken };
    const r = await xboxSignIn({ data: { refreshToken: acc.refreshToken } }).catch(() => null);
    if (!r) return { ok: false, message: "Sem conexão com o servidor do Play Now." };
    if (!r.ok) {
      if (r.code === "auth") signOut();
      return { ok: false, message: r.message, signedOut: r.code === "auth" };
    }
    store(r.data);
    return { ok: true, login: r.data.xcloud, refreshToken: r.data.refreshToken };
  }, [profile.id, signOut, store]);

  return { account, loaded, login, startLogin, cancelLogin, signOut, ensureStreaming };
}
