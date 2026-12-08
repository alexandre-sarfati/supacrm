// THE NAMES THIS ADDRESS SPEAKS. The app names its tools after `PRODUCT.name` (`gtmsync_ask`, `gtmsync_log`,
// `gtmsync://how-to`), which live installs on the app's own `/mcp` depend on (docs/rename.md). This connector is a new
// address with no install to keep: it speaks the product's public name only. A call arriving here is put in the app's
// words before it is forwarded (a tool's `name`, a resource's `uri`, never the text a person wrote), and the answer back
// in this address's (the descriptions and instructions that name the tools too).
const OLD = "gtmsync";
const NEW = "supacrm";

const outward = new RegExp(`\\b${OLD}(_ask|_log|://)`, "g");
const inward = new RegExp(`("(?:name|uri)"\\s*:\\s*")${NEW}(_ask|_log|://)`, "g");

/** A JSON-RPC body (or an event stream of them) from this address's client, in the app's names. */
export const toApp = (body: string) => body.replace(inward, `$1${OLD}$2`);

/** The app's answer, in this address's names. */
export const toClient = (body: string) => body.replace(outward, `${NEW}$1`);
