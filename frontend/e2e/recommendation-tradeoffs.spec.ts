import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("decision guide compares stated benefits, costs, and downsides", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=decision-guide");
  const guide = page.getByRole("region", { name: "Choose a delivery approach" });
  await guide.getByRole("button", { name: "Fixed date" }).click();
  await guide.getByRole("button", { name: "Next" }).click();
  await guide.getByRole("button", { name: "Capacity is constrained" }).click();
  await guide.getByRole("button", { name: "Review trade-offs" }).click();
  await expect(guide.getByRole("region", { name: "Benefits" }).first()).toContainText(
    "Preserves focused ownership."
  );
  await expect(guide.getByRole("region", { name: "Costs" }).first()).toContainText(
    "existing staff time"
  );
  await expect(guide.getByRole("region", { name: "Downsides" }).first()).toContainText(
    "Less room to absorb delays."
  );
  const screenshotDirectory = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshotDirectory, { recursive: true });
  await guide.screenshot({
    path: path.join(screenshotDirectory, "recommendation-tradeoffs-desktop.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.getByTestId("chat-message-scroll-container").evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.screenshot({
    path: path.join(screenshotDirectory, "recommendation-tradeoffs-mobile.png"),
    animations: "disabled",
  });
});
