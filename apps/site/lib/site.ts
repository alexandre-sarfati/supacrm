// THE SITE'S CONSTANTS: every address a page, the share card, llms.txt or the sitemap names comes from here.

/** The product's name in a sentence. The repo and its packages keep their own name until the rename. */
export const PRODUCT_NAME = "supacrm";

/** The site's own address (canonical, sitemap, robots, llms.txt, the share image). */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://supacrm.ai";

/** The hosted app: free, one workspace a team, made at the first sign-in. */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.supacrm.ai";
/** The MCP server an assistant connects to (Streamable HTTP, OAuth 2.1 with PKCE and client registration). The app's
 *  own address (`APP_URL` + `/mcp`) answers too, for the assistants connected before. */
export const MCP_URL = process.env.NEXT_PUBLIC_MCP_URL ?? "https://mcp.supacrm.ai/mcp";
/** Where the same server is listed: the official registry first, then the directories that check it on a schedule. */
export const LISTINGS = [
  { name: "the MCP Registry", url: "https://registry.modelcontextprotocol.io/v0/servers?search=io.github.alexandre-sarfati/supacrm" },
  { name: "Glama", url: "https://glama.ai/mcp/connectors/io.github.alexandre-sarfati/supacrm" },
  { name: "mcptry", url: "https://mcptry.com/servers/io.github.alexandre-sarfati/supacrm" },
] as const;

/** The code. Until the owner opens the repo, no link points to it: the button says the repo opens soon. */
export const REPO_URL = "https://github.com/alexandre-sarfati/supacrm";
export const REPO_PUBLIC = process.env.NEXT_PUBLIC_REPO_PUBLIC === "true";
/** The license the repo will carry (the OSS research's recommendation): check it against LICENSE the day it lands. */
export const LICENSE = "AGPL-3.0";

/** The founder's calendar: a 20-minute call about the visitor's own setup. */
export const BOOK_CALL_URL = "https://cal.com/alexandre-sarfati/supacrm";
export const FOUNDER = "Alexandre Sarfati";
// THE ONE WAY TO REACH US (support, privacy, terms): one address, every page follows. Bugs go to the repo's issues once
// it is public; a call is the founder's booking page.
export const CONTACT_LABEL = "hello@supacrm.ai";
export const CONTACT = `mailto:${CONTACT_LABEL}`;
export const ISSUES_URL = `${REPO_URL}/issues`;

/** The founder's own site, and the profiles that are his (structured data `sameAs`). */
export const FOUNDER_URL = "https://alesarfati.com";
/** His article on what an AI-native CRM is, with supacrm set up step by step. */
export const FOUNDER_GUIDE_URL = `${FOUNDER_URL}/blog/agentic-engineering/why-we-need-an-ai-native-crm`;
export const FOUNDER_PROFILES = [FOUNDER_URL, "https://github.com/alexandre-sarfati"] as const;
