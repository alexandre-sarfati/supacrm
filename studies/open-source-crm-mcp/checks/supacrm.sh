# Writes 6 to 10, read back from supacrm's own database, not through MCP.
Q() { docker compose -f compose/supacrm.yml exec -T db psql -U postgres -d book -c "$1"; }
Q "select 'Q6' q, r.data->>'name' who, t.channel, t.outcome, t.at, t.note from touch t join record r on r.person=t.person where r.data->>'name'='Theo Lind' and t.at like '2026-12-24%' and t.removed=0"
Q "select r.data->>'name' who, t.outcome, t.at, t.note from touch t join record r on r.person=t.person where r.data->>'name'='Priya Raman' and t.removed=0 order by t.seq"
Q "select 'Q8' q, data from record where data->>'email'='nadia@harbor.example'"
Q "select 'Q9' q, r.data->>'name' who, r.data->>'language' record_language, f.field, f.value from record r left join fact f on f.person=r.person and f.field='language' where r.data->>'company'='Cedar Freight'"
