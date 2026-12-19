// Xbox account on THIS device, per Play Now profile. The Microsoft refresh token is kept in this
// browser's localStorage (like any signed-in web app) and only sent to Play Now's own server
// functions, which forward it to Microsoft. The short-lived xCloud token is cached per tab.
import type { XcloudLogin } from "./xbox-api";

export interface XboxAccount {
  refreshToken: string;
  gamertag: string | null;
  signedInAt: number;
}

const accountKey = (profileId: string) => `playnow.xbox.${profileId}`;
const sessionKey = (profileId: string) => `playnow.xcloud.${profileId}`;

export function loadXboxAccount(profileId: string): XboxAccount | null {
  try {
    const raw = localStorage.getItem(accountKey(profileId));
    const v = raw ? (JSON.parse(raw) as XboxAccount) : null;
    return v && typeof v.refreshToken === "string" ? v : null;
  } catch {
    return null;
  }
}

/** Fired when the Xbox account of this device changes, so every screen updates at once. */
export const XBOX_ACCOUNT_EVENT = "playnow:xbox-account";
const announce = () => window.dispatchEvent(new Event(XBOX_ACCOUNT_EVENT));

export function saveXboxAccount(profileId: string, account: XboxAccount) {
  localStorage.setItem(accountKey(profileId), JSON.stringify(account));
  announce();
}

export function clearXboxAccount(profileId: string) {
  localStorage.removeItem(accountKey(profileId));
  sessionStorage.removeItem(sessionKey(profileId));
  announce();
}

export function loadXcloudLogin(profileId: string): XcloudLogin | null {
  try {
    const raw = sessionStorage.getItem(sessionKey(profileId));
    const v = raw ? (JSON.parse(raw) as XcloudLogin) : null;
    return v && v.expiresAt - Date.now() > 5 * 60_000 ? v : null;
  } catch {
    return null;
  }
}

export function saveXcloudLogin(profileId: string, login: XcloudLogin) {
  sessionStorage.setItem(sessionKey(profileId), JSON.stringify(login));
}

/** Region the stream should use: the account's default, else the first one offered. */
export function pickRegion(login: XcloudLogin): string | null {
  return (login.regions.find((r) => r.isDefault) ?? login.regions[0])?.baseUri ?? null;
}
