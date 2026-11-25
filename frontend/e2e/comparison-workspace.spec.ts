import { expect, test } from "@playwright/test";

test.describe("comparison workspace integration", () => {
  test("flag on ranks after dragging a weight and undo restores the winner", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const alphaRow = page.getByRole("row", { name: /Alpha/ });
    const betaRow = page.getByRole("row", { name: /Beta/ });
    await expect(alphaRow).toContainText("Best match");

    const priceWeight = page.getByRole("slider", { name: "Price weight" });
    const bounds = await priceWeight.boundingBox();
    expect(bounds).not.toBeNull();
    if (!bounds) throw new Error("Price weight slider is missing its bounds.");
    await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.01, bounds.y + bounds.height / 2, {
      steps: 12,
    });
    await page.mouse.up();

    await expect(priceWeight).toHaveValue("0");
    await expect(betaRow).toContainText("Best match");
    await expect(alphaRow).not.toContainText("Best match");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(alphaRow).toContainText("Best match");
    await expect(betaRow).not.toContainText("Best match");

    await page.getByRole("button", { name: "Switch to text" }).click();
    await expect(page.getByRole("group", { name: "View mode" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Price" })).toBeVisible();
  });

  test("workspace has dark surfaces and no page overflow at 375px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const backgroundColor = await workspace.evaluate(
      (element) => getComputedStyle(element).backgroundColor
    );
    expect(backgroundColor).not.toBe("rgb(255, 255, 255)");

    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth).toBeLessThanOrEqual(375);
  });

  test("flag off keeps the old comparison table", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "false"));
    await page.goto("/comparison-workspace-preview.html");

    await expect(page.getByTestId("comparison-workspace")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "View mode" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Alpha" })).toBeVisible();
  });

  test("rolling the flag off reopens the saved comparison as the legacy table", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/intelligent-ui-chat-preview.html?case=workspace");
    await page.evaluate(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.reload();
    await expect(page.getByTestId("comparison-workspace")).toBeVisible();

    await page.evaluate(() => localStorage.setItem("intelligent_ui_v1", "false"));
    await page.reload();
    await expect(page.getByTestId("comparison-workspace")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "View mode" })).toBeVisible();
    await expect(page.getByText("A useful comparison follows.")).toBeVisible();
  });

  test("near-miss wording stays in the readable text response", async ({ page }) => {
    await page.goto("/intelligent-ui-chat-preview.html?case=near-miss");
    await expect(page.getByText("Explain whether to use TCP or UDP historically.")).toBeVisible();
    await expect(page.getByTestId("comparison-workspace")).toHaveCount(0);
  });

  test("invalid visual shows an error and keeps surrounding answer text", async ({ page }) => {
    await page.goto("/intelligent-ui-chat-preview.html?case=invalid");
    await expect(page.getByRole("alert", { name: "Visualization error" })).toBeVisible();
    await expect(page.getByText("The answer text remains visible.")).toBeVisible();
    await expect(page.getByText("This conclusion needs more data.")).toBeVisible();
  });

  test("Retry uses the mocked chat endpoint and renders its response", async ({ page }) => {
    await page.route("**/api/chat/stream", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ content: "Retry completed with a readable answer." }),
      });
    });
    await page.goto("/intelligent-ui-chat-preview.html?case=invalid");
    await page.getByRole("button", { name: "Retry response" }).click();
    await expect(page.getByText("Retry completed with a readable answer.")).toBeVisible();
    await expect(page.getByRole("alert", { name: "Visualization error" })).toHaveCount(0);
  });

  test("workspace switches back to the readable table", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/intelligent-ui-chat-preview.html?case=workspace");
    await expect(page.getByTestId("comparison-workspace")).toBeVisible();
    await page.getByRole("button", { name: "Switch to text" }).click();
    await expect(page.getByRole("group", { name: "View mode" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Course choice" })).toBeVisible();
  });
});
