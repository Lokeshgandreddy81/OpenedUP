export type ChatTaskStatus = "pending" | "in_progress" | "completed";

export interface ChatProgressTask {
  id: string;
  title: string;
  status: ChatTaskStatus;
}

export type ChatProgressEvent =
  | { type: "plan"; tasks: ChatProgressTask[] }
  | { type: "task"; taskId: string; status: Exclude<ChatTaskStatus, "pending"> }
  | { type: "status"; summary: string; kind: "approach" | "step" };
