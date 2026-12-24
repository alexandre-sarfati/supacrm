# supacrm in one image, for `docker compose up` (docker-compose.yml): the app, `/mcp` and the CLI, on port 3405.
# Each start runs `scripts/start.sh`: your own empty workspace when OWNER_KEY is set, else the invented demo.
FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@10.33.0
COPY . .
# The app and what it imports, not the site's or the edge worker's tools (a third of the image a first start downloads).
RUN pnpm install --frozen-lockfile --filter . --filter 'app...' && pnpm build && rm -rf apps/app/.next/cache
ENV NODE_ENV=production
# Given no SECRETS_KEY, the first start makes one and keeps it here (mount a volume on /app/data to keep it).
ENV SECRETS_KEY_FILE=/app/data/secrets_key
EXPOSE 3405
CMD ["sh", "scripts/start.sh"]
