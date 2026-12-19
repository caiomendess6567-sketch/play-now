import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export interface LightboxImage {
  src: string;
  caption: string;
}

export function Lightbox({
  images,
  index,
  onIndexChange,
  onClose,
}: {
  images: LightboxImage[];
  index: number | null;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const current = index === null ? null : images[index];

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndexChange((index + 1) % images.length);
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, images.length, onIndexChange]);

  return (
    <Dialog open={index !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[min(92vw,1400px)] border-0 bg-transparent p-0 shadow-none">
        <DialogTitle className="sr-only">{current?.caption ?? "Imagem"}</DialogTitle>
        {current && index !== null && (
          <figure className="flex flex-col gap-3">
            <img src={current.src} alt={current.caption} className="max-h-[80vh] w-full rounded-xl object-contain" />
            <figcaption className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
              <span>{current.caption}</span>
              <span className="flex items-center gap-2">
                <Button variant="console" size="roundSm" aria-label="Anterior" onClick={() => onIndexChange((index - 1 + images.length) % images.length)}>
                  <ChevronLeft />
                </Button>
                <span className="tabular-nums">
                  {index + 1} / {images.length}
                </span>
                <Button variant="console" size="roundSm" aria-label="Próxima" onClick={() => onIndexChange((index + 1) % images.length)}>
                  <ChevronRight />
                </Button>
              </span>
            </figcaption>
          </figure>
        )}
      </DialogContent>
    </Dialog>
  );
}
