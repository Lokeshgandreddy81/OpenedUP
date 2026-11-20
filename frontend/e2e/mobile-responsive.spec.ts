import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const matrix = [
  { name: "landing", path: "/" },
  { name: "welcome", path: "/welcome" },
  { name: "sign-in", path: "/sign-in" },
  { name: "auth-callback", path: "/auth/callback" },
  { name: "privacy", path: "/privacy" },
  { name: "terms", path: "/terms" },
  { name: "features", path: "/features" },
  { name: "insights", path: "/insights" },
  { name: "docs", path: "/docs" },
  { name: "results", path: "/results" },
  { name: "roadmap", path: "/roadmap" },
  { name: "benchmarks", path: "/benchmarks" },
  { name: "chat", path: "/chat" },
  { name: "chat-customize-providers", path: "/chat?view=customize&category=Providers" },
  ...["projects", "artifacts", "customize", "plugins", "benchmarks", "chapters", "roadmaps", "scheduled", "archived", "feedback"].map(
    (view) => ({ name: `chat-${view}`, path: `/chat?view=${view}` })
  ),
  { name: "projects-route", path: "/projects" },
  { name: "scheduled-route", path: "/scheduled" },
  { name: "coding-agents", path: "/coding-agents" },
  ...[
    ["create-account", "/create-account"],
    ["verify-email", "/verify-email"],
    ["auth-confirm", "/auth/confirm"],
    ["reset-password", "/reset-password"],
    ["login", "/login"],
    ["signup", "/signup"],
    ["privacy-policy", "/privacy-policy"],
    ["terms-of-service", "/terms-of-service"],
    ["image-arena", "/image-arena"],
  ].map(([name, route]) => ({ name: name!, path: route! })),
];
const widths = [320, 375, 414, 768, 1024, 1440];
const portraitHeight = 900;
const findings: Array<Record<string, unknown>> = [];
let fixtureMode: "empty" | "large" | "error" = "empty";

