import { PRODUCT } from "@gtmsync/rules/product";
import { clarityScript } from "./measure.ts";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// THE APP'S OWN LOOK, in a page with no stylesheet of its own (apps/app/src/app/tokens.css): warm paper, near-black
// ink, grey for what is secondary, one accent (the red, on an error and a focus ring, never a button); Hanken Grotesk
// for every word, hierarchy by weight and size, DM Mono for code. Calm like the app: no display font, no channel colours,
// a person is a plain round face. A control is 10px round and 48px tall, the card 16px.
// The faces are the app's own files (apps/app/public/fonts), so a page asks nothing of Google.
const FACES = `@font-face{font-family:"Hanken Grotesk";font-weight:400 600;font-display:swap;src:url(/fonts/HankenGrotesk-latin-400-600.woff2) format("woff2")}@font-face{font-family:"DM Mono";font-weight:400;font-display:swap;src:url(/fonts/DMMono-latin-400.woff2) format("woff2")}`;
const CSS = `*{box-sizing:border-box}html{background:#fbfaf7}body{font:16px/24px "Hanken Grotesk",ui-sans-serif,system-ui,sans-serif;color:#141311;background:#fbfaf7;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;min-height:100dvh;padding:56px 12px;-webkit-font-smoothing:antialiased}
.mark{display:flex;align-items:center;gap:8px;font-size:19px;line-height:1;font-weight:600;letter-spacing:-.02em;color:#141311;text-decoration:none}
main{width:100%;max-width:420px;padding:40px;background:#fff;border-radius:16px;box-shadow:0 1px 0 rgb(20 19 17/4%),0 30px 80px -30px rgb(20 19 17/28%)}
h1{font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance;overflow-wrap:anywhere}h1 em{font-style:normal;color:#5e5a54}
p{margin:12px 0;color:#5e5a54;text-wrap:pretty}b,strong{font-weight:600;color:#141311}a{color:#141311;text-decoration:underline;text-decoration-color:rgb(20 19 17/30%);text-underline-offset:4px}a:hover{color:#a8380a;text-decoration-color:currentColor}
label{display:block;font-size:14px;font-weight:500;color:#141311;margin:16px 0}input:not([type=hidden]){display:block;width:100%;height:48px;margin-top:6px;padding:0 14px;font:inherit;color:#141311;border:1px solid rgb(20 19 17/18%);border-radius:10px;background:#fff}input::placeholder{color:#6f6a62}
input:focus-visible{outline:2px solid #d4470f;outline-offset:0;border-color:#d4470f}:is(button,a,summary):focus-visible{outline:2px solid #d4470f;outline-offset:3px}
button{font:600 16px/1 "Hanken Grotesk",ui-sans-serif,system-ui,sans-serif;min-height:48px;padding:0 20px;border-radius:10px;border:1px solid #141311;background:#141311;color:#fff;cursor:pointer;transition:background-color .15s,box-shadow .15s,transform .15s}button:hover{background:#2b2925;box-shadow:0 8px 20px -6px rgb(20 19 17/35%)}
button.quiet{background:#fff;color:#141311;border-color:rgb(20 19 17/18%)}button.quiet:hover{background:#f5f2ec;box-shadow:none}
form p:has(>button){display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0}form p:has(>button)>button{flex:1 1 auto}
.err{color:#a8380a;background:#fbe9df;padding:10px 14px;border-radius:10px;font-size:14px;line-height:20px}code{font:13px "DM Mono",ui-monospace,monospace;background:#f5f2ec;padding:.15em .4em;border-radius:4px;color:#141311}
.google{display:flex;justify-content:center;min-height:44px;margin:24px 0 0;color-scheme:light}.muted{color:#6f6a62;font-size:14px;line-height:20px}
.or{display:flex;align-items:center;gap:12px;margin:20px 0;color:#6f6a62;font:12px/1 "DM Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase}.or:before,.or:after{content:"";flex:1;border-top:1px solid rgb(20 19 17/10%)}
button.link{background:none;border:0;min-height:0;padding:0;color:#141311;font:inherit;text-decoration:underline;text-decoration-color:rgb(20 19 17/30%);text-underline-offset:4px;box-shadow:none}button.link:hover{background:none;color:#a8380a;box-shadow:none}
details.key{margin:20px 0 0;border-top:1px solid rgb(20 19 17/10%);padding-top:16px}details.key>summary{list-style:none;cursor:pointer;color:#5e5a54;font-size:14px;line-height:20px;text-decoration:underline;text-decoration-color:rgb(20 19 17/30%);text-underline-offset:4px}details.key>summary::-webkit-details-marker{display:none}details.key>summary:hover{color:#141311}details.key[open]>summary{color:#141311;text-decoration:none;font-weight:500}details.key label{margin-top:12px}
.can{list-style:none;margin:20px 0;padding:0;border:1px solid #e9e1d3;border-radius:10px;font-size:15px;line-height:22px;color:#141311}.can li{display:flex;gap:12px;align-items:flex-start;padding:11px 14px}.can li+li{border-top:1px solid #e9e1d3}.can li.not{background:#f5f2ec;border-radius:0 0 9px 9px;color:#5e5a54}
.can i{flex:none;display:grid;place-items:center;width:20px;height:20px;margin-top:1px;border-radius:50%;background:#141311;color:#fff;font:600 11px/1 "Hanken Grotesk",sans-serif;font-style:normal}.can li.not i{background:#fff;color:#5e5a54;box-shadow:inset 0 0 0 1px rgb(20 19 17/18%)}
.who{display:flex;align-items:center;gap:12px;margin:20px 0 0;padding:10px 12px;border-radius:10px;background:#f5f2ec;font-size:14px;line-height:20px;color:#5e5a54}.who>span:first-child{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#141311;color:#fff;font-weight:600}.who>span+span{min-width:0;flex:1;overflow-wrap:anywhere}.who b{display:block}.who form{margin:0}
.foot{margin:0;max-width:420px;text-align:center;color:#6f6a62;font-size:13px;line-height:20px}
@media(hover:hover) and (prefers-reduced-motion:no-preference){button:not(.link):hover{transform:translateY(-1px)}button:not(.link):active{transform:translateY(1px)}}
.lead{font-size:16px;line-height:24px}h1{text-wrap:balance}h2{font-size:20px;line-height:26px;font-weight:600;letter-spacing:-.015em;margin:0}h2+p{margin-top:8px}
.go{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border-radius:10px;background:#141311;color:#fff;font-weight:600;text-decoration:none;transition:background-color .15s}.go:hover{background:#2b2925;color:#fff}
.split{display:grid;grid-template-columns:minmax(0,1fr) 420px;gap:96px;align-items:center;width:100%;max-width:1120px}
.pitch h1{font-size:36px;line-height:42px;margin:0}.pitch h1 em{display:block}.pitch .lead{max-width:30rem;margin:16px 0 0;font-size:17px;line-height:26px}
.scene{display:flex;align-items:center;gap:20px;margin:32px 0 0}.face{flex:none;display:block;width:64px;height:64px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 1px rgb(20 19 17/10%)}.face.sm{width:36px;height:36px}
.ask{min-width:0;max-width:22rem;padding:14px 16px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgb(20 19 17/8%);font-size:14px;line-height:20px;color:#141311}.ask q{display:block;quotes:none;font-size:15px;line-height:22px;font-weight:600}.ask ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}.ask li{display:flex;gap:9px;align-items:baseline;color:#5e5a54}.ask li i{flex:none;width:6px;height:6px;border-radius:50%;background:#c9c3b8;translate:0 -2px}
.offer{display:block;margin:20px 0 0;padding:20px;border:1px solid #e9e1d3;border-radius:14px;background:#fbfaf7}.offer p{margin:0;color:#5e5a54}.offer p+p{margin-top:16px}.offer b{display:block;margin-bottom:4px;font-size:17px;line-height:24px;font-weight:600}.offer.done{background:#fff;border-style:dashed}
.mini{list-style:none;margin:32px 0 0;padding:4px;border-radius:14px;background:#fff;box-shadow:0 0 0 1px rgb(20 19 17/8%);max-width:34rem}.mini li{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:12px;row-gap:2px;align-items:center;padding:10px 12px}.mini li+li{border-top:1px solid #efeae1}.who2 b{display:block;font-size:14px;line-height:20px}.who2 span{font-size:13px;line-height:18px;color:#5e5a54}.last{grid-column:2;display:flex;align-items:center;gap:8px;font-size:13px;line-height:18px;color:#141311;text-align:left}.last time{margin-left:auto;color:#6f6a62}
@media(prefers-reduced-motion:no-preference){.mini li{opacity:0;animation:rise .5s ease-out calc(.3s + var(--i)*.15s) forwards}}@media(max-width:899px){.mini{display:none}}
.blind{margin:0 0 24px}.blind svg{display:block}@media(prefers-reduced-motion:no-preference){.blind svg>circle:first-child{transform-origin:44px 44px;animation:spin 24s linear infinite}@keyframes spin{to{rotate:360deg}}}
.pair{display:flex;align-items:center;gap:0;margin:32px 0 0}.pair figure{margin:0;display:grid;justify-items:center;gap:10px;flex:none}.pair figcaption{font-size:14px;line-height:20px;font-weight:600;color:#141311;text-align:center}.pair figcaption span{display:block;font-weight:400;color:#6f6a62}
.wire{flex:1;min-width:48px;max-width:150px;margin:0 12px 40px;border-top:1px solid rgb(20 19 17/16%)}
@media(max-width:899px){.pair{order:-1;justify-content:center;margin:0 0 8px}.wire{max-width:72px}}
@media(prefers-reduced-motion:no-preference){@keyframes rise{from{opacity:0;translate:0 4px}to{opacity:1;translate:0}}}
@media(max-width:899px){.split{grid-template-columns:minmax(0,420px);justify-content:center;gap:28px}.pitch{text-align:center}.pitch h1{font-size:28px;line-height:34px}.pitch .lead{margin:12px auto 0;font-size:16px;line-height:24px}.scene{order:-1;justify-content:center;margin:0 0 16px}.pitch{display:flex;flex-direction:column}.ask{display:none}}
@media(max-width:480px){body{justify-content:flex-start;gap:24px;padding:28px 12px}main{padding:32px 22px}h1{font-size:22px;line-height:28px}.pitch h1{font-size:26px;line-height:32px}}
@media(pointer:coarse){html{-webkit-tap-highlight-color:rgb(20 19 17/8%)}input:not([type=hidden]){font-size:16px}.mark{min-height:44px}details.key>summary{display:flex;align-items:center;min-height:44px}details.key{padding-top:6px}button.link{min-height:44px}p a:not(.go),.foot a{padding:14px 2px}.or{font-size:13px}button:not(.link):active,.go:active{transform:scale(.98)}}
@media(max-height:700px) and (max-width:899px){.scene{display:none}}.google .narrow{display:none}@media(max-width:383px){.google .wide{display:none}.google .narrow{display:block}}@media(max-width:343px){.google{margin-inline:-12px}}
@supports(padding:max(0px)){body{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));padding-bottom:max(24px,env(safe-area-inset-bottom))}}`;
// The mark: the site's own drawing (apps/site/public/brand/mark.svg, the same as apps/app/public/icon.svg).
const LOGO = `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 32 32" fill="none"><path d="M27.39 14.4A11.5 11.5 0 1 1 14.4 4.61" stroke="#141311" stroke-width="4.2" stroke-linecap="round"/><rect x="20.23" y="3.97" width="7.8" height="7.8" rx="2.5" fill="#141311"/><circle cx="16" cy="16" r="4.8" fill="#D4470F"/></svg>`;

