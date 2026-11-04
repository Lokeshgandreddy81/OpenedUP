export type ChatTaskStatus = "pending" | "in_progress" | "completed";

export interface ChatProgressTask {
  id: string;
  title: string;
  status: ChatTaskStatus;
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
  | ({ type: "clarification" } & ChatClarificationRequest);
