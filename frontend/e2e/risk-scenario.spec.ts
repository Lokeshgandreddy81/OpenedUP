import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("risk scenario simulator switches conditional impacts at desktop and mobile widths", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=risk-scenario");
  const simulator = page.getByRole("region", { name: "Supplier delivery delay" });
  await expect(simulator.getByRole("heading", { name: "Supplier delivery delay" })).toBeVisible();
  await expect(simulator).toContainText("Reported likelihood: Medium");
  await expect(simulator).toContainText("Budget: 20,000 USD");
  await expect(simulator).toContainText("Finish: 2026-07-14");
  await expect(simulator).toContainText("Outcome: Launch on the planned date.");
  const screenshotDirectory = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshotDirectory, { recursive: true });
  await simulator.screenshot({
    path: path.join(screenshotDirectory, "risk-scenario-desktop.png"),
    animations: "disabled",
  });
  await simulator.getByLabel("Risk scenario").selectOption("expedite");
  await expect(simulator).toContainText("Budget: 23,000 USD");
  await expect(simulator).toContainText("Finish: 2026-06-30");
  await expect(simulator).toContainText("likelihood is not converted to a probability");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await simulator.scrollIntoViewIfNeeded();
  await expect(simulator.getByRole("heading", { name: "Supplier delivery delay" })).toBeVisible();
  await expect(simulator.getByLabel("Risk scenario")).toBeVisible();
  await simulator.screenshot({
    path: path.join(screenshotDirectory, "risk-scenario-mobile.png"),
    animations: "disabled",
  });
});
