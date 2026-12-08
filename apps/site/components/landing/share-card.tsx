import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { SitePage } from "@/lib/pages";
import { CHANNEL } from "@/lib/channels";
import { PEOPLE, type PersonId } from "@/lib/people";
import { PRODUCT_NAME } from "@/lib/site";

// THE SHARE CARD, one per page: the lockup, the page's pill and headline with its red italic line (lib/pages.ts `card`),
// beside the home's main picture: one person wearing her ring (public/channels.svg, lib/channels.ts, lib/people.ts). Built once with the site; Next uses the same image for Twitter.
export const SHARE_SIZE = { width: 1200, height: 630 };

const PAPER = "#fbfaf7";
const INK = "#141311";
const INK_2 = "#5e5a54";
const RULE_INK = "#a8380a";

// The picture: the hero's (components/home/pictures.tsx Halo). A person's painted portrait wearing her ring, one segment
// per channel in its colour, the channel's tile on it. On a channel page the ring features that page's channel: its
// segment twice as long, centred top right, its tile larger and edged in its colour; the person's own channels follow.
const C = 235;
const R = 196;
const SW = 22;
const GAP = 9;
const FILL = ["gmail", "whatsapp", "linkedin", "calcom", "call"];
const pt = (r: number, deg: number) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)] as const;
const uri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
const colour = (id: string) => CHANNEL[id]?.color ?? INK;

type Segment = { id: string; from: number; to: number; featured: boolean };

/** The ring's segments, in degrees: the featured channel first, centred at -45deg, at twice the others' length, then
 *  the page's own ring (the same channels the channel page draws), else the person's channels. */
function segments(who: PersonId, feature?: string, ring?: readonly string[]): Segment[] {
  const own: readonly string[] = PEOPLE[who].channels;
  if (!feature) return own.map((id, i) => ({ id, from: -90 + (i * 360) / own.length, to: -90 + ((i + 1) * 360) / own.length, featured: false }));
  const rest = ring ?? [...own, ...FILL].filter((id, i, all) => id !== feature && all.indexOf(id) === i).slice(0, Math.max(own.length, 4) - (own.includes(feature) ? 1 : 0));
  const unit = 360 / (rest.length + 2);
  let at = -45 - unit;
  return [feature, ...rest].map((id, i) => {
    const span = i === 0 ? unit * 2 : unit;
    const s = { id, from: at, to: at + span, featured: i === 0 };
    at += span;
    return s;
  });
}

function ring(segs: readonly Segment[]) {
  const arcs = segs.map(({ id, from, to, featured }) => {
    const [x0, y0] = pt(R, from + GAP / 2);
    const [x1, y1] = pt(R, to - GAP / 2);
    return `<path d="M${x0} ${y0}A${R} ${R} 0 ${to - from - GAP > 180 ? 1 : 0} 1 ${x1} ${y1}" stroke="${colour(id)}" stroke-width="${featured ? SW + 6 : SW}" stroke-linecap="round" fill="none"/>`;
  });
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 470 470">${arcs.join("")}</svg>`);
}

async function marks(segs: readonly Segment[]) {
  const sprite = await readFile(path.join(process.cwd(), "public/channels.svg"), "utf8");
  return segs.map(({ id }) => {
    const sym = sprite.match(new RegExp(`<symbol id="${id}" viewBox="([^"]+)"[^>]*>([\\s\\S]*?)</symbol>`))!;
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sym[1]}" fill="${colour(id)}">${sym[2]}</svg>`);
  });
}

// The person's painted portrait (the same picture as components/brand/avatar.tsx), cut to a disc.
const face = async (who: PersonId) => `data:image/jpeg;base64,${(await readFile(path.join(process.cwd(), `assets/people/${who}.jpg`))).toString("base64")}`;

export async function shareCard(page: SitePage) {
  const { pill, lines, accent, feature, ring: companions, who = "maya" } = page.card;
  const segs = segments(who, feature, companions);
  const font = (f: string) => readFile(path.join(process.cwd(), "assets/fonts", f));
  const [head, headItalic, ui, mark, icons, portrait] = await Promise.all([font("Fraunces-400.ttf"), font("Fraunces-400-italic.ttf"), font("HankenGrotesk-500.ttf"), readFile(path.join(process.cwd(), "public/brand/mark.svg")), marks(segs), face(who)]);
  // A short card line sets large; a page's whole H1 (a channel card) wraps over three or four lines at a smaller size.
  const longest = Math.max(...[...lines, accent].map((l) => l.length));
  const size = longest > 48 ? 50 : longest > 20 ? 58 : 68;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: PAPER, color: INK, fontFamily: "Hanken Grotesk", padding: "0 64px" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 600 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the share card is an image response */}
            <img src={`data:image/svg+xml;base64,${mark.toString("base64")}`} width={40} height={40} alt="" />
            <span style={{ marginLeft: 12, fontSize: 30, letterSpacing: -0.6 }}>{PRODUCT_NAME}</span>
          </div>
          <div style={{ display: "flex", marginTop: 44, fontSize: 20, letterSpacing: 1.2, textTransform: "uppercase", color: INK_2, border: "1.5px solid rgba(20,19,17,.10)", borderRadius: 999, padding: "6px 16px", alignSelf: "flex-start", background: "#ffffff" }}>
            {pill}
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 28, fontFamily: "Fraunces", fontSize: size, lineHeight: 1.04, letterSpacing: -2 }}>
            {lines.map((l) => (
              <span key={l} style={{ textWrap: "balance" }}>{l}</span>
            ))}
            <span style={{ color: RULE_INK, fontStyle: "italic" }}>{accent}</span>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", marginLeft: 8, width: 470, height: 470 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the share card is an image response */}
          <img src={ring(segs)} width={470} height={470} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
          {/* eslint-disable-next-line @next/next/no-img-element -- the share card is an image response */}
          <img src={portrait} width={320} height={320} alt="" style={{ position: "absolute", left: C - 160, top: C - 160, borderRadius: 160 }} />
          {icons.map((src, i) => {
            const { from, to, featured, id } = segs[i]!;
            const [x, y] = pt(R, (from + to) / 2);
            const box = featured ? 96 : 64;
            return (
              <div key={id} style={{ display: "flex", position: "absolute", left: x - box / 2, top: y - box / 2, width: box, height: box, borderRadius: featured ? 28 : 19, background: "#ffffff", border: featured ? `3px solid ${colour(id)}` : "1.5px solid rgba(20,19,17,.08)", alignItems: "center", justifyContent: "center", boxShadow: "0 10px 24px -12px rgba(20,19,17,.45)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the share card is an image response */}
                <img src={src} width={featured ? 54 : 34} height={featured ? 54 : 34} alt="" />
              </div>
            );
          })}
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: "Fraunces", data: head, weight: 400, style: "normal" },
        { name: "Fraunces", data: headItalic, weight: 400, style: "italic" },
        { name: "Hanken Grotesk", data: ui, weight: 500, style: "normal" },
      ],
    },
  );
}
