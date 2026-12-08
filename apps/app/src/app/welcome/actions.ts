"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { welcomeAct } from "@gtmsync/core/http/welcome";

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

export async function importCsv(form: FormData) {
  const file = form.get("file");
  const csv = file instanceof File && file.size ? await file.text() : String(form.get("csv") ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "import", csv });
  redirect(`/welcome?said=${encodeURIComponent(res.ok ? `Done: ${res.added} added, ${res.known} you already had, ${res.skipped} left out (no email or LinkedIn profile).` : res.message)}#add`);
}
