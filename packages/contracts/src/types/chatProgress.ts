export type ChatTaskStatus = "pending" | "in_progress" | "completed";

export interface ChatProgressTask {
  id: string;
  title: string;
  status: ChatTaskStatus;
}

export type ChatSubagentStatus = "queued" | "running" | "completed" | "failed";
export type ChatSubagentReviewStatus = "pending" | "completed" | "failed" | "not_required";

export type ChatSwarmPhase =
  "planning" | "spawning" | "deliberating" | "synthesizing" | "completed";

export interface ChatSubagentNode {
  id: string;
  name: string;
  role: string;
  objective: string;
  status: ChatSubagentStatus;
  reviewStatus?: ChatSubagentReviewStatus;
  summary?: string;
  durationMs?: number;
}

export interface ChatAgentMessage {
  id: string;
  from: string;
  to: string;
  round: number;
  content: string;
}

export interface ChatSwarmState {
  swarmId: string;
  goal: string;
  phase: ChatSwarmPhase;
  planningFallback?: boolean;
  agents: ChatSubagentNode[];
  messages: ChatAgentMessage[];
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
    }
  | { type: "swarm_agent_update"; swarmId: string; agent: ChatSubagentNode }
  | { type: "swarm_message"; swarmId: string; message: ChatAgentMessage }
  | { type: "swarm_phase"; swarmId: string; phase: ChatSwarmPhase };
