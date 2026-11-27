import { randomUUID } from "node:crypto";
import type {
  ChatAgentMessage,
  ChatMessage,
  ChatProgressEvent,
  ChatRequest,
  ChatSubagentNode,
  ChatSwarmState,
} from "@charan-interiors/contracts";
import {
  generateMultiProviderChat,
  generateMultiProviderChatStream,
  type LlmGenerateParams,
  type LlmGenerateResult,
} from "../providers/llm.service.js";

const SWARM_ACTIVATION_REGEX =
  /\b(swarm|subagent|sub-agent|multi-agent|multiagent|agent\s+coordination|release\s+(?:a\s+)?(?:swarm|agents?|specialists?)|spawn\s+(?:a\s+)?(?:swarm|agents?|specialists?)|specialist\s+(?:swarm|panel|team|agents?)|have\s+(?:them|the\s+agents?|specialists?)\s+(?:debate|discuss|coordinate|collaborate|talk))\b/i;

const MAX_SPECIALIST_AGENTS = 4;
const MIN_SPECIALIST_AGENTS = 2;

export interface SwarmLlmDeps {
  generateChat: (params: LlmGenerateParams) => Promise<LlmGenerateResult>;
  generateChatStream: (
    params: LlmGenerateParams,
    onDelta: (delta: string) => void
  ) => Promise<LlmGenerateResult>;
}

const DEFAULT_SWARM_DEPS: SwarmLlmDeps = {
  generateChat: generateMultiProviderChat,
  generateChatStream: generateMultiProviderChatStream,
};

export interface RunAgentSwarmParams {
  payload: ChatRequest;
  baseParams: Omit<LlmGenerateParams, "messages" | "systemInstruction">;
  systemInstruction: string;
  onProgress?: ((event: ChatProgressEvent) => void) | undefined;
  onDelta?: ((delta: string) => void) | undefined;
  deps?: SwarmLlmDeps | undefined;
}

export interface RunAgentSwarmResult {
  text: string;
  modelUsed: string;
  providerUsed: LlmGenerateResult["providerUsed"];
  finishReason?: string | undefined;
  swarmState: ChatSwarmState;
  thoughtDetails: string[];
}

interface PlannedSpecialist {
  id: string;
  name: string;
  role: string;
  objective: string;
}

/**
 * Determines whether a chat request should activate multi-agent swarm orchestration.
 */
export function shouldActivateAgentSwarm(
  payload: ChatRequest,
  options?: { promptTier?: "full" | "voice" }
): boolean {
  const promptTier =
    options?.promptTier ||
    payload.promptTier ||
    ((payload.context as { promptTier?: unknown } | undefined)?.promptTier === "voice"
      ? "voice"
      : "full");
  if (promptTier === "voice") return false;
  if (payload.swarmMode === "off") return false;
  if (payload.swarmMode === "swarm") return true;

  const latestUserMessage =
    [...payload.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  return SWARM_ACTIVATION_REGEX.test(latestUserMessage);
}

function sanitizeAgentId(raw: string, index: number): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return cleaned || `specialist-${index + 1}`;
}

function buildFallbackSpecialists(userQuery: string): {
  goal: string;
  specialists: PlannedSpecialist[];
  planningFallback: true;
} {
  const compactGoal = userQuery.replace(/\s+/g, " ").trim().slice(0, 140) || "Analyze user request";
  return {
    goal: compactGoal,
    planningFallback: true,
    specialists: [
      {
        id: "domain-architect",
        name: "Domain Architect",
        role: "Core concepts, first principles, and structural mental models",
        objective: "Break down the foundational architecture, mechanisms, and key trade-offs.",
      },
      {
        id: "edge-case-auditor",
        name: "Edge-Case & Risk Auditor",
        role: "Failure modes, security, and hidden constraints",
        objective: "Identify edge cases, bottlenecks, failure modes, and common misconceptions.",
      },
      {
        id: "practical-synthesizer",
        name: "Applied Systems Specialist",
        role: "Real-world implementation, examples, and decision criteria",
        objective: "Provide concrete implementation patterns, benchmarks, and practical guidance.",
      },
    ],
  };
}

