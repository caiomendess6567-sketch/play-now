import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { openNotificationCenter, unreadCount, useNotifications } from "@/lib/notifications";

export function NotificationBell() {
  const unread = unreadCount(useNotifications());
  return (
    <Button variant="consoleGhost" size="roundSm" className="relative" onClick={openNotificationCenter} aria-label={unread ? `Notificações (${unread} não lidas)` : "Notificações"} title="Notificações">
      <Bell />
      {unread > 0 && <span className="pn-notif-badge">{unread > 9 ? "9+" : unread}</span>}
    </Button>
  );
}
