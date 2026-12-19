import { useEffect, useState } from "react";

export function Clock({ clock24 }: { clock24: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000);
    return () => window.clearInterval(id);
  }, []);
  const text = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: !clock24 }).format(now);
  return <time className="min-w-16 text-right text-lg font-light tabular-nums text-foreground">{text}</time>;
}
