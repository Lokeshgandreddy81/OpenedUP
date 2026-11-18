import { getSupabaseAccessToken } from "../integrations/supabaseAuth";

export async function authenticatedChatFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  expectedUserId?: string,
  getAccessToken: typeof getSupabaseAccessToken = getSupabaseAccessToken,
  fetcher: typeof fetch = fetch
) {
  const token = await getAccessToken();
  if (!token) throw new Error("Sign in to access your saved chats and artifacts.");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (expectedUserId) headers.set("X-Expected-User-Id", expectedUserId);
  return fetcher(input, { ...init, headers });
}

export function formatChatRequestError(payload: unknown, status: number): string {
  const data = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const message = typeof data.error === "string" ? data.error : `Chat request failed (${status}).`;
  const requestId = typeof data.requestId === "string" ? data.requestId : null;
  return requestId ? `${message}\nRequest ID: ${requestId}` : message;
}

export async function consumeChatStream(
  response: Response,
  onDelta: (delta: string) => void,
  onEvent: (event: { type: string; data: Record<string, unknown> }) => void = () => undefined
) {
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    throw new Error(formatChatRequestError(payload, response.status));
  }
  if (!response.body) throw new Error("Chat service did not return a response stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let content = "";
  let streamError: string | null = null;
  let finalContent: string | null = null;
  let clarificationRequested = false;
  const handleEvent = (event: string) => {
    const eventName = event.match(/^event:\s*(.+)$/m)?.[1]?.trim();
    const rawData = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!rawData) return;
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }
    onEvent({ type: eventName || "message", data });
    if (eventName === "done" && typeof data.content === "string") {
      finalContent = data.content;
    }
    if (eventName === "progress" && data.type === "clarification") {
      clarificationRequested = true;
    }
    if (eventName === "token" && typeof data.delta === "string") {
      content += data.delta;
      onDelta(data.delta);
    }
    if (eventName === "error") {
      const details = [
        typeof data.provider === "string" ? `Provider: ${data.provider}` : null,
        typeof data.model === "string" ? `Model: ${data.model}` : null,
        typeof data.requestId === "string" ? `Request ID: ${data.requestId}` : null,
      ].filter((value): value is string => Boolean(value));
      streamError = [String(data.error || "Chat stream failed."), ...details]
        .filter(Boolean)
        .join("\n");
    }
  };

  let completed = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const events = pending.split(/\r?\n\r?\n/);
      pending = events.pop() || "";
      for (const event of events) handleEvent(event);
      if (done) {
        completed = true;
        if (pending.trim()) handleEvent(pending);
        break;
      }
    }
  } finally {
    if (!completed) {
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }
  if (streamError) throw new Error(streamError);
  if (!content && !clarificationRequested) throw new Error("The model returned an empty response.");
  return finalContent ?? content;
}
