import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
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
