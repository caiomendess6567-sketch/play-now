// Overlays (quick menu, notifications, break reminder, keyboard) must render inside the element
// that is in browser full screen (the game stage), otherwise they would be hidden behind it.
import { useEffect, useState } from "react";

export function useFullscreenElement(): Element | null {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => {
    const on = () => setEl(document.fullscreenElement);
    on();
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  return el;
}
