import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("decision brief presents the recommendation, options, evidence, and next step", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 1300 });
  await page.goto("/intelligent-ui-chat-preview.html?case=decision-brief");
  const brief = page.getByRole("region", { name: "Decision brief" });
  await expect(brief.getByRole("region", { name: "Recommendation" })).toContainText(
    "smaller launch scope"
  );
  await expect(brief.getByRole("region", { name: "Options" })).toContainText("Full launch");
  await expect(brief.getByRole("region", { name: "Evidence" })).toContainText(
    "Budget review in this chat"
  );
  await expect(brief.getByRole("region", { name: "Open questions" })).toContainText(
    "partner access"
  );
  await expect(brief.getByRole("region", { name: "Next step" })).toContainText(
    "Confirm the partner access date"
  );
  const directory = path.resolve(process.cwd(), "../specs/intelligent-ui-workbench/assets");
  mkdirSync(directory, { recursive: true });
  await page.locator(".absolute.inset-0.overflow-y-auto").evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({
    path: path.join(directory, "decision-brief-desktop.png"),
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
    path: path.join(directory, "decision-brief-mobile.png"),
    fullPage: true,
    animations: "disabled",
  });
});
