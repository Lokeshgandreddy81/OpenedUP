import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "../",
  testMatch: [
    "frontend/e2e/comparison-workspace.spec.ts",
    "frontend/e2e/comparison-controls-a11y.spec.ts",
    "frontend/e2e/chart-readability.spec.ts",
    "frontend/e2e/agent-swarm-tools.spec.ts",
    "frontend/e2e/risk-scenario.spec.ts",
    "frontend/e2e/recommendation-tradeoffs.spec.ts",
    "frontend/e2e/constraint-tracker.spec.ts",
    "frontend/e2e/what-changed.spec.ts",
    "frontend/e2e/stakeholder-impact.spec.ts",
    "frontend/e2e/plan-consistency.spec.ts",
    "frontend/e2e/decision-brief.spec.ts",
  ],
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "VITE_E2E_MOCK_AUTH=true npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
