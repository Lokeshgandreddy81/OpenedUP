import type {
  ChatAgentMessage,
  ChatAgentToolEvent,
  ChatClarificationRequest,
  ChatProgressTask,
  ChatSubagentNode,
  ChatSwarmPhase,
  ChatSwarmState,
  ConfidenceLevel,
  EnvelopeParseStatus,
  PlannedDecisionAxis,
  SpecialistEnvelope,
} from "@charan-interiors/contracts";

export type LiveChatProgress =
  | { mode: "status"; summary: string }
  | { mode: "tasks"; tasks: ChatProgressTask[] }
  | { mode: "swarm"; swarm: ChatSwarmState };

const SWARM_PHASES = new Set<ChatSwarmPhase>([
  "planning",
  "spawning",
  "deliberating",
  "handoffs",
  "synthesizing",
  "completed",
  "failed",
  "cancelled",
]);
const SUBAGENT_STATUSES = new Set([
  "queued",
  "running",
  "completed",
  "released",
  "failed",
  "timed_out",
  "cancelled",
]);
const REVIEW_STATUSES = new Set(["pending", "completed", "failed", "not_required"]);

function normalizeDecisionAxis(value: unknown): PlannedDecisionAxis | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const axis = value as Record<string, unknown>;
  if (
    typeof axis.axisId !== "string" ||
    typeof axis.question !== "string" ||
    !Array.isArray(axis.allowedPositions)
  )
    return null;
  const allowedPositions = axis.allowedPositions
    .filter(
      (position): position is string => typeof position === "string" && Boolean(position.trim())
    )
    .slice(0, 4)
    .map((position) => position.slice(0, 48));
  return allowedPositions.length >= 2
    ? { axisId: axis.axisId.slice(0, 48), question: axis.question.slice(0, 180), allowedPositions }
    : null;
}

function normalizeSpecialistEnvelope(value: unknown): SpecialistEnvelope | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const envelope = value as Record<string, unknown>;
  const confidence = envelope.confidence;
  const parseStatus = envelope.parseStatus;
  if (
    (confidence !== "high" && confidence !== "medium" && confidence !== "low") ||
    (parseStatus !== "strict_json" &&
      parseStatus !== "repaired_json" &&
      parseStatus !== "prose_fallback") ||
    typeof envelope.headline !== "string" ||
    typeof envelope.conclusion !== "string" ||
    typeof envelope.hasBlockingGap !== "boolean" ||
    !Array.isArray(envelope.keyPoints) ||
    !Array.isArray(envelope.assumptions) ||
    !Array.isArray(envelope.gaps)
  )
    return null;
  const keyPoints = envelope.keyPoints.slice(0, 5).flatMap((value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const point = value as Record<string, unknown>;
    if (
      typeof point.claim !== "string" ||
      (point.basis !== "user_context" &&
        point.basis !== "reasoning" &&
        point.basis !== "assumption") ||
      (point.confidence !== "high" && point.confidence !== "medium" && point.confidence !== "low")
    )
      return [];
    return [
      {
        claim: point.claim.slice(0, 220),
        basis: point.basis as SpecialistEnvelope["keyPoints"][number]["basis"],
        confidence: point.confidence as ConfidenceLevel,
      },
    ];
  });
  const cleanStrings = (items: unknown[], limit: number) =>
    items
      .filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
      .slice(0, limit)
      .map((item) => item.trim().slice(0, 220));
  const rawAxis = envelope.axisPosition;
  const axisPosition =
    rawAxis && typeof rawAxis === "object" && !Array.isArray(rawAxis)
      ? (rawAxis as Record<string, unknown>)
      : null;
  const normalized: SpecialistEnvelope = {
    confidence: confidence as ConfidenceLevel,
    unverifiedAssumptionsCount: Math.max(0, Number(envelope.unverifiedAssumptionsCount) || 0),
    hasBlockingGap: envelope.hasBlockingGap,
    axisPosition:
      axisPosition &&
      typeof axisPosition.axisId === "string" &&
      typeof axisPosition.position === "string"
        ? { axisId: axisPosition.axisId.slice(0, 48), position: axisPosition.position.slice(0, 48) }
        : null,
    headline: envelope.headline.slice(0, 180),
    conclusion: envelope.conclusion.slice(0, 900),
    keyPoints,
    assumptions: cleanStrings(envelope.assumptions, 4),
    gaps: cleanStrings(envelope.gaps, 3),
    parseStatus: parseStatus as EnvelopeParseStatus,
    ...(parseStatus === "prose_fallback" && typeof envelope.rawFallbackText === "string"
      ? { rawFallbackText: envelope.rawFallbackText.slice(0, 4_000) }
      : {}),
  };
  return normalized;
}

