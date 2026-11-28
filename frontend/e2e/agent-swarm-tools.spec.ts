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
