export type ChatTaskStatus = "pending" | "in_progress" | "completed";

export interface ChatProgressTask {
  id: string;
  title: string;
  status: ChatTaskStatus;
}

export type ChatSubagentStatus =
  "queued" | "running" | "completed" | "released" | "failed" | "cancelled";
export type ChatSubagentReviewStatus = "pending" | "completed" | "failed" | "not_required";

export type ChatSwarmPhase =
  | "planning"
  | "spawning"
  | "deliberating"
  | "handoffs"
  | "synthesizing"
  | "completed"
  | "failed"
  | "cancelled";

export interface ChatSubagentNode {
  id: string;
  name: string;
  role: string;
  objective: string;
  delegatedInstruction?: string;
  status: ChatSubagentStatus;
  reviewStatus?: ChatSubagentReviewStatus;
  summary?: string;
  releaseReason?: string;
  durationMs?: number;
}

export interface ChatAgentContextMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatAgentMessage {
  id: string;
  from: string;
  to: string;
  round: number;
  content: string;
  kind?: "update";
  status?: "sent" | "completed" | "failed";
}

export interface ChatAgentToolEvent {
  id: string;
  agentId: string;
  toolName: string;
  status: "running" | "completed" | "failed";
  summary: string;
  durationMs?: number;
}

export interface ChatSwarmState {
  swarmId: string;
  goal: string;
  phase: ChatSwarmPhase;
  planningFallback?: boolean;
  delegatedContext?: ChatAgentContextMessage[];
  toolsAvailable?: boolean;
  agents: ChatSubagentNode[];
  messages: ChatAgentMessage[];
  toolEvents: ChatAgentToolEvent[];
}

export interface ChatClarificationOption {
  id: string;
  label: string;
  description?: string;
}

export interface ChatClarificationQuestion {
  id: string;
  prompt: string;
  options: ChatClarificationOption[];
}

export interface ChatClarificationRequest {
  title?: string;
  questions: ChatClarificationQuestion[];
}

export type ChatProgressEvent =
  | { type: "plan"; tasks: ChatProgressTask[] }
  | { type: "task"; taskId: string; status: Exclude<ChatTaskStatus, "pending"> }
  | { type: "status"; summary: string; kind: "approach" | "step" }
  | ({ type: "clarification" } & ChatClarificationRequest)
  | {
      type: "swarm_started";
      swarmId: string;
      goal: string;
      agents: ChatSubagentNode[];
      planningFallback?: boolean;
      delegatedContext?: ChatAgentContextMessage[];
      toolsAvailable?: boolean;
    }
  | { type: "swarm_agent_update"; swarmId: string; agent: ChatSubagentNode }
  | { type: "swarm_tool_update"; swarmId: string; toolEvent: ChatAgentToolEvent }
  | { type: "swarm_message"; swarmId: string; message: ChatAgentMessage }
  | { type: "swarm_phase"; swarmId: string; phase: ChatSwarmPhase };
