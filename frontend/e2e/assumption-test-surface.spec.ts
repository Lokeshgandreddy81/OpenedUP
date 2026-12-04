import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("assumption criteria use Sara's neutral surface without green or amber cards", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.setViewportSize({ width: 1280, height: 2200 });
  await page.goto("/intelligent-ui-chat-preview.html?case=assumption-test");

  const surface = page.locator('[data-presentation-block="assumption_test"]');
  await expect(surface).toBeVisible();
  await expect(surface).toContainText("Success criteria");
  await expect(surface).toContainText("Contrary evidence");
  await expect(surface.locator("ol")).toHaveCSS("list-style-type", "none");

  const coloredClasses = await surface.evaluate((element) =>
    [...element.querySelectorAll("*")]
      .flatMap((child) => [...child.classList])
      .filter((className) => /(?:emerald|green|amber|yellow)/i.test(className))
  );
  expect(coloredClasses).toEqual([]);

  const captures = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(captures, { recursive: true });
  await page.screenshot({
    path: path.join(captures, "assumption-test-desktop.png"),
    fullPage: true,
    animations: "disabled",
  });
  await surface.screenshot({
    path: path.join(captures, "assumption-test-desktop-crop.png"),
    animations: "disabled",
  });

  await page.setViewportSize({ width: 375, height: 2200 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await surface.screenshot({
    path: path.join(captures, "assumption-test-mobile-crop.png"),
    animations: "disabled",
  });
  await page.screenshot({
    path: path.join(captures, "assumption-test-mobile.png"),
    fullPage: true,
    animations: "disabled",
  });
});
