import { getSupabaseAccessToken } from "../integrations/supabaseAuth";
import { consumeAiSdkUiMessageStream } from "./aiSdkUiMessageStream";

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

export async function cancelSubagent(
  swarmId: string,
  agentId: string,
  expectedUserId?: string
): Promise<"cancelled" | "already_settled" | "unavailable"> {
  try {
    const response = await authenticatedChatFetch(
      `/api/chat/swarm/${encodeURIComponent(swarmId)}/agents/${encodeURIComponent(agentId)}/cancel`,
      { method: "POST" },
      expectedUserId
    );
    if (response.status === 404) return "unavailable";
    if (!response.ok) return "unavailable";
    const payload = (await response.json().catch(() => null)) as { status?: unknown } | null;
    return payload?.status === "cancelled" || payload?.status === "already_settled"
      ? payload.status
      : "unavailable";
  } catch {
    return "unavailable";
  }
}

export async function steerActiveRun(params: {
  runId: string;
  message: string;
  steerToken?: string | null;
  expectedUserId?: string;
}): Promise<"injected" | "already_streaming_final" | "unavailable"> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (params.steerToken) {
      headers["X-Chat-Run-Token"] = params.steerToken;
    }
    const url = `/api/chat/runs/${encodeURIComponent(params.runId)}/steer`;
    const init: RequestInit = {
      method: "POST",
      headers,
      body: JSON.stringify({ message: params.message }),
    };
    const response = params.expectedUserId
      ? await authenticatedChatFetch(url, init, params.expectedUserId)
      : await fetch(url, init);
    if (response.ok) return "injected";
    if (response.status === 409) return "already_streaming_final";
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

export function formatChatRequestError(payload: unknown, status: number): string {
  const data = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const message = typeof data.error === "string" ? data.error : `Chat request failed (${status}).`;
  const requestId = typeof data.requestId === "string" ? data.requestId : null;
  return requestId ? `${message}\nRequest ID: ${requestId}` : message;
}

type AgUiMessage = { role: string; content: string; open: boolean };

const AG_UI_EVENT_TYPES = new Set([
  "RUN_STARTED",
  "RUN_FINISHED",
  "RUN_ERROR",
  "TEXT_MESSAGE_START",
  "TEXT_MESSAGE_CONTENT",
  "TEXT_MESSAGE_END",
]);

