import type { ChatSubagentNode } from "@charan-interiors/contracts";
import type { PersistedSubagentRun } from "../../../app/api/chatApi";

export function reconcileSubagentSnapshotStatus(
  agent: ChatSubagentNode,
  persistedRun: PersistedSubagentRun | undefined,
  snapshotUpdatedAt: number,
  isLive: boolean
): ChatSubagentNode {
  if (!persistedRun || isLive || persistedRun.updatedAt <= snapshotUpdatedAt) return agent;
  return {
    ...agent,
    status: persistedRun.status,
    ...(persistedRun.summary ? { summary: persistedRun.summary } : {}),
  };
}
