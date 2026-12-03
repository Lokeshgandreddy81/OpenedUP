import { randomUUID } from "node:crypto";
import type {
  ChatAgentMessage,
  ChatProgressEvent,
  ChatSubagentNode,
  ChatSubagentStatus,
  ChatSwarmPhase,
  ChatSwarmState,
} from "@charan-interiors/contracts";

const MAX_UI_AGENTS = 8;
const MAX_UI_MESSAGES = 32;

export interface SubagentUiProjector {
  ensureStarted: (goal?: string) => void;
  setGoal: (goal: string) => void;
  setPhase: (phase: ChatSwarmPhase) => void;
  upsertAgent: (agent: {
    id: string;
    name: string;
    role: string;
    objective: string;
    status: ChatSubagentStatus;
    startedAt?: number;
    durationMs?: number;
    summary?: string;
  }) => void;
  appendMessage: (message: {
    id?: string;
    from: string;
    to: string;
    round?: number;
    content: string;
    kind?: ChatAgentMessage["kind"];
    status?: ChatAgentMessage["status"];
  }) => void;
  finalize: (outcome?: "completed" | "failed" | "cancelled") => ChatSwarmState | undefined;
  getSnapshot: () => ChatSwarmState | undefined;
}

export function createSubagentUiProjector(params: {
  swarmId?: string;
  defaultGoal?: string;
  onProgress?: ((event: ChatProgressEvent) => void) | undefined;
}): SubagentUiProjector {
  const swarmId = params.swarmId ?? `orch-${randomUUID().slice(0, 8)}`;
  let started = false;
  let finalized = false;
  const state: ChatSwarmState = {
    swarmId,
    goal: (params.defaultGoal || "Orchestrating delegated subagents").slice(0, 160),
    phase: "planning",
    toolsAvailable: true,
    agents: [],
    messages: [],
    toolEvents: [],
  };

  const ensureStarted = (goal?: string) => {
    if (goal?.trim()) {
      state.goal = goal.trim().slice(0, 160);
    }
    if (started) return;
    started = true;
    params.onProgress?.({
      type: "swarm_started",
      swarmId: state.swarmId,
      goal: state.goal,
      agents: [],
      toolsAvailable: true,
    });
    params.onProgress?.({
      type: "swarm_phase",
      swarmId: state.swarmId,
      phase: "spawning",
    });
    state.phase = "spawning";
  };

  const setGoal = (goal: string) => {
    const trimmed = goal.trim().slice(0, 160);
    if (!trimmed) return;
    state.goal = trimmed;
    if (!started) ensureStarted(trimmed);
  };

  const setPhase = (phase: ChatSwarmPhase) => {
    if (!started) ensureStarted();
    if (state.phase === phase) return;
    state.phase = phase;
    params.onProgress?.({
      type: "swarm_phase",
      swarmId: state.swarmId,
      phase,
    });
  };

  const upsertAgent: SubagentUiProjector["upsertAgent"] = (input) => {
    if (!started) ensureStarted();
    const existingIndex = state.agents.findIndex((a) => a.id === input.id);
    if (existingIndex < 0 && state.agents.length >= MAX_UI_AGENTS) {
      return;
    }

    const node: ChatSubagentNode = {
      id: input.id.slice(0, 96),
      name: input.name.slice(0, 80),
      role: input.role.slice(0, 100),
      objective: input.objective.slice(0, 320),
      status: input.status,
      ...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
      ...(input.durationMs !== undefined ? { durationMs: input.durationMs } : {}),
      ...(input.summary !== undefined ? { summary: input.summary.slice(0, 4_000) } : {}),
    };

    if (existingIndex >= 0) {
      const prev = state.agents[existingIndex]!;
      const merged: ChatSubagentNode = { ...prev, ...node };
      if (node.status === "running" && node.summary === undefined) {
        delete merged.summary;
      }
      state.agents[existingIndex] = merged;
    } else {
      state.agents.push(node);
    }

    if (node.status === "running" && state.phase === "spawning") {
      setPhase("deliberating");
    }

    params.onProgress?.({
      type: "swarm_agent_update",
      swarmId: state.swarmId,
      agent: state.agents[existingIndex >= 0 ? existingIndex : state.agents.length - 1]!,
    });
  };

  const appendMessage: SubagentUiProjector["appendMessage"] = (input) => {
    if (!started) ensureStarted();
    const message: ChatAgentMessage = {
      id: (input.id ?? `${swarmId}-msg-${state.messages.length + 1}`).slice(0, 96),
      from: input.from.slice(0, 80),
      to: input.to.slice(0, 80),
      round: Math.max(1, input.round ?? 1),
      content: input.content.slice(0, 600),
      ...(input.kind ? { kind: input.kind } : { kind: "update" }),
      ...(input.status ? { status: input.status } : { status: "completed" }),
    };
    if (state.messages.length >= MAX_UI_MESSAGES) {
      state.messages.shift();
    }
    state.messages.push(message);
    params.onProgress?.({
      type: "swarm_message",
      swarmId: state.swarmId,
      message,
    });
  };

  const finalize = (
    outcome: "completed" | "failed" | "cancelled" = "completed"
  ): ChatSwarmState | undefined => {
    if (!started) return undefined;
    if (!finalized) {
      finalized = true;
      for (const agent of state.agents) {
        if (agent.status === "running" || agent.status === "queued") {
          agent.status = outcome === "cancelled" ? "cancelled" : "completed";
          params.onProgress?.({
            type: "swarm_agent_update",
            swarmId: state.swarmId,
            agent: { ...agent },
          });
        }
      }
      setPhase(outcome);
    }
    return {
      ...state,
      agents: state.agents.map((a) => ({ ...a })),
      messages: state.messages.map((m) => ({ ...m })),
      toolEvents: [...state.toolEvents],
    };
  };

  return {
    ensureStarted,
    setGoal,
    setPhase,
    upsertAgent,
    appendMessage,
    finalize,
    getSnapshot: () =>
      started
        ? {
            ...state,
            agents: state.agents.map((a) => ({ ...a })),
            messages: state.messages.map((m) => ({ ...m })),
            toolEvents: [...state.toolEvents],
          }
        : undefined,
  };
}
