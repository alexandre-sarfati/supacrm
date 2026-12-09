"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { channelsAct } from "@gtmsync/core/http/channels";
import type { ChannelsAction } from "@gtmsync/core/http/channels";
import { welcomeAct } from "@gtmsync/core/http/welcome";
import { importSaid } from "@gtmsync/core/http/sheet";

const back = (said: string, at: string): never => redirect(`/channels?said=${encodeURIComponent(said)}#${at}`);

/** Every change on the Channels page: the book's own `channelsAct`, as the browser's session. What came of it comes back in the address. */
async function act(a: ChannelsAction, at: string) {
  const res = await channelsAct((await cookies()).toString(), a);
  back(res.ok ? res.said : res.message, at);
}

export async function connect(form: FormData) {
  const name = String(form.get("name") ?? "");
  await act({ do: "connect", name, preset: String(form.get("preset") ?? "") || null }, name.trim().toLowerCase() || "add");
}

export async function saveMapping(form: FormData) {
  const name = String(form.get("name") ?? "");
  await act({ do: "mapping", name, mapping: String(form.get("mapping") ?? "") }, name);
}

export async function saveVendorSecret(form: FormData) {
  const name = String(form.get("name") ?? "");
  await act({ do: "vendorSecret", name, value: String(form.get("value") ?? "") }, name);
}

export async function importFile(form: FormData) {
  const file = form.get("file");
  const csv = file instanceof File && file.size ? await file.text() : String(form.get("csv") ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "import", csv });
  if (!res.ok) back(res.message, "import");
  const { title, lines } = importSaid({ waiting: 0, repeated: 0, noAddress: 0, badAddress: 0, ...(res as Extract<typeof res, { ok: true }>) }, res.ok ? res.from : undefined);
  back(`${title}. ${lines.join(" ")}`.trim(), "import");
}
