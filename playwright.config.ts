import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The dev server for the functional tests; a second one with a placeholder
  // Google client ID, without which Drive sync is switched off; and the production build, served by
  // `vite preview`, for the Content-Security-Policy tests (the policy is only
  // injected into production HTML). `npm run test:e2e` builds first.
  webServer: [
    {
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
    {
      // Vite allows one dev server per project unless told otherwise.
      command: "npm run dev -- --port 5174 --strictPort --bypass-lock",
      url: "http://localhost:5174",
      env: { VITE_GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run preview -- --port 4173 --strictPort",
      url: "http://localhost:4173",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
