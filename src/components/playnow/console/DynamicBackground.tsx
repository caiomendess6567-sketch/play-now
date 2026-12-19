import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import type { ConsoleBackground } from "./ConsoleContext";

interface Layer {
  key: number;
  image: string | null;
}

function Wallpaper() {
  return (
    <div className="pn-wallpaper absolute inset-0">
      <div className="pn-wave" />
    </div>
  );
}

function BackgroundLayer({ layer, onShown }: { layer: Layer; onShown: (key: number) => void }) {
  const [loaded, setLoaded] = useState(layer.image === null);

  useEffect(() => {
    if (loaded) onShown(layer.key);
  }, [loaded, layer.key, onShown]);

  return (
    <div className={cn("absolute inset-0 transition-opacity duration-[900ms] ease-out", loaded ? "opacity-100" : "opacity-0")}>
      {layer.image ? (
        <img
          src={layer.image}
          alt=""
          className="h-full w-full animate-pn-drift object-cover object-top"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          draggable={false}
        />
      ) : (
        <Wallpaper />
      )}
    </div>
  );
}

/** Full-screen background that crossfades to the selected game's key art. */
export function DynamicBackground({ background }: { background: ConsoleBackground }) {
  const counter = useRef(0);
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, image: background.image }]);

  useEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1]?.image === background.image) return prev;
      counter.current += 1;
      // Keep at most the current + incoming layer to bound memory.
      return [...prev.slice(-1), { key: counter.current, image: background.image }];
    });
  }, [background.image]);

  const onShown = useCallback((key: number) => {
    window.setTimeout(() => {
      setLayers((prev) => {
        const idx = prev.findIndex((l) => l.key === key);
        return idx > 0 ? prev.slice(idx) : prev;
      });
    }, 950);
  }, []);

  return (
    <div className="pn-dynamic-bg fixed inset-0 z-0 overflow-hidden bg-bg-deep" aria-hidden>
      <Wallpaper />
      {layers.map((layer) => (
        <BackgroundLayer key={layer.key} layer={layer} onShown={onShown} />
      ))}
      <div className="pn-bg-dim absolute inset-0" />
      <div className="pn-scrim-top absolute inset-0" />
      <div className="pn-scrim-left absolute inset-0" />
      <div className="pn-scrim-bottom absolute inset-0" />
      <div
        className={cn(
          "absolute inset-0 bg-background backdrop-blur-md transition-opacity duration-700",
          background.mood === "dim" ? "opacity-80" : "opacity-0",
        )}
      />
    </div>
  );
}
