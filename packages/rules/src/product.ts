// THE ONE PLACE THE PRODUCT IS NAMED (CONTRIBUTING.md, "Name and words"). The tool names, the home folder, the environment variables, the
// resource scheme, the cookie and the page's wordmark all read it; the kit reads `name` from this file (kit/names.cjs).
// `name` is the identifier live installs depend on (folders, variables, cookies, the Keychain) and stays `gtmsync` until
// docs/rename.md is carried out; what a person or an assistant reads (`title`, `logo`, the tools, the resource) is the
// public name, supacrm.
const name = "gtmsync";
const tool = "supacrm";
/** A tool's `name` or a resource's `uri` under the old name, in a JSON-RPC body: never the text a person wrote. */
const before = new RegExp(`("(?:name|uri)"\\s*:\\s*")${name}(_ask"|_log"|://how-to")`, "g");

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
  /** A JSON-RPC body in today's names: a call under the names installs made before the rename still use
   *  (`gtmsync_ask`, `gtmsync_log`, `gtmsync://how-to`) is answered, and none of them is listed. */
  current: (body: string) => body.replace(before, `$1${tool}$2`),
  /** The value of `GTMSYNC_<key>`. */
  envValue: (key: string, from: Record<string, string | undefined> = process.env) => from[`${name.toUpperCase()}_${key}`],
  howTo: `${tool}://how-to`,
  version: "2.0.0",
} as const;
