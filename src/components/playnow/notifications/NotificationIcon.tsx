import { Bell, CircleUserRound, Gamepad2, HardDrive, Joystick, Settings2, WifiOff } from "lucide-react";

import type { NotificationKind } from "@/lib/notifications";

const ICONS = { controller: Gamepad2, account: CircleUserRound, game: Joystick, settings: Settings2, connection: WifiOff, storage: HardDrive, system: Bell } as const;

export function NotificationIcon({ kind, className = "size-4" }: { kind: NotificationKind; className?: string }) {
  const Icon = ICONS[kind] ?? Bell;
  return <Icon className={className} />;
}
