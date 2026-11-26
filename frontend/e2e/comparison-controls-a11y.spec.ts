import { expect, test } from "@playwright/test";

test.describe("comparison controls browser accessibility", () => {
  test("keyboard sorting, visible focus, focus restoration, and live announcements work at 375px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const liveRegion = workspace.locator('[role="status"][aria-live="polite"]');

    const surfaceMetrics = await workspace.evaluate((element) => {
      const heading = element.querySelector("h3")!;
      return {
        backgroundColor: getComputedStyle(element).backgroundColor,
        borderWidth: getComputedStyle(element).borderTopWidth,
        headingFont: getComputedStyle(heading).fontFamily,
      };
    });
    expect(surfaceMetrics.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(surfaceMetrics.borderWidth).toBe("0px");
    expect(surfaceMetrics.headingFont.toLowerCase()).toContain("serif");

    const sortTrigger = page.getByRole("button", { name: "Sort options" });
    await page.keyboard.press("Tab");
    while (!(await sortTrigger.evaluate((el) => el === document.activeElement))) {
      await page.keyboard.press("Tab");
    }
    const triggerRing = await sortTrigger.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(triggerRing).not.toBe("none");

    // Open with ArrowDown, navigate with End / Home / ArrowUp, and cancel with Escape
    await page.keyboard.press("ArrowDown");
    const listbox = page.getByRole("listbox", { name: "Sort options" });
    await expect(listbox).toBeVisible();
    await expect(listbox.getByRole("option", { name: "Best match" })).toBeFocused();

    await page.keyboard.press("End");
    await expect(listbox.getByRole("option", { name: "Quality: lowest first" })).toBeFocused();
    await page.keyboard.press("Home");
    await expect(listbox.getByRole("option", { name: "Best match" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(listbox.getByRole("option", { name: "Quality: lowest first" })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(listbox).toHaveCount(0);
    await expect(sortTrigger).toBeFocused();

    // Select a sort option with ArrowDown + Enter and verify live announcement + focus restoration
    await page.keyboard.press("ArrowDown");
    await expect(listbox).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(listbox.getByRole("option", { name: "Price: highest first" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(listbox).toHaveCount(0);
    await expect(sortTrigger).toBeFocused();
    await expect(sortTrigger).toContainText("Price: highest first");
    await expect(liveRegion).toHaveText("Sorted by Price: highest first.");
    await expect(page.locator("tbody tr").first().locator("th[scope='row']")).toContainText(
      "Beta"
    );

    // Tab closes the open sort listbox
    await page.keyboard.press("ArrowDown");
    await expect(listbox).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(listbox).toHaveCount(0);

    // Weight slider keyboard change updates live announcement
    const priceWeight = page.getByRole("slider", { name: "Price weight" });
    await priceWeight.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(liveRegion).toHaveText(/Price weight set to 4\.5 out of 10\./);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375
    );
  });

  test("add/remove option and criterion restore focus, update live announcements, and fit 375px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const liveRegion = workspace.locator('[role="status"][aria-live="polite"]');

    // Add option: open -> focus input -> Escape restores focus to trigger
    const addOptionButton = page.getByRole("button", { name: "Add option" });
    await addOptionButton.click();
    const optionNameInput = page.getByLabel("Option name");
    await expect(optionNameInput).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(optionNameInput).toHaveCount(0);
    await expect(addOptionButton).toBeFocused();

    // Add option -> save -> live announcement -> focus restoration -> remove option
    await addOptionButton.click();
    await optionNameInput.fill("Gamma");
    await page.getByRole("button", { name: "Save option" }).click();
    await expect(page.getByRole("row", { name: /Gamma/ })).toBeVisible();
    await expect(liveRegion).toHaveText("Added option Gamma.");
    await expect(addOptionButton).toBeFocused();

    await page.getByRole("button", { name: "Remove Gamma option" }).click();
    await expect(page.getByRole("row", { name: /Gamma/ })).toHaveCount(0);
    await expect(liveRegion).toHaveText("Removed option Gamma.");

    // Add criterion: open -> focus input -> Escape restores focus to trigger
    const addCriterionButton = page.getByRole("button", { name: "Add criterion" });
    await addCriterionButton.click();
    const criterionNameInput = page.getByLabel("Criterion name");
    await expect(criterionNameInput).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(criterionNameInput).toHaveCount(0);
    await expect(addCriterionButton).toBeFocused();

    // Add criterion with unit -> save -> live announcement -> focus restoration -> remove criterion
    await addCriterionButton.click();
    await criterionNameInput.fill("Battery");
    await page.getByLabel("Unit (optional)").fill("hrs");
    await page.getByRole("button", { name: "Save criterion" }).click();
    await expect(page.getByRole("slider", { name: "Battery weight" })).toBeVisible();
    const batteryHeader = page.getByRole("columnheader", { name: /Battery\s*\(hrs\)/ });
    await expect(batteryHeader).toHaveCount(1);
    const comparisonRegion = workspace.getByRole("region", { name: "Options by criteria" });
    await comparisonRegion.evaluate((element) => {
      element.scrollLeft = element.scrollWidth;
    });
    await expect(batteryHeader).toBeVisible();
    await expect(liveRegion).toHaveText("Added criterion Battery.");
    await expect(addCriterionButton).toBeFocused();

    await page.getByRole("button", { name: "Remove Battery criterion" }).click();
    await expect(page.getByRole("slider", { name: "Battery weight" })).toHaveCount(0);
    await expect(liveRegion).toHaveText("Removed criterion Battery.");

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375
    );
  });

  test("inline cell score override updates provenance and ranking, supports undo, and snapshot controls fit 375px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const liveRegion = workspace.locator('[role="status"][aria-live="polite"]');

    // Edit Alpha's Quality score (currently 4) to 9.5
    const scoreTrigger = page.getByRole("button", {
      name: "Edit Alpha Quality score, currently 4 out of 10",
    });
    await scoreTrigger.click();
    const scoreInput = page.getByLabel("Alpha Quality score (0 to 10)");
    await expect(scoreInput).toBeFocused();
    await scoreInput.fill("9.5");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(liveRegion).toHaveText("Alpha Quality score set to 9.5 out of 10.");
    await expect(
      page.getByRole("button", { name: "Edit Alpha Quality score, currently 9.5 out of 10" })
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /Alpha/ })).toContainText("Edited by you");

    // Undo restores the original score and removes "Edited by you"
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(
      page.getByRole("button", { name: "Edit Alpha Quality score, currently 4 out of 10" })
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /Alpha/ })).not.toContainText("Edited by you");

    // Snapshot export controls are present and layout fits 375px
    await expect(page.getByRole("button", { name: "Copy summary" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save snapshot" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375
    );
  });
});
