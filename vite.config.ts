import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

/**
 * The Worker allows one inline script, by its hash (worker/headers.ts). In
 * development Vite adds one of its own, for React's fast refresh, and the
 * policy would block it and leave the page blank. So `npm run dev`, and only
 * that, allows inline scripts; the rest of the policy still applies.
 */
function devScripts(): Plugin {
  const relax = (value: unknown) =>
    typeof value === "string" ? value.replace(/(script-src 'self') 'sha256-[^']+'/, "$1 'unsafe-inline'") : value;
  return {
    name: "unbundle:dev-scripts",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        const setHeader = res.setHeader.bind(res);
        res.setHeader = (name, value) =>
          setHeader(name, name.toLowerCase() === "content-security-policy" ? (relax(value) as string) : value);
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    devScripts(),
    react(),
    // Workers AI only runs on Cloudflare. Locally (tests, CI, contributors without an
    // account) the AI binding is left out and the refresh job reads HTML pages only.
    cloudflare({ remoteBindings: process.env.UNBUNDLE_REMOTE === "1" }),
  ],
  build: {
    target: "es2022",
    cssCodeSplit: false,
  },
});
