import { useCallback, useEffect, useRef, useState } from "react";

import introVideo from "@/assets/intro/playnow-intro-v2.mp4";
import { cn } from "@/lib/utils";

const FADE_MS = 900;

/**
 * Plays the user's own opening video exactly as provided (no overlays), then crossfades out.
 * `onReveal` fires when the fade starts so the next screen can fade in underneath.
 */
export function Intro({ sound, onReveal, onDone }: { sound: boolean; onReveal: () => void; onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const finished = useRef(false);
  const [leaving, setLeaving] = useState(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setLeaving(true);
    onReveal();
    window.setTimeout(onDone, FADE_MS);
  }, [onReveal, onDone]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Browsers may block autoplay with sound; fall back to muted playback instead of a black screen.
    video.muted = !sound;
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(finish);
    });
    // Safety net: never leave the user on the intro if the video stalls.
    const safety = window.setTimeout(finish, 12000);
    const skip = (e: KeyboardEvent) => {
      if (!["Enter", "Escape", " "].includes(e.key)) return;
      // Swallow the key so it does not also activate the screen underneath.
      e.preventDefault();
      e.stopPropagation();
      finish();
    };
    window.addEventListener("keydown", skip, true);
    return () => {
      window.clearTimeout(safety);
      window.removeEventListener("keydown", skip, true);
    };
  }, [sound, finish]);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 bg-bg-deep transition-opacity ease-out",
        leaving ? "pointer-events-none opacity-0" : "opacity-100",
      )}
      style={{ transitionDuration: `${FADE_MS}ms` }}
      onClick={finish}
      aria-label="Abertura do Play Now"
    >
      <video
        ref={videoRef}
        src={introVideo}
        className="h-full w-full object-cover"
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
      />
    </div>
  );
}
