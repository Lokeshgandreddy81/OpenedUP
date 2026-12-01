import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const screenshotDirectory = path.resolve(
  process.cwd(),
  "specs/intelligent-ui-project-tasks/assets"
);

const comparisonPayload = {
  type: "comparison_table",
  title: "Delivery options",
  columns: [{ key: "cost", header: "Cost" }],
  rows: [
    { criterion: "Option Alpha", cost: "$20" },
    { criterion: "Option Beta", cost: "$25" },
  ],
  criteria: [{ id: "cost", name: "Cost", weight: 5, direction: "lower" }],
  cells: [
    { optionId: "Option Alpha", criterionId: "cost", value: "$20", score: 8 },
    { optionId: "Option Beta", criterionId: "cost", value: "$25", score: 6 },
  ],
  recommendation: { optionId: "Option Alpha", rationale: "It fits the approved budget." },
};

function projectFixture() {
  return {
    id: "timeline-project",
    name: "Delivery project",
    description: "A short project for timeline checks.",
    files: [],
    sessions: [
      {
        id: "session-1",
        projectId: "timeline-project",
        title: "Review delivery options",
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_000_000,
        messages: [
          {
            id: "message-user",
            role: "user" as const,
            content: "Compare the delivery options.",
            timestamp: "2026-12-01T09:00:00.000Z",
          },
          {
            id: "message-assistant",
            role: "assistant" as const,
            content: `Here is the comparison.\n\n\`\`\`sara-ui:table\n${JSON.stringify(comparisonPayload)}\n\`\`\``,
            timestamp: "2026-12-01T09:01:00.000Z",
          },
        ],
      },
    ],
    startDate: "2026-12-01",
    tasks: [
      {
        id: "task-review",
        title: "Review scope",
        status: "planned" as const,
        estimatedDays: 2,
        delayDays: 0,
      },
      {
        id: "task-approve",
        title: "Approve delivery",
        status: "in_progress" as const,
        estimatedDays: 3,
        delayDays: 0,
      },
    ],
    colorTag: "indigo" as const,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    sessionCount: 1,
  };
}

async function installProjectFixture(page: Page) {
  let storedProject = projectFixture();
  await page.addInitScript(() => {
    localStorage.setItem("sara-e2e-signed-out", "false");
    localStorage.setItem("sara_projects_intro_v7_e2e-sara-mobile-user", "true");
  });
  await page.route("**/api/projects", async (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON() as { projects: Array<typeof storedProject> };
      storedProject = body.projects[0] as typeof storedProject;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ projects: body.projects }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ projects: [storedProject] }),
    });
  });
  await page.route("**/api/credentials", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ providers: ["openai"] }),
    })
  );
  return () => storedProject;
}

async function openProject(page: Page) {
  await page.goto("/projects", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Delivery project", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progress timeline" })).toBeVisible();
}

async function saveScreenshot(page: Page, filename: string) {
  await mkdir(screenshotDirectory, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDirectory, filename), animations: "disabled" });
}

test.describe("Project progress and recommendation tasks", () => {
  test("completion and delay update the projected finish and persist", async ({ page }) => {
    const getStoredProject = await installProjectFixture(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await openProject(page);
    await saveScreenshot(page, "progress-timeline-desktop.png");

    const finish = page.getByTestId("projected-finish-date");
    await expect(finish).toHaveAttribute("datetime", "2026-12-06");
    await page.getByLabel("Change status for Review scope").selectOption("complete");
    await expect(finish).toHaveAttribute("datetime", "2026-12-04");
    await page.getByLabel("Change status for Approve delivery").selectOption("delayed");
    await expect(finish).toHaveAttribute("datetime", "2026-12-05");

    await page.getByRole("button", { name: "Edit Approve delivery" }).click();
    await page.getByLabel("Delay in calendar days").fill("3");
    await page.getByRole("button", { name: "Save task" }).click();
    await expect(finish).toHaveAttribute("datetime", "2026-12-07");
    await expect.poll(() => getStoredProject().tasks[1]?.delayDays).toBe(3);

    await page.getByRole("button", { name: "Projects", exact: true }).first().click();
    await openProject(page);
    await expect(page.getByLabel("Change status for Review scope")).toHaveValue("complete");
    await expect(page.getByLabel("Change status for Approve delivery")).toHaveValue("delayed");
    await expect(page.getByTestId("projected-finish-date")).toHaveAttribute(
      "datetime",
      "2026-12-07"
    );
    await page.setViewportSize({ width: 375, height: 1000 });
    await saveScreenshot(page, "progress-timeline-mobile.png");
  });

  test("a structured recommendation can be edited, canceled, and saved as a project task", async ({
    page,
  }) => {
    const getStoredProject = await installProjectFixture(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await openProject(page);
    await page
      .getByRole("button", { name: /Review delivery options/ })
      .first()
      .click();
    const addRecommendation = page.getByRole("button", {
      name: /Draft a task from the recommendation/,
    });
    await expect(addRecommendation).toBeVisible();

    await addRecommendation.click();
    const draftHeading = page.getByRole("heading", { name: "Save recommendation as a task" });
    await expect(draftHeading).toBeVisible();
    await draftHeading.scrollIntoViewIfNeeded();
    await saveScreenshot(page, "recommendation-task-mobile.png");
    await page.getByLabel("Recommendation task title").fill("Canceled draft");
    await page.getByRole("button", { name: "Cancel recommendation task" }).click();
    await expect(getStoredProject().tasks).toHaveLength(2);

    await addRecommendation.click();
    await page.getByLabel("Recommendation task title").fill("Prepare the selected option");
    await page
      .getByLabel("Recommendation task details")
      .fill("Confirm the approved budget and rollout steps.");
    await page.getByLabel("Recommendation task duration in calendar days").fill("4");
    await page.getByRole("button", { name: "Save task to project" }).click();
    await expect.poll(() => getStoredProject().tasks).toHaveLength(3);
    expect(getStoredProject().tasks[2]).toMatchObject({
      title: "Prepare the selected option",
      description: "Confirm the approved budget and rollout steps.",
      estimatedDays: 4,
      status: "planned",
    });

    await page
      .getByRole("button", { name: /Delivery project/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: "Progress timeline" })).toBeVisible();
    await expect(page.getByText("Prepare the selected option")).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .getByRole("button", { name: /Review delivery options/ })
      .first()
      .click();
    await page.getByRole("button", { name: /Draft a task from the recommendation/ }).click();
    const desktopDraftHeading = page.getByRole("heading", {
      name: "Save recommendation as a task",
    });
    await desktopDraftHeading.scrollIntoViewIfNeeded();
    await saveScreenshot(page, "recommendation-task-desktop.png");
  });
});
