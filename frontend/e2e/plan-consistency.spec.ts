import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("plan consistency shows explicit comparisons and unassessed checks", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=plan-consistency");
  const checks = page.getByRole("region", { name: "Cross-checks" });
  const budget = checks.getByRole("listitem").filter({ hasText: "Budget" });
  await expect(budget).toContainText("Conflict");
  await expect(budget).toContainText("$20,000");
  await expect(budget).toContainText("$23,000");
  await expect(checks.getByRole("listitem").filter({ hasText: "Dependencies" })).toContainText(
    "Not assessed"
  );
  const directory = path.resolve(process.cwd(), "../specs/intelligent-ui-workbench/assets");
  mkdirSync(directory, { recursive: true });
  await checks.screenshot({
    path: path.join(directory, "plan-consistency-desktop.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.locator(".absolute.inset-0.overflow-y-auto").evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({
    path: path.join(directory, "plan-consistency-mobile.png"),
    animations: "disabled",
  });
});
