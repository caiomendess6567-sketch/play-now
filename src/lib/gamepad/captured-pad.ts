// While a cloud game streams, the controllers belong to the game (the controller provider stops
// turning them into keys). Overlays that must still be usable then (break reminder) read the pad
// here, only while they are open — the game's own input path is not touched.
import { useEffect, useRef } from "react";

export type PadButton = "up" | "down" | "left" | "right" | "a" | "b" | "x" | "y";

export function useCapturedPad(active: boolean, onButton: (b: PadButton) => void) {
  const handler = useRef(onButton);
  handler.current = onButton;
  useEffect(() => {
    if (!active) return;
    const prev = new Map<number, boolean[]>();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!document.documentElement.dataset["padCapture"]) return;
      for (const pad of navigator.getGamepads?.() ?? []) {
        if (!pad || !pad.connected || pad.mapping !== "standard") continue;
        const now = pad.buttons.map((b) => b.pressed);
        const x = pad.axes[0] ?? 0;
        const y = pad.axes[1] ?? 0;
        now[12] = now[12] || y < -0.6;
        now[13] = now[13] || y > 0.6;
        now[14] = now[14] || x < -0.6;
        now[15] = now[15] || x > 0.6;
        const was = prev.get(pad.index);
        prev.set(pad.index, now);
        if (!was) continue;
        const down = (i: number) => !!now[i] && !was[i];
        if (down(12)) handler.current("up");
        else if (down(13)) handler.current("down");
        else if (down(14)) handler.current("left");
        else if (down(15)) handler.current("right");
        else if (down(0)) handler.current("a");
        else if (down(1)) handler.current("b");
        else if (down(2)) handler.current("x");
        else if (down(3)) handler.current("y");
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}
