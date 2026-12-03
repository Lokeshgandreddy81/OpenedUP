import type { ChatMessage } from "../components/chatTypes";

const REVIEWABLE_FENCE_RE = /^```(?:sara-ui:|mermaid\b)/m;

export function isReviewableArtifactMessage(message: ChatMessage): boolean {
  if (message.role !== "assistant" || message.isStreaming || message.generationStatus === "error") {
    return false;
  }
  if (message.taskPlan && message.taskPlan.length > 0) {
    return true;
  }
  if (REVIEWABLE_FENCE_RE.test(message.content)) {
    return true;
  }
  return false;
}

export function buildArtifactApprovalPrompt(message: ChatMessage): string {
  const firstHeading = /^#{1,3}\s+(.+)$/m.exec(message.content)?.[1]?.trim();
  if (firstHeading) {
    return `Approved "${firstHeading}" — please proceed with the next step.`;
  }
  return "Approved — please proceed with the next step.";
}

export function buildArtifactChangeRequestPrompt(feedback: string): string {
  const trimmed = feedback.trim();
  return trimmed ? `Please revise the previous artifact/plan: ${trimmed}` : "";
}
