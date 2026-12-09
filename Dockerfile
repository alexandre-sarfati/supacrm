# supacrm in one image, for `docker compose up` (docker-compose.yml): the app, `/mcp` and the CLI, on port 3405.
# Each start applies the schema and writes the invented demo workspace again (both change nothing when already done).
FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@10.33.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
EXPOSE 3405
CMD ["sh", "-c", "pnpm cli migrate && pnpm cli workspace demo --from instances/demo && pnpm demo && exec pnpm --filter app start"]
