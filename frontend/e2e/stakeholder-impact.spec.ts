import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("stakeholder impacts stay tied to named people and decisions", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/intelligent-ui-chat-preview.html?case=stakeholder-impact");
  const map = page.getByRole("region", { name: "Who is affected" });
  await expect(map.getByRole("listitem").filter({ hasText: "Operations team" })).toContainText(
    "Smaller launch scope"
  );
  await expect(map).toContainText(
    "The operations lead said the checklist covers the smaller launch."
  );
  await expect(map.getByRole("listitem").filter({ hasText: "Customer support" })).toContainText(
    "Launch date"
  );
  await expect(map.getByRole("listitem").filter({ hasText: "Partner team" })).toContainText(
    "No impact detail supplied."
  );
  const directory = path.resolve(process.cwd(), "../specs/intelligent-ui-workbench/assets");
  mkdirSync(directory, { recursive: true });
  await map.screenshot({
    path: path.join(directory, "stakeholder-impact-desktop.png"),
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
    path: path.join(directory, "stakeholder-impact-mobile.png"),
    animations: "disabled",
  });
});
