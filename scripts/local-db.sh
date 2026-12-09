#!/bin/sh
# The two databases on a Postgres 15+ you already run: `book` (the CLI and `pnpm dev`) and `book_test` (the tests). It
# reads psql's own variables, so another port or user is `PGPORT=5433 pnpm db:local`, `PGUSER=postgres pnpm db:local`
# (the user of the Postgres image). It prints the DATABASE_URL to put in `.env`. No Postgres at all:
# `docker compose up -d postgres` makes both by itself.
set -e
port="${PGPORT:-5432}"
for db in book book_test; do
  psql -h localhost -p "$port" -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 || psql -h localhost -p "$port" -d postgres -c "CREATE DATABASE $db"
done
echo "DATABASE_URL=postgres://${PGUSER:+$PGUSER@}localhost:$port/book"
