import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("what changed shows explicit before and after values", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=what-changed");
  const feed = page.getByRole("region", { name: "Recent intelligence" });
  const change = feed.getByRole("listitem").filter({ hasText: "Launch budget" });
  await expect(feed.getByText("Plan changed")).toBeVisible();
  await expect(change).toContainText("Before: $24,000");
  await expect(change).toContainText("After: $27,500");
  await expect(change).toContainText(
    "Why: The confirmed supplier quote was higher than the estimate."
  );
  const directory = path.resolve(process.cwd(), "../specs/intelligent-ui-workbench/assets");
  mkdirSync(directory, { recursive: true });
  await feed.screenshot({
    path: path.join(directory, "what-changed-desktop.png"),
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
    path: path.join(directory, "what-changed-mobile.png"),
    animations: "disabled",
  });
});