function protocolError(message: string): Error {
  return new Error(`Invalid AG-UI stream: ${message}`);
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
  if (response.headers.get("x-vercel-ai-ui-message-stream") === "v1") {
    return consumeAiSdkUiMessageStream(response, onDelta, onEvent);
  }
  if (!response.body) throw new Error("Chat service did not return a response stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let content = "";
  let streamError: string | null = null;
  let finalContent: string | null = null;
  let clarificationRequested = false;
  let streamFormat: "sara" | "ag-ui" | null = null;
  let agUiRunId: string | null = null;
  let agUiThreadId: string | null = null;
  let agUiRunClosed = false;
  let agUiActiveMessageId: string | null = null;
  let terminalEventReceived = false;
  const agUiMessages = new Map<string, AgUiMessage>();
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
      if (streamFormat === "ag-ui" || /^[A-Z][A-Z0-9_]+$/.test(eventName ?? "")) {
        throw protocolError("an AG-UI event contained malformed JSON.");
      }
      return;
    }

    const declaredType = typeof data.type === "string" ? data.type : "";
    const candidateAgUiType = AG_UI_EVENT_TYPES.has(declaredType)
      ? declaredType
      : AG_UI_EVENT_TYPES.has(eventName ?? "")
        ? eventName!
        : null;
    if (candidateAgUiType) {
      if (streamFormat === "sara") throw protocolError("Sara and AG-UI events cannot be mixed.");
      streamFormat = "ag-ui";
      const runId = typeof data.runId === "string" ? data.runId : "";

      if (candidateAgUiType === "RUN_STARTED") {
        if (agUiRunId !== null || !runId || typeof data.threadId !== "string" || !data.threadId) {
          throw protocolError("RUN_STARTED must open one run with thread and run IDs.");
        }
        if (typeof data.protocolVersion !== "string" || !/^1\./.test(data.protocolVersion)) {
          throw protocolError("only AG-UI protocol version 1.x is supported.");
        }
        agUiRunId = runId;
        agUiThreadId = data.threadId;
      } else if (candidateAgUiType === "RUN_ERROR" && agUiRunId === null) {
        const message = typeof data.message === "string" ? data.message.trim() : "";
        if (!message) throw protocolError("RUN_ERROR must include a readable message.");
        throw new Error(message);
      } else {
        if (agUiRunId === null) {
          throw protocolError("the first event must be RUN_STARTED or RUN_ERROR.");
        }
        if (agUiRunClosed) {
          throw protocolError("an event arrived outside an open run.");
        }
        if (candidateAgUiType === "RUN_FINISHED" || candidateAgUiType === "RUN_ERROR") {
          if (!runId || runId !== agUiRunId) throw protocolError("run ID changed or is missing.");
          if (data.threadId !== agUiThreadId) throw protocolError("thread ID changed mid-stream.");
        }

        if (candidateAgUiType === "TEXT_MESSAGE_START") {
          const messageId = typeof data.messageId === "string" ? data.messageId : "";
          const role = typeof data.role === "string" ? data.role : "assistant";
          if (!messageId || agUiActiveMessageId !== null) {
            throw protocolError(
              "TEXT_MESSAGE_START needs an ID and no message may already be open."
            );
          }
          const previous = agUiMessages.get(messageId);
          if (previous && previous.role !== role)
            throw protocolError("message role changed on reopen.");
          agUiMessages.set(messageId, { role, content: previous?.content ?? "", open: true });
          agUiActiveMessageId = messageId;
        } else if (candidateAgUiType === "TEXT_MESSAGE_CONTENT") {
          const messageId = typeof data.messageId === "string" ? data.messageId : "";
          const delta = typeof data.delta === "string" ? data.delta : null;
          const message = agUiMessages.get(messageId);
          if (!message || !message.open || agUiActiveMessageId !== messageId || delta === null) {
            throw protocolError("TEXT_MESSAGE_CONTENT must extend the currently open message.");
          }
          message.content += delta;
          if (message.role === "assistant") {
            content += delta;
            onDelta(delta);
          }
        } else if (candidateAgUiType === "TEXT_MESSAGE_END") {
          const messageId = typeof data.messageId === "string" ? data.messageId : "";
          const message = agUiMessages.get(messageId);
          if (!message || !message.open || agUiActiveMessageId !== messageId) {
            throw protocolError("TEXT_MESSAGE_END must close the currently open message.");
          }
          message.open = false;
          agUiActiveMessageId = null;
        } else if (candidateAgUiType === "RUN_FINISHED") {
          if (agUiActiveMessageId !== null)
            throw protocolError("RUN_FINISHED arrived with an open message.");
          if (data.outcome !== undefined) {
            if (!data.outcome || typeof data.outcome !== "object" || Array.isArray(data.outcome)) {
              throw protocolError("RUN_FINISHED outcome must be an object.");
            }
            const outcomeType = (data.outcome as Record<string, unknown>).type;
            if (outcomeType === "cancelled") {
              throw new Error("The agent stopped before completing a response.");
            }
            if (outcomeType === "interrupt") {
              throw new Error("The agent needs more input before it can complete this response.");
            }
            if (outcomeType !== "success" && typeof outcomeType !== "string") {
              throw protocolError("RUN_FINISHED outcome type must be a string.");
            }
          }
          agUiRunClosed = true;
          terminalEventReceived = true;
        } else if (candidateAgUiType === "RUN_ERROR") {
          const message = typeof data.message === "string" ? data.message.trim() : "";
          if (!message) throw protocolError("RUN_ERROR must include a readable message.");
          throw new Error(message);
        }
      }
      onEvent({ type: "ag-ui", data: { ...data, type: candidateAgUiType } });
      return;
    }

    const unsupportedAgUiType = /^[A-Z][A-Z0-9_]+$/.test(declaredType)
      ? declaredType
      : eventName && /^[A-Z][A-Z0-9_]+$/.test(eventName)
        ? eventName
        : null;
    if (unsupportedAgUiType) {
      if (streamFormat === null)
        throw protocolError("the first event must be RUN_STARTED or RUN_ERROR.");
      if (streamFormat === "ag-ui") return;
    }

    if (
      streamFormat === "ag-ui" &&
      ["token", "done", "progress", "error"].includes(eventName ?? "")
    ) {
      throw protocolError("Sara and AG-UI events cannot be mixed.");
    }
    if (streamFormat === "ag-ui" && eventName && eventName !== "message") {
      // Sara-specific events are not part of the AG-UI subset accepted here.
      return;
    }
    if (
      eventName === "token" ||
      eventName === "done" ||
      eventName === "progress" ||
      eventName === "error"
    ) {
      if (streamFormat === "ag-ui") throw protocolError("Sara and AG-UI events cannot be mixed.");
      streamFormat = "sara";
    }
    onEvent({ type: eventName || "message", data });
    if (eventName === "done" && typeof data.content === "string") {
      finalContent = data.content;
    }
    if (eventName === "done") terminalEventReceived = true;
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
      for (const event of events) {
        handleEvent(event);
        if (terminalEventReceived) break;
      }
      if (terminalEventReceived) break;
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
  if (streamFormat === "ag-ui" && !agUiRunClosed) {
    throw protocolError("stream ended before RUN_FINISHED.");
  }
  if (streamFormat === "sara" && !terminalEventReceived) {
    throw protocolError("stream ended before completion.");
  }
  const resolvedContent = finalContent ?? content;
  if (!resolvedContent && !clarificationRequested) {
    throw new Error("The model returned an empty response.");
  }
  return resolvedContent;
}
