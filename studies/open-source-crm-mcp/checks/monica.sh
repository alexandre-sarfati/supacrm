# Writes 6 to 10 read back from Monica's database (sqlite), not through MCP.
docker compose -f compose/monica.yml exec -T app php -r '
$d = new PDO("sqlite:".(getenv("DB_DATABASE") ?: "/var/www/html/database/database.sqlite"));
foreach ($d->query("select name from sqlite_master where type=\"table\" and (name like \"%life_event%\" or name like \"%reminder%\" or name like \"%field_value%\" or name=\"contacts\")") as $r) echo $r[0], " ";'
