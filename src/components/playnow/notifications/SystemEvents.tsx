// Turns real device/app events into notifications: controllers, linked accounts, saved settings
// and low disk space (Windows app only). Never posts anything that didn't happen.
import { useEffect, useRef } from "react";

import { usePlayNow } from "@/components/playnow/PlayNowProvider";
import { desktop, formatBytes, isLowDisk } from "@/lib/desktop";
import { notify } from "@/lib/notifications";
import { getService } from "@/services/registry";

const padName = (id: string) => (/054c|dualsense|dualshock|playstation/i.test(id) ? "Controle PlayStation" : /045e|xbox|xinput/i.test(id) ? "Controle Xbox" : "Controle");

export function SystemEvents() {
  const { activeProfile } = usePlayNow();

  useEffect(() => {
    const on = (e: GamepadEvent) => notify({ kind: "controller", title: `${padName(e.gamepad.id)} conectado`, detail: `Jogador ${e.gamepad.index + 1}` });
    const off = (e: GamepadEvent) => notify({ kind: "controller", title: `${padName(e.gamepad.id)} desconectado`, detail: `Jogador ${e.gamepad.index + 1}` });
    window.addEventListener("gamepadconnected", on);
    window.addEventListener("gamepaddisconnected", off);
    return () => {
      window.removeEventListener("gamepadconnected", on);
      window.removeEventListener("gamepaddisconnected", off);
    };
  }, []);

  // Accounts linked/unlinked on the active profile (switching profiles is not a change).
  const prevConn = useRef<{ id: string; keys: string[] } | null>(null);
  useEffect(() => {
    if (!activeProfile) return;
    const keys = Object.keys(activeProfile.connections);
    const prev = prevConn.current;
    prevConn.current = { id: activeProfile.id, keys };
    if (!prev || prev.id !== activeProfile.id) return;
    const name = (k: string) => getService(k)?.name ?? k;
    for (const k of keys.filter((k) => !prev.keys.includes(k))) {
      const acc = activeProfile.connections[k]?.accountId;
      notify({ kind: "account", title: "Conta conectada", detail: acc ? `${name(k)} · ${acc}` : name(k) });
    }
    for (const k of prev.keys.filter((k) => !keys.includes(k))) notify({ kind: "account", title: "Conta desconectada", detail: name(k) });
  }, [activeProfile]);

  // Preferences saved (debounced so a slider doesn't post a dozen times).
  const prevPrefs = useRef<{ id: string; json: string } | null>(null);
  useEffect(() => {
    if (!activeProfile) return;
    const json = JSON.stringify(activeProfile.prefs);
    const prev = prevPrefs.current;
    prevPrefs.current = { id: activeProfile.id, json };
    if (!prev || prev.id !== activeProfile.id || prev.json === json) return;
    const t = window.setTimeout(() => notify({ kind: "settings", title: "Configuração salva", detail: "Aplicada neste perfil." }), 1200);
    return () => window.clearTimeout(t);
  }, [activeProfile]);

  // Low disk space, checked once when the Windows app opens.
  useEffect(() => {
    const d = desktop();
    if (!d) return;
    void d.disk().then((r) => {
      for (const drive of r?.drives ?? []) {
        if (isLowDisk(drive)) notify({ kind: "storage", title: "Pouco espaço em disco", detail: `${drive.drive}: ${formatBytes(drive.free)} livres de ${formatBytes(drive.total)}` });
      }
    });
  }, []);

  return null;
}
