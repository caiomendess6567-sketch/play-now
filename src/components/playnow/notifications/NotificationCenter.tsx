// Notification centre: history of real events with date/time, mark as read and clear.
// Works with mouse, keyboard and controller (it's a regular dialog: arrows move, A selects, B closes).
import { BellOff, CheckCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { clearNotifications, NOTIFICATION_CENTER_EVENT, readAllNotifications, readNotification, unreadCount, useNotifications } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { NotificationIcon } from "./NotificationIcon";

function when(at: number): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return `Hoje, ${time}`;
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}, ${time}`;
}

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const items = useNotifications();
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(NOTIFICATION_CENTER_EVENT, on);
    return () => window.removeEventListener(NOTIFICATION_CENTER_EVENT, on);
  }, []);
  const unread = unreadCount(items);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="pn-glass-strong flex max-h-[80vh] max-w-xl flex-col gap-4 rounded-2xl text-foreground">
        <div>
          <DialogTitle className="text-2xl font-light">Notificações</DialogTitle>
          <DialogDescription className="text-sm text-subtle">{unread ? `${unread} não lida${unread > 1 ? "s" : ""}` : "Tudo lido"}</DialogDescription>
        </div>
        <div className="flex gap-2">
          <Button variant="console" size="sm" className="h-9 gap-2 px-4" onClick={readAllNotifications} disabled={!unread}>
            <CheckCheck className="size-4" /> Marcar todas como lidas
          </Button>
          <Button variant="consoleGhost" size="sm" className="h-9 gap-2 px-4" onClick={clearNotifications} disabled={!items.length}>
            <Trash2 className="size-4" /> Limpar
          </Button>
        </div>
        <ul className="pn-thin-scrollbar -mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2">
          {items.length === 0 && (
            <li className="flex flex-col items-center gap-2 py-12 text-sm text-subtle">
              <BellOff className="size-6" /> Nenhuma notificação.
            </li>
          )}
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => readNotification(n.id)}
                className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition hover:bg-accent focus-visible:bg-accent", !n.read && "bg-muted/60")}
              >
                <span className="pn-notif-icon mt-0.5" data-kind={n.kind}>
                  <NotificationIcon kind={n.kind} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {n.title}
                    {!n.read && <span className="size-2 rounded-full bg-selected" aria-label="Não lida" />}
                  </span>
                  {n.detail && <span className="block text-xs text-muted-foreground">{n.detail}</span>}
                </span>
                <span className="shrink-0 text-[0.7rem] tabular-nums text-subtle">{when(n.at)}</span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
