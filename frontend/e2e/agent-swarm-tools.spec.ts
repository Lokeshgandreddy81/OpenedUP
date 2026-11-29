import { expect, test } from "@playwright/test";

test("swarm cards show live tool status, compact settled summaries, and legacy archives", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.evaluate(async () => {
    const container = document.createElement("div");
    container.id = "swarm-card-fixture";
    document.getElementById("root")?.setAttribute("hidden", "");
    document.body.append(container);
    const fixture = await import("/e2e/agentSwarmCardsFixture.tsx");
    fixture.mountAgentSwarmCardsFixture(container);
  });

  const live = page.getByRole("region", { name: "Live tool activity" });
  await expect(live.getByRole("status")).toHaveText("Searching workspace");

  const settled = page.getByRole("region", { name: "Settled tool summary" });
  await expect(settled.getByTestId("chat-agent-tool-summary")).toHaveText("3 checks · 2 grounded");

  const legacy = page.getByRole("region", { name: "Legacy tool-less archive" });
  await expect(legacy.getByTestId("chat-agent-tool-summary")).toHaveCount(0);
  await expect(legacy.getByText("Project analyst")).toBeVisible();

  await page.screenshot({ path: "/tmp/agent-swarm-tools.png", fullPage: true });
});

test("subagent lifecycle transitions from delegation through individual termination", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(async () => {
    const container = document.createElement("div");
    container.id = "swarm-lifecycle-fixture";
    document.getElementById("root")?.setAttribute("hidden", "");
    document.body.append(container);
    const fixture = await import("/e2e/agentSwarmLifecycleFixture.tsx");
    fixture.mountAgentSwarmLifecycleFixture(container);
  });

  await expect(page.getByTestId("chat-agent-delegating")).toContainText("Delegating subagents…");
  await expect(page.getByTestId("subagent-lifecycle-dock")).toHaveCount(0);
  await page.getByTestId("start-agents").click();
  const dock = page.getByTestId("subagent-lifecycle-dock");
  await expect(dock).toHaveText("2 subagents");
  await page.getByTestId("chat-agent-row").first().waitFor();
  await expect
    .poll(() =>
      page
        .locator(".subagent-matrix > span")
        .first()
        .evaluate((node) => getComputedStyle(node).animationName)
    )
    .toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await dock.click();
  const popover = page.getByTestId("subagent-lifecycle-popover");
  await expect(popover.getByText("Cache review")).toBeVisible();
  await expect(popover.getByText("Index review")).toBeVisible();
  await page.screenshot({
    path: `/tmp/subagent-lifecycle-${testInfo.project.name}-frame-a.png`,
    fullPage: true,
  });
  await page.waitForTimeout(450);
  await page.screenshot({
    path: `/tmp/subagent-lifecycle-${testInfo.project.name}-frame-b.png`,
    fullPage: true,
  });
  const firstTimer = popover.getByRole("button", { name: "Terminate Cache review" });
  await expect(firstTimer).toHaveText(/\d+s/);
  await expect(firstTimer).toHaveClass(/tabular-nums/);
  await expect(firstTimer).not.toHaveText("0s", { timeout: 2_500 });
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await dock.click();
  await page.getByRole("heading", { name: "Subagent lifecycle fixture" }).click();
  await expect(popover).toHaveCount(0);
  await dock.click();

  await popover.getByRole("button", { name: "Open Cache review activity" }).click();
  await expect(page.getByTestId("selected-agent")).toHaveText("explorer-one");
  await expect(popover).toHaveCount(0);
  await dock.click();
  await expect(popover).toBeVisible();
  await popover.getByRole("button", { name: "Terminate Cache review" }).hover();
  await expect(popover.getByRole("button", { name: "Terminate Cache review" })).toContainText("×");
  await popover.getByRole("button", { name: "Terminate Cache review" }).click();
  await expect(dock).toHaveText("1 subagent");
  await expect(popover.getByText("Cache review")).toHaveCount(0);
  await expect(page.locator('[data-agent-id="explorer-one"] .subagent-matrix')).toHaveCount(0);
  await page.getByTestId("finish-sibling").click();
  await expect(dock).toHaveCount(0);
  await expect(popover).toHaveCount(0);
});

test("subagent inspector opens from an agent row and closes accessibly on desktop and mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => {
    const container = document.createElement("div");
    container.id = "swarm-inspector-fixture";
    document.getElementById("root")?.setAttribute("hidden", "");
    document.body.append(container);
    const fixture = await import("/e2e/agentSwarmLifecycleFixture.tsx");
    fixture.mountAgentSwarmLifecycleFixture(container);
  });

  await page.getByTestId("start-agents").click();
  const agentRow = page.getByTestId("chat-agent-row").first();
  await expect
    .poll(() => agentRow.evaluate((row) => row.scrollWidth <= row.clientWidth))
    .toBe(true);
  const inspect = page.getByRole("button", { name: "Inspect Cache review" });
  await inspect.click();
  const drawer = page.getByRole("dialog", { name: "Cache review" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Assignment");
  await expect(drawer).toContainText("Review cache options");
  await expect(drawer).toHaveAttribute("aria-modal", "true");
  await expect(drawer).toHaveCSS("width", /390px|38[0-9]px/);
  await page.screenshot({ path: "/tmp/agent-inspector-mobile-light-candidate.png", fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(agentRow).toHaveCSS("color", "oklch(0.97 0 none)");
  await page.screenshot({ path: "/tmp/agent-inspector-mobile-dark.png", fullPage: true });

  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(inspect).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 900 });
  await inspect.click();
  const desktopDrawer = page.getByRole("dialog", { name: "Cache review" });
  await expect(desktopDrawer).toBeVisible();
  await expect(desktopDrawer).toHaveCSS("width", "480px");
  await page.screenshot({ path: "/tmp/agent-inspector-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Close agent inspector" }).click();
  await expect(desktopDrawer).toHaveCount(0);
});
