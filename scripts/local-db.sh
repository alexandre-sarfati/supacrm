#!/bin/sh
# A local Postgres for the laptop: `book` (the CLI and `pnpm dev`) and `book_test` (the tests). Any Postgres 15+ on
# localhost:5432 does; without one: docker run -d --name book-pg -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
set -e
for db in book book_test; do
  psql -h localhost -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 || psql -h localhost -d postgres -c "CREATE DATABASE $db"
done
echo "DATABASE_URL=postgres://localhost:5432/book"
