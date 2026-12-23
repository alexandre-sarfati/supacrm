/**
 * THE FACTS A ROW OF A LIST CARRIES (`list_row.data`, and the persona and country columns): their plain names, where the
 * person sheet says each, and which are a short closed value the list can be filtered by. A list shows only what its
 * rows hold; a key not named here is said under a name made of its own words.
 */
export type FactSection = "who" | "business" | "clients" | "now" | "reach" | "missing" | "other";
export type Fact = { key: string; label: string; section: FactSection; /** Part of a full record: its absence is counted as missing. */ record?: true; /** The order its values are offered in; else the most frequent first. */ order?: readonly string[] };

export const HEATS = ["Hot, 14 days", "Warm, 60 days", "Cold"] as const;

export const FACTS: readonly Fact[] = [
  { key: "heat", label: "Heat", section: "now", order: HEATS },
  { key: "signal", label: "Signal", section: "now", record: true },
  { key: "signal_day", label: "Signal date", section: "now" },
  { key: "signal_text", label: "What they wrote", section: "now" },
  { key: "signal_link", label: "Where they wrote it", section: "now" },
  { key: "sector", label: "Sector", section: "business", record: true },
  { key: "team", label: "Team", section: "business", record: true, order: ["Alone", "2 to 10", "11 to 50", "51 to 200", "Over 200", "Not known"] },
  { key: "country", label: "Country", section: "who" },
  { key: "persona", label: "Persona", section: "who" },
  { key: "group", label: "Group", section: "who" },
  { key: "clients_are", label: "Their clients are", section: "clients", record: true },
  { key: "client_size", label: "Clients’ size", section: "clients", record: true, order: ["Very small", "Small and mid-size", "Large", "All sizes", "Not known"] },
  { key: "client_sector", label: "Clients’ sector", section: "clients", record: true },
  { key: "sale", label: "How they sell", section: "business", record: true },
  { key: "seniority", label: "Seniority", section: "who", record: true, order: ["Owner or founder", "Partner", "Executive", "Manager", "Independent", "Not known"] },
  { key: "language", label: "Language", section: "who", record: true },
  { key: "gets_clients", label: "Gets clients by", section: "clients", record: true },
  { key: "price_level", label: "Price level", section: "business", record: true, order: ["Under 1,000", "1,000 to 5,000", "5,000 to 20,000", "Over 20,000", "Not published"] },
  { key: "rival", label: "Sells what we sell", section: "business", record: true },
  { key: "reach", label: "Reach by", section: "reach", record: true, order: ["Email and LinkedIn", "Email", "LinkedIn"] },
  { key: "city", label: "City", section: "who", record: true },
  { key: "seniority_note", label: "Seniority note", section: "who" },
  { key: "size", label: "Company size", section: "business" },
  { key: "industry", label: "Industry", section: "business" },
  { key: "registry", label: "French company register", section: "business" },
  { key: "founded", label: "Founded", section: "business" },
  { key: "sells", label: "Sells", section: "business", record: true },
  { key: "offer", label: "Offer", section: "business", record: true },
  { key: "site", label: "Website", section: "business", record: true },
  { key: "sells_to", label: "Sells to", section: "clients", record: true },
  { key: "finds_clients", label: "Finds clients", section: "clients", record: true },
  { key: "why", label: "Why them", section: "now", record: true },
  { key: "phone", label: "Phone", section: "reach" },
  { key: "phone_public", label: "Public phone", section: "reach", record: true },
  { key: "complete", label: "Record filled", section: "missing" },
  { key: "still_missing", label: "Still missing", section: "missing" },
  { key: "missing", label: "Not found", section: "missing" },
  { key: "source", label: "Found by", section: "other" },
  { key: "from", label: "Found from", section: "other" },
  { key: "checked_at", label: "Checked", section: "other" },
  { key: "audited_at", label: "Second reading on", section: "other" },
  { key: "quality", label: "Data quality", section: "other" },
  { key: "headline", label: "Headline", section: "who", record: true },
  { key: "about", label: "About", section: "who", record: true },
  { key: "mindset", label: "How they think", section: "who", record: true },
  { key: "themes", label: "Themes", section: "who" },
  { key: "talks_about", label: "They talk about", section: "who" },
  { key: "buyers", label: "Who could buy from them", section: "clients" },
  { key: "doubt", label: "What could go wrong", section: "now", record: true },
  { key: "audit", label: "Second reading", section: "now" },
  { key: "audit_reason", label: "Second reading reason", section: "now" },
  { key: "quote", label: "Their words", section: "now" },
  { key: "quote_day", label: "Words dated", section: "now" },
  { key: "quote_link", label: "Words link", section: "now" },
  { key: "quote_kind", label: "Words about", section: "now" },
  { key: "opening", label: "First line", section: "reach" },
  { key: "second_line", label: "Second line", section: "reach" },
  { key: "ps", label: "P.S.", section: "reach" },
  { key: "li_note", label: "LinkedIn invitation note", section: "reach" },
  { key: "channel", label: "Write by", section: "reach" },
  { key: "email_check", label: "Email check", section: "reach" },
  { key: "email_from", label: "Where the address is from", section: "reach" },
  { key: "site_email", label: "Address on their site", section: "reach" },
  { key: "email_at", label: "Whose address", section: "reach" },
  { key: "email_subject", label: "Email subject", section: "reach" },
  { key: "email_text", label: "Email text", section: "reach" },
  { key: "email_tip", label: "What they get", section: "reach" },
  { key: "email_follow_1", label: "Email 2", section: "reach" },
  { key: "email_follow_2", label: "Email 3", section: "reach" },
  { key: "estimated", label: "Our estimates", section: "other" },
  { key: "fit_before", label: "Fit before", section: "other" },
  { key: "group_before", label: "Group before", section: "other" },
  { key: "email_before", label: "Address before", section: "other" },
  { key: "full_at", label: "Record filled on", section: "other" },
  { key: "mail_mx", label: "Mail server", section: "other" },
  { key: "rank", label: "Rank", section: "other" },
  { key: "fit", label: "Fit", section: "other" },
  { key: "aside", label: "Why set aside", section: "other" },
  { key: "answer", label: "Their answer", section: "other" },
  { key: "answer_day", label: "Answered on", section: "other" },
  { key: "asks", label: "They ask", section: "other" },
  { key: "owes", label: "Who owes a message", section: "other" },
  { key: "draft", label: "Reply written", section: "other" },
  { key: "hold", label: "Hold on the reply", section: "other" },
  { key: "answeredStep", label: "Email they answered", section: "other" },
  { key: "draft_at", label: "Reply written on", section: "other" },
  { key: "met", label: "Met", section: "other" },
  { key: "site_fit", label: "Fit by their site", section: "business" },
  { key: "site_fit_why", label: "Why the site says so", section: "business" },
  { key: "site_state", label: "Website read", section: "business" },
  { key: "site_read_at", label: "Website read on", section: "business" },
  { key: "site_offer", label: "Offer on their site", section: "business" },
  { key: "site_buyers", label: "Sells to, says their site", section: "clients" },
  { key: "site_clients", label: "Clients named on their site", section: "clients" },
  { key: "site_price", label: "Price on their site", section: "business" },
  { key: "site_way_in", label: "Way in", section: "business" },
  { key: "site_quote", label: "Words on their site", section: "business" },
  { key: "site_quote_link", label: "Page of those words", section: "business" },
  { key: "site_note", label: "Our reading of the site", section: "business" },
];

export const FACT = new Map(FACTS.map((f) => [f.key, f]));
/** The closed values a list is filtered by, in the order their filters are offered: the first a list holds are in view, the rest behind "More filters". */
export const FACT_KEYS = ["heat", "signal", "sector", "team", "country", "persona", "group", "clients_are", "client_size", "client_sector", "sale", "seniority", "language", "gets_clients", "price_level", "rival", "reach"] as const;
export type FactKey = (typeof FACT_KEYS)[number];
/** Said `Not known` is as good as left empty when a record is judged. */
export const UNKNOWN = "Not known";

/** A key's plain name. */
export const factLabel = (key: string) => {
  const known = FACT.get(key)?.label;
  if (known) return known;
  const words = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_+/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** One thing `still_missing` names, in words: a key by its label, the rest as said. */
export const missingWords = (item: string) => FACT.get(item)?.label ?? (item.charAt(0).toUpperCase() + item.slice(1)).replace(/_/g, " ");
