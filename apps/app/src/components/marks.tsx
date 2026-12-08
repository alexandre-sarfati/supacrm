import type { CSSProperties } from "react";
import { CalendarDays, FileText, Globe, Mail, MessagesSquare, Radio, Sparkles, Zap, type LucideIcon } from "lucide-react";

// THE MARKS: each tool and channel by its logo, in its colour. The ring of colours is the landing's art, never the
// app's. The marks are the site's sprite (public/channels.svg, copied from apps/site/public): the names and logos
// belong to their owners, shown for compatibility only.

type Mark = { name: string; color: string; sprite?: string; glyph?: LucideIcon };

// A tool the book names (`toolOf` in packages/core/src/view/book.ts: a door's preset or a collected source), by its
// mark in the sprite.
const TOOLS: Record<string, Mark> = {
  gmail: { name: "Gmail", color: "#EA4335", sprite: "gmail" },
  outlook: { name: "Outlook", color: "#0078D4", sprite: "outlook" },
  whatsapp: { name: "WhatsApp", color: "#25D366", sprite: "whatsapp" },
  linkedin: { name: "LinkedIn", color: "#0A66C2", sprite: "linkedin" },
  calcom: { name: "Cal.com", color: "#292929", sprite: "calcom" },
  calendly: { name: "Calendly", color: "#006BFF", sprite: "calendly" },
  instantly: { name: "Instantly", color: "#0281FF", sprite: "coldemail" },
  slack: { name: "Slack", color: "#4A154B", sprite: "slack" },
  telegram: { name: "Telegram", color: "#26A5E4", sprite: "telegram" },
  hubspot: { name: "HubSpot", color: "#FF7A59", sprite: "hubspot" },
  pipedrive: { name: "Pipedrive", color: "#017737", sprite: "pipedrive" },
  lemlist: { name: "lemlist", color: "#316BFF", sprite: "lemlist" },
  smartlead: { name: "Smartlead", color: "#6E58F1", sprite: "smartlead" },
  crisp: { name: "Crisp", color: "#1972F5", sprite: "crisp" },
  intercom: { name: "Intercom", color: "#1F8DED", sprite: "intercom" },
  zendesk: { name: "Zendesk", color: "#03363D", sprite: "zendesk" },
  aircall: { name: "Aircall", color: "#00B388", sprite: "aircall" },
  ringover: { name: "Ringover", color: "#00C4B8", sprite: "ringover" },
  zoom: { name: "Zoom", color: "#0B5CFF", sprite: "zoom" },
  typeform: { name: "Typeform", color: "#262627", sprite: "typeform" },
  tally: { name: "Tally", color: "#141311", sprite: "tally" },
  "google-forms": { name: "Google Forms", color: "#7248B9", sprite: "googleforms" },
  "stripe-customer": { name: "Stripe", color: "#635BFF", sprite: "stripe" },
  "stripe-checkout": { name: "Stripe", color: "#635BFF", sprite: "stripe" },
  stripe: { name: "Stripe", color: "#635BFF", sprite: "stripe" },
  attio: { name: "Attio", color: "#141311", sprite: "attio" },
  apollo: { name: "Apollo", color: "#E0A800", sprite: "apollo" },
  salesforce: { name: "Salesforce", color: "#00A1E0", sprite: "salesforce" },
  sms: { name: "SMS", color: "#34C759", sprite: "sms" },
  x: { name: "X", color: "#141311", sprite: "x" },
  instagram: { name: "Instagram", color: "#E1306C", sprite: "instagram" },
  paypal: { name: "PayPal", color: "#003087", sprite: "paypal" },
  loom: { name: "Loom", color: "#625DF5", sprite: "loom" },
  notion: { name: "Notion", color: "#141311", sprite: "notion" },
  teams: { name: "Teams", color: "#5059C9", sprite: "teams" },
  gcal: { name: "Google Calendar", color: "#4285F4", sprite: "gcal" },
  meet: { name: "Google Meet", color: "#00897B", sprite: "meet" },
  shopify: { name: "Shopify", color: "#5E8E3E", sprite: "shopify" },
  discord: { name: "Discord", color: "#5865F2", sprite: "discord" },
};

// A channel of the book with no tool named: its own glyph, its own colour.
const CHANNELS: Record<string, Mark> = {
  email: { name: "Email", color: "#EA4335", glyph: Mail },
  whatsapp: TOOLS.whatsapp!,
  linkedin: TOOLS.linkedin!,
  call: { name: "Call", color: "#D4470F", sprite: "call" },
  phone: { name: "Phone", color: "#D4470F", sprite: "call" },
  meeting: { name: "Meeting", color: "#292929", glyph: CalendarDays },
  chat: { name: "Chat", color: "#0281FF", glyph: MessagesSquare },
  event: { name: "Event", color: "#C73A63", glyph: Sparkles },
  site: { name: "Site", color: "#6f6a62", glyph: Globe },
  // A timeline line that is not a conversation: a brief written, a signal seen, the product's own step or email.
  brief: { name: "Brief", color: "#141311", glyph: FileText },
  signal: { name: "Signal", color: "#7C52FF", glyph: Radio },
  product: { name: "Your product", color: "#D4470F", glyph: Zap },
};

const OTHER: Mark = { name: "Other", color: "#6f6a62", glyph: MessagesSquare };

/** A way of talking as a mark: a tool the book names, else a channel, else the chat's. */
export const markOf = (way: string | null | undefined): Mark => (way ? (TOOLS[way] ?? CHANNELS[way] ?? OTHER) : OTHER);
/** The mark of a line: its tool when the sprite has it, else its channel. */
export const lineMark = (tool: string | null | undefined, channel: string | null | undefined): string => (tool && TOOLS[tool] ? tool : (channel ?? "chat"));

/** A mark drawn in near-black (Notion, X, Cal.com): on a dark page it is drawn in the page's ink instead. */
const INKY = /^#(141311|292929|262627|03363D|003087|4A154B)$/i;

/** A way's mark alone, in its colour: a chip's icon. */
export function Mark({ way, className = "" }: { way: string; className?: string }) {
  const m = markOf(way);
  const Glyph = m.glyph;
  return Glyph ? (
    <Glyph aria-hidden="true" className={`mark ${className}`} data-ink={INKY.test(m.color) ? "" : undefined} style={{ color: m.color }} />
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`mark mark-sprite ${className}`} data-ink={INKY.test(m.color) ? "" : undefined} style={{ color: m.color }}>
      <use href={`/channels.svg#${m.sprite}`} />
    </svg>
  );
}

/** A way's mark on a white tile (the site's `Tile`). */
export function Tile({ way, size = 32, className = "" }: { way: string; size?: number; className?: string }) {
  return (
    <span className={`tile ${className}`} title={markOf(way).name} style={{ "--s": `${size}px` } as CSSProperties}>
      <Mark way={way} />
    </span>
  );
}

