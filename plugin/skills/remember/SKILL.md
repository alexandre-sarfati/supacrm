---
name: remember
description: Remember what just happened with a person. Use when the user says they called, met, wrote to or heard from somebody, or asks to be reminded about a person.
---

# Remember what happened

1. Write it with one `supacrm_log` call: `person`, and `done` with the `channel`, the `outcome` and a `note` in the user's
   own words. Add `next` only when the user asked for a reminder or named a day.
2. The person is not in the book: say so, and add them with `lead` (name, email, company) once the user agrees.
3. Say back in one line what was written, for whom, and the day of the reminder.

Log only what the user said happened. A plan or a draft is not something that happened. When a call is refused, it says
why and gives the next valid call: use that one.
