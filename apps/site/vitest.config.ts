import { defineConfig } from "vitest/config";
export default defineConfig({ resolve: { alias: { "@": __dirname } }, test: { include: ["**/__tests__/**/*.test.ts"], exclude: ["node_modules", ".next"] } });