function parsePlannerResponse(
  rawText: string,
  userQuery: string
): { goal: string; specialists: PlannedSpecialist[]; planningFallback: boolean } {
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return buildFallbackSpecialists(userQuery);
  }
  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      goal?: unknown;
      specialists?: unknown;
    };
    if (!Array.isArray(parsed.specialists) || parsed.specialists.length < MIN_SPECIALIST_AGENTS) {
      return buildFallbackSpecialists(userQuery);
    }

    const usedIds = new Set<string>();
    const specialists: PlannedSpecialist[] = [];
    for (let i = 0; i < Math.min(parsed.specialists.length, MAX_SPECIALIST_AGENTS); i += 1) {
      const item = parsed.specialists[i];
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const name = typeof record.name === "string" ? record.name.trim().slice(0, 60) : "";
      const role = typeof record.role === "string" ? record.role.trim().slice(0, 140) : "";
      const objective =
        typeof record.objective === "string" ? record.objective.trim().slice(0, 280) : "";
      if (!name || !objective) continue;
      let id = sanitizeAgentId(typeof record.id === "string" ? record.id : name, i);
      while (usedIds.has(id)) {
        id = `${id}-${i + 1}`.slice(0, 32);
      }
      usedIds.add(id);
      specialists.push({
        id,
        name,
        role: role || name,
        objective,
      });
    }

    if (specialists.length < MIN_SPECIALIST_AGENTS) {
      return buildFallbackSpecialists(userQuery);
    }

    const goal =
      typeof parsed.goal === "string" && parsed.goal.trim()
        ? parsed.goal.trim().slice(0, 160)
        : buildFallbackSpecialists(userQuery).goal;
    return { goal, specialists, planningFallback: false };
  } catch {
    return buildFallbackSpecialists(userQuery);
  }
}

function summarizeText(text: string, maxLength = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

function parseCoordinationResponse(
  rawText: string,
  peerIds: string[]
): { targetAgentId: string; message: string } {
  const fallbackTarget = peerIds[0] ?? "coordinator";
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      const rawTarget = typeof parsed.targetAgentId === "string" ? parsed.targetAgentId.trim() : "";
      const targetAgentId =
        rawTarget === "coordinator" || peerIds.includes(rawTarget) ? rawTarget : fallbackTarget;
      const message =
        typeof parsed.message === "string" && parsed.message.trim()
          ? parsed.message.trim().slice(0, 600)
          : summarizeText(rawText, 400);
      return { targetAgentId, message };
    } catch {
      // Fall through to raw text summary
    }
  }
  return {
    targetAgentId: fallbackTarget,
    message: summarizeText(rawText, 400),
  };
}

/**
 * Executes a full multi-agent swarm lifecycle:
 * 1. Coordinator decomposes the goal into 2–4 specialist subagents.
 * 2. Specialist subagents execute in parallel and report findings.
 * 3. Specialists coordinate in Round 2 (peer critique, edge-case checks, handoffs).
 * 4. Coordinator synthesizes the final response (streamed when `onDelta` is provided).
 */
