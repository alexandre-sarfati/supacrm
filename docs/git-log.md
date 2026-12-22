# Your git log, as people

A project's git log already says who helped, when, and with what. One prompt puts those people in supacrm, so that you can answer "who is Lena?" when she opens an issue eight months later.

You need supacrm [connected to your assistant](../README.md), and an assistant that can run `git` in your repository (Claude Code, Codex, Cursor). Then paste this:

```text
Read the git log of this repository (names, addresses, dates, subjects). Add the people who committed to supacrm, one row a person, never a bot. Same name with two addresses: one person, with both addresses. For each, log their last three commits as things they did, on the day they did them, with the subject as the note. Skip anybody already in supacrm. Then tell me who helped most in the last six months, and who came once and never came back.
```

On a repository we made for this test, with 3 invented people, 4 addresses and one bot, Claude Sonnet 5.6 added 3 people, put both of Lena's addresses on one row, left `dependabot[bot]` out, and ended with:

> **Who came once and never came back:** only Yuki, with one commit on 5 October and none since. That was less than three months ago, so "never" may be early. Yuki's address is a no-reply one, so you'd need another way to reach them.

## Then

- "What did Lena do for us, and when did we last talk?"
- "Tariq fixed the crash on empty files. Remind me to thank him on Friday."
- "Who has not come back since the summer?"

## Before you do it

- **This is for your own project.** These people gave their address to sign a commit, not to be sold something. Thank them, ask them, answer them; do not put them in a campaign.
- Everything stays in the database you run. In Europe, a list of names and addresses is personal data: somebody who asks to be taken out is taken out with "forget Lena" (it needs your own yes).
- Two people can share a name. Read the rows before you trust them: say "this address is not Lena's" and it is taken off her row.
- A large repository: ask for the last year only.
