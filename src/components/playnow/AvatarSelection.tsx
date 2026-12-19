import { ImagePlus } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { AVATARS, PRESET_PREFIX } from "@/data/avatars";
import { cn } from "@/lib/utils";

/** Reads an image from the computer and downsizes it so it fits comfortably in local storage. */
async function fileToAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarSelection({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (avatar: string) => void;
  className?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const isCustom = value.startsWith("data:");

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Escolha um arquivo de imagem (JPG, PNG ou WEBP).");
      return;
    }
    try {
      onChange(await fileToAvatar(file));
    } catch {
      toast.error("Não foi possível ler essa imagem. Tente outra.");
    }
  };

  return (
    <div className={cn("grid grid-cols-4 gap-4 sm:grid-cols-6 lg:grid-cols-8", className)} role="radiogroup" aria-label="Foto de perfil">
      {AVATARS.map((a) => {
        const id = `${PRESET_PREFIX}${a.id}`;
        const selected = value === id;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={`${a.name} — ${a.game}`}
            onClick={() => onChange(id)}
            data-selected={selected}
            className="pn-tile pn-tile-lift aspect-square rounded-full"
          >
            <img src={a.src} alt={`${a.name} (${a.game})`} className="h-full w-full object-cover" draggable={false} />
          </button>
        );
      })}
      <button
        type="button"
        role="radio"
        aria-checked={isCustom}
        data-selected={isCustom}
        onClick={() => fileRef.current?.click()}
        title="Escolher imagem do computador"
        className="pn-tile pn-tile-lift flex aspect-square flex-col items-center justify-center gap-1 rounded-full pn-glass text-muted-foreground hover:text-foreground"
      >
        {isCustom ? (
          <img src={value} alt="Imagem personalizada" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <>
            <ImagePlus className="size-6" />
            <span className="text-[0.65rem] font-medium leading-tight">Do computador</span>
          </>
        )}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
