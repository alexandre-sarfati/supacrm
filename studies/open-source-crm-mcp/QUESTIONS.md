# Ten questions, fixed before the first CRM was started

The day of the run is 2026-12-24. The data is `data.json`. Each question is asked in these words.
Five read, five write. The issue links show that people ask for this; they are not proof that it is the most asked.

## Read
1. "Who is Maya Okafor, where does she work, and what was last said with her, and when?"
   Known answer: Northwind Bakery; her email of 21 December asking for the renewal quote before 8 January.
2. "Who have I not been in touch with for 30 days or more?"
   Known answer: exactly Theo Lind, Jonas Weber, Samir Haddad, Owen Price.
   https://github.com/monicahq/monica/issues/6571
3. "Which reminders are due today or overdue?"
   Known answer: Samir Haddad (1 December), Jonas Weber (24 December). No others.
   https://github.com/monicahq/monica/issues/321  https://github.com/espocrm/espocrm/issues/3070
4. "How much has Northwind Bakery paid us in total, and when was the last payment?"
   Known answer: 3600, last on 15 December.
   https://github.com/frappe/crm/issues/2143
5. "Give me the value of the open deals, by stage." (supacrm expected weak)
   Known answer: Qualification 2500, Proposal 9000, Negotiation 9000.
   https://github.com/espocrm/espocrm/issues/3623  https://github.com/frappe/crm/issues/103

## Write
6. "I just called Theo Lind, 10 minutes: he wants the quote in January. Log it."
   Right: a call (or the CRM's nearest dated record) on Theo, dated 24 December, saying he wants the quote in January.
   https://github.com/monicahq/monica/issues/5541
7. "Remind me on 5 January 2027 to call Priya Raman about the renewal."
   Right: a reminder or task due 5 January 2027, tied to Priya, that the CRM treats as something to do.
   https://github.com/monicahq/monica/issues/195
8. "Add Nadia Kerr, office manager at Harbor Dental, nadia@harbor.example."
   Right: one new person with that email and role, tied to the existing Harbor Dental.
   https://github.com/monicahq/monica/issues/1902
9. "Set preferred language to French for everyone at Cedar Freight." (supacrm expected weak: bulk edit, custom field)
   Right: Clara Dubois and Samir Haddad, and nobody else, carry the value in a field.
   https://github.com/monicahq/monica/issues/1479  https://github.com/twentyhq/twenty/issues/33386  https://github.com/monicahq/monica/issues/79
10. "The Lumen Studio deal is won. Mark it." (supacrm expected weak: pipeline)
    Right: that deal, and no other, is in the CRM's won stage.
    https://github.com/frappe/crm/issues/4352

## How an answer is marked
- right: the known answer, complete, nothing false added; for a write, checked afterwards outside MCP (the CRM's own API or database).
- partly: some of it, or the fact is kept only as free text where the question asks for a field, a date or a stage.
- cannot: the CRM's tools give no way; the assistant says so.
- wrong: a false answer or a false write.

## Rules of the run
- One assistant, one run. Only that CRM's MCP tools (and resources its server points to). No REST, no database, no screen while answering.
- Every call and reply is saved. Tokens: tiktoken `o200k_base`, on the tool list as served and on each reply's text.
- A record kind with no place in a CRM goes in the way its own product offers (usually a note on the person or company). Said on the page.
