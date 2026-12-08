# Reconcile: how right it is

`kit/reconcile.cjs` settles who an unknown conversation belongs to. The rules propose one person, the model (sonnet)
confirms, and when the two disagree the founder gets a question from his assistant ("same person" or "not them"). An attach
writes its rule, its facts and the message they were read in on the contact point (`detail`, `externalId`).

Measured with `node kit/reconcile-eval.cjs held|tune [--misses]`. The labels are the handles already settled:
reconcile.json as the founder left it, confirmed.json, and the LinkedIn threads in discarded.json. The book is read
blind, without what those decisions wrote (contact points, founder-made records). Of each channel, links and non-links
apart, 30% of the handles are held out by hash. The rules were written looking at `tune` only.

## Held out (120 handles, 18 true links), 2026-12-07

| cascade | precision | recall | to the founder | wrong attach among discarded |
|---|---|---|---|---|
| before (origin/main `db7fdb4`) | 0.93 (13/14) | 0.72 (13/18) | 7% (8) | 0 |
| now | 0.94 (16/17) | 0.89 (16/18) | 4% (5) | 0 |

The one wrong attach is the same in both runs: a customer's second account, which the founder's own label calls
"same human". No attach joins two different people.

## What each rule brought, held out

| rule | proposed | proposed the true person | attached (the model agreed) | right | wrong |
|---|---|---|---|---|---|
| their own handle is the account's | 2 | 2 | 2 | 2 | 0 |
| a booking carries this handle and the account's key, and their name | 0 | 0 | 0 | 0 | 0 |
| a key they wrote | 6 | 5 | 6 | 5 | 1 |
| a key they wrote, and their name | 0 | 0 | 0 | 0 | 0 |
| an address written to them, and their name | 2 | 2 | 2 | 2 | 0 |
| their company, and their name | 0 | 0 | 0 | 0 | 0 |
| their full name | 6 | 6 | 6 | 6 | 0 |
| their first name, a payment and a signup at the chat's start | 1 | 1 | 1 | 1 | 0 |

On `tune` (287 handles, 42 links): precision 0.94, recall 0.79, 10% to the founder. The 2 wrong attaches there are a
second account of the same human, and a teammate's phone attached to his own customer account (that handle was
discarded because he is a teammate, not because it is somebody else).

Two records under one full name, with no key written in the chat, stay apart: no rule picks one, the model asks, and
the founder answers his assistant's question.