async function installFixtures(page: Page) {
  await page.addInitScript(() => {
    const signedOutPaths = new Set([
      "/", "/welcome", "/sign-in", "/auth/callback", "/create-account",
      "/verify-email", "/auth/confirm", "/reset-password", "/login", "/signup",
    ]);
    localStorage.setItem("sara-e2e-signed-out", String(signedOutPaths.has(location.pathname)));
    for (const key of ["welcome_screen", "projects", "artifacts", "customize", "benchmarks", "roadmaps", "chapters", "scheduled_tasks"]) {
      localStorage.setItem(`sara_${key}_intro_v7_e2e-sara-mobile-user`, "true");
    }
  });
  await page.route((url) => new URL(url).pathname.startsWith("/api/"), async (route) => {
    const url = new URL(route.request().url());
    const pathname = url.pathname;
    if (pathname === "/api/chat/stream") {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: 'event: token\ndata: {"delta":"Mobile audit task completed successfully."}\n\nevent: done\ndata: {"content":"Mobile audit task completed successfully."}\n\n',
      });
      return;
    }
    if (fixtureMode === "error") {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Mobile audit fixture service unavailable. This deliberately long diagnostic checks error copy wrapping on narrow devices." }) });
      return;
    }
    let body: unknown = {};
    if (pathname === "/api/projects") body = {
      projects: fixtureMode === "large" ? Array.from({ length: 32 }, (_, index) => ({
        id: `fixture-project-${index}`,
        name: index === 0 ? "Alexandra's extraordinarily long mobile project name that should wrap or truncate cleanly" : `Mobile fixture project ${index + 1}`,
        description: index === 0 ? "A deliberately long project description for narrow screens, with enough text to exercise line wrapping, clipping, card height, and responsive metadata behavior across a small phone viewport." : `Fixture project description ${index + 1}`,
        customInstructions: "Keep this fixture focused on readable long-form content at phone widths.",
        files: [], sessions: [], colorTag: "indigo", createdAt: Date.now() - index * 1000,
        updatedAt: Date.now() - index * 1000, sessionCount: index % 4,
      })) : []
    };
    else if (pathname === "/api/credentials") body = { providers: [] };
    else if (pathname.includes("directory/categories")) body = { categories: [] };
    else if (pathname.includes("directory/skills") || pathname === "/api/skills") body = { skills: [] };
    else if (pathname.includes("scheduled-tasks")) body = { tasks: [], task: null, runs: [] };
    else if (pathname === "/api/conversations" && route.request().method() === "POST") body = { conversation: { id: "fixture-conversation-id" } };
    else if (pathname.includes("conversations")) body = { conversations: [] };
    else if (pathname.includes("feedback")) body = { feedback: [] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}

async function inspect(page: Page, name: string, width: number, viewport: "portrait" | "landscape") {
  const result = await page.evaluate(() => {
    const visible = (element: Element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    };
    const interactive = Array.from(document.querySelectorAll("button, a[href], input, select, textarea, [role=button], [tabindex]:not([tabindex='-1'])"))
      .filter(visible)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, label: (element.getAttribute("aria-label") || element.textContent || "").trim().slice(0, 80), width: Math.round(rect.width), height: Math.round(rect.height) };
      });
    const clippedText = Array.from(document.querySelectorAll("body *"))
      .filter(visible)
      .filter((element) => {
        const style = getComputedStyle(element);
        return (style.overflowX === "hidden" || style.overflowY === "hidden" || style.textOverflow === "ellipsis") &&
          (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1) &&
          element.children.length === 0 && !!element.textContent?.trim();
      })
      .slice(0, 40)
      .map((element) => ({ tag: element.tagName, text: element.textContent?.trim().slice(0, 90), className: String((element as HTMLElement).className).slice(0, 100) }));
    const smallInputs = Array.from(document.querySelectorAll("input, select, textarea"))
      .filter(visible)
      .map((element) => ({ tag: element.tagName, fontSize: getComputedStyle(element).fontSize, type: element.getAttribute("type") }))
      .filter((input) => parseFloat(input.fontSize) < 16);
    const fixedElements = Array.from(document.querySelectorAll("body *"))
      .filter(visible)
      .filter((element) => ["fixed", "sticky"].includes(getComputedStyle(element).position))
      .map((element) => ({ tag: element.tagName, className: String((element as HTMLElement).className).slice(0, 80), box: (() => { const r = element.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })() }))
      .slice(0, 30);
    const unboundedImages = Array.from(document.querySelectorAll("img"))
      .filter(visible)
      .filter((image) => {
        const style = getComputedStyle(image);
        return style.maxWidth === "none" && !image.hasAttribute("width") && !image.hasAttribute("height");
      })
      .map((image) => image.getAttribute("src"));
    return {
      viewportWidth: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      title: document.title,
      visibleTextCharacters: document.body.innerText.trim().length,
      visibleInteractiveCount: interactive.length,
      smallTargets: interactive.filter((item) => item.width < 44 || item.height < 44),
      clippedText,
      smallInputs,
      fixedElements,
      unboundedImages,
    };
  });
  findings.push({ route: name, width, viewport, ...result });
  const output = path.resolve(process.cwd(), "../audit-screenshots");
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: path.join(output, `${name}-${width}${viewport === "landscape" ? "-landscape" : ""}.png`), fullPage: false, animations: "disabled" });
  expect(result.documentWidth, `${name} at ${width}px must not have document horizontal overflow`).toBeLessThanOrEqual(result.viewportWidth);
  expect(result.bodyWidth, `${name} at ${width}px must not have body horizontal overflow`).toBeLessThanOrEqual(result.viewportWidth);
  expect(result.visibleTextCharacters, `${name} at ${width}px must render screen content`).toBeGreaterThan(0);
}

