import { useEffect } from "react";
import { usePlayNow } from "@/components/playnow/PlayNowProvider";

// Original synthesized tones, not recordings from any console manufacturer.
export function InterfaceSound() {
  const { activeProfile } = usePlayNow();
  const enabled = activeProfile?.prefs.interfaceSound ?? true;
  const volume = activeProfile?.prefs.effectsVolume ?? 25;
  useEffect(() => {
    if (!enabled || volume === 0) return;
    let audio: AudioContext | null = null;
    let last = 0;
    const sound = (kind: "move" | "select" | "confirm" | "back" | "menu") => {
      if (performance.now() - last < 65) return;
      last = performance.now();
      try {
        audio ??= new AudioContext();
        void audio.resume().catch(() => {});
        if (audio.state !== "running") return;
        const frequencies = { move: [740], select: [620, 930], confirm: [880, 1174], back: [540, 360], menu: [420, 630] };
        frequencies[kind].forEach((frequency, i) => {
          if (!audio) return;
          const start = audio.currentTime + i * 0.045;
          const oscillator = audio.createOscillator();
          const gain = audio.createGain();
          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(frequency, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(volume / 100 * 0.09, start + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
          oscillator.connect(gain); gain.connect(audio.destination);
          oscillator.start(start); oscillator.stop(start + 0.12);
        });
      } catch { /* Unsupported or gesture-restricted audio remains silent. */ }
    };
    const unlock = () => { audio ??= new AudioContext(); void audio.resume().catch(() => {}); };
    const focus = (e: FocusEvent) => { if ((e.target as HTMLElement)?.matches('button,a,input,[tabindex]')) sound("move"); };
    const click = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('button,a,[role="button"]');
      if (!target) return;
      if (target.getAttribute("aria-label") === "Voltar") sound("back");
      else if (target.getAttribute("aria-haspopup")) sound("menu");
      else sound("select");
    };
    const key = (e: KeyboardEvent) => {
      if (e.key.startsWith("Arrow")) sound("move");
      else if (e.key === "Escape" || e.key === "Backspace") sound("back");
      else if (e.key === "Enter") sound("confirm");
    };
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("focusin", focus);
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key);
      void audio?.close().catch(() => {});
    };
  }, [enabled, volume]);
  return null;
}