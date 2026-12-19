// PS5-style banner at the top of the screen for real events (see lib/notifications.ts).
import { createPortal } from "react-dom";

import { useFullscreenElement } from "@/lib/fullscreen";
import { dismissBanner, openNotificationCenter, useNotificationBanner } from "@/lib/notifications";
import { NotificationIcon } from "./NotificationIcon";

export function NotificationBanner() {
  const n = useNotificationBanner();
  const fullEl = useFullscreenElement();
  if (!n) return null;
  return createPortal(
    <button
      key={n.id}
      type="button"
      tabIndex={-1}
      className="pn-notif-banner"
      role="status"
      aria-live="polite"
      onClick={() => {
        dismissBanner();
        openNotificationCenter();
      }}
    >
      <span className="pn-notif-icon" data-kind={n.kind}>
        <NotificationIcon kind={n.kind} />
      </span>
      <span className="min-w-0 text-left">
        <span className="block truncate text-sm font-semibold">{n.title}</span>
        {n.detail && <span className="block truncate text-xs text-muted-foreground">{n.detail}</span>}
      </span>
    </button>,
    fullEl ?? document.body,
  );
}
