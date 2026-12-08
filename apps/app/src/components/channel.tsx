import { Linkedin, Mail, MessageCircle, MessagesSquare, Phone, Video, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { email: Mail, call: Phone, whatsapp: MessageCircle, linkedin: Linkedin, meeting: Video, chat: MessagesSquare };

/** A channel's icon; the model's own words ("Phone call") are its tooltip. A channel newer than this page gets the chat's. */
export function ChannelIcon({ channel, words, className }: { channel: string; words?: string; className?: string }) {
  const Icon = ICONS[channel] ?? MessagesSquare;
  return (
    <span title={words} className={cn("relative inline-flex shrink-0 text-ink-3", className)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {words && <span className="sr-only">{words}</span>}
    </span>
  );
}
