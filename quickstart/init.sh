#!/bin/sh
# One-shot setup for the quick-start stack. Every step is safe to repeat.
set -eu

echo "init: waiting for Storage to create its tables"
i=0
until psql -Atqc "select to_regclass('storage.buckets') is not null" | grep -q t; do
  i=$((i + 1))
  [ "$i" -gt 60 ] && { echo "init: storage.buckets never appeared" >&2; exit 1; }
  sleep 1
done

# The same bookkeeping table the Supabase CLI uses, so a database set up here
# and one managed by the CLI agree on what has been applied.
psql -q -v ON_ERROR_STOP=1 <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
SQL

fresh=$(psql -Atqc "select count(*) = 0 from supabase_migrations.schema_migrations")

for file in $(ls /migrations/*.sql | sort); do
  base=$(basename "$file" .sql)
  version=${base%%_*}
  name=${base#*_}
  if psql -Atqc "select 1 from supabase_migrations.schema_migrations where version = '$version'" | grep -q 1; then
    continue
  fi
  echo "init: applying $base"
  # The migration and its bookkeeping row commit together or not at all.
  psql -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction \
    -f "$file" \
    -c "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name')"
done

# PostgREST caches the schema; tell it to look again.
psql -q -c "notify pgrst, 'reload schema'"

echo "init: creating the owner account"
status=$(curl -s -o /tmp/owner.json -w '%{http_code}' \
  -X POST http://auth:9999/admin/users \
  -H "Authorization: Bearer ${SERVICE_ROLE_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${OWNER_EMAIL}\",\"password\":\"${OWNER_PASSWORD}\",\"email_confirm\":true}")
case "$status" in
  200|201) echo "init: created ${OWNER_EMAIL}" ;;
  422) echo "init: ${OWNER_EMAIL} already exists" ;;
  *) echo "init: creating the owner failed with HTTP $status" >&2; cat /tmp/owner.json >&2; exit 1 ;;
esac

# The demo library goes to the oldest account, which is the owner just
# created; the seed would otherwise make a development account of its own.
if [ "$fresh" = "t" ] && [ "${LOAD_DEMO_SEED:-true}" = "true" ]; then
  echo "init: loading the demo library"
  psql -q -v ON_ERROR_STOP=1 --single-transaction -f /seed.sql
fi

echo "init: done"
