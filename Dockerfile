# supacrm in one image, for `docker compose up` (docker-compose.yml): the app, `/mcp` and the CLI, on port 3405.
# Each start runs `scripts/start.sh`: your own empty workspace when OWNER_KEY is set, else the invented demo.
FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@10.33.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
EXPOSE 3405
CMD ["sh", "scripts/start.sh"]
