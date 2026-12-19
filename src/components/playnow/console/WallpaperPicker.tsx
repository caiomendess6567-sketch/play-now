import { useRef, useState } from "react";
import { Check, ImagePlus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePlayNow, useActiveProfile } from "@/components/playnow/PlayNowProvider";
import { WALLPAPERS } from "@/data/wallpapers";

export function WallpaperPicker() {
  const { prefs } = useActiveProfile();
  const { updatePrefs } = usePlayNow();
  const input = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState("Todos");
  const games = ["Todos", ...new Set(WALLPAPERS.map(w => w.title))];
  const upload = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      toast.error("Escolha uma imagem JPG, PNG ou WebP de até 10 MB."); return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1920 / image.width, 1080 / image.height);
      canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) { ctx.drawImage(image, 0, 0, canvas.width, canvas.height); updatePrefs({ wallpaper: canvas.toDataURL('image/jpeg', 0.8) }); }
      URL.revokeObjectURL(url);
    };
    image.onerror = () => { URL.revokeObjectURL(url); toast.error("Não foi possível abrir esta imagem."); };
    image.src = url;
  };
  return <section className="pn-wallpaper-picker">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h2 className="text-sm font-semibold">Planos de fundo <span className="text-subtle">· {WALLPAPERS.length} imagens oficiais</span></h2>
      <div className="flex gap-2">
        <Button variant="consoleGhost" title="Restaurar fundo dinâmico" aria-label="Restaurar fundo dinâmico" onClick={() => updatePrefs({ wallpaper: null })}><RotateCcw /></Button>
        <Button variant="console" onClick={() => input.current?.click()}><ImagePlus /> Minha imagem</Button>
      </div>
    </div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => void upload(e.target.files?.[0])} aria-label="Enviar plano de fundo" />
    <label className="flex items-center gap-3 mb-4 text-sm">Jogo
      <select className="pn-select" value={filter} onChange={e => setFilter(e.target.value)}>{games.map(g => <option key={g}>{g}</option>)}</select>
    </label>
    <div className="pn-wallpaper-grid">
      {WALLPAPERS.filter(w => filter === "Todos" || w.title === filter).map((w, i) => <Button key={w.id} variant="artwork" className="pn-wallpaper-option" data-selected={prefs.wallpaper === w.url} aria-label={`${w.title} — imagem ${i + 1}`} aria-pressed={prefs.wallpaper === w.url} onClick={() => updatePrefs({ wallpaper: w.url })}>
        <img src={w.url} alt="" loading="lazy" />
        <span>{w.title}</span>{prefs.wallpaper === w.url && <Check className="pn-wallpaper-check" />}
      </Button>)}
    </div>
  </section>;
}