# Live sweep, 8 December 2026

Everything below was run for real: a clean clone on a laptop, the hosted product as a stranger, the webhook doors,
the app in two browser engines. Each line says what was done and what came back.

## 1. Local, from a clean clone

| Step | Result |
| --- | --- |
| Clone, `docker compose up`, the README's quick start (public mirror and `main`) | Pass |
| Sign up by an emailed link, name a workspace | Pass (needs `GTMSYNC_SIGNUP=1`, which `.env.example` did not name: fixed) |
| Connect an assistant through OAuth (client registration, PKCE, consent, Allow) | Pass |
| Log five people by chat | Pass, 5 of 5 on the board, People and Activity |
| What the chat wrote | A note that began "Met today." hid what mattered on the card, and "wants a demo next week" set no reminder on the first run: the tool's description now asks for both (fixed) |
| The board of a new workspace | It listed all five people under "To repair" for having no brief and no next action, words a plain workspace never uses. The board now repairs only what the ask tool names (fixed) |

## 2. Hosted, as a stranger

Run in a separate browser context, signed out, with a throwaway inbox.

| Step | Result |
| --- | --- |
| supacrm.ai, the one button: which assistant, then the line to paste | Pass |
| Sign up on app.supacrm.ai by an emailed link, name the workspace | Pass, link in the inbox in under a minute |
| Add the connector in Claude's own settings | Not run: the Claude account at hand is on the free plan, where "Add custom connector" is off. The same OAuth flow was run from a local agent instead |
| OAuth at `https://mcp.supacrm.ai/mcp`: register, sign in, consent, Allow | Pass |
| "Remember I met Jane Roe from Acme, she wants a demo next week" | Pass: Jane on the board, in conversation, reminder on the Monday |
| "Who do I need to follow up with?" | Pass: Jane, with her reminder |
| "Jane said yes, move her to Won" | Pass on the second try: the assistant first asked where she said it |
| Forget a person by chat and from the person's panel | Pass (new, below) |
| Delete the workspace in Settings | Pass: signed out, the connection answers "revoked", every channel address answers 401 |

## 3. Forgetting a person (new)

`supacrm_log {person, forget: true, by: "human"}` and "Delete person" in the person panel's menu erase who they are,
every line said with them, their reminder and every id of theirs. It is the workspace owner's, and only on the
user's own word. One line is kept that names nobody: when, and which member asked. When a connected source held the
person the answer names it, because a source read again brings back what it still holds.

## 4. Webhooks: every ready-made channel, one signed sample each

Each of the 19 presets got its own documented sample, signed with the channel's key (`x-signature-256`), on a hosted
workspace made for it.

| Result | Channels |
| --- | --- |
| Landed on a person (15) | calendly, typeform, tally, stripe-customer, stripe-checkout, intercom, zendesk, hubspot, pipedrive, bereach, smartlead, aircall, ringover, zoom, google-forms |
| Held, "not in the book" (3) | crisp, slack, telegram: the sample carries a chat id and no email, so the person waits under To confirm |
| Held, "held by several people" (1) | lemlist: its sample carries an email one person holds and a profile another holds, and the book never merges two people by itself |
| Refused, 401 (3 of 3) | no signature, a wrong signature, a wrong key. The answer had no body: it now says the address needs its key (fixed) |

## 5. The app: every page, every key

Chromium and WebKit, light and dark, 1440 and 390 wide: Pipeline, People, Activity, Support, Channels, Settings,
Welcome and a person's panel. 64 page loads: no console error, no failed request, nothing wider than the screen,
the right theme each time. The same seven pages on the hosted app: no console error.

Keys, in both engines and both themes (96 checks, all pass): ⌘K and Ctrl K open and close, typing finds a person,
`?` shows the keys, G then P, E, A, S, C, T go to each page, `/` focuses the search and Esc leaves it, J and K move
through rows, Enter opens the person, ← and → walk the panel, Esc closes it, H and L move across stages.

## 6. The owner's 24 points, read on the live site

| # | Point | Result |
| --- | --- | --- |
| 1 | The book only; no "next action", no `/today` | Site, app and llms.txt: pass. `docs/architecture.md` still says "next action" in four places: open |
| 2 | Free, open source as a badge and one answer; terminal commands only in the docs | Pass |
| 3 | The three locked lines, word for word | Pass, all three on the landing page and in llms.txt |
| 5, 6 | A CRM for AI assistants; any tool with an MCP or a webhook | Pass |
| 7 | No talk of how it was checked, no disclaimer under a picture | Pass |
| 8 | The old closing line is gone | Pass: "Paste one line. Ask about anyone." |
| 12, 20, 21 | Nothing overlaps or runs off the screen at 360, 390, 768, 1024, 1440 | Pass |
| 13 | One Alexandre at the calendar | Pass |
| 15 | One button: which assistant, then the line and three steps | Pass |
| 16 | llms.txt: what it is, who it is for, set-up per kind of assistant | Pass |
| 17 | The calendar at the end, loaded only when reached | Pass |
| 18 | "Built by" the founder, linked to his own site, `sameAs` in the page's data | Pass |
| 19 | One h1 per page, canonical, description, 39 addresses in the sitemap, channel pages over 1,000 words | Pass. Lighthouse not run: the machine used was being challenged by the host's checkpoint on `/` (another network reads the page normally) |
| 22 | app. and mcp. answer; sign-in by Google and by emailed link; install from llms.txt | Email link and install: pass. Google sign-in not run (no throwaway Google account) |
| 4, 9, 10, 11, 14 | Copy and art direction | A matter of taste, not scored here; nothing broken was seen in the frames |
| 23, 24 | For the owner and the team | Not a thing to check |

## Fixed in this sweep

- A person can be forgotten, by chat and from the panel.
- A new workspace's board no longer lists everybody under "To repair".
- `.env.example` names `GTMSYNC_SIGNUP`.
- The log tool asks for a note that leads with what matters, and for a reminder when a time is said.
- A refused webhook call says why.

## Still open

- `docs/architecture.md` says "next action" where the product says "reminder".
- The public mirror is one commit behind `main` on all of the above until its next sync.
- An assistant asked to move somebody to Won asks for the channel first; the tool now tells it to take the channel of
  the last line, which is yet to be seen in a real chat.
- Claude's own "Add custom connector" and Google sign-in were not run end to end here.
