import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("dependency explorer shows only declared prerequisite relationships on desktop and mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.goto(
    "/intelligent-ui-chat-preview.html?case=dependency-explorer&conversation=dependency-explorer-e2e"
  );
  const explorer = page.getByRole("region", { name: "Decision and delivery dependencies" });
  await expect(explorer).toContainText("3 dependencies");
  await expect(explorer).toContainText("Approve the design");
  await expect(explorer).toContainText("Milestone depends on Confirm project scope (Decision)");
  await expect(explorer).toContainText("Complete implementation");
  await expect(explorer).toContainText("Task depends on Approve the design (Milestone)");
  await expect(explorer).toContainText(
    "Only dependencies included in the supplied plan are shown."
  );

  const screenshotDirectory = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshotDirectory, { recursive: true });
  await explorer.screenshot({
    path: path.join(screenshotDirectory, "dependency-explorer-desktop.png"),
    animations: "disabled",
  });
  await page.screenshot({
    path: path.join(screenshotDirectory, "dependency-explorer-desktop-full.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await explorer.screenshot({
    path: path.join(screenshotDirectory, "dependency-explorer-mobile.png"),
    animations: "disabled",
  });
  await page.screenshot({
    path: path.join(screenshotDirectory, "dependency-explorer-mobile-full.png"),
    animations: "disabled",
  });
});
