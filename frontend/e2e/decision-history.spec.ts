import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("decision guide records and reopens a decision with its reason and assumptions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.goto(
    "/intelligent-ui-chat-preview.html?case=decision-guide&conversation=decision-history-e2e"
  );
  let guide = page.getByRole("region", { name: "Choose a delivery approach" });
  await guide.getByRole("button", { name: "Fixed date" }).click();
  await guide.getByRole("button", { name: "Next" }).click();
  await guide.getByRole("button", { name: "Capacity is constrained" }).click();
  await guide.getByRole("button", { name: "Review trade-offs" }).click();
  await guide.getByRole("button", { name: "Record a decision" }).click();
  await guide
    .getByLabel("Selected decision option")
    .selectOption({ label: "Add short-term support" });
  await guide.getByLabel("Decision maker").fill("Maya Patel");
  await guide
    .getByLabel("Decision reason")
    .fill("The fixed date matters more than minimizing coordination.");
  await guide
    .getByLabel("Decision assumptions")
    .fill("Temporary support is available.\nOnboarding can finish this week.");
  await guide.getByRole("button", { name: "Save decision" }).click();
  await expect(guide.getByRole("region", { name: "Decision log" })).toContainText(
    "Add short-term support"
  );
  await expect(guide.getByRole("region", { name: "Decision log" })).toContainText(
    "Made by: Maya Patel"
  );
  await expect(
    guide.getByText("The fixed date matters more than minimizing coordination.")
  ).toBeVisible();

  await page.reload();
  guide = page.getByRole("region", { name: "Choose a delivery approach" });
  const history = guide.getByRole("region", { name: "Decision log" });
  await expect(history).toContainText("Add short-term support");
  await expect(history).toContainText("Made by: Maya Patel");
  await expect(history.getByRole("button", { name: "Open" })).toBeVisible();
  await history.getByRole("button", { name: "Open" }).click();
  await expect(history).toContainText("The fixed date matters more than minimizing coordination.");
  await expect(history).toContainText("Temporary support is available.");
  await expect(history).toContainText("Onboarding can finish this week.");
  await expect(page.locator('p[role="status"]')).toHaveCount(0);
  const screenshotDirectory = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshotDirectory, { recursive: true });
  await history.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(screenshotDirectory, "decision-history-desktop.png"),
    animations: "disabled",
  });
  await history.screenshot({
    path: path.join(screenshotDirectory, "decision-history-desktop-crop.png"),
    animations: "disabled",
  });

  await page.setViewportSize({ width: 375, height: 812 });
  await history.scrollIntoViewIfNeeded();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.screenshot({
    path: path.join(screenshotDirectory, "decision-history-mobile.png"),
    animations: "disabled",
  });
  await history.screenshot({
    path: path.join(screenshotDirectory, "decision-history-mobile-crop.png"),
    animations: "disabled",
  });
});
