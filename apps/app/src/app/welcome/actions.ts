"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { welcomeAct, welcomeScreen } from "@gtmsync/core/http/welcome";
import { importParams } from "@/lib/import-said";

const LINKEDIN = /linkedin\.com\//i;

/**
 * One person, by hand: the book's own `welcomeAct`. Added (or found), they open on the pipeline at once; while no
 * assistant has ever called, the page stays on the step that is left, naming them. A refusal comes back here.
 */
export async function addPerson(form: FormData) {
  const v = (k: string) => String(form.get(k) ?? "").trim();
  const contact = v("contact");
  const linkedin = LINKEDIN.test(contact) ? (/^https?:\/\//i.test(contact) ? contact : `https://${contact}`).replace(/^http:/i, "https:") : "";
  const cookie = (await cookies()).toString();
  const res = await welcomeAct(cookie, { do: "person", name: v("name"), email: linkedin ? "" : contact, company: v("company"), linkedin, next: "" });
  if (res.ok && res.person) {
    const s = await welcomeScreen(cookie);
    if ("welcome" in s && !s.welcome.mcpAt) redirect(`/welcome?${new URLSearchParams({ added: v("name"), p: res.person })}#connect`);
    redirect(`/pipeline?p=${encodeURIComponent(res.person)}`);
  }
  redirect(`/welcome?said=${encodeURIComponent(res.ok ? "Saved." : res.message)}#add`);
}

/** A file or a paste: what came of it comes back as lines in the address, read back by `importedOf`. */
export async function importCsv(form: FormData) {
  const file = form.get("file");
  const csv = file instanceof File && file.size ? await file.text() : String(form.get("csv") ?? "");
  const res = await welcomeAct((await cookies()).toString(), { do: "import", csv });
  if (!res.ok) redirect(`/welcome?said=${encodeURIComponent(res.message)}#import`);
  redirect(`/welcome?${importParams(res)}#import-result`);
}
