# 4 open-source CRMs over MCP, 24 December 2026

`QUESTIONS.md` and `data.json` were fixed before any CRM ran (`FIXED.sha256`). One CRM at a time, in Docker, from this folder:

1. `docker compose -f compose/<file>.yml up -d` (files: monica, espo, twenty, supacrm). EspoCRM also needs its MCP extension 0.5.0, see `load/espo.py`. supacrm asks for two keys of your own first: `export SECRETS_KEY=$(openssl rand -base64 32) OWNER_KEY=bk_$(openssl rand -hex 20)`.
2. `python3 load/<file>.py` loads the data.
3. Put the MCP address and headers in `/tmp/five-crms-endpoints.json`: `{"<crm>": {"url": "...", "headers": {}}}` (CRM names: monica, espocrm, twenty, supacrm; EspoCRM also `"protocol": "2026-07-28"`).
4. `python3 mcp.py <crm> replay` makes the recorded calls again, and the files in `checks/` read the writes back.
5. `python3 tally.py` (needs `tiktoken`) rebuilds `results.json` from the recorded calls.
6. `docker compose -f compose/<file>.yml down -v`

Replay from an empty database was tried for EspoCRM and Twenty only. All keys in these files are throwaway local ones.

The second supacrm run, on the repaired version built from this repository: `docker compose -f compose/supacrm.yml -f compose/supacrm-repaired.yml up -d --build`, `python3 load/supacrm.py`, `python3 rerun.py`, then the check. Its records are `records/supacrm-repaired.*`; the first run's are untouched.
