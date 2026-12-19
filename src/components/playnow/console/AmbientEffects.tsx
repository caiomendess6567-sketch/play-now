import { useEffect, useRef } from "react";

import { useActiveProfile } from "@/components/playnow/PlayNowProvider";

/**
 * Background effects (Configurações → Personalização):
 * - particulas: "Poeira estelar" — soft, depth-layered motes drawn on a canvas, drifting slowly.
 * - aurora: slow-moving coloured light fields behind the interface.
 * - brilho: a gentle light sweep with a breathing vignette.
 */
export function AmbientEffects() {
  const { prefs } = useActiveProfile();
  if (prefs.effects === "nenhum" || prefs.motion === "reduzida") return null;
  if (prefs.effects === "particulas") return <StarDust />;
  return (
    <div className="pn-ambient" data-effect={prefs.effects} aria-hidden>
      {prefs.effects === "aurora" ? (
        <>
          <span className="pn-aurora pn-aurora-a" />
          <span className="pn-aurora pn-aurora-b" />
          <span className="pn-aurora pn-aurora-c" />
        </>
      ) : (
        <>
          <span className="pn-sweep" />
          <span className="pn-vignette" />
        </>
      )}
    </div>
  );
}

interface Mote {
  x: number;
  y: number;
  z: number; // depth 0.2 (far) … 1 (near)
  vx: number;
  vy: number;
  phase: number;
}

function StarDust() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const ink = getComputedStyle(el).color || "rgb(220,235,255)";
    let w = 0;
    let h = 0;
    let motes: Mote[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, (w * h) / 22000));
      motes = Array.from({ length: count }, () => {
        const z = 0.2 + Math.random() * 0.8;
        return { x: Math.random() * w, y: Math.random() * h, z, vx: (Math.random() - 0.5) * 0.06 * z, vy: -(0.05 + Math.random() * 0.12) * z, phase: Math.random() * Math.PI * 2 };
      });
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = performance.now();
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (document.visibilityState !== "visible") return;
      const dt = Math.min(64, t - last);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ink;
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -10) {
          m.y = h + 10;
          m.x = Math.random() * w;
        }
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;
        const twinkle = 0.55 + 0.45 * Math.sin(t / 1400 + m.phase);
        const r = 0.6 + m.z * 1.6;
        ctx.globalAlpha = (0.12 + m.z * 0.38) * twinkle;
        ctx.shadowBlur = 6 * m.z;
        ctx.shadowColor = ink;
        ctx.beginPath();
        ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="pn-ambient" data-effect="particulas" aria-hidden>
      <canvas ref={canvas} className="pn-stardust" />
    </div>
  );
}