test.describe("Sara mobile responsive route audit", () => {
  test.setTimeout(600_000);
  test.skip(({ browserName }) => browserName !== "chromium", "Viewport matrix runs in Chromium; visual pipeline suite covers Chromium and WebKit.");

  test("render every route and embedded workspace screen at all required viewports", async ({ browser }) => {
    fixtureMode = "empty";
    const lanes = Array.from({ length: 4 }, async (_, laneIndex) => {
      const page = await browser.newPage();
      await installFixtures(page);
      for (const route of matrix.filter((_, index) => index % 4 === laneIndex)) {
        for (const width of widths) {
          await page.setViewportSize({ width, height: portraitHeight });
          await page.goto(route.path, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(() => (document.querySelector("#root")?.textContent || "").trim().length > 0, null, { timeout: 15_000 });
          await page.waitForTimeout(180);
          await inspect(page, route.name, width, "portrait");
        }
        await page.setViewportSize({ width: 667, height: 375 });
        await page.goto(route.path, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => (document.querySelector("#root")?.textContent || "").trim().length > 0, null, { timeout: 15_000 });
        await page.waitForTimeout(180);
        await inspect(page, route.name, 667, "landscape");
      }
      await page.close();
    });
    await Promise.all(lanes);
    const report = path.resolve(process.cwd(), "../audit-screenshots/mobile-audit-findings.json");
    await mkdir(path.dirname(report), { recursive: true });
    const { writeFile } = await import("node:fs/promises");
    await writeFile(report, JSON.stringify(findings, null, 2));
  });

  test("catch-all and reset password routes resolve to their documented destinations", async ({ page }) => {
    await installFixtures(page);
    await page.setViewportSize({ width: 320, height: portraitHeight });
    await page.goto("/reset-password", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole("button", { name: /continue with google/i })).toBeVisible();
    for (const width of [...widths, 667]) {
      const viewport = width === 667 ? "landscape" : "portrait";
      await page.setViewportSize({ width, height: viewport === "landscape" ? 375 : portraitHeight });
      await page.goto("/unmatched-mobile-route", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/chat$/);
      await page.waitForFunction(() => (document.querySelector("#root")?.textContent || "").includes("Ask a question or drop in a file"), null, { timeout: 15_000 });
      await inspect(page, "catch-all", width, viewport);
    }
    const report = path.resolve(process.cwd(), "../audit-screenshots/mobile-audit-findings.json");
    const { readFile, writeFile } = await import("node:fs/promises");
    const previous = JSON.parse(await readFile(report, "utf8")) as Array<Record<string, unknown>>;
    const combined = [...previous.filter((item) => item.route !== "catch-all"), ...findings.filter((item) => item.route === "catch-all")];
    await writeFile(report, JSON.stringify(combined, null, 2));
  });

  test("provider settings inputs retain 16px mobile text", async ({ page }) => {
    await installFixtures(page);
    await page.setViewportSize({ width: 320, height: portraitHeight });
    await page.goto("/chat?view=customize&category=Providers", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => (document.querySelector("#root")?.textContent || "").includes("Providers"), null, { timeout: 15_000 });
    const fontSizes = await page.locator("input, select, textarea").evaluateAll((elements) => elements.map((element) => Number.parseFloat(getComputedStyle(element).fontSize)));
    expect(fontSizes.every((size) => size >= 16)).toBe(true);
  });

  test("large list and API error fixtures remain inspectable at phone width", async ({ page }) => {
    await installFixtures(page);
    fixtureMode = "large";
    await page.setViewportSize({ width: 320, height: portraitHeight });
    await page.goto("/projects", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    await inspect(page, "projects-large-fixture", 320, "portrait");

    fixtureMode = "error";
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    await inspect(page, "projects-error-fixture", 320, "portrait");
    fixtureMode = "empty";
  });

  test("chat composer accepts a task at 375px and 320px", async ({ page }) => {
    await installFixtures(page);
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: portraitHeight });
      await page.goto("/chat", { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => (document.body?.innerText || "").includes("Ask a question or drop in a file"), null, { timeout: 15_000 });
      const message = page.locator('textarea[aria-label="Message"]');
      await expect(message).toBeVisible();
      await message.fill("Summarize the mobile task fixture");
      const send = page.getByRole("button", { name: "Send message" });
      await expect(send).toBeEnabled();
      const box = await send.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(await message.inputValue()).toBe("Summarize the mobile task fixture");
    }
  });

  test("mock sign-in and sign-out work without production auth", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("sara-e2e-signed-out", "true");
      localStorage.setItem("sara_welcome_screen_intro_v7_e2e-sara-mobile-user", "true");
    });
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: portraitHeight });
      await page.goto("/sign-in");
      const signIn = page.getByRole("button", { name: /continue with google/i });
      await expect(signIn).toBeVisible();
      const signInBox = await signIn.boundingBox();
      expect(signInBox?.width).toBeGreaterThanOrEqual(44);
      expect(signInBox?.height).toBeGreaterThanOrEqual(44);
      await signIn.click();
      await expect(page).toHaveURL(/\/chat$/);
      const welcomeClose = page.getByRole("button", { name: "Close" });
      if (await welcomeClose.isVisible().catch(() => false)) await welcomeClose.click();
      const accountMenu = page.getByRole("button", { name: /account menu/i });
      if (!(await accountMenu.isVisible().catch(() => false))) {
        await page.getByRole("button", { name: "Open sidebar" }).click();
      }
      await accountMenu.click();
      const signOut = page.getByText(/sign out|log out/i).first();
      await expect(signOut).toBeVisible();
      await signOut.click();
      await expect(page).toHaveURL(/\/sign-in/);
    }
  });
});
