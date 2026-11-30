import { expect, test, type Route } from "@playwright/test";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function fulfillJson(route: Route, value: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(value),
  });
}

test("two chats stream concurrently and keep their messages and thinking state isolated", async ({
  page,
}) => {
  let conversationCount = 0;
  const startedPrompts: string[] = [];
  const gates = new Map<string, ReturnType<typeof deferred<void>>>();

  await page.route("**/api/conversations**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === "/api/conversations") {
      await fulfillJson(route, { conversations: [] });
      return;
    }
    if (request.method() === "POST" && url.pathname === "/api/conversations") {
      conversationCount += 1;
      await fulfillJson(route, { conversation: { id: `e2e-conversation-${conversationCount}` } });
      return;
    }
    if (request.method() === "GET" && /^\/api\/conversations\/[^/]+$/.test(url.pathname)) {
      await fulfillJson(route, { conversation: { messages: [] } });
      return;
    }
    if (request.method() === "POST" && url.pathname.endsWith("/messages")) {
      await fulfillJson(route, { message: { id: `saved-${Date.now()}` } });
      return;
    }
    await fulfillJson(route, {});
  });

  await page.route("**/api/chat/stream", async (route) => {
    const payload = route.request().postDataJSON() as {
      messages?: Array<{ content?: string }>;
    };
    const prompt = payload.messages?.at(-1)?.content ?? "unknown";
    startedPrompts.push(prompt);
    const gate = deferred<void>();
    gates.set(prompt, gate);
    await gate.promise;
    const answer = `Answer for ${prompt}`;
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: `event: token\ndata: ${JSON.stringify({ delta: answer })}\n\nevent: done\ndata: ${JSON.stringify({ content: answer })}\n\n`,
    });
  });

  await page.addInitScript(() => {
    localStorage.setItem("sara_welcome_screen_intro_v7_e2e-sara-mobile-user", "true");
  });
  await page.goto("/chat");
  const composer = page.getByTestId("chat-composer");
  await expect(composer).toBeVisible();

  const send = async (prompt: string) => {
    await composer.fill(prompt);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(() => startedPrompts).toContain(prompt);
  };

  await send("run alpha in the background");
  await page.getByRole("button", { name: "New chat" }).click();
  await send("run beta in the background");
  await page.getByRole("button", { name: "New chat" }).click();
  await send("run gamma in the background");
  await expect.poll(() => startedPrompts.length).toBe(3);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Up to 3 chats can run at once. Wait for one to finish or stop an active chat."
  );
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.screenshot({ path: "/tmp/active-runs-tray.png", fullPage: true });

  // Both server requests are still held open; selecting either chat must keep it running.
  const alphaChat = page.getByRole("group", { name: /Conversation: run alpha/ });
  const betaChat = page.getByRole("group", { name: /Conversation: run beta/ });
  const gammaChat = page.getByRole("group", { name: /Conversation: run gamma/ });
  await alphaChat.getByRole("button").first().click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await expect(page.getByRole("log", { name: "Chat messages" })).toContainText(
    "run alpha in the background"
  );
  await expect(composer).toHaveValue("");
  await betaChat.getByRole("button").first().click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await expect(page.getByRole("log", { name: "Chat messages" })).toContainText(
    "run beta in the background"
  );

  gates.get("run alpha in the background")?.resolve();
  await alphaChat.getByRole("button").first().click();
  await expect(page.getByText("Answer for run alpha in the background")).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop generation" })).toHaveCount(0);

  gates.get("run beta in the background")?.resolve();
  await betaChat.getByRole("button").first().click();
  await expect(page.getByText("Answer for run beta in the background")).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop generation" })).toHaveCount(0);
  await gammaChat.getByRole("button").first().click();
  gates.get("run gamma in the background")?.resolve();
  await expect(page.getByText("Answer for run gamma in the background")).toBeVisible();
  await alphaChat.getByRole("button").first().click();
  await expect(page.getByText("Answer for run alpha in the background")).toBeVisible();
  await expect(page.getByText("Answer for run beta in the background")).toHaveCount(0);
  await expect(page.getByText("Answer for run gamma in the background")).toHaveCount(0);
});