/** Under every card: what the product never does, said once. */
const FOOT = `${PRODUCT.title} remembers. It never writes to anyone for you. <a href="/privacy.html">Privacy</a>`;

// The site's invented people (apps/site/public/brand/people), as plain round faces: the channel rings are the site's, never the app's.
const MAYA = `<img class="face" src="/brand/people/maya-320.webp" width="64" height="64" alt="">`;

/**
 * THE PITCH beside the sign-in card: the landing's headline, one line, and a question asked of an assistant,
 * answered from three channels. What a stranger reads before the two ways in.
 */
export const PITCH = `<section class="pitch"><h1>The CRM that fills itself. <em>Just ask your AI.</em></h1>
<p class="lead">Give your assistant a memory for people. Every channel feeds it, so it knows everyone you\u2019ve ever talked to.</p>
<div class="scene" aria-hidden="true">${MAYA}<div class="ask"><q>\u201cBrief me on Maya before my 3pm.\u201d</q><ul><li><i></i><span>She wrote this morning at 9:12.</span></li><li><i></i><span>She asked what a pilot costs. Nobody answered.</span></li><li><i></i><span>She booked today\u2019s call herself.</span></li></ul></div></div></section>`;

// THE BOOK a new workspace grows into: three of the site's invented people, one row each.
const CAST = [
  { id: "maya", name: "Maya Lindqvist", sub: "Head of Ops · Harbor Studio", last: "Asked what a pilot costs", at: "9:12" },
  { id: "tomas", name: "Tomás Rivera", sub: "Founder · Norte Labs", last: "Booked Friday, 10am", at: "Mon" },
  { id: "lena", name: "Lena Okafor", sub: "COO · Brightside", last: "Sent the signed quote", at: "3 Dec" },
];
/** Beside the workspace's creation: the book it becomes. */
export const BOOK = `<section class="pitch"><h1>One book for your team. <em>It fills itself.</em></h1>
<p class="lead">Every email, call and message your team has with anyone, on one row per person. Nobody types a thing.</p>
<ol class="mini" aria-hidden="true">${CAST.map((p, i) => `<li style="--i:${i}"><img class="face sm" src="/brand/people/${p.id}-320.webp" width="36" height="36" alt=""><span class="who2"><b>${p.name}</b><span>${p.sub}</span></span><span class="last">${p.last}<time>${p.at}</time></span></li>`).join("")}</ol></section>`;

