import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

function runFullTraceFixture(scenario: "valid" | "near-miss" | "always-invalid") {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const result = spawnSync(
    path.join(repoRoot, "node_modules/.bin/tsx"),
    ["backend/src/domains/chat/application/intelligentUiFullTraceFixture.ts", scenario],
    { cwd: repoRoot, encoding: "utf8", timeout: 15_000 }
  );
  if (result.error || result.status !== 0) {
    throw new Error("Full-trace backend fixture did not complete.");
  }
  const lastLine = result.stdout.trim().split("\n").at(-1);
  if (!lastLine) throw new Error("Full-trace backend fixture returned no result.");
  return JSON.parse(lastLine) as {
    scenario: string;
    content: string;
    requestCount: number;
    upstreamModelPath: string;
    jsonMime: boolean;
  };
}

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
    await page.getByRole("button", { name: "Back to comparison workspace" }).click();
    await expect(workspace).toBeVisible();
    await expect(page.getByRole("button", { name: "Switch to text" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  test("workspace blends into Sara's surface with readable text at 375px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const visualStyle = await workspace.evaluate((element) => ({
      backgroundColor: getComputedStyle(element).backgroundColor,
      borderWidth: getComputedStyle(element).borderTopWidth,
      helperColor: getComputedStyle(
        element.querySelector('[data-testid="comparison-workspace-helper"]')!
      ).color,
    }));
    expect(visualStyle.backgroundColor).toBe("rgba(0, 0, 0, 0)");
    expect(visualStyle.borderWidth).toBe("0px");
    expect(visualStyle.helperColor).not.toBe("rgba(0, 0, 0, 0)");
    const switchButtonStyle = await page
      .getByRole("button", { name: "Switch to text" })
      .evaluate((element) => ({
        borderWidth: getComputedStyle(element).borderTopWidth,
        backgroundColor: getComputedStyle(element).backgroundColor,
        color: getComputedStyle(element).color,
      }));
    expect(switchButtonStyle.borderWidth).toBe("0px");
    expect(switchButtonStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(switchButtonStyle.color).not.toBe("rgba(0, 0, 0, 0)");

    for (const badge of [
      page.locator("tbody").getByText("Best match").first(),
      page.locator("tbody").getByText("Unsourced, estimate").first(),
    ]) {
      const badgeStyle = await badge.evaluate((element) => ({
        borderWidth: getComputedStyle(element).borderTopWidth,
        backgroundColor: getComputedStyle(element).backgroundColor,
      }));
      expect(badgeStyle.borderWidth).toBe("0px");
      expect(badgeStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    }
    const sortStyle = await page.getByLabel("Sort options").evaluate((element) => ({
      borderWidth: getComputedStyle(element).borderTopWidth,
      backgroundColor: getComputedStyle(element).backgroundColor,
      borderRadius: getComputedStyle(element).borderTopLeftRadius,
    }));
    expect(sortStyle.borderWidth).toBe("1px");
    expect(sortStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(sortStyle.borderRadius).toBe("8px");

    const weightControls = page.getByTestId("comparison-weight-controls");
    const weightControlStyle = await weightControls.evaluate((element) => ({
      gap: getComputedStyle(element).columnGap,
      borderWidth: getComputedStyle(element.firstElementChild!).borderTopWidth,
    }));
    expect(weightControlStyle.gap).toBe("16px");
    expect(weightControlStyle.borderWidth).toBe("0px");

    for (const actionName of ["Undo", "Redo"]) {
      const actionStyle = await page
        .getByRole("button", { name: actionName })
        .evaluate((element) => ({
          borderWidth: getComputedStyle(element).borderTopWidth,
          iconCount: element.querySelectorAll("svg").length,
        }));
      expect(actionStyle.borderWidth).toBe("0px");
      expect(actionStyle.iconCount).toBe(1);
    }

    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth).toBeLessThanOrEqual(375);
  });

  test("every comparison sort option applies its requested ordering", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => localStorage.setItem("intelligent_ui_v1", "true"));
    await page.goto("/comparison-workspace-preview.html");

    const sortTrigger = page.getByRole("button", { name: "Sort options" });
    const firstOption = () => page.locator("tbody tr").first().locator("th[scope='row']");
    const selectSortOption = async (label: string) => {
      await sortTrigger.click();
      await page.getByRole("listbox", { name: "Sort options" }).getByRole("option", { name: label }).click();
    };

    await selectSortOption("Price: highest first");
    await expect(sortTrigger).toContainText("Price: highest first");
    await expect(firstOption()).toContainText("Beta");
    await selectSortOption("Price: lowest first");
    await expect(sortTrigger).toContainText("Price: lowest first");
    await expect(firstOption()).toContainText("Alpha");
    await selectSortOption("Quality: highest first");
    await expect(sortTrigger).toContainText("Quality: highest first");
    await expect(firstOption()).toContainText("Beta");
    await selectSortOption("Quality: lowest first");
    await expect(sortTrigger).toContainText("Quality: lowest first");
    await expect(firstOption()).toContainText("Alpha");
    await selectSortOption("Best match");
    await expect(sortTrigger).toContainText("Best match");
    await expect(firstOption()).toContainText("Alpha");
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

  test("composite generative UI keeps Sara's editorial style and fits a mobile chat", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/intelligent-ui-chat-preview.html?case=composite");

    const presentation = page.getByRole("article", { name: "How an async request completes" });
    await expect(presentation).toBeVisible();
    await expect(page.getByText("Intro text stays with Sara's visual answer.")).toBeVisible();
    await expect(page.getByText("Closing text remains visible.")).toBeVisible();
    await expect(presentation.locator('[data-presentation-block="text"]')).toBeVisible();
    await expect(presentation.locator('[data-presentation-block="callout"]')).toBeVisible();
    await expect(presentation.locator('[data-presentation-block="steps"]')).toBeVisible();

    const visualMetrics = await presentation.evaluate((element) => {
      const heading = element.querySelector("h2")!;
      const callout = element.querySelector('[data-presentation-block="callout"]')!;
      const steps = element.querySelector('[data-presentation-block="steps"]')!;
      const orderedList = steps.querySelector("ol")!;
      const stepCard = orderedList.querySelector("li")!;
      const articleStyle = getComputedStyle(element);
      const parentStyle = getComputedStyle(element.parentElement!);
      const headingStyle = getComputedStyle(heading);
      const calloutStyle = getComputedStyle(callout);
      const stepCardStyle = getComputedStyle(stepCard);
      return {
        width: element.getBoundingClientRect().width,
        borderWidth: articleStyle.borderTopWidth,
        opacity: articleStyle.opacity,
        parentOpacity: parentStyle.opacity,
        titleFont: headingStyle.fontFamily,
        titleColor: headingStyle.color,
        calloutColor: calloutStyle.color,
        calloutBackground: calloutStyle.backgroundColor,
        stepCardBackground: stepCardStyle.backgroundColor,
        stepHeadingLeft: steps.querySelector("h3")!.getBoundingClientRect().left,
        stepCardLeft: stepCard.getBoundingClientRect().left,
      };
    });
    expect(visualMetrics.width).toBeLessThanOrEqual(375);
    expect(visualMetrics.borderWidth).toBe("0px");
    expect(visualMetrics.titleFont.toLowerCase()).toContain("serif");
    expect(visualMetrics.titleColor).not.toBe("rgb(0, 0, 0)");
    expect(visualMetrics.calloutColor).not.toBe("rgb(0, 0, 0)");
    expect(visualMetrics.calloutBackground).not.toBe("rgba(0, 0, 0, 0)");
    expect(visualMetrics.stepCardBackground).not.toBe("rgb(255, 255, 255)");
    expect(Math.abs(visualMetrics.stepCardLeft - visualMetrics.stepHeadingLeft)).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.setViewportSize({ width: 375, height: 1024 });
    await presentation.scrollIntoViewIfNeeded();
    await presentation.screenshot({ path: "test-results/intelligent-ui-composite-card.png" });
    await page.screenshot({ path: "test-results/intelligent-ui-composite-mobile.png" });
  });

  test("task plans use accessible Sara controls and reopen without stale completion state", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/intelligent-ui-chat-preview.html?case=plan");

    const plan = page.locator('[data-presentation-block="plan"]');
    const firstStep = page.getByRole("checkbox", { name: "Complete: Define the goal" });
    const secondStep = page.getByRole("checkbox", { name: "Complete: Review the work" });
    const progress = plan.getByRole("status");
    await expect(firstStep).toBeVisible();
    await expect(firstStep).toHaveAttribute("type", "checkbox");
    await expect(progress).toBeVisible();
    await page.screenshot({ path: "test-results/intelligent-ui-task-plan-mobile.png", fullPage: true });

    await firstStep.focus();
    await page.keyboard.press("Space");
    await expect(firstStep).toBeChecked();
    await expect(progress).toContainText("1 of 2 complete");

    await secondStep.click();
    await expect(secondStep).toBeChecked();
    await expect(progress).toContainText("2 of 2 complete");

    await firstStep.click();
    await expect(firstStep).not.toBeChecked();
    await expect(progress).toContainText("1 of 2 complete");

    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Complete: Define the goal" })).not.toBeChecked();
    await expect(page.locator('[data-presentation-block="plan"]').getByRole("status")).toContainText("0 of 2 complete");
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

  test("full provider-to-reopen trace supports workspace, near-miss, and plain fallback", async ({ page }) => {
    const valid = runFullTraceFixture("valid");
    expect(valid.requestCount).toBe(1);
    expect(valid.upstreamModelPath).toContain("/models/gemini-3.8-flash:generateContent");
    expect(valid.jsonMime).toBe(true);
    expect(valid.content).toContain("sara-ui:table");

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/intelligent-ui-chat-preview.html?case=trace");
    await page.evaluate((content) => {
      localStorage.setItem("intelligent_ui_v1", "true");
      localStorage.setItem("intelligent_ui_full_trace_content", content);
    }, valid.content);
    await page.reload();

    const workspace = page.getByTestId("comparison-workspace");
    await expect(workspace).toBeVisible();
    const alphaRow = page.getByRole("row", { name: /Alpha/ });
    const betaRow = page.getByRole("row", { name: /Beta/ });
    await expect(alphaRow).toContainText("Best match");
    const priceWeight = page.getByRole("slider", { name: "Price weight" });
    await priceWeight.focus();
    await priceWeight.press("Home");
    await expect(priceWeight).toHaveValue("0");
    await expect(betaRow).toContainText("Best match");
    await expect(alphaRow).not.toContainText("Best match");
    await page.getByRole("button", { name: "Switch to text" }).click();
    await expect(page.getByRole("group", { name: "View mode" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Course choice" })).toBeVisible();

    const nearMiss = runFullTraceFixture("near-miss");
    expect(nearMiss.content).toContain("TCP and UDP developed");
    expect(nearMiss.content).not.toContain("sara-ui:table");
    await page.evaluate((content) => {
      localStorage.setItem("intelligent_ui_full_trace_content", content);
    }, nearMiss.content);
    await page.reload();
    await expect(page.getByTestId("comparison-workspace")).toHaveCount(0);
    await expect(page.getByText("TCP and UDP developed for different networking needs over time.")).toBeVisible();

    const alwaysInvalid = runFullTraceFixture("always-invalid");
    expect(alwaysInvalid.content).toContain("Always invalid fallback");
    expect(alwaysInvalid.content).not.toContain("sara-ui:table");
    await page.evaluate((content) => {
      localStorage.setItem("intelligent_ui_full_trace_content", content);
    }, alwaysInvalid.content);
    await page.reload();
    await expect(page.getByTestId("comparison-workspace")).toHaveCount(0);
    await expect(page.getByRole("cell", { name: "Always invalid fallback" })).toBeVisible();
  });
});
