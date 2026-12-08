import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Runs tests/workers inside workerd with the bindings from wrangler.jsonc:
// real KV, the real Metrics Durable Object and the real scheduled handler.
// Workers AI is remote-only, so it stays off here; tests stub it on env.
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" }, remoteBindings: false })],
  test: { include: ["tests/workers/**/*.test.ts"] },
});
