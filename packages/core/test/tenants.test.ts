import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { describe, it } from "node:test";
import { createKey, createWorkspace, issueLoginLink, membersOfEmail, reader, setSecret, Store, workspace } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { PRODUCT } from "@gtmsync/rules/product";
import { handle } from "../src/http/app.ts";
import { sessionCookie } from "../src/http/session.ts";
import { settingsAct, settingsScreen } from "../src/http/settings.ts";
import { welcomeAct, welcomeScreen } from "../src/http/welcome.ts";

// TWO TENANTS, ONE DEPLOYMENT. Member A of workspace X holds every door a member holds (a session, a personal key, an
// OAuth token, the SQL of `ask`, a webhook secret), and none of them opens anything of workspace Y. Then a stranger
// signs up, lands on an empty workspace of their own, invites a teammate by link, and sees nobody else's.
process.env.SECRETS_KEY = "test";
process.env.GOOGLE_CLIENT_ID = "client-1.apps.googleusercontent.com";
const AT = "https://book.example.com";
const SESSION = `${PRODUCT.name}_session`;
const NONCE = `${PRODUCT.name}_google`;
const SIGNUP = `${PRODUCT.name.toUpperCase()}_SIGNUP`;
const { ask: ASK, log: LOG } = PRODUCT.tool;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) =>
  String(input) === "https://www.googleapis.com/oauth2/v3/certs" ? new Response(JSON.stringify({ keys: [JWK] }), { headers: { "cache-control": "max-age=3600" } }) : real(input, init)) as typeof fetch;
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
const googleToken = (claims: Record<string, unknown>) => {
  const body = `${b64({ alg: "RS256", kid: "k1", typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", aud: process.env.GOOGLE_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 600, email_verified: true, ...claims })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
};

type Init = RequestInit & { key?: string; cookie?: string };
const callOn = (d: Db) => (path: string, init: Init = {}) =>
  handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.key ? { authorization: `Bearer ${init.key}` } : {}), ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } }), d);
const jar = (res: Response, name = SESSION) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? null;

/** A workspace with one member (`a`), one person, a webhook source with its secret, and the member's key. */
async function tenant(d: Db, tag: string) {
  const slug = `${tag}-${randomBytes(4).toString("hex")}`;
  const id = await createWorkspace(d, {
    slug, name: `Team ${tag}`,
    config: { actor: "a", timezone: "UTC", sources: [{ name: "rec", type: "calls", webhook: true, tokenEnv: "REC_SECRET" }] },
    members: [{ key: "a", name: `A of ${tag}`, emails: [`a-${slug}@${tag}.example`], avatar: null }],
  });
  await setSecret(d, id, "REC_SECRET", `secret-${slug}`);
  const key = await createKey(d, id, "a", "personal");
  const call = callOn(d);
  const rpc = async (name: string, args: unknown, as = key) => {
    const res = await call("/mcp", { method: "POST", key: as, headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
    const body = (await res.json()) as { result: { isError?: boolean; content: { text: string }[] } };
    return JSON.parse(body.result.content[0]!.text) as Record<string, any>;
  };
  const email = `jane-${slug}@client-${tag}.example`;
  const made = await rpc(LOG, { lead: { name: `Jane of ${tag}`, email, company: `Client ${tag}` }, next: { channel: "email", due: new Date().toISOString().slice(0, 10), what: "Email: a first message." } });
  assert.equal(made.ok, true);
  return { id, slug, key, rpc, email, person: made.person as string, cookie: sessionCookie({ workspace: id, member: "a" }).split(";")[0]!, secret: `secret-${slug}`, call };
}

describe("tenants", () => {
  it("member A of X reads and writes nothing of Y: web, API, MCP, SQL, webhooks, OAuth", async () => {
    const d = await testDb();
    const x = await tenant(d, "x");
    const y = await tenant(d, "y");
    const call = callOn(d);

    // The API, with X's personal key.
    for (const ref of [y.person, y.email]) assert.equal((await call(`/view/person?p=${encodeURIComponent(ref)}`, { key: x.key })).status, 404, `X's key never reads Y's ${ref}`);
    assert.equal((await call(`/view/person?p=${encodeURIComponent(x.email)}`, { key: x.key })).status, 200);
    const board = JSON.stringify(await (await call("/view/board", { key: x.key })).json());
    assert.ok(board.includes("Jane of x") && !board.includes("Jane of y"), "the board is X's alone");

    // The web, with X's session cookie.
    assert.equal((await call(`/view/person?p=${encodeURIComponent(y.email)}`, { cookie: x.cookie })).status, 404);
    const s = await settingsScreen(x.cookie, d);
    assert.ok("settings" in s && s.settings.workspace.slug === x.slug && s.settings.members.every((m) => m.name === "A of x"));
    assert.equal((await settingsAct(x.cookie, { do: "setCap", member: "nobody-of-x", cap: 3 }, d)).ok, false);
    assert.equal((await welcomeAct(x.cookie, { do: "import", csv: `email,name\n${y.email},Jane Twin` }, d)).ok, true);
    assert.equal((await new Store(d, y.id).records()).length, 1, "X's import writes X's book, never Y's");
    const forged = `${SESSION}=${Buffer.from(JSON.stringify({ w: y.id, m: "a", x: Date.now() + 1e6 })).toString("base64url")}.AAAA`;
    assert.equal((await call("/view/board", { cookie: forged })).status, 401, "a session naming Y without the deployment's signature is nobody");

    // The MCP.
    const seen = JSON.stringify(await x.rpc(ASK, { person: y.email }));
    assert.ok(!seen.includes(y.person) && !seen.includes("Jane of y") && seen.includes("Jane Twin"), "ask by Y's email finds X's own twin from the import, never Y's row");
    assert.equal((await x.rpc(ASK, { person: y.person })).ok, false, "ask: Y's person key is nobody in X");
    const wrote = await x.rpc(LOG, { person: y.person, done: { channel: "email", outcome: "sent", note: "x writes to y" } });
    assert.equal(wrote.ok, false, "log: Y's person key is nobody in X");
    assert.equal((await new Store(d, y.id).touches(y.person)).some((t) => t.note === "x writes to y"), false);

    // The SQL of `ask`: row-level security under the reader role, one workspace by a signed scope.
    const sql = async (q: string) => x.rpc(ASK, { sql: q });
    assert.deepEqual((await sql("SELECT count(*) AS n FROM person")).rows, [{ n: 2 }], "the reader counts X's people alone");
    assert.deepEqual((await sql(`SELECT count(*) AS n FROM record WHERE person = '${y.person}'`)).rows, [{ n: 0 }]);
    for (const q of ["SELECT * FROM workspace", "SELECT * FROM secret", "SELECT * FROM api_key", "SELECT * FROM door", "SELECT * FROM card", "SELECT * FROM oauth_token", "SELECT * FROM member", "SELECT * FROM meta"])
      assert.equal((await sql(q)).error, "bad_sql", `${q}: no grant`);
    for (const q of [
      "SELECT query FROM pg_stat_activity",
      "SELECT pg_advisory_lock(1)",
      `SELECT set_config('book.scope', '${y.id}.forged', true), count(*) FROM person`,
      "SELECT current_setting('book.scope')",
      "SELECT query_to_xml('SELECT * FROM person', true, true, '')",
      `SELECT * FROM U&"\\0070erson"`,
      "SELECT 1; DELETE FROM person",
      "DELETE FROM person",
    ]) assert.equal((await sql(q)).error, "bad_sql", `${q}: refused`);
    // A scope signed for Y cannot be written from X's statement: the signature is a hash with a secret the reader cannot read.
    const door = await reader(d);
    const c = await door.pool.connect();
    try {
      await c.query("BEGIN READ ONLY");
      await c.query("SELECT set_config('book.scope', $1, true)", [`${y.id}.${"0".repeat(64)}`]);
      assert.equal((await c.query("SELECT count(*)::int AS n FROM person")).rows[0].n, 0, "an unsigned scope shows no row at all");
      await c.query("SELECT set_config('book.scope', $1, true)", [door.sign(y.id)]);
      assert.equal((await c.query("SELECT count(*)::int AS n FROM person")).rows[0].n, 1, "only the server's own signature opens Y");
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }

    // The webhooks: Y's door takes Y's secret only.
    const push = (slug: string, secret: string) => call(`/in/${slug}/rec`, { method: "POST", key: secret, body: JSON.stringify({ calls: [] }) });
    assert.equal((await push(y.slug, x.secret)).status, 401, "X's secret never opens Y's webhook");
    assert.equal((await push(y.slug, y.secret)).status, 200);

    // OAuth: a token X granted acts in X.
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const client = (await (await call("/oauth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ redirect_uris: ["http://localhost:9/cb"], client_name: "Test" }) })).json()) as { client_id: string };
    const allow = await call("/oauth/authorize/answer", { method: "POST", cookie: x.cookie, body: new URLSearchParams({ client_id: client.client_id, redirect_uri: "http://localhost:9/cb", response_type: "code", code_challenge: challenge, code_challenge_method: "S256", answer: "allow" }) });
    const code = new URL(allow.headers.get("location")!).searchParams.get("code")!;
    const tokens = (await (await call("/oauth/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: "http://localhost:9/cb", code_verifier: verifier, client_id: client.client_id }) })).json()) as { access_token: string };
    assert.equal((await x.rpc(ASK, { person: y.person }, tokens.access_token)).ok, false, "the token reads X's book alone");
    assert.equal((await x.rpc(ASK, { person: x.email }, tokens.access_token)).key, x.person);
  });

  it("a stranger signs up with Google, names an empty workspace, lands on /welcome, invites by link; nobody else's is in it", async () => {
    const d = await testDb();
    const other = await tenant(d, "o");
    const call = callOn(d);
    const tag = randomBytes(4).toString("hex");
    const viaGoogle = async (page: string, email: string, name: string) => {
      const res = await call(page);
      const nonce = /data-nonce="([^"]+)"/.exec(await res.text())![1];
      return call("/login/google", { method: "POST", cookie: jar(res, NONCE)!, body: new URLSearchParams({ credential: googleToken({ nonce, email, name }) }) });
    };
    const sam = `sam-${tag}@acme-${tag}.example`;
    process.env[SIGNUP] = "1";
    try {
      const page = await viaGoogle("/login", sam, "Sam Stranger");
      const html = await page.text();
      assert.equal(page.status, 200);
      assert.ok(html.includes("Create your workspace") && html.includes("free") && !/pricing|upgrade|trial|plan\b/i.test(html), "a team's name, the fair-use line; no price");
      const ticket = /name="ticket" value="([^"]+)"/.exec(html)![1]!;
      const create = (team: string) => call("/login/create", { method: "POST", body: new URLSearchParams({ ticket, team, tz: "Europe/Paris" }) });
      assert.equal((await create(" ")).status, 400, "a team needs a name");
      // Named like another team's short name: the new workspace gets a short name of its own.
      const made = await create(other.slug);
      assert.deepEqual([made.status, made.headers.get("location")], [303, "/welcome"]);
      const cookie = jar(made)!;
      const w = (await workspace(d, (await membersOfEmail(d, sam))[0]!.workspace))!;
      assert.ok(w.slug.startsWith(`${other.slug}-`) && w.slug !== other.slug, "a short name nobody else has");
      assert.deepEqual([w.name, w.config, w.members.map((m) => [m.key, m.role])], [other.slug, { actor: `sam-${tag}`, timezone: "Europe/Paris", autoAdd: true }, [[`sam-${tag}`, "owner"]]], "empty: no source, no catalogue, no channel, no wording");
      assert.equal((await create("Again")).headers.get("location"), "/welcome", "a second click signs in, makes nothing");
      assert.equal((await membersOfEmail(d, sam)).length, 1);

      const welcome = await welcomeScreen(cookie, d);
      assert.ok("welcome" in welcome && welcome.welcome.people === 0 && welcome.welcome.me.owner && welcome.welcome.mcpAt === null);
      assert.equal((await welcomeAct(cookie, { do: "person", name: "Jane Roe", email: "", company: "", linkedin: "", next: "" }, d)).ok, false, "a person is found again by an email or a profile");
      const jane = await welcomeAct(cookie, { do: "person", name: "Jane Roe", email: `jane-${tag}@roe.example`, company: "Roe", linkedin: "", next: "" }, d);
      assert.ok(jane.ok && jane.person, "the person added is named, for the page to open them");
      assert.deepEqual({ ...jane, person: undefined }, { ok: true, added: 1, known: 0, skipped: 0, person: undefined });
      assert.deepEqual(await welcomeAct(cookie, { do: "import", csv: `First Name;Last Name;Email;Company\nAda;Lovelace;ada-${tag}@engine.example;Engine\nNo;Address;;\nJane;Roe;jane-${tag}@roe.example;Roe` }, d), { ok: true, added: 1, known: 1, repeated: 0, waiting: 0, noAddress: 1, badAddress: 0, skipped: 1 });
      const again = await welcomeAct(cookie, { do: "import", csv: `Notes:\n"Some of the email addresses are missing."\n\nFirst Name,Last Name,URL,Email Address,Company,Position,Connected On\nAda,Lovelace,https://www.linkedin.com/in/ada-${tag},ADA-${tag}@engine.example,Engine\nGrace,Hopper,https://www.linkedin.com/in/grace-${tag},,Navy\nGrace,Hopper,http://linkedin.com/in/grace-${tag}/,grace-${tag}@navy.example,Navy` }, d);
      assert.deepEqual(again, { ok: true, added: 1, known: 1, repeated: 1, waiting: 0, noAddress: 0, badAddress: 0, skipped: 0, from: "LinkedIn" }, "the same email or LinkedIn address is one person, in the file and in the book");
      assert.equal((await call(`/view/person?p=${encodeURIComponent(`grace-${tag}@navy.example`)}`, { cookie })).status, 200, "the repeated row's email is hers too");
      // Every kind of file, imported twice: the second time adds nobody.
      const files: [string, string][] = [
        ["LinkedIn", `Notes:\n"Some email addresses are missing."\n\nFirst Name,Last Name,URL,Email Address,Company,Position,Connected On\nLin,One,https://www.linkedin.com/in/lin-one-${tag},,Uno,Founder,01 Jan 2025\nLin,Two,https://www.linkedin.com/in/lin-two-${tag},lin2-${tag}@uno.example,Uno,CTO,02 Jan 2025`],
        ["Google Contacts", `First Name,Last Name,Organization Name,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Value\r\nGoo,One,Duo,* Work,goo1-${tag}@duo.example ::: goo1-${tag}@home.example,+14155550101\r\nGoo,Two,Duo,,goo2-${tag}@duo.example,`],
        ["HubSpot", `Record ID - Contact,First Name,Last Name,Email,Primary Company,Job Title,Create Date\n1,Hub,One,hub1-${tag}@trio.example,Trio,CEO,2026-01-01\n2,Hub,Two,hub2-${tag}@trio.example,Trio,COO,2026-01-02`],
        ["Pipedrive", `Person - ID,Person - Name,Person - Organization,Person - Email - Work,Person - Email - Home\n1,Pip One,Quad,pip1-${tag}@quad.example,\n2,Pip Two,Quad,,pip2-${tag}@home.example`],
        ["vCard", `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Vee One\r\nEMAIL;type=WORK:vee1-${tag}@penta.example\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:3.0\r\nFN:Vee Two\r\nURL:https://www.linkedin.com/in/vee-two-\r\n ${tag}\r\nEND:VCARD\r\n`],
      ];
      for (const [from, csv] of files) {
        assert.deepEqual(await welcomeAct(cookie, { do: "import", csv }, d), { ok: true, added: 2, known: 0, repeated: 0, waiting: 0, noAddress: 0, badAddress: 0, skipped: 0, from }, `${from}: both are added`);
        assert.deepEqual(await welcomeAct(cookie, { do: "import", csv }, d), { ok: true, added: 0, known: 2, repeated: 0, waiting: 0, noAddress: 0, badAddress: 0, skipped: 0, from }, `${from}: the same file again adds nobody`);
      }
      const odd = `\uFEFFPrénom;Nom;E-mail;Société\r\nOdd;One;odd1-${tag}@hexa.example;"Hexa; Fils"\r\nOdd;Two;ODD2-${tag}@hexa.example;Hexa\r\n`;
      assert.deepEqual(await welcomeAct(cookie, { do: "import", csv: odd }, d), { ok: true, added: 2, known: 0, repeated: 0, waiting: 0, noAddress: 0, badAddress: 0, skipped: 0 });
      assert.deepEqual(await welcomeAct(cookie, { do: "import", csv: odd.replace(/;/g, ",").replace('"Hexa, Fils"', "Hexa") }, d), { ok: true, added: 0, known: 2, repeated: 0, waiting: 0, noAddress: 0, badAddress: 0, skipped: 0 }, "the same people in another shape of file are the same people");
      for (const [ref, status] of [[`jane-${tag}@roe.example`, 200], [`ada-${tag}@engine.example`, 200], [other.email, 404]] as const)
        assert.equal((await call(`/view/person?p=${encodeURIComponent(ref)}`, { cookie })).status, status, `Sam's book: ${ref}`);

      // A teammate by link: the link is shown once; whoever continues with Google through it is a member.
      const link = await settingsAct(cookie, { do: "inviteLink" }, d);
      assert.ok(link.ok && link.link?.startsWith(`/join/${w.slug}/bi_`));
      const joinPage = await call(link.link!);
      assert.ok(joinPage.status === 200 && (await joinPage.text()).includes(`Join ${other.slug}`));
      const kim = `kim-${tag}@elsewhere.example`;
      const joined = await viaGoogle(link.link!, kim, "Kim Mate");
      assert.deepEqual([joined.status, joined.headers.get("location")], [303, "/welcome"]);
      assert.deepEqual((await membersOfEmail(d, kim)).map((m) => m.workspace), [w.id]);
      assert.equal(((await workspace(d, w.id))!.members.find((m) => m.emails.includes(kim)))!.role, "member");
      // Through an email link: no name comes with it, so the address spells it ("ana.lima@" is Ana Lima, not "ana-lima").
      const ana = `ana.lima@${tag}.example`;
      const byMail = await call(`/login/email/${await issueLoginLink(d, ana, link.link!)}`, { method: "POST" });
      assert.equal(byMail.headers.get("location"), "/welcome");
      assert.equal(((await workspace(d, w.id))!.members.find((m) => m.emails.includes(ana)))!.name, "Ana Lima");
      await settingsAct(cookie, { do: "inviteLink" }, d);
      assert.equal((await call(link.link!)).status, 410, "a new link ends the one before");
      assert.equal((await call(`/join/${other.slug}/${link.link!.split("/").at(-1)}`)).status, 410, "a link opens its own workspace only");
    } finally {
      delete process.env[SIGNUP];
    }
  });
});
