import { resolveAvatar } from "@/data/avatars";
import { cn } from "@/lib/utils";

export function ProfileAvatar({ avatar, name, className }: { avatar: string; name: string; className?: string }) {
  return (
    <span className={cn("block overflow-hidden rounded-full bg-muted", className)}>
      <img src={resolveAvatar(avatar)} alt={name} className="h-full w-full object-cover" draggable={false} />
    </span>
  );
}
