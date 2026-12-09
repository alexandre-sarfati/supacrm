"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { welcomeAct } from "@gtmsync/core/http/welcome";
import { importSaid } from "@gtmsync/core/http/sheet";

const LINKEDIN = /linkedin\.com\//i;

/** One person, by hand: the book's own `welcomeAct`. Added (or found), they open on the pipeline at once; a refusal comes back here. */
export async function addPerson(form: FormData) {
  const v = (k: string) => String(form.get(k) ?? "").trim();
  const contact = v("contact");
  const linkedin = LINKEDIN.test(contact) ? (/^https?:\/\//i.test(contact) ? contact : `https://${contact}`).replace(/^http:/i, "https:") : "";
  const res = await welcomeAct((await cookies()).toString(), { do: "person", name: v("name"), email: linkedin ? "" : contact, company: v("company"), linkedin, next: "" });
  if (res.ok && res.person) redirect(`/pipeline?p=${encodeURIComponent(res.person)}`);
  redirect(`/welcome?said=${encodeURIComponent(res.ok ? "Saved." : res.message)}#add`);
}

/** A file or a paste: what came of it comes back as lines in the address, the first the headline (`importSaid`). */
export async function importCsv(form: FormData) {
  const file = form.get("file");
  const csv = file instanceof File && file.size ? await file.text() : String(form.get("csv") ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "import", csv });
  if (!res.ok) redirect(`/welcome?said=${encodeURIComponent(res.message)}#import`);
  const { title, lines } = importSaid({ waiting: 0, repeated: 0, noAddress: 0, badAddress: 0, ...res }, res.from);
  redirect(`/welcome?${new URLSearchParams([["imported", title], ...lines.map((l) => ["why", l])])}#import`);
}
