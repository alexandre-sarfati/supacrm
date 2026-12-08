// A small book for the connector and notifier tests: one product ("shop"), two owners, two accounts.
import { testStore } from "@gtmsync/db/testing";
import type { Store } from "@gtmsync/db";
import type { Config } from "../../src/config.ts";
import type { FeedPerson } from "@gtmsync/rules/feed";

export const NOW = new Date("2026-12-03T10:00:00Z");

export const config = (over: Partial<Config> = {}): Config => ({
  actor: "alexandre",
  owners: [{ key: "alexandre", name: "Alexandre", emails: ["alex@book.example.com"] }, { key: "ben", name: "Ben", emails: ["ben@book.example.com"] }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: {},
  sources: [],
  staleAfterMinutes: 60,
  ranks: true,
  autoAdd: false,
  ...over,
});

export const account = (id: string, over: Partial<FeedPerson> = {}): FeedPerson => ({
  id,
  identity: { name: `Person ${id}`, email: `${id}@acme.fr`, emailKind: "business", country: "fr", city: null, language: null, linkedinUrl: null, role: null, company: "Acme", companySite: null, persona: null },
  flags: [],
  signedUpAt: "2026-11-20T09:00:00Z",
  everTrial: false,
  everPaid: false,
  paying: false,
  inTrial: false,
  usage: { lastActiveAt: null, metrics: {} },
  money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false },
  signals: [],
  ...over,
});

export async function book(people: FeedPerson[] = [account("a1"), account("a2", { extra: { phone: "+33 6 12 34 56 78" } })]): Promise<Store> {
  const store = await testStore();
  await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people }, NOW.toISOString());
  return store;
}

/** `fetch` answered from a table of `METHOD path` → body; every call is kept. */
export function fakeFetch(answer: (call: { method: string; url: URL; body: any; headers: Record<string, string> }) => unknown) {
  const calls: { method: string; url: URL; body: any; headers: Record<string, string> }[] = [];
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const call = { method: init?.method ?? "GET", url: new URL(String(input)), body: init?.body ? JSON.parse(String(init.body)) : null, headers: (init?.headers ?? {}) as Record<string, string> };
    calls.push(call);
    const body = answer(call);
    return body === undefined ? new Response("no", { status: 500 }) : Response.json(body);
  }) as typeof fetch;
  return { fetchFn, calls };
}

export const fixture = async <T>(name: string): Promise<T> => (await import("node:fs")).promises.readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8").then((t) => JSON.parse(t) as T);
