import {
  ChatPreferencesSchema,
  type ChatPreferences,
  type UpdateChatPreferencesRequest,
} from "@charan-interiors/contracts";
import { authenticatedChatFetch } from "../../../app/api/chatApi";

const PREFERENCES_PATH = "/api/chat/preferences";

async function readPreferences(response: Response): Promise<ChatPreferences> {
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : "Could not load custom instructions.";
    throw new Error(message);
  }
  const parsed = ChatPreferencesSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("The custom instructions response was not readable.");
  }
  return parsed.data;
}

export async function fetchChatPreferences(expectedUserId?: string): Promise<ChatPreferences> {
  const response = await authenticatedChatFetch(PREFERENCES_PATH, {}, expectedUserId);
  return readPreferences(response);
}

export async function saveChatPreferences(
  customInstructions: string,
  expectedUserId?: string
): Promise<ChatPreferences> {
  const request: UpdateChatPreferencesRequest = { customInstructions };
  const response = await authenticatedChatFetch(
    PREFERENCES_PATH,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    },
    expectedUserId
  );
  return readPreferences(response);
}
