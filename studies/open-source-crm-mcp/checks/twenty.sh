# Writes 6 to 10, read back from Twenty's own database, not through MCP.
Q() { docker compose -f compose/twenty.yml exec -T db psql -U postgres -d default -c "$1"; }
S=$(docker compose -f compose/twenty.yml exec -T db psql -U postgres -d default -Atc "select schema_name from information_schema.schemata where schema_name like 'workspace%'")
Q "select 'Q6' q, p.\"nameFirstName\", c.title, c.\"startedAt\", c.\"endedAt\" from $S.call c join $S.\"callParticipant\" cp on cp.\"callId\"=c.id join $S.person p on p.id=cp.\"personId\" where c.\"startedAt\"::date='2026-12-24' and c.\"deletedAt\" is null"
Q "select 'Q7' q, p.\"nameFirstName\", t.title, t.\"dueAt\", t.status from $S.task t join $S.\"taskTarget\" tt on tt.\"taskId\"=t.id join $S.person p on p.id=tt.\"targetPersonId\" where t.\"dueAt\"::date='2027-01-05' and t.\"deletedAt\" is null"
Q "select 'Q8' q, p.\"nameFirstName\", p.\"nameLastName\", p.\"jobTitle\", p.\"emailsPrimaryEmail\", c.name company from $S.person p join $S.company c on c.id=p.\"companyId\" where p.\"nameFirstName\"='Nadia' and p.\"deletedAt\" is null"
Q "select 'Q9' q, \"nameFirstName\", \"preferredLanguage\" from $S.person where \"preferredLanguage\" <> '' and \"deletedAt\" is null"
Q "select 'Q10' q, name, stage from $S.opportunity where \"deletedAt\" is null"
