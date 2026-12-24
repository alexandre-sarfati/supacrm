// THE CHANNELS, as marks (public/channels.svg: simple-icons and svgl, CC0; the vendors' own marks from their brand
// kits; one symbol each, by id). Shown for compatibility only: the names and logos belong to their owners. THE ONE
// FILE (with lib/channel-pages.ts) WHERE A VENDOR IS NAMED.
//
// `via` says how the channel reaches a person, and nothing is drawn that the product does not do:
// - "live": connects today, with a connection of its own;
// - "webhook": the tool's own webhook, pointed at the workspace's door, with a ready mapping (docs/channels);
// - "file": an export file of people, imported.
export type Channel = { id: string; name: string; color: string; via: "live" | "webhook" | "file"; /** its part of /channels: /channels#<page> (lib/channel-pages.ts) */ page: string };

const CHANNELS: readonly Channel[] = [
  { id: "gmail", name: "Gmail", color: "#EA4335", via: "live", page: "gmail" },
  { id: "whatsapp", name: "WhatsApp", color: "#25D366", via: "live", page: "whatsapp" },
  { id: "linkedin", name: "LinkedIn", color: "#0A66C2", via: "live", page: "linkedin" },
  { id: "calcom", name: "Cal.com", color: "#292929", via: "live", page: "cal-com" },
  { id: "coldemail", name: "Instantly", color: "#0281FF", via: "live", page: "instantly" },
  { id: "call", name: "Calls", color: "#D4470F", via: "live", page: "calls" },
  { id: "bereach", name: "BeReach", color: "#1B4DE4", via: "webhook", page: "bereach" },
  { id: "slack", name: "Slack", color: "#4A154B", via: "webhook", page: "slack" },
  { id: "hubspot", name: "HubSpot", color: "#FF7A59", via: "webhook", page: "hubspot" },
  { id: "pipedrive", name: "Pipedrive", color: "#017737", via: "webhook", page: "pipedrive" },
  { id: "lemlist", name: "lemlist", color: "#316BFF", via: "webhook", page: "lemlist" },
  { id: "smartlead", name: "Smartlead", color: "#6E58F1", via: "webhook", page: "smartlead" },
  { id: "crisp", name: "Crisp", color: "#1972F5", via: "webhook", page: "crisp" },
  { id: "chatwoot", name: "Chatwoot", color: "#1F93FF", via: "webhook", page: "chatwoot" },
  { id: "intercom", name: "Intercom", color: "#1F8DED", via: "webhook", page: "intercom" },
  { id: "ringover", name: "Ringover", color: "#00C4B8", via: "webhook", page: "ringover" },
  { id: "aircall", name: "Aircall", color: "#00B388", via: "webhook", page: "aircall" },
  { id: "zoom", name: "Zoom", color: "#0B5CFF", via: "webhook", page: "zoom" },
  { id: "calendly", name: "Calendly", color: "#006BFF", via: "webhook", page: "calendly" },
  { id: "typeform", name: "Typeform", color: "#262627", via: "webhook", page: "typeform" },
  { id: "tally", name: "Tally", color: "#000000", via: "webhook", page: "tally" },
  { id: "googleforms", name: "Google Forms", color: "#7248B9", via: "webhook", page: "google-forms" },
  { id: "stripe", name: "Stripe", color: "#635BFF", via: "webhook", page: "stripe-checkout" },
  { id: "zendesk", name: "Zendesk", color: "#03363D", via: "webhook", page: "zendesk" },
  { id: "telegram", name: "Telegram", color: "#26A5E4", via: "webhook", page: "telegram" },
  { id: "attio", name: "Attio", color: "#000000", via: "file", page: "import" },
  { id: "apollo", name: "Apollo", color: "#E0A800", via: "file", page: "import" },
  { id: "salesforce", name: "Salesforce", color: "#00A1E0", via: "file", page: "import" },
  { id: "webhook", name: "Webhooks", color: "#C73A63", via: "webhook", page: "webhook" },
];

export const CHANNEL: Record<string, Channel> = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));
/** The channels that connect today, in the order the ring draws them. */
export const LIVE: readonly Channel[] = CHANNELS.filter((c) => c.via === "live");
/** The tools whose webhook has a ready mapping (the generic mark left out). */
export const MAPPED: readonly Channel[] = CHANNELS.filter((c) => c.via === "webhook" && c.id !== "webhook");
/** The tools whose export file of people imports. */
export const FILES: readonly Channel[] = CHANNELS.filter((c) => c.via === "file");