export function normalizeChatSwarmState(value: unknown): ChatSwarmState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.swarmId !== "string" ||
    !candidate.swarmId.trim() ||
    typeof candidate.goal !== "string" ||
    typeof candidate.phase !== "string" ||
    !SWARM_PHASES.has(candidate.phase as ChatSwarmPhase) ||
    (candidate.planningFallback !== undefined && typeof candidate.planningFallback !== "boolean") ||
    !Array.isArray(candidate.agents) ||
    candidate.agents.length > 8
  ) {
    return null;
  }

  const agents: ChatSubagentNode[] = [];
  for (const rawAgent of candidate.agents) {
    if (!rawAgent || typeof rawAgent !== "object" || Array.isArray(rawAgent)) return null;
    const agent = rawAgent as Record<string, unknown>;
    if (
      typeof agent.id !== "string" ||
      !agent.id.trim() ||
      typeof agent.name !== "string" ||
      typeof agent.role !== "string" ||
      typeof agent.objective !== "string" ||
      (agent.delegatedInstruction !== undefined &&
        typeof agent.delegatedInstruction !== "string") ||
      typeof agent.status !== "string" ||
      !SUBAGENT_STATUSES.has(agent.status) ||
      (agent.reviewStatus !== undefined &&
        (typeof agent.reviewStatus !== "string" || !REVIEW_STATUSES.has(agent.reviewStatus)))
    ) {
      return null;
    }
    const decisionAxis =
      agent.decisionAxis === null ? null : normalizeDecisionAxis(agent.decisionAxis);
    const specialistResult = normalizeSpecialistEnvelope(agent.specialistResult);
    const toolSummaryCandidate = agent.toolSummary;
    let toolSummary: ChatSubagentNode["toolSummary"];
    if (
      toolSummaryCandidate &&
      typeof toolSummaryCandidate === "object" &&
      !Array.isArray(toolSummaryCandidate)
    ) {
      const summary = toolSummaryCandidate as Record<string, unknown>;
      if (
        typeof summary.calls === "number" &&
        Number.isInteger(summary.calls) &&
        summary.calls > 0 &&
        summary.calls <= 100 &&
        typeof summary.grounded === "number" &&
        Number.isInteger(summary.grounded) &&
        summary.grounded >= 0 &&
        summary.grounded <= summary.calls &&
        typeof summary.partialEvidence === "boolean"
      ) {
        toolSummary = {
          calls: summary.calls,
          grounded: summary.grounded,
          partialEvidence: summary.partialEvidence,
        };
      }
    }
    agents.push({
      id: agent.id,
      name: agent.name,
      role: agent.role,
      objective: agent.objective,
      ...(Array.isArray(agent.doNotCover)
        ? {
            doNotCover: agent.doNotCover
              .filter((item): item is string => typeof item === "string")
              .slice(0, 4)
              .map((item) => item.slice(0, 160)),
          }
        : {}),
      ...(decisionAxis !== null
        ? { decisionAxis }
        : agent.decisionAxis === null
          ? { decisionAxis: null }
          : {}),
      ...(typeof agent.delegatedInstruction === "string"
        ? { delegatedInstruction: agent.delegatedInstruction.slice(0, 4_000) }
        : {}),
      status: agent.status as ChatSubagentNode["status"],
      ...(typeof agent.reviewStatus === "string"
        ? { reviewStatus: agent.reviewStatus as NonNullable<ChatSubagentNode["reviewStatus"]> }
        : {}),
      ...(typeof agent.summary === "string" ? { summary: agent.summary.slice(0, 4_000) } : {}),
      ...(specialistResult ? { specialistResult } : {}),
      ...(toolSummary ? { toolSummary } : {}),
      ...(typeof agent.releaseReason === "string"
        ? { releaseReason: agent.releaseReason.slice(0, 280) }
        : {}),
      ...(typeof agent.durationMs === "number" &&
      Number.isFinite(agent.durationMs) &&
      agent.durationMs >= 0
        ? { durationMs: agent.durationMs }
        : {}),
    });
  }

  const delegatedContext: NonNullable<ChatSwarmState["delegatedContext"]> = [];
  if (candidate.delegatedContext !== undefined) {
    if (!Array.isArray(candidate.delegatedContext) || candidate.delegatedContext.length > 6)
      return null;
    for (const rawMessage of candidate.delegatedContext) {
      if (!rawMessage || typeof rawMessage !== "object" || Array.isArray(rawMessage)) return null;
      const message = rawMessage as Record<string, unknown>;
      if (
        (message.role !== "user" && message.role !== "assistant") ||
        typeof message.content !== "string"
      )
        return null;
      delegatedContext.push({ role: message.role, content: message.content.slice(0, 40_000) });
    }
  }
  if (candidate.toolsAvailable !== undefined && typeof candidate.toolsAvailable !== "boolean")
    return null;

  if (!Array.isArray(candidate.messages) || candidate.messages.length > 32) return null;
  const messages: ChatAgentMessage[] = [];
  for (const rawMessage of candidate.messages) {
    if (!rawMessage || typeof rawMessage !== "object" || Array.isArray(rawMessage)) return null;
    const message = rawMessage as Record<string, unknown>;
    if (
      typeof message.id !== "string" ||
      typeof message.from !== "string" ||
      typeof message.to !== "string" ||
      typeof message.round !== "number" ||
      !Number.isInteger(message.round) ||
      message.round < 1 ||
      typeof message.content !== "string" ||
      (message.status !== undefined &&
        message.status !== "sent" &&
        message.status !== "completed" &&
        message.status !== "failed")
    ) {
      return null;
    }
    messages.push({
      id: message.id,
      from: message.from,
      to: message.to,
      round: message.round,
      content: message.content.slice(0, 1_000),
      ...(message.kind === "update" || message.kind === "verification"
        ? { kind: message.kind }
        : {}),
      ...(message.status === "sent" || message.status === "completed" || message.status === "failed"
        ? { status: message.status }
        : {}),
    });
  }

  const toolEvents: ChatAgentToolEvent[] = [];
  if (candidate.toolEvents !== undefined) {
    if (!Array.isArray(candidate.toolEvents) || candidate.toolEvents.length > 64) return null;
    for (const rawToolEvent of candidate.toolEvents) {
      if (!rawToolEvent || typeof rawToolEvent !== "object" || Array.isArray(rawToolEvent))
        return null;
      const event = rawToolEvent as Record<string, unknown>;
      if (
        typeof event.id !== "string" ||
        typeof event.agentId !== "string" ||
        typeof event.toolName !== "string" ||
        typeof event.summary !== "string" ||
        (event.status !== "running" && event.status !== "completed" && event.status !== "failed")
      )
        return null;
      toolEvents.push({
        id: event.id,
        agentId: event.agentId,
        toolName: event.toolName,
        status: event.status,
        summary: event.summary.slice(0, 240),
        ...(typeof event.durationMs === "number" &&
        Number.isFinite(event.durationMs) &&
        event.durationMs >= 0
          ? { durationMs: event.durationMs }
          : {}),
      });
    }
  }

  return {
    swarmId: candidate.swarmId,
    goal: candidate.goal.slice(0, 160),
    phase: candidate.phase as ChatSwarmPhase,
    ...(typeof candidate.planningFallback === "boolean"
      ? { planningFallback: candidate.planningFallback }
      : {}),
    ...(candidate.delegatedContext !== undefined ? { delegatedContext } : {}),
    ...(typeof candidate.toolsAvailable === "boolean"
      ? { toolsAvailable: candidate.toolsAvailable }
      : {}),
    agents,
    messages,
    toolEvents,
  };
}

