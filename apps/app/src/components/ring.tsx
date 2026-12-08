import type { CSSProperties } from "react";
import { CalendarDays, FileText, Globe, Mail, MessagesSquare, Radio, Sparkles, Zap, type LucideIcon } from "lucide-react";

// THE RING, the landing's one visual idea (apps/site/components/brand/ring.tsx), in the app: a person wears the ways
// you talk to them as the segments of a ring, each in its tool's colour. A real person has no painted portrait here:
// their initials sit on a warm disc of their own. The marks are the site's sprite (public/channels.svg, copied from
// apps/site/public): the names and logos belong to their owners, shown for compatibility only.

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

const arc = (c: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
  return `M${p(a0)}A${r} ${r} 0 ${(a1 - a0) % 360 > 180 ? 1 : 0} 1 ${p(a1)}`;
};

/** A ring draws this many ways at most, the newest: the landing's rings carry three to six. */
const RING_MAX = 6;

/** The ring: one segment per way, in its colour, six at most. Nobody reached yet: a grey dashed circle. */
export function Ring({ ways, size, className = "" }: { ways: readonly string[]; size: number; className?: string }) {
  const sw = Math.max(2.5, size * 0.065);
  const r = size / 2 - sw / 2;
  const colors = [...new Set(ways.map((w) => markOf(w).color))].slice(0, RING_MAX);
  const n = colors.length;
  const gap = n === 1 ? 0 : Math.max(9, 1100 / size);
  return (
    <svg className={`rg ${className}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" fill="none">
      {n === 0 ? (
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeOpacity={0.25} strokeWidth={sw * 0.6} strokeDasharray={`${sw} ${sw * 1.2}`} />
      ) : n === 1 ? (
        <circle cx={size / 2} cy={size / 2} r={r} stroke={colors[0]} strokeWidth={sw} pathLength={1} style={{ "--i": 0 } as CSSProperties} />
      ) : (
        colors.map((color, i) => <path key={color} pathLength={1} d={arc(size / 2, r, -90 + (i * 360) / n + gap / 2, -90 + ((i + 1) * 360) / n - gap / 2)} stroke={color} strokeWidth={sw} strokeLinecap="round" style={{ "--i": i } as CSSProperties} />)
      )}
    </svg>
  );
}

// The warm discs of the site's cast (apps/site/lib/people.ts `bg`): a name always gets the same one.
const DISCS = ["#F7D9C4", "#CFE4DA", "#E3DAF3", "#F4E4B0", "#D7E6F5", "#F5D3D8", "#DDEBC8", "#D5ECEC", "#F2DCEB", "#E8E0D0"];
const discOf = (name: string) => DISCS[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % DISCS.length]!;
const initialsOf = (name: string) => {
  const words = name.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[words.length - 1]![0] : "")).toUpperCase();
};

/** A person in their ring: a painted portrait (`src`) when there is one, else their initials on their own disc. */
export function Ringed({ name, ways, size, src, ring = false, className = "" }: { name: string; ways: readonly string[]; size: number; /** Their photo, or a painted portrait. */ src?: string | null; /** Drawn in their ring: the brand's mark of a person, once (their panel's head, a first-run screen). Everywhere else a plain face. */ ring?: boolean; className?: string }) {
  const face = ring ? Math.round(size * 0.76) : size;
  return (
    <span className={`ringed ${ring ? "" : "is-plain"} ${className}`} style={{ width: size, height: size }}>
      {ring && <Ring ways={ways} size={size} />}
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="av" src={src} alt="" width={face} height={face} loading="lazy" decoding="async" />
      ) : (
        <span className="av av-initials" aria-hidden="true" style={{ width: face, height: face, background: ring ? discOf(name) : undefined, fontSize: Math.max(9, Math.round(face * 0.38)) }}>
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}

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

const SPARK = "M12 3.2c.7 4.6 3.6 7.5 8.8 8.8-5.2 1.3-8.1 4.2-8.8 8.8-.7-4.6-3.6-7.5-8.8-8.8 5.2-1.3 8.1-4.2 8.8-8.8z";

/** THE AGENT (the site's `Agent`): the reader's own AI, an ink disc with a spark, wearing the ring of what it reads. */
export function Agent({ size, ways = [] }: { size: number; ways?: readonly string[] }) {
  const core = Math.round(size * 0.76);
  return (
    <span className="ringed agent" style={{ width: size, height: size }} aria-hidden="true">
      <Ring ways={ways} size={size} />
      <svg className="agent-core" width={core} height={core} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="12" />
        <path d={SPARK} />
      </svg>
    </span>
  );
}