test("prompt rail previews each user turn and jumps to the selected prompt", async ({ page }) => {
  const prompts = ["First project question", "Second project question", "Third project question"];
  let conversationCount = 0;

  await page.route("**/api/conversations**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === "/api/conversations") {
      await fulfillJson(route, { conversations: [] });
      return;
    }
    if (request.method() === "POST" && url.pathname === "/api/conversations") {
      conversationCount += 1;
      await fulfillJson(route, { conversation: { id: `prompt-rail-conversation-${conversationCount}` } });
      return;
    }
    if (request.method() === "GET" && /^\/api\/conversations\/[^/]+$/.test(url.pathname)) {
      await fulfillJson(route, { conversation: { messages: [] } });
      return;
    }
    if (request.method() === "POST" && url.pathname.endsWith("/messages")) {
      await fulfillJson(route, { message: { id: `saved-${Date.now()}` } });
      return;
    }
    await fulfillJson(route, {});
  });

  await page.route("**/api/chat/stream", async (route) => {
    const payload = route.request().postDataJSON() as { messages?: Array<{ content?: string }> };
    const prompt = payload.messages?.at(-1)?.content ?? "unknown";
    const answer = `Answer to ${prompt}.\n\n${"This answer gives useful context for the selected conversation turn.\\n\\n".repeat(8)}`;
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: `event: token\ndata: ${JSON.stringify({ delta: answer })}\n\nevent: done\ndata: ${JSON.stringify({ content: answer })}\n\n`,
    });
  });

  await page.addInitScript(() => {
    localStorage.setItem("sara_welcome_screen_intro_v7_e2e-sara-mobile-user", "true");
  });
  await page.goto("/chat");
  const composer = page.getByTestId("chat-composer");
  await expect(composer).toBeVisible();

  for (const prompt of prompts) {
    await composer.fill(prompt);
    const sendButton = page.getByRole("button", { name: "Send message" });
    await expect(sendButton).toBeEnabled();
    await sendButton.click();
    await expect(page.getByText(`Answer to ${prompt}.`, { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stop generation" })).toHaveCount(0);
  }

  const railItems = page.getByTestId("prompt-navigation-item");
  const rail = page.getByTestId("prompt-navigation-rail");
  await expect(railItems).toHaveCount(prompts.length);
  const railBounds = await rail.boundingBox();
  const mainBounds = await page.locator(".chat-preview-main").boundingBox();
  const composerBounds = await page.getByTestId("chat-composer").boundingBox();
  const markerBounds = await railItems.evaluateAll((items) =>
    items.map((item) => (item as HTMLElement).getBoundingClientRect().toJSON())
  );
  expect(railBounds).not.toBeNull();
  expect(mainBounds).not.toBeNull();
  expect(composerBounds).not.toBeNull();
  expect(markerBounds).not.toBeNull();
  expect(Math.abs(railBounds!.y - mainBounds!.y)).toBeLessThanOrEqual(1);
  expect(railBounds!.y + railBounds!.height).toBeGreaterThanOrEqual(composerBounds!.y + composerBounds!.height - 1);
  expect(composerBounds!.x).toBeGreaterThan(railBounds!.x + 32);
  const desktopMarkerCenters = markerBounds.map((bounds) => bounds.y + bounds.height / 2);
  const desktopGaps = desktopMarkerCenters.slice(1).map((center, index) => center - desktopMarkerCenters[index]!);
  expect(desktopGaps.every((gap) => Math.abs(gap - desktopGaps[0]!) <= 1)).toBe(true);
  const desktopClusterCenter = (desktopMarkerCenters[0]! + desktopMarkerCenters.at(-1)!) / 2;
  expect(Math.abs(desktopClusterCenter - (mainBounds!.y + mainBounds!.height / 2))).toBeLessThanOrEqual(1);
  const promptContent = await page.getByTestId("chat-message-content").boundingBox();
  expect(promptContent).not.toBeNull();
  expect(railBounds!.x + 36).toBeLessThanOrEqual(promptContent!.x + 1);
  const selectedDash = railItems.nth(1).locator("span[aria-hidden='true']");
  const dashBeforeHover = await selectedDash.boundingBox();
  await railItems.nth(1).hover();
  await expect(page.getByRole("tooltip")).toContainText(prompts[1]);
  await expect(page.getByRole("tooltip")).toHaveText(prompts[1]);
  await expect
    .poll(async () => (await selectedDash.boundingBox())?.width ?? 0)
    .toBeGreaterThan(dashBeforeHover?.width ?? 0);
  await railItems.nth(2).focus();
  await expect(page.getByRole("tooltip")).toContainText(prompts[2]);

  const firstPrompt = page.getByText(prompts[0], { exact: true });
  const firstPromptRow = firstPrompt.locator("xpath=ancestor::div[@data-message-id]");
  const messageLog = page.getByRole("log", { name: "Chat messages" });
  const activeDash = railItems.nth(0).getByTestId("prompt-navigation-dash");
  const inactiveDashWidth = (await activeDash.boundingBox())!.width;
  const previousScrollTop = await messageLog.evaluate((element) => element.scrollTop);
  await railItems.nth(0).click();
  await expect(firstPromptRow).toHaveAttribute("data-navigation-highlight", "true");
  await expect(railItems.nth(0)).toHaveAttribute("aria-current", "location");
  await railItems.nth(0).evaluate((element) => (element as HTMLElement).blur());
  await page.mouse.move(railBounds!.x + railBounds!.width + 80, railBounds!.y + railBounds!.height / 2);
  await expect
    .poll(async () => (await activeDash.boundingBox())?.width ?? 0)
    .toBeGreaterThan(inactiveDashWidth);
  await expect
    .poll(() => messageLog.evaluate((element) => element.scrollTop))
    .toBeLessThan(previousScrollTop);

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(railItems).toHaveCount(prompts.length);
  const mobileRailBounds = await rail.boundingBox();
  const mobileMainBounds = await page.locator(".chat-preview-main").boundingBox();
  const mobileComposerBounds = await page.getByTestId("chat-composer").boundingBox();
  const mobileContentBounds = await page.getByTestId("chat-message-content").boundingBox();
  const mobileMarkerBounds = await railItems.evaluateAll((items) =>
    items.map((item) => (item as HTMLElement).getBoundingClientRect().toJSON())
  );
  expect(mobileRailBounds).not.toBeNull();
  expect(mobileMainBounds).not.toBeNull();
  expect(mobileComposerBounds).not.toBeNull();
  expect(mobileContentBounds).not.toBeNull();
  expect(Math.abs(mobileRailBounds!.y - mobileMainBounds!.y)).toBeLessThanOrEqual(1);
  expect(mobileRailBounds!.y + mobileRailBounds!.height).toBeGreaterThanOrEqual(mobileComposerBounds!.y + mobileComposerBounds!.height - 1);
  expect(mobileRailBounds!.x + 36).toBeLessThanOrEqual(mobileContentBounds!.x + 1);
  expect(mobileComposerBounds!.x).toBeGreaterThan(mobileRailBounds!.x + 32);
  const mobileMarkerCenters = mobileMarkerBounds.map((bounds) => bounds.y + bounds.height / 2);
  const mobileGaps = mobileMarkerCenters.slice(1).map((center, index) => center - mobileMarkerCenters[index]!);
  expect(mobileGaps.every((gap) => Math.abs(gap - mobileGaps[0]!) <= 1)).toBe(true);
  const mobileClusterCenter = (mobileMarkerCenters[0]! + mobileMarkerCenters.at(-1)!) / 2;
  expect(Math.abs(mobileClusterCenter - (mobileMainBounds!.y + mobileMainBounds!.height / 2))).toBeLessThanOrEqual(1);
});

test("an unmounted ChatWindow keeps its stream and auto-dispatches its queued follow-up", async ({
  page,
}) => {
  const conversationId = "unmount-safe-conversation";
  const firstStream = deferred<void>();
  const startedPrompts: string[] = [];
  const savedMessages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: number;
    metadata: Record<string, unknown>;
  }> = [];

  await page.route("**/api/conversations**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === "/api/conversations") {
      await fulfillJson(route, {
        conversations: savedMessages.length
          ? [{
              id: conversationId,
              title: "Unmount-safe conversation",
              model: "gemini-3.5-flash-lite",
              isPinned: false,
              isArchived: false,
              updatedAt: Date.now(),
            }]
          : [],
      });
      return;
    }
    if (request.method() === "POST" && url.pathname === "/api/conversations") {
      await fulfillJson(route, { conversation: { id: conversationId } });
      return;
    }
    if (request.method() === "GET" && url.pathname === `/api/conversations/${conversationId}`) {
      await fulfillJson(route, { conversation: { messages: savedMessages } });
      return;
    }
    if (request.method() === "POST" && url.pathname.endsWith("/messages")) {
      const body = request.postDataJSON() as {
        id?: string;
        role: "user" | "assistant";
        content: string;
        metadata?: Record<string, unknown>;
      };
      const message = {
        id: body.id ?? `saved-${savedMessages.length + 1}`,
        role: body.role,
        content: body.content,
        createdAt: Date.now(),
        metadata: body.metadata ?? {},
      };
      savedMessages.push(message);
      await fulfillJson(route, { message: { id: message.id } });
      return;
    }
    await fulfillJson(route, {});
  });

  await page.route("**/api/chat/stream", async (route) => {
    const payload = route.request().postDataJSON() as {
      messages?: Array<{ content?: string }>;
    };
    const prompt = payload.messages?.at(-1)?.content ?? "unknown";
    startedPrompts.push(prompt);
    if (prompt === "first turn before unmount") await firstStream.promise;
    const answer = `Answer for ${prompt}`;
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: `event: token\ndata: ${JSON.stringify({ delta: answer })}\n\nevent: done\ndata: ${JSON.stringify({ content: answer })}\n\n`,
    });
  });

  await page.addInitScript(() => {
    localStorage.setItem("sara_welcome_screen_intro_v7_e2e-sara-mobile-user", "true");
  });
  await page.goto("/chat");
  const composer = page.getByTestId("chat-composer");
  await expect(composer).toBeVisible();
  await composer.fill("first turn before unmount");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => startedPrompts).toContain("first turn before unmount");

  await composer.fill("follow-up after unmount");
  await page.getByRole("button", { name: "Queue follow-up" }).click();
  await expect(page.getByTestId("chat-follow-up-queue")).toContainText("follow-up after unmount");
  await page.screenshot({ path: "/tmp/follow-up-queue-desktop-light-candidate.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  const queuedRow = page.getByTestId("chat-follow-up-queue").locator(":scope > div").first();
  await expect
    .poll(() => queuedRow.evaluate((row) => row.scrollWidth <= row.clientWidth))
    .toBe(true);
  await page.screenshot({ path: "/tmp/follow-up-queue-mobile-dark.png", fullPage: true });

  // Use client-side route changes so the executor module stays alive while ChatWindow unmounts.
  await page.evaluate(() => {
    window.history.pushState({}, "", "/projects");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("chat-composer")).toHaveCount(0);
  await page.evaluate(() => {
    window.history.pushState({}, "", "/chat");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("chat-composer")).toBeVisible();
  await expect(page.getByRole("log", { name: "Chat messages" })).toContainText(
    "first turn before unmount"
  );

  firstStream.resolve();
  await expect.poll(() => startedPrompts).toContain("follow-up after unmount");
  await expect(page.getByText("Answer for follow-up after unmount")).toBeVisible();
  await expect(page.getByTestId("chat-follow-up-queue")).toHaveCount(0);
  expect(savedMessages.filter((message) => message.role === "user")).toHaveLength(2);
});

test("Send now steers only its conversation while another chat keeps streaming", async ({ page }) => {
  let conversationNumber = 0;
  const conversations = new Map<
    string,
    {
      id: string;
      title: string;
      messages: Array<{
        id: string;
        role: "user" | "assistant";
        content: string;
        createdAt: number;
        metadata: Record<string, unknown>;
      }>;
    }
  >();
  const startedPrompts: string[] = [];
  const gates = new Map<string, ReturnType<typeof deferred<void>>>();

  await page.route("**/api/conversations**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname === "/api/conversations") {
      await fulfillJson(route, {
        conversations: [...conversations.values()].map((conversation) => ({
          id: conversation.id,
          title: conversation.title,
          model: "gemini-3.5-flash-lite",
          isPinned: false,
          isArchived: false,
          updatedAt: Date.now(),
        })),
      });
      return;
    }
    if (request.method() === "POST" && url.pathname === "/api/conversations") {
      conversationNumber += 1;
      const body = request.postDataJSON() as { title?: string };
      const id = `steer-conversation-${conversationNumber}`;
      conversations.set(id, { id, title: body.title ?? "New chat", messages: [] });
      await fulfillJson(route, { conversation: { id } });
      return;
    }
    const detailId = url.pathname.match(/^\/api\/conversations\/([^/]+)$/)?.[1];
    if (request.method() === "GET" && detailId) {
      const conversation = conversations.get(detailId);
      await fulfillJson(route, { conversation: { messages: conversation?.messages ?? [] } });
      return;
    }
    const messageId = url.pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/)?.[1];
    if (request.method() === "POST" && messageId) {
      const conversation = conversations.get(messageId);
      const body = request.postDataJSON() as {
        id?: string;
        role: "user" | "assistant";
        content: string;
        metadata?: Record<string, unknown>;
      };
      const saved = {
        id: body.id ?? `saved-${messageId}-${conversation?.messages.length ?? 0}`,
        role: body.role,
        content: body.content,
        createdAt: Date.now(),
        metadata: body.metadata ?? {},
      };
      conversation?.messages.push(saved);
      await fulfillJson(route, { message: { id: saved.id } });
      return;
    }
    await fulfillJson(route, {});
  });

  await page.route("**/api/chat/stream", async (route) => {
    const payload = route.request().postDataJSON() as {
      messages?: Array<{ content?: string }>;
    };
    const prompt = payload.messages?.at(-1)?.content ?? "unknown";
    startedPrompts.push(prompt);
    if (prompt === "original chat A" || prompt === "independent chat B") {
      const gate = deferred<void>();
      gates.set(prompt, gate);
      try {
        await gate.promise;
      } catch {
        return;
      }
    }
    const answer = `Answer for ${prompt}`;
    try {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        body: `event: token\ndata: ${JSON.stringify({ delta: answer })}\n\nevent: done\ndata: ${JSON.stringify({ content: answer })}\n\n`,
      });
    } catch {
      // Aborted runs can leave their intercepted request without a response.
    }
  });

  await page.addInitScript(() => {
    localStorage.setItem("sara_welcome_screen_intro_v7_e2e-sara-mobile-user", "true");
  });
  await page.goto("/chat");
  const composer = page.getByTestId("chat-composer");
  await composer.fill("original chat A");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => startedPrompts).toContain("original chat A");
  await composer.fill("steer now");
  await page.getByRole("button", { name: "Queue follow-up" }).click();
  await page.getByRole("button", { name: "More actions for queued message 1" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(composer).toHaveValue("steer now");
  await composer.fill("remove me");
  await page.getByRole("button", { name: "Queue follow-up" }).click();
  await page.getByRole("button", { name: "Remove queued message 1" }).click();
  await expect(page.getByTestId("chat-follow-up-queue")).toHaveCount(0);
  await composer.fill("steer now");
  await page.getByRole("button", { name: "Queue follow-up" }).click();

  await page.getByRole("button", { name: "New chat" }).click();
  await composer.fill("independent chat B");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => startedPrompts).toContain("independent chat B");

  const chatA = page.getByRole("group", { name: /Conversation: original chat A/ });
  const chatB = page.getByRole("group", { name: /Conversation: independent chat B/ });
  await chatA.getByRole("button").first().click();
  await page.getByRole("button", { name: "Steer with queued message 1" }).click();
  await expect.poll(() => startedPrompts).toContain("steer now");

  await chatB.getByRole("button").first().click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  gates.get("original chat A")?.resolve();
  gates.get("independent chat B")?.resolve();
  await expect(page.getByText("Answer for independent chat B")).toBeVisible();
  await chatA.getByRole("button").first().click();
  await expect(page.getByText("Answer for steer now")).toBeVisible();
});
