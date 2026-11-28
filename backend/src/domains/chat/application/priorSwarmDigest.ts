import {
  CHAT_AGENT_ARCHETYPES,
  type ChatAgentArchetype,
  type ChatSwarmDigest,
  type ConfidenceLevel,
} from "@charan-interiors/contracts";

interface StoredConversationReader {
  get(
    userId: string,
    conversationId: string
  ): Promise<{
    messages: Array<{ role: string; metadata: Record<string, unknown> }>;
  } | null>;
}

export function boundedStoredSwarmDigest(value: unknown): ChatSwarmDigest | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const agreedDecisions = Array.isArray(raw["agreedDecisions"])
    ? raw["agreedDecisions"]
        .flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const note = item as Record<string, unknown>;
          return typeof note["topic"] === "string" && typeof note["decision"] === "string"
            ? [{ topic: note["topic"].slice(0, 80), decision: note["decision"].slice(0, 240) }]
            : [];
        })
        .slice(0, 6)
    : [];
  const agentTakeaways = Array.isArray(raw["agentTakeaways"])
    ? raw["agentTakeaways"]
        .flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const row = item as Record<string, unknown>;
          if (typeof row["title"] !== "string" || typeof row["takeaway"] !== "string") return [];
          const archetype = CHAT_AGENT_ARCHETYPES.includes(row["archetype"] as ChatAgentArchetype)
            ? (row["archetype"] as ChatAgentArchetype)
            : undefined;
          const confidence: ConfidenceLevel | undefined =
            row["confidence"] === "high" ||
            row["confidence"] === "medium" ||
            row["confidence"] === "low"
              ? row["confidence"]
              : undefined;
          return [
            {
              title: row["title"].slice(0, 100),
              ...(archetype ? { archetype } : {}),
              ...(typeof row["decisionAxis"] === "string"
                ? { decisionAxis: row["decisionAxis"].slice(0, 80) }
                : {}),
              ...(confidence ? { confidence } : {}),
              takeaway: row["takeaway"].slice(0, 180),
            },
          ];
        })
        .slice(0, 4)
    : [];
  const unresolvedCaveats = Array.isArray(raw["unresolvedCaveats"])
    ? raw["unresolvedCaveats"]
        .filter((item): item is string => typeof item === "string")
        .slice(0, 4)
        .map((item) => item.slice(0, 160))
    : [];
  return agreedDecisions.length || agentTakeaways.length || unresolvedCaveats.length
    ? { agreedDecisions, agentTakeaways, unresolvedCaveats }
    : undefined;
}

export async function loadPriorSwarmDigest(
  reader: StoredConversationReader,
  authenticatedUserId: string | undefined,
  conversationId: string | undefined
): Promise<ChatSwarmDigest | undefined> {
  if (!authenticatedUserId || !conversationId) return undefined;
  const conversation = await reader.get(authenticatedUserId, conversationId);
  const latestAssistant = [...(conversation?.messages ?? [])]
    .reverse()
    .find((message) => message.role === "assistant");
  const swarmState = latestAssistant?.metadata["swarmState"];
  if (!swarmState || typeof swarmState !== "object") return undefined;
  return boundedStoredSwarmDigest((swarmState as Record<string, unknown>)["digest"]);
}
