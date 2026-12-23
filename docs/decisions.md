# What supacrm chose, and why

Each choice costs something. The cost is written too. Disagree with one?
[Open a discussion](https://github.com/alexandre-sarfati/supacrm/discussions).

## It never sends a message

Your assistant drafts; you send from your own account; then it is logged. An assistant that reads messages written by
strangers and can also send is one trick away from writing to your customers.
**Cost:** no sequences and no automation of outreach. Some people will want another tool for that.

## No model in the server

Your assistant does the thinking. The ranking of who needs you is fixed rules you can read, in `packages/rules`.
**Cost:** with no assistant connected, it is a small CRM with a board.

## Two tools, not forty

`supacrm_ask` reads, `supacrm_log` writes one signed line about one person. An assistant chooses between two things.
**Cost:** one tool does several jobs, so its description has to be good. When an assistant misuses it, that is a bug: report it.

## People are matched on exact ids, never on a name alone

Two people can share a name. An email, a phone or a profile address makes the match; if in doubt, it asks you.
**Cost:** somebody who writes from a new address waits for your yes.

## One Postgres, nothing else needed

No vector store, no queue. Redis is optional.
**Cost:** search is by words and by person, not by meaning.

## We publish the test we lost

We expected supacrm to beat a folder of exported files on telling people apart. The files won, 33 to 24 of 33 questions.
[Every answer and what we fixed](../bench/namesake/README.md) is public. If your data is small, tidy and fresh, files are enough.
**Cost:** it is a hard thing to put in a README. It is there anyway.

## AGPL for the server, MIT for the part on your machine

You may run and change it at work for free. If you let others use a changed version over a network, you publish the changes.
**Cost:** some companies do not allow AGPL software.
