import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("project health overview counts risks and sorts reported dimensions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.goto("/intelligent-ui-chat-preview.html?case=project-health");

  const health = page.locator('[data-presentation-block="project-health"]');
  const risks = health
    .getByRole("region", { name: "Assessed potential risks" })
    .locator(":scope > ul > li");
  const sorter = health.getByRole("combobox", { name: "Sort risks by" });
  const titles = async () =>
    risks.evaluateAll((nodes) =>
      nodes.map((node) => node.querySelector("p")?.textContent?.trim() ?? "")
    );
  const scrollToTop = async () => {
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      let current: HTMLElement | null = document.querySelector(
        '[data-presentation-block="project-health"]'
      );
      while (current) {
        current.scrollTop = 0;
        current = current.parentElement;
      }
    });
  };

  await expect(health.getByRole("region", { name: "Health overview" })).toContainText(
    /3\s*Milestones/
  );
  await expect(health.getByRole("region", { name: "Health overview" })).toContainText(
    /1\s*Blockers/
  );
  await expect(health.getByRole("region", { name: "Health overview" })).toContainText(/4\s*Risks/);
  await expect(risks.nth(3)).toContainText("Not reported");
  expect(await titles()).toEqual([
    "Integration handoff may slip",
    "Partner access setup could take longer",
    "Review feedback may need another pass",
    "Late scope change",
  ]);

  await sorter.selectOption("likelihood");
  expect(await titles()).toEqual([
    "Partner access setup could take longer",
    "Integration handoff may slip",
    "Review feedback may need another pass",
    "Late scope change",
  ]);
  await sorter.selectOption("impact");
  expect(await titles()).toEqual([
    "Integration handoff may slip",
    "Partner access setup could take longer",
    "Review feedback may need another pass",
    "Late scope change",
  ]);
  await sorter.selectOption("urgency");
  expect(await titles()).toEqual([
    "Integration handoff may slip",
    "Partner access setup could take longer",
    "Review feedback may need another pass",
    "Late scope change",
  ]);

  await sorter.selectOption("source");
  const captures = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(captures, { recursive: true });
  await health.screenshot({
    path: path.join(captures, "project-health-desktop-crop.png"),
    animations: "disabled",
  });
  await scrollToTop();
  await page.screenshot({
    path: path.join(captures, "project-health-desktop.png"),
    fullPage: true,
    animations: "disabled",
  });

  await page.setViewportSize({ width: 375, height: 2000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await health.screenshot({
    path: path.join(captures, "project-health-mobile-crop.png"),
    animations: "disabled",
  });
  await scrollToTop();
  await page.screenshot({
    path: path.join(captures, "project-health-mobile.png"),
    fullPage: true,
    animations: "disabled",
  });
});