const SIMPLE_THINKING_LABELS = [
  "Reading your question",
  "Framing a clear response",
  "Working through the details",
  "Organizing the key points",
  "Putting the answer together",
  "Finding the clearest way to explain it",
  "Shaping a focused reply",
  "Preparing the useful details",
  "Building a clear explanation",
  "Connecting the main ideas",
  "Working on your answer",
  "Laying out the response",
  "Bringing the important points forward",
  "Making the explanation easy to follow",
  "Gathering the answer’s main ideas",
  "Composing a helpful response",
  "Sorting through the details",
  "Choosing a clear structure",
  "Developing the explanation",
  "Pulling the key information together",
  "Preparing a thoughtful answer",
  "Working toward a concise explanation",
  "Arranging the response clearly",
  "Turning the question into an answer",
  "Putting the essentials first",
  "Forming a direct response",
  "Connecting details to the question",
  "Writing the answer clearly",
  "Focusing on what matters most",
  "Developing the key points",
  "Creating a useful explanation",
  "Bringing the response into focus",
  "Working out a helpful way to present this",
  "Preparing the main takeaways",
  "Structuring the answer for clarity",
  "Building the response step by step",
  "Finding the right level of detail",
  "Putting the reasoning into plain language",
  "Drafting a clear reply",
  "Making the key idea easy to see",
  "Gathering the pieces of the answer",
  "Giving the response a clear shape",
  "Working through your request",
  "Preparing a well-focused answer",
  "Bringing the details into order",
  "Writing a response that gets to the point",
  "Clarifying the central idea",
  "Setting up the explanation",
  "Making room for the useful context",
  "Putting the answer in context",
  "Developing a clear line of explanation",
  "Tuning the response to your question",
  "Keeping the answer focused",
  "Preparing the supporting details",
  "Making the response easy to scan",
  "Exploring a clear way to explain this",
  "Working through the question’s context",
  "Organizing a helpful response",
  "Bringing the key ideas into focus",
  "Developing a direct explanation",
  "Shaping the response around your question",
  "Working on the most useful details",
  "Building a clear path through the answer",
  "Preparing a response that is easy to follow",
] as const;

