import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

test("calculator scenarios save, compare, restore, delete, and survive reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
  await page.goto(
    "/intelligent-ui-chat-preview.html?case=project-planning&conversation=scenario-e2e"
  );

  const calculator = page.locator("[data-ripple-calculator]");
  const effort = calculator.getByRole("spinbutton", { name: /Estimated effort/ });
  const capacity = calculator.getByRole("spinbutton", { name: /Team capacity/ });
  const result = calculator.locator(":scope > div[aria-live=polite] output");
  const saved = calculator.getByRole("region", { name: "Saved calculator scenarios" });
  const scenarioRows = saved.locator(":scope > ul > li");

  await expect(result).toHaveText("4");
  await effort.fill("60");
  await calculator.getByRole("button", { name: "Save scenario" }).click();
  const nameInput = calculator.getByLabel("Scenario name");
  await expect(nameInput).toHaveValue("Scenario 1");
  await nameInput.fill("");
  await expect(nameInput).toHaveAttribute("aria-invalid", "true");
  await expect(calculator.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await nameInput.fill("Scenario 1");
  await calculator.getByRole("button", { name: "Save", exact: true }).click();

  const firstScenario = scenarioRows.nth(0);
  await firstScenario.getByRole("button", { name: "Duplicate scenario Scenario 1" }).click();
  const duplicateInput = calculator.locator("form").getByRole("textbox");
  await expect(duplicateInput).toHaveValue("Scenario 1 copy");
  await calculator.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(scenarioRows).toHaveCount(2);
  await expect(scenarioRows.nth(1)).toContainText("Scenario 1 copy");
  await expect(scenarioRows.nth(1)).toContainText("6");

  await scenarioRows
    .nth(1)
    .getByRole("button", { name: "Rename scenario Scenario 1 copy" })
    .click();
  const renameInput = calculator.locator("form").getByRole("textbox");
  await expect(renameInput).toHaveValue("Scenario 1 copy");
  await renameInput.fill("scenario 1");
  await expect(renameInput).toHaveAttribute("aria-invalid", "true");
  await expect(calculator.getByRole("button", { name: "Rename", exact: true })).toBeDisabled();
  await renameInput.fill("Expanded option");
  await calculator.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(scenarioRows.nth(1)).toContainText("Expanded option");

  const screenshots = path.join(process.cwd(), "specs/intelligent-ui-workbench/assets");
  mkdirSync(screenshots, { recursive: true });
  await saved.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(screenshots, "saved-scenarios-desktop.png"),
    animations: "disabled",
  });
  await saved.screenshot({
    path: path.join(screenshots, "saved-scenarios-desktop-crop.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 375, height: 844 });
  await saved.scrollIntoViewIfNeeded();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.screenshot({
    path: path.join(screenshots, "saved-scenarios-mobile.png"),
    animations: "disabled",
  });
  await saved.screenshot({
    path: path.join(screenshots, "saved-scenarios-mobile-crop.png"),
    animations: "disabled",
  });
  await page.setViewportSize({ width: 1280, height: 900 });

  await capacity.fill("20");
  await calculator.getByRole("button", { name: "Save scenario" }).click();
  await nameInput.fill("scenario 1");
  await expect(nameInput).toHaveAttribute("aria-invalid", "true");
  await calculator.getByLabel("Scenario name").fill("Lower duration");
  await calculator.getByRole("button", { name: "Save", exact: true }).click();

  for (const name of ["Scenario 2", "Scenario 3"]) {
    await calculator.getByRole("button", { name: "Save scenario" }).click();
    await expect(calculator.getByLabel("Scenario name")).toHaveValue(name);
    await calculator.getByRole("button", { name: "Save", exact: true }).click();
  }

  await expect(saved).toContainText("Scenario 1");
  await expect(saved).toContainText("Lower duration");
  await expect(saved).toContainText("Expanded option");
  await expect(scenarioRows.nth(0)).toContainText("6");
  await expect(scenarioRows.nth(1)).toContainText("6");
  await expect(scenarioRows.nth(2)).toContainText("3");
  await expect(scenarioRows).toHaveCount(5);
  await expect(calculator.getByRole("button", { name: "Save scenario" })).toBeDisabled();
  await expect(
    scenarioRows.nth(0).getByRole("button", { name: "Duplicate scenario Scenario 1" })
  ).toBeDisabled();
  await expect(saved).toContainText("Delete a saved scenario to make room for another.");

  await effort.fill("100");
  await expect(result).toHaveText("5");
  await scenarioRows.nth(0).getByRole("button", { name: "Restore" }).click();
  await expect(effort).toHaveValue("60");
  await expect(capacity).toHaveValue("10");
  await expect(result).toHaveText("6");

  await saved.getByRole("button", { name: "Delete scenario Lower duration" }).click();
  await saved.getByRole("button", { name: "Delete scenario Scenario 2" }).click();
  await saved.getByRole("button", { name: "Delete scenario Scenario 3" }).click();
  await saved.getByRole("button", { name: "Delete scenario Expanded option" }).click();
  await expect(scenarioRows).toHaveCount(1);
  await page.reload();
  await expect(
    calculator.getByRole("region", { name: "Saved calculator scenarios" })
  ).toContainText("Scenario 1");
  await expect(calculator.locator(":scope > div[aria-live=polite] output")).toHaveText("6");
});
