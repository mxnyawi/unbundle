import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:5173", trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npx vite build && npx vite preview --port 5173 --strictPort",
    // Production build: the Worker rewrites the real index.html for share links.
    url: "http://localhost:5173/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
