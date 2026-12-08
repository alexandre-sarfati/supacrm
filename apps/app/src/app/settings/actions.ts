"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { settingsAct } from "@gtmsync/core/http/settings";
import type { SettingsAction, SettingsResult } from "@gtmsync/core/http/settings";

/** Every change on the Settings page: the book's own `settingsAct`, as the browser's session; it checks who may. */
export async function act(a: SettingsAction): Promise<SettingsResult> {
  const res = await settingsAct((await cookies()).toString(), a);
  if (res.ok) refresh();
  return res;
}
