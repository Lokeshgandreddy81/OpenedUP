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