export async function runAgentSwarmOrchestration(
  params: RunAgentSwarmParams
): Promise<RunAgentSwarmResult> {
  const deps = params.deps ?? DEFAULT_SWARM_DEPS;
  const swarmId = `swarm-${randomUUID().slice(0, 8)}`;
  const latestUserMessage =
    [...params.payload.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const recentHistory: ChatMessage[] = params.payload.messages.slice(-6);
  const thoughtDetails: string[] = [];

  // Phase 1: Coordinator plans specialist subagents
  params.onProgress?.({
    type: "status",
    summary: "Coordinator decomposing task into specialist subagents",
    kind: "step",
  });
  params.onProgress?.({
    type: "swarm_started",
    swarmId,
    goal:
      latestUserMessage.replace(/\s+/g, " ").trim().slice(0, 160) ||
      "Coordinate specialist analysis",
    agents: [],
  });

  const plannerPrompt = `You are Sara's Swarm Coordinator.
Decompose the user's request into 3 distinct, non-overlapping specialist subagents tailored to the exact subject matter (2 to 4 specialists max).
Return ONLY valid JSON with this exact schema:
{
  "goal": "Concise 1-sentence goal for the swarm",
  "specialists": [
    {
      "id": "lowercase-slug",
      "name": "Specialist Name",
      "role": "Short role description",
      "objective": "Specific atomic responsibility this specialist owns"
    }
  ]
}`;

  let planResult: {
    goal: string;
    specialists: PlannedSpecialist[];
    planningFallback: boolean;
  };
  try {
    const planned = await deps.generateChat({
      ...params.baseParams,
      messages: [
        {
          role: "user",
          content: `User request to decompose:\n${latestUserMessage}`,
        },
      ],
      systemInstruction: plannerPrompt,
      responseFormat: "json",
    });
    planResult = parsePlannerResponse(planned.text, latestUserMessage);
  } catch {
    planResult = buildFallbackSpecialists(latestUserMessage);
  }

  const agents: ChatSubagentNode[] = planResult.specialists.map((spec) => ({
    id: spec.id,
    name: spec.name,
    role: spec.role,
    objective: spec.objective,
    status: "queued",
  }));
  const messages: ChatAgentMessage[] = [];

  params.onProgress?.({
    type: "swarm_started",
    swarmId,
    goal: planResult.goal,
    agents: agents.map((a) => ({ ...a })),
    planningFallback: planResult.planningFallback,
  });
  if (planResult.planningFallback) {
    thoughtDetails.push(
      "Coordinator planning failed validation; used the built-in specialist plan."
    );
  }
  thoughtDetails.push(
    `Swarm [${swarmId}]: Planned ${agents.length} specialist subagents (${agents.map((a) => a.name).join(", ")}).`
  );

  // Phase 2: Parallel Specialist Subagent Execution (Round 1)
  params.onProgress?.({ type: "swarm_phase", swarmId, phase: "spawning" });

  const round1Reports = new Map<string, string>();
  await Promise.all(
    agents.map(async (agent) => {
      const startedAt = Date.now();
      agent.status = "running";
      params.onProgress?.({
        type: "swarm_agent_update",
        swarmId,
        agent: { ...agent },
      });

      const specialistSystem = `You are specialist subagent "${agent.name}" (${agent.role}) inside Sara's multi-agent swarm.
Your sole atomic responsibility: ${agent.objective}
Do NOT attempt to write the final user-facing essay. Provide a dense, accurate, well-structured specialist brief (max 250 words) with concrete mechanics, trade-offs, or findings strictly within your specialty.`;

      try {
        const res = await deps.generateChat({
          ...params.baseParams,
          messages: recentHistory,
          systemInstruction: specialistSystem,
        });
        const durationMs = Date.now() - startedAt;
        const report = res.text.replace(/\r\n/g, "\n").trim();
        if (!report) throw new Error("Specialist returned an empty report.");
        agent.status = "completed";
        agent.durationMs = durationMs;
        agent.summary = report.slice(0, 4_000);
        round1Reports.set(agent.id, report);

        params.onProgress?.({
          type: "swarm_agent_update",
          swarmId,
          agent: { ...agent },
        });

        const msg: ChatAgentMessage = {
          id: `${swarmId}-r1-${agent.id}`,
          from: agent.id,
          to: "coordinator",
          round: 1,
          content: summarizeText(report, 450),
        };
        messages.push(msg);
        params.onProgress?.({ type: "swarm_message", swarmId, message: msg });
        thoughtDetails.push(
          `Subagent [${agent.name}]: Completed Round 1 analysis in ${Math.max(1, Math.round(durationMs / 1000))}s.`
        );
      } catch (err) {
        const durationMs = Date.now() - startedAt;
        agent.status = "failed";
        agent.durationMs = durationMs;
        agent.summary = err instanceof Error ? err.message.slice(0, 140) : "Subagent failed";
        params.onProgress?.({
          type: "swarm_agent_update",
          swarmId,
          agent: { ...agent },
        });
        thoughtDetails.push(`Subagent [${agent.name}]: Failed (${agent.summary}).`);
      }
    })
  );

  const completedAgents = agents.filter((a) => a.status === "completed");
  if (completedAgents.length === 0) {
    throw new Error("All specialist subagents failed to complete their analysis.");
  }

  // Phase 3: Inter-Agent Coordination & Peer Deliberation (Round 2)
  if (completedAgents.length >= 2) {
    params.onProgress?.({ type: "swarm_phase", swarmId, phase: "deliberating" });

    for (const agent of completedAgents) {
      agent.reviewStatus = "pending";
      params.onProgress?.({
        type: "swarm_agent_update",
        swarmId,
        agent: { ...agent },
      });
    }

    await Promise.all(
      completedAgents.map(async (agent) => {
        const peers = completedAgents.filter((p) => p.id !== agent.id);
        const peerIds = peers.map((p) => p.id);
        const peerBriefs = peers
          .map(
            (p) =>
              `[${p.id} — ${p.name}]:\n${(round1Reports.get(p.id) ?? p.summary ?? "").slice(0, 1200)}`
          )
          .join("\n\n");

        const coordPrompt = `You are specialist subagent "${agent.name}" (${agent.role}).
Review your peer specialists' Round 1 reports and send ONE concise coordination message (a challenge, edge-case correction, agreement, or synthesis handoff) to the most relevant peer (${peerIds.join(", ")}) or "coordinator".
Return ONLY valid JSON:
{
  "targetAgentId": "${peerIds[0]}",
  "message": "1-3 concise sentences directly addressing the peer's finding."
}`;

        try {
          const coordRes = await deps.generateChat({
            ...params.baseParams,
            messages: [
              {
                role: "user",
                content: `User Question: ${latestUserMessage}\n\nYour Round 1 Report:\n${(round1Reports.get(agent.id) ?? "").slice(0, 1000)}\n\nPeer Reports:\n${peerBriefs}`,
              },
            ],
            systemInstruction: coordPrompt,
            responseFormat: "json",
          });
          const parsed = parseCoordinationResponse(coordRes.text, peerIds);
          if (!parsed.message.trim()) throw new Error("Peer review returned an empty message.");
          const msg: ChatAgentMessage = {
            id: `${swarmId}-r2-${agent.id}`,
            from: agent.id,
            to: parsed.targetAgentId,
            round: 2,
            content: parsed.message,
          };
          messages.push(msg);
          agent.reviewStatus = "completed";
          params.onProgress?.({ type: "swarm_message", swarmId, message: msg });
          params.onProgress?.({
            type: "swarm_agent_update",
            swarmId,
            agent: { ...agent },
          });
        } catch {
          agent.reviewStatus = "failed";
          params.onProgress?.({
            type: "swarm_agent_update",
            swarmId,
            agent: { ...agent },
          });
        }
      })
    );
    const peerMessageCount = messages.filter((message) => message.round === 2).length;
    const failedReviewCount = completedAgents.length - peerMessageCount;
    thoughtDetails.push(
      `Swarm [${swarmId}]: Round 2 recorded ${peerMessageCount} peer messages; ${failedReviewCount} peer review${failedReviewCount === 1 ? "" : "s"} failed.`
    );
  } else {
    for (const agent of completedAgents) agent.reviewStatus = "not_required";
  }

  // Phase 4: Coordinator Synthesis
  params.onProgress?.({ type: "swarm_phase", swarmId, phase: "synthesizing" });

  const dossier = [
    `Swarm Goal: ${planResult.goal}`,
    "",
    "### Round 1 — Specialist Subagent Reports",
    ...completedAgents.map(
      (a) => `#### ${a.name} (${a.role})\n${round1Reports.get(a.id) ?? a.summary ?? ""}`
    ),
    "",
    "### Round 2 — Inter-Agent Coordination & Peer Critique",
    ...messages.filter((m) => m.round === 2).map((m) => `- **${m.from} → ${m.to}**: ${m.content}`),
  ].join("\n");

  const synthesisSystemInstruction = `${params.systemInstruction}

<multi_agent_swarm_dossier>
You are the Coordinator (Sara) synthesizing the verified outputs of your specialist subagent swarm.
Integrate their Round 1 specialist insights and Round 2 peer critiques into one cohesive, authoritative, crystal-clear response for the user.
Do not invent agent perspectives, disagreements, handoffs, or findings. Attribute claims only to reports or peer messages present in this dossier. If the reports do not disagree, do not manufacture a disagreement. If an agent report or peer message is missing, do not imply that agent completed that work.
Briefly attribute key specialist perspectives or resolved tensions where helpful, without exposing raw internal JSON or tool boilerplate.

${dossier}
</multi_agent_swarm_dossier>`;

  const synthesisParams: LlmGenerateParams = {
    ...params.baseParams,
    messages: params.payload.messages,
    systemInstruction: synthesisSystemInstruction,
  };

  const finalGeneration = params.onDelta
    ? await deps.generateChatStream(synthesisParams, params.onDelta)
    : await deps.generateChat(synthesisParams);

  params.onProgress?.({ type: "swarm_phase", swarmId, phase: "completed" });
  thoughtDetails.push(
    `Swarm [${swarmId}]: Coordinator synthesized final answer via ${finalGeneration.providerUsed.toUpperCase()} (${finalGeneration.modelUsed}).`
  );

  const swarmState: ChatSwarmState = {
    swarmId,
    goal: planResult.goal,
    phase: "completed",
    planningFallback: planResult.planningFallback,
    agents,
    messages,
  };

  return {
    text: finalGeneration.text,
    modelUsed: finalGeneration.modelUsed,
    providerUsed: finalGeneration.providerUsed,
    finishReason: finalGeneration.finishReason,
    swarmState,
    thoughtDetails,
  };
}
