# Analytics

Off by default. A self-hosted copy that sets none of the variables below loads no script, sends no event and sets
no cookie. The hosted supacrm.ai turns two tools on, both without cookies:

- **Vercel Web Analytics**: page views and the product steps below, counted (no person in them).
- **Microsoft Clarity**: session recordings and heatmaps. Its script loads only at the visitor's first pointer move,
  key, scroll or touch, so Lighthouse and a page nobody touches never load it. It is never loaded when the browser
  sends Global Privacy Control or Do Not Track. It runs with `consentv2` denied and the project's cookies off: no
  cookie in any country, so no consent bar.

## Turning it on or off

| Variable | Where | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_VERCEL_ANALYTICS=1` | site, app (build time) | page views and the steps below go to the Vercel project's Web Analytics (Vercel hosting only; Web Analytics enabled on the project, custom events need a Pro plan) |
| `NEXT_PUBLIC_CLARITY_ID=<project id>` | site, app (build time) | Clarity on every page of that app; use one Clarity project per app |

Unset either one and redeploy to turn it off. Nothing else reads them.

## Privacy rules

- An event carries a step and at most two short words about it (how someone signed in, which assistant, which page or
  ready-made channel). Never a name, an email, a workspace, a key, a person in a book, or a query string.
- The app's pages (the tabs and the sign-in, consent and workspace pages) are masked whole (`data-clarity-mask` on the
  body): a recording shows where people press, never a word on screen. The app's Clarity project is also set to
  Strict masking and masks the query parameters `p, person, q, token, t, key, e, next, to, owner`.
- The app's page views drop the query string before they leave the browser (`apps/app/src/components/page-views.tsx`).
- The site's Clarity project uses Balanced masking: what a visitor types is masked.

## The events

Site (browser, `apps/site/lib/track.ts`, sent to both tools; in Clarity as a custom event plus tags):

| Event | Props | Where |
| --- | --- | --- |
| `setup_copied` | `from` (`door`, `panel`, `selection`), `assistant` (the id this browser chose, else `not_chosen`) | `components/home/setup.tsx` |
| `assistant_chosen` | `assistant` (an id, or `other`) | `components/home/setup.tsx` |
| `docs_visited` | `page` (the path) | `components/landing/page-steps.tsx` |
| `channel_page_visited` | `channel` (its slug) | `components/landing/page-steps.tsx` |
| `cal_click` | `from` (the path) | any link to cal.com, `components/landing/page-steps.tsx` |
| `cal_booked` | none | the calendar embed's booking, `components/home/cal.tsx` |

App (server, `packages/core/src/http/measure.ts`; `apps/app`'s route installs the sink, Vercel Web Analytics only):

| Event | Props | When |
| --- | --- | --- |
| `signup_started` | `method` (`google`, `email`) | an address nobody's yet reaches the "Name your workspace" page |
| `workspace_created` | `method`, `via` (`site`, `assistant`: made during an assistant's connection) | the workspace is made |
| `signup_completed` | `method`, `via` (`workspace`, `invite`) | a new member exists: a workspace made, or an invitation accepted |
| `first_mcp_call` | `client` (the assistant's own name for itself, e.g. `claude-ai`) | a member's assistant calls `/mcp` for the first time |
| `first_webhook_event` | `channel` (a ready-made channel's slug, else `custom`) | a workspace's first event arrives on any door |

`measure` never throws and never waits for the network on the request it describes. With no sink installed (tests,
self-hosting) it does nothing.

## Dashboards (hosted)

- Vercel Web Analytics: the `supacrm-ai` and `gtmsync` projects, Analytics tab, Events.
- Clarity: one project for the site, one for the app. Bing Webmaster Tools shows the site as added to Clarity
  (its Microsoft Clarity page). Clarity has no Search Console link: it connects to Google Analytics and the ad
  accounts only, and the site runs neither.
