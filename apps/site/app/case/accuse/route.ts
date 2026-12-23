import { accuse } from "@/lib/case/game";

// The accusation of somebody who plays on the page: judged here, so the page does not carry the ending.
export async function POST(req: Request) {
  const said = (await req.json().catch(() => null)) as { who?: unknown; proof?: unknown } | null;
  if (typeof said?.who !== "string" || typeof said.proof !== "string") return Response.json({ ok: false, error: "Name one person and give your proof." }, { status: 400 });
  return Response.json(accuse(said.who.slice(0, 200), said.proof.slice(0, 2000)));
}
