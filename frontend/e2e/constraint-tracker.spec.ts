import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("constraint tracker compares explicit budget and deadline values and preserves unknowns", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=constraint-tracker");
  const tracker = page.getByRole("region", { name: "Plan limits" });
  await expect(tracker.getByRole("listitem", { name: "Launch budget" })).toContainText(
    "Over stated budget limit"
  );
  await expect(tracker.getByRole("listitem", { name: "Launch deadline" })).toContainText(
    "After stated deadline"
  );
  await expect(tracker.getByRole("listitem", { name: "Support coverage" })).toContainText(
    "Unknown"
  );
  const screenshotDirectory = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshotDirectory, { recursive: true });
  await tracker.screenshot({
    path: path.join(screenshotDirectory, "constraint-tracker-desktop.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await tracker.scrollIntoViewIfNeeded();
  await tracker.screenshot({
    path: path.join(screenshotDirectory, "constraint-tracker-mobile.png"),
    animations: "disabled",
  });
});