export const SIMPLE_THINKING_LABEL_COUNT = SIMPLE_THINKING_LABELS.length;
export const SIMPLE_THINKING_LABEL_INTERVAL_SECONDS = 1.5;

/** Returns a stable per-reply permutation so simple status copy varies without implying task completion. */
export function getSimpleThinkingLabel(elapsedSeconds: number, seed: number): string {
  const labels = [...SIMPLE_THINKING_LABELS];
  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  for (let index = labels.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [labels[index], labels[swapIndex]] = [labels[swapIndex]!, labels[index]!];
  }
  const labelIndex = Math.floor(
    Math.max(0, elapsedSeconds) / SIMPLE_THINKING_LABEL_INTERVAL_SECONDS
  );
  return labels[labelIndex % labels.length]!;
}

function validTasks(value: unknown): ChatProgressTask[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > 8) return null;
  const ids = new Set<string>();
  const tasks: ChatProgressTask[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id !== "string" ||
      !/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(candidate.id) ||
      typeof candidate.title !== "string" ||
      candidate.title.trim().length < 3 ||
      ids.has(candidate.id)
    ) {
      return null;
    }
    ids.add(candidate.id);
    tasks.push({
      id: candidate.id,
      title: candidate.title.trim().slice(0, 80),
      status: "pending",
    });
  }
  return tasks;
}

