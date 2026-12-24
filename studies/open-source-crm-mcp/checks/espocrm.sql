-- Writes 6 to 10, read back from EspoCRM's own database, not through MCP.
select 'Q6' q, c.first_name, k.status, k.date_start, k.date_end, k.description from `call` k join contact c on c.id=k.parent_id where date(k.date_start)='2026-12-24' and k.deleted=0;
select 'Q7' q, c.first_name, t.name, t.date_end, t.status from task t join contact c on c.id=t.parent_id where date(t.date_end)='2027-01-05' and t.deleted=0;
select 'Q8' q, c.first_name, c.last_name, ac.role, a.name company from contact c join account a on a.id=c.account_id left join account_contact ac on ac.contact_id=c.id and ac.account_id=a.id and ac.deleted=0 where c.first_name='Nadia' and c.deleted=0;
select 'Q9' q, c.first_name, n.post from note n join contact c on c.id=n.parent_id where n.post like 'Preferred%' and n.deleted=0;
select 'Q10' q, name, stage from opportunity where deleted=0;
