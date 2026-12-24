#!/bin/sh
# What the image runs. With OWNER_KEY: an empty workspace of your own, opened by that key. Without: the invented demo.
# Every start applies the schema; the rest changes nothing when it is already there.
set -e
# The key that signs sessions and seals the sources' tokens: yours, else one made at the first start and kept in the
# volume (never a key printed in this repository).
SECRETS_KEY="$(pnpm -s cli secrets-key)"
export SECRETS_KEY
pnpm -s cli migrate
if [ -n "$OWNER_KEY" ]; then
  pnpm -s cli own
else
  pnpm -s cli workspace demo --from instances/demo
  pnpm -s demo
fi
# The clock hosted copies get from their platform: the sources are read every 15 minutes. SYNC_MINUTES=0 turns it off.
export CRON_SECRET="${CRON_SECRET:-$(node -e 'process.stdout.write(crypto.randomUUID())')}"
if [ "${SYNC_MINUTES:-15}" -gt 0 ]; then
  while sleep $((${SYNC_MINUTES:-15} * 60)); do
    node -e 'fetch("http://127.0.0.1:3405/jobs/sync",{headers:{authorization:`Bearer ${process.env.CRON_SECRET}`}}).then(r=>r.ok||console.error("sync answered",r.status),e=>console.error("sync:",e.message))'
  done &
fi
exec pnpm --filter app start