export function applyChatProgressEvent(
  current: LiveChatProgress | null,
  raw: Record<string, unknown>
): LiveChatProgress | null {
  if (raw.type === "clarification") return current;
  if (raw.type === "swarm_started") {
    const swarmId = typeof raw.swarmId === "string" ? raw.swarmId : "";
    const goal = typeof raw.goal === "string" ? raw.goal : "";
    const agents = Array.isArray(raw.agents) ? raw.agents : [];
    const swarm = normalizeChatSwarmState({
      swarmId,
      goal,
      phase: "planning",
      ...(typeof raw.planningFallback === "boolean"
        ? { planningFallback: raw.planningFallback }
        : {}),
      ...(Array.isArray(raw.delegatedContext) ? { delegatedContext: raw.delegatedContext } : {}),
      ...(typeof raw.toolsAvailable === "boolean" ? { toolsAvailable: raw.toolsAvailable } : {}),
      agents,
      messages: [],
      toolEvents: [],
    });
    if (!swarm) return current;
    return {
      mode: "swarm",
      swarm,
    };
  }
  if (raw.type === "done") {
    const swarm = normalizeChatSwarmState(raw.swarmState);
    return swarm ? { mode: "swarm", swarm } : current;
  }
  if (raw.type === "swarm_phase") {
    if (!current || current.mode !== "swarm" || current.swarm.swarmId !== raw.swarmId) {
      return current;
    }
    const phase = raw.phase as ChatSwarmPhase;
    if (!SWARM_PHASES.has(phase)) return current;
    return {
      mode: "swarm",
      swarm: { ...current.swarm, phase },
    };
  }
  if (raw.type === "swarm_agent_update") {
    if (!current || current.mode !== "swarm" || current.swarm.swarmId !== raw.swarmId) {
      return current;
    }
    const normalized = normalizeChatSwarmState({
      ...current.swarm,
      agents: [raw.agent],
    });
    const updated = normalized?.agents[0];
    if (!updated?.id) return current;
    const exists = current.swarm.agents.some((a) => a.id === updated.id);
    if (!exists) return current;
    const agents = current.swarm.agents.map((a) =>
      a.id === updated.id ? { ...a, ...updated } : a
    );
    return {
      mode: "swarm",
      swarm: { ...current.swarm, agents },
    };
  }
  if (raw.type === "swarm_message") {
    if (!current || current.mode !== "swarm" || current.swarm.swarmId !== raw.swarmId) {
      return current;
    }
    const msg = raw.message as ChatAgentMessage | undefined;
    if (!msg?.id) return current;
    const exists = current.swarm.messages.some((m) => m.id === msg.id);
    return {
      mode: "swarm",
      swarm: {
        ...current.swarm,
        messages: exists
          ? current.swarm.messages.map((message) =>
              message.id === msg.id ? { ...message, ...msg } : message
            )
          : [...current.swarm.messages, msg],
      },
    };
  }
  if (raw.type === "swarm_tool_update") {
    if (!current || current.mode !== "swarm" || current.swarm.swarmId !== raw.swarmId)
      return current;
    if (current.swarm.toolsAvailable === false) return current;
    const candidate = raw.toolEvent;
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return current;
    const rawToolEvent = candidate as Record<string, unknown>;
    if (
      typeof rawToolEvent.id !== "string" ||
      !rawToolEvent.id ||
      typeof rawToolEvent.agentId !== "string" ||
      !rawToolEvent.agentId ||
      typeof rawToolEvent.toolName !== "string" ||
      !rawToolEvent.toolName ||
      typeof rawToolEvent.summary !== "string" ||
      (rawToolEvent.status !== "running" &&
        rawToolEvent.status !== "completed" &&
        rawToolEvent.status !== "failed")
    )
      return current;
    const event: ChatAgentToolEvent = {
      id: rawToolEvent.id,
      agentId: rawToolEvent.agentId,
      toolName: rawToolEvent.toolName.slice(0, 80),
      status: rawToolEvent.status,
      summary: rawToolEvent.summary.slice(0, 240),
      ...(typeof rawToolEvent.durationMs === "number" &&
      Number.isFinite(rawToolEvent.durationMs) &&
      rawToolEvent.durationMs >= 0
        ? { durationMs: rawToolEvent.durationMs }
        : {}),
    };
    const exists = current.swarm.toolEvents.some((toolEvent) => toolEvent.id === event.id);
    return {
      mode: "swarm",
      swarm: {
        ...current.swarm,
        toolEvents: exists
          ? current.swarm.toolEvents.map((toolEvent) =>
              toolEvent.id === event.id ? { ...toolEvent, ...event } : toolEvent
            )
          : [...current.swarm.toolEvents, event],
      },
    };
  }
  if (raw.type === "plan") {
    const tasks = validTasks(raw.tasks);
    return tasks ? { mode: "tasks", tasks } : current;
  }

  if (raw.type === "task") {
    if (!current || current.mode !== "tasks") return current;
    const taskId = typeof raw.taskId === "string" ? raw.taskId : "";
    const status = raw.status;
    if (status !== "in_progress" && status !== "completed") return current;
    const taskIndex = current.tasks.findIndex((task) => task.id === taskId);
    if (taskIndex < 0) return current;
    if (current.tasks.findIndex((task) => task.status !== "completed") !== taskIndex)
      return current;
    const task = current.tasks[taskIndex]!;
    if (status === "in_progress") {
      if (
        task.status !== "pending" ||
        current.tasks.some((item) => item.status === "in_progress")
      ) {
        return current;
      }
    } else if (task.status !== "in_progress") {
      return current;
    }
    const tasks = current.tasks.map((item, index) =>
      index === taskIndex ? { ...item, status: status as "in_progress" | "completed" } : item
    );
    return { mode: "tasks", tasks };
  }

  const summary = typeof raw.summary === "string" ? raw.summary.replace(/\s+/g, " ").trim() : "";
  if (
    !summary ||
    (raw.type === "status" && (current?.mode === "tasks" || current?.mode === "swarm"))
  ) {
    return current;
  }
  return { mode: "status", summary: summary.slice(0, 180) };
}

