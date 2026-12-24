<?php // Writes 6 to 10, read back from Monica's own database, not through MCP.
$d = new PDO("sqlite:/var/www/html/storage/database.sqlite");
$q = function ($title, $sql) use ($d) { echo "== $title\n"; foreach ($d->query($sql, PDO::FETCH_ASSOC) as $r) echo json_encode($r), "\n"; };
$name = "(select given_name from contact_name_representations n where n.contact_id = c.id limit 1)";
$q("contacts", "select count(*) total, sum(case when $name='Nadia' then 1 else 0 end) nadia from contacts c");
$q("Q6 life events of 24 Dec", "select e.happened_on, e.title, e.narrative, e.duration_in_minutes, $name who from life_events e join life_event_participants p on p.life_event_id=e.id join contacts c on c.id=p.participant_id where e.happened_on like '2026-12-24%'");
$q("Q7 reminders of 5 Jan", "select name, starts_on, is_active from reminders where starts_on like '2027-01-05%'");
$q("Q8 to Q10 field values", "select $name who, f.key, v.value_string, v.value_text from field_values v join fields f on f.id=v.field_id join contacts c on c.id=v.valuable_id where f.key='preferred_language' or (f.key='note' and v.value_text like 'Deal%') or $name='Nadia'");
