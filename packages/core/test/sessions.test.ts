import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createKey, createWorkspace, memberKeys, removeMember, revokeKeys, revokeMemberKey } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { handle } from "../src/http/app.ts";
import { log } from "../src/book/log.ts";
import { configOf } from "../src/config.ts";
import { Store, workspace } from "@gtmsync/db";

process.env.SECRETS_KEY ??= "test";
const APP = "https://book.example.com";

async function team() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const id = await createWorkspace(d, { slug, name: slug, config: { actor: "nora" }, members: [
    { key: "nora", name: "Nora Vale", emails: [], avatar: null, role: "owner" },
    { key: "sam", name: "Sam Roe", emails: [], avatar: null, role: "member" },
  ] });
  await log(new Store(d, id).as("nora"), configOf((await workspace(d, id))!), { lead: { name: "Leo Park", email: "leo@park.test" }, by: "human" }, "nora", new Date());
  const call = (path: string, init?: RequestInit) => handle(new Request(APP + path, init), d);
  const cookie = (res: Response) => res.headers.getSetCookie()[0]!.split(";")[0]!;
  const reads = async (jar: string) => (await call("/view/people", { headers: { cookie: jar } })).status;
  const ticket = async (key: string, embed = false) => {
    const t = ((await (await call("/open/ticket", { method: "POST", headers: { authorization: `Bearer ${key}` } })).json()) as { ticket: string }).ticket;
    return cookie(await call(`/open?ticket=${t}${embed ? "&embed=1" : ""}`));
  };
  return { d, id, call, cookie, reads, ticket };
}

describe("a session made from a key ends with it", () => {
  it("a read key revoked: its link's session and its tickets' are out", async () => {
    const t = await team();
    const key = await createKey(t.d, t.id, null, "admin page");
    const opened = [t.cookie(await t.call(`/open?token=${key}`)), await t.ticket(key), await t.ticket(key, true)];
    assert.deepEqual(await Promise.all(opened.map(t.reads)), [200, 200, 200]);
    await revokeKeys(t.d, t.id, "admin page");
    assert.deepEqual(await Promise.all(opened.map(t.reads)), [401, 401, 401]);
  });

  it("a member's key revoked, then a member removed: the tickets they opened are out", async () => {
    const t = await team();
    const key = await createKey(t.d, t.id, "sam", "laptop");
    const opened = [await t.ticket(key), await t.ticket(key, true)];
    const typed = t.cookie(await t.call("/login", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: APP }, body: new URLSearchParams({ key }).toString() }));
    assert.deepEqual(await Promise.all([...opened, typed].map(t.reads)), [200, 200, 200]);
    await revokeMemberKey(t.d, t.id, "sam", (await memberKeys(t.d, t.id, "sam"))[0]!.id);
    assert.deepEqual(await Promise.all([...opened, typed].map(t.reads)), [401, 401, 401]);

    const again = await createKey(t.d, t.id, "sam", "phone");
    const second = [await t.ticket(again), await t.ticket(again, true)];
    await removeMember(t.d, t.id, "sam");
    assert.deepEqual(await Promise.all(second.map(t.reads)), [401, 401]);
  });
});

describe("a link never swaps a session by itself", () => {
  it("asks before another workspace's link, opens a member key's link as nobody, and keeps a session of the same one", async () => {
    const t = await team();
    const other = await createWorkspace(t.d, { slug: `o-${randomBytes(6).toString("hex")}`, name: "Elsewhere", config: { actor: "eve" }, members: [{ key: "eve", name: "Eve", emails: [], avatar: null, role: "owner" }] });
    const theirs = await createKey(t.d, other, null, "bait");
    const mine = t.cookie(await t.call(`/open?token=${await createKey(t.d, t.id, null, "admin")}`));
    const sets = (res: Response) => res.headers.getSetCookie();
    const open = (path: string, jar?: string) => t.call(path, jar ? { headers: { cookie: jar } } : undefined);

    const asked = await open(`/open?token=${theirs}&next=/people`, mine);
    assert.deepEqual([asked.status, sets(asked)], [200, []]);
    assert.match(await asked.text(), /opens Elsewhere/);
    const ticket = ((await (await t.call("/open/ticket", { method: "POST", headers: { authorization: `Bearer ${theirs}` } })).json()) as { ticket: string }).ticket;
    const page = await (await open(`/open?ticket=${ticket}`, mine)).text();
    const again = /name="ticket" value="([^"]+)"/.exec(page)![1]!;
    const press = (origin: string) => t.call("/open", { method: "POST", headers: { origin, cookie: mine, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ticket: again, next: "/people" }).toString() });
    assert.deepEqual(sets(await press("https://evil.example")), []);
    assert.equal(sets(await press(APP)).length, 1);

    for (const jar of [undefined, mine]) {
      const res = await open(`/open?token=${await createKey(t.d, other, "eve", "bait")}&next=/people`, jar);
      assert.deepEqual([res.status, res.headers.get("location"), sets(res)], [303, "/people", []]);
    }
    const same = await open(`/open?token=${await createKey(t.d, t.id, null, "admin 2")}`, mine);
    assert.deepEqual([same.status, sets(same)], [303, []]);
  });
});