/** Nobody here: an empty circle, dashed, the way the site draws an assistant that cannot see yet. */
export const BLIND = `<div class="blind" aria-hidden="true"><svg width="88" height="88" viewBox="0 0 88 88" fill="none"><circle cx="44" cy="44" r="40" stroke="#141311" stroke-opacity=".22" stroke-width="3" stroke-dasharray="5 7" stroke-linecap="round"/><circle cx="44" cy="44" r="30" fill="#f5f2ec"/><path d="M38.5 39a5.5 5.5 0 1 1 7.6 5.1c-1.3.6-2.1 1.6-2.1 3v.9" stroke="#6f6a62" stroke-width="2.6" stroke-linecap="round"/><circle cx="44" cy="54" r="1.8" fill="#6f6a62"/></svg></div>`;

const SPARK = "M12 3.2c.7 4.6 3.6 7.5 8.8 8.8-5.2 1.3-8.1 4.2-8.8 8.8-.7-4.6-3.6-7.5-8.8-8.8 5.2-1.3 8.1-4.2 8.8-8.8z";

/**
 * THE PAIR beside the consent card: the people of the book (Maya) joined to the assistant asking (an ink disc with a
 * spark), what one Allow joins. `client` is the assistant's own name, escaped.
 */
export function pairOf(client: string): string {
  return `<section class="pitch"><h1>Everyone you talk to, <em>one ask away.</em></h1>
<p class="lead">Every email, call and message lands in one book. ${client} reads it before you ask, and remembers the moment you finish.</p>
<div class="pair" aria-hidden="true"><figure>${MAYA}<figcaption>Your people<span>every channel</span></figcaption></figure><span class="wire"></span><figure><svg width="64" height="64" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#141311"/><path d="${SPARK}" fill="#fbfaf7"/></svg><figcaption>${client}<span>remembers them</span></figcaption></figure></div></section>`;
}

/** A small page of the product's own (sign in, consent): the wordmark, one card, one line under it; no script but Google's sign-in and, when the host turns it on, the masked recording (measure.ts). */
export function shell(title: string, body: string, status = 200, headers: Record<string, string> = {}, /** Drawn beside the card from a laptop up, above it on a phone. */ beside = "", /** The line under the card; a page that is only a way back (nobody here) carries none. */ foot = true): Response {
  const recorded = clarityScript();
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#fbfaf7"><title>${esc(title.includes(PRODUCT.title) ? title : `${title} · ${PRODUCT.title}`)}</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preload" href="/fonts/HankenGrotesk-latin-400-600.woff2" as="font" type="font/woff2" crossorigin><style>${FACES}${CSS}</style></head><body${recorded ? ' data-clarity-mask="true"' : ""}><a class="mark" href="/" aria-label="${esc(PRODUCT.logo)}">${LOGO}${esc(PRODUCT.logo)}</a>${beside ? `<div class="split">${beside}<main>${body}</main></div>` : `<main>${body}</main>`}${foot ? `<p class="foot">${FOOT}</p>` : ""}${recorded ? `<script>${recorded}</script>` : ""}</body></html>`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}