export function parseChatClarificationRequest(
  raw: Record<string, unknown>
): ChatClarificationRequest | null {
  if (raw.type !== "clarification" || !Array.isArray(raw.questions)) return null;
  if (raw.questions.length < 1 || raw.questions.length > 3) return null;
  const questions: ChatClarificationRequest["questions"] = [];
  const questionIds = new Set<string>();
  for (const value of raw.questions) {
    if (!value || typeof value !== "object") return null;
    const item = value as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    const prompt = typeof item.prompt === "string" ? item.prompt : "";
    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(id) || prompt.length < 8 || questionIds.has(id)) {
      return null;
    }
    if (!Array.isArray(item.options) || item.options.length < 2 || item.options.length > 5) {
      return null;
    }
    const optionIds = new Set<string>();
    const options: ChatClarificationRequest["questions"][number]["options"] = [];
    for (const rawOption of item.options) {
      if (!rawOption || typeof rawOption !== "object") return null;
      const option = rawOption as Record<string, unknown>;
      const optionId = typeof option.id === "string" ? option.id : "";
      const label = typeof option.label === "string" ? option.label : "";
      const description = typeof option.description === "string" ? option.description : undefined;
      if (
        !/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(optionId) ||
        !label.trim() ||
        optionIds.has(optionId)
      ) {
        return null;
      }
      optionIds.add(optionId);
      options.push({
        id: optionId,
        label: label.slice(0, 80),
        ...(description ? { description: description.slice(0, 120) } : {}),
      });
    }
    questionIds.add(id);
    questions.push({ id, prompt: prompt.slice(0, 180), options });
  }
  const title = typeof raw.title === "string" ? raw.title.slice(0, 80) : undefined;
  return { ...(title ? { title } : {}), questions };
}

export function getInitialChatProgress(): LiveChatProgress {
  return { mode: "status", summary: "Preparing your response" };
}

export function isComparisonWorkspaceStage(progress: LiveChatProgress | null): boolean {
  if (progress?.mode !== "status") return false;
  return /^(building comparison workspace|checking comparison format|repairing comparison format)$/i.test(
    progress.summary
  );
}

/**
 * Extracts a user-visible visual repair status from an SSE progress event
 * emitted by backend bounded repair (e.g. "Repairing visual formatting…").
 */
export function extractVisualRepairStatus(event: {
  type: string;
  data: Record<string, unknown>;
}): string | null {
  if (event.type !== "progress") return null;
  if (event.data.type !== "status") return null;
  const summary =
    typeof event.data.summary === "string" ? event.data.summary.replace(/\s+/g, " ").trim() : "";
  if (!summary || !/repair/i.test(summary)) return null;
  return summary.slice(0, 180);
}
