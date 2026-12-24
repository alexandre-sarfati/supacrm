// THE ONE PLACE THE PRODUCT IS NAMED (CONTRIBUTING.md, "Name and words"). The tool names, the home folder, the environment variables, the
// resource scheme, the cookie and the page's wordmark all read it; the kit reads `name` from this file (kit/names.cjs).
// `name` is the identifier live installs depend on (folders, variables, cookies, the Keychain) and stays `gtmsync` until
// docs/rename.md is carried out; what a person or an assistant reads (`title`, `logo`, the tools, the resource) is the
// public name, supacrm.
const name = "gtmsync";
const tool = "supacrm";

export const PRODUCT = {
  /** In code, URLs, the CLI and packages: lowercase, always. */
  name,
  /** In a sentence. */
  title: "supacrm",
  /** The wordmark. */
  logo: "supacrm",
  promise: "The CRM that fills itself. Just ask your AI.",
  /** `supacrm_ask`, `supacrm_log`. */
  tool: { ask: `${tool}_ask`, log: `${tool}_log` },
  /** The value of `GTMSYNC_<key>`. */
  envValue: (key: string, from: Record<string, string | undefined> = process.env) => from[`${name.toUpperCase()}_${key}`],
  howTo: `${tool}://how-to`,
  version: "0.2.10",
} as const;
