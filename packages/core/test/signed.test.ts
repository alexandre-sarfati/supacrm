import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createKey, createWorkspace, issueLoginLink, issueOpenTicket } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { handle } from "../src/http/app.ts";

// Every value a browser is handed, tried at every door that reads one: it opens its own and no other.
process.env.SECRETS_KEY = "test";
process.env.GOOGLE_CLIENT_ID = "client-1.apps.googleusercontent.com";
process.env[`${PRODUCT.name.toUpperCase()}_SIGNUP`] = "1";
const AT = "https://book.example.com";
const SESSION = `${PRODUCT.name}_session`;

type Init = RequestInit & { cookie?: string };
const callOn = (d: Db) => (path: string, init: Init = {}) =>
  handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } }), d);
const cookie = (res: Response, name: string) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? null;
const valueOf = (pair: string | null) => pair!.slice(pair!.indexOf("=") + 1);
const ticketIn = (html: string) => /name="ticket" value="([^"]+)"/.exec(html)![1]!;

async function values() {
  const d = await testDb();
  const call = callOn(d);
  const form = (fields: Record<string, string>) => ({ method: "POST", body: new URLSearchParams(fields) });
  const mail = `p${randomBytes(5).toString("hex")}@acme.example`;
  const workspaces: string[] = [];
  for (let i = 0; i < 2; i++) workspaces.push(await createWorkspace(d, { slug: `s-${randomBytes(6).toString("hex")}`, name: "Acme", config: {}, members: [{ key: "ana", name: "Ana Example", emails: [mail], avatar: null }] }));
  const key = await createKey(d, workspaces[0]!, "ana", "test");
  const picked = await call(`/login/email/${await issueLoginLink(d, mail, "/today")}`, { method: "POST" });
  const pick = ticketIn(await picked.text());
  const create = ticketIn(await (await call(`/login/email/${await issueLoginLink(d, `n${randomBytes(5).toString("hex")}@new.example`, "/welcome")}`, { method: "POST" })).text());
  const openTicket = async () => ((await (await call("/open/ticket", { method: "POST", headers: { authorization: `Bearer ${key}` } })).json()) as { ticket: string }).ticket;
  return {
    d,
    call,
    form,
    made: {
      "a key's session": valueOf(cookie(await call("/login", form({ key })), SESSION)),
      "a person's session": valueOf(cookie(await call("/login/pick", form({ ticket: pick })), SESSION)),
      "a framed reader's session": valueOf(cookie(await call(`/open?ticket=${await openTicket()}&embed=1`), `${SESSION}_embed`)),
      "a pick ticket": pick,
      "a create ticket": create,
      "the Google nonce cookie": valueOf(cookie(await call("/login"), `${PRODUCT.name}_google`)),
      "an open ticket": await issueOpenTicket(d, { workspace: workspaces[0]!, member: null, from: "k:none" }),
      "a link's token": await issueLoginLink(d, mail, "/today"),
      nothing: "",
      garbage: "abc.def",
      "three parts": "a.b.c",
      "a forged body": `${Buffer.from(JSON.stringify({ w: workspaces[0], m: "ana", g: 1, x: Date.now() + 60_000 })).toString("base64url")}.${"A".repeat(43)}`,
    },
  };
}

describe("a signed value opens its own door and no other", () => {
  it("every kind at every door", async () => {
    const { call, form, made } = await values();
    for (const [what, value] of Object.entries(made)) {
      const asSession = { cookie: `${SESSION}=${value}` };
      const reads = await call("/view/people", asSession);
      assert.equal(reads.status, what === "a key's session" || what === "a person's session" ? 200 : 401, `${what} as the session cookie`);
      // Only a person who proved an address gets past the approval's gate (404: the person asked for is nobody).
      const approves = await call("/approve?person=nobody", asSession);
      assert.equal(approves.status, what === "a person's session" ? 404 : what === "a key's session" ? 403 : 303, `${what} at the approval`);
      const framed = await call("/view/people", { cookie: `${SESSION}_embed=${value}` });
      assert.equal(framed.status, what === "a framed reader's session" ? 200 : 401, `${what} as the framed session cookie`);

      for (const [door, owner] of [["/login/pick", "a pick ticket"], ["/login/create", "a create ticket"]] as const) {
        // No team name: a create ticket that holds is shown its form again, and nothing is made.
        const res = await call(door, form({ ticket: value, me: "Ana", team: "" }));
        if (what === owner) {
          assert.equal(res.status, door === "/login/pick" ? 303 : 400, `${what} at ${door}`);
          if (door === "/login/pick") assert.ok(cookie(res, SESSION));
        } else {
          assert.equal(res.status, 303, `${what} at ${door}`);
          assert.match(res.headers.get("location")!, /error=expired/, `${what} at ${door}`);
          assert.equal(cookie(res, SESSION), null, `${what} at ${door} signs nobody in`);
        }
      }
    }
  });
});
