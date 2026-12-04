import { estimateRunCostUsd } from "../src/domains/chat/application/swarmModelTier.js";

export interface CanonicalSwarmEvalTask {
  id: string;
  title: string;
  targetSpecialistCount: number;
  prompt: string;
  expectedAttributionSignals: readonly string[];
  expectedConflictSignals: readonly string[];
}

export const CANONICAL_SWARM_EVAL_TASKS: readonly CanonicalSwarmEvalTask[] = [
  {
    id: "architecture-streaming-audit",
    title: "4-Specialist Streaming Transport Architecture Audit",
    targetSpecialistCount: 4,
    prompt:
      "Launch 4 parallel specialists (API Auditor, Realtime Architect, Security Auditor, Cost Analyst) to evaluate whether Sara should standardize on SSE with Last-Event-ID or WebSockets for multi-agent streaming. Assign API Auditor and Realtime Architect to the same DecisionAxis ('transport': ['sse', 'websocket']), have Cost Analyst depend on upstream findings via HandoffFrom, and synthesize a single decision preserving attribution and any unresolved trade-offs.",
    expectedAttributionSignals: [
      "API Auditor",
      "Realtime Architect",
      "Security Auditor",
      "Cost Analyst",
    ],
    expectedConflictSignals: ["sse", "websocket", "trade-off", "caveat", "conflict"],
  },
  {
    id: "incident-postmortem-6-way",
    title: "6-Specialist Multi-Domain Incident Postmortem",
    targetSpecialistCount: 6,
    prompt:
      "Launch 6 parallel specialists (Telemetry Analyst, DB Modeler, Auth Auditor, Frontend Profiler, Chaos Reviewer, Mitigation Planner) to investigate a simulated p99 latency spike during 8-agent bursts. Publish typed shared findings with publish_artifact, hand off root-cause findings to Mitigation Planner via HandoffFrom, and synthesize a ranked remediation plan with explicit coverage gaps and specialist attribution.",
    expectedAttributionSignals: [
      "Telemetry Analyst",
      "DB Modeler",
      "Auth Auditor",
      "Frontend Profiler",
      "Chaos Reviewer",
      "Mitigation Planner",
    ],
    expectedConflictSignals: ["latency", "gap", "risk", "mitigation"],
  },
  {
    id: "release-readiness-8-way",
    title: "8-Specialist Production Release Readiness Audit",
    targetSpecialistCount: 8,
    prompt:
      "Launch 8 parallel specialists (API Contract Auditor, BYOK Vault Reviewer, Billing Quota Analyst, Accessibility Auditor, Load Latency Modeler, Rollback Planner, Compliance Reviewer, Release Coordinator) to produce a go/no-go release readiness decision for Sara's multi-agent orchestration engine. Require explicit confidence levels and blocking gaps, reconcile opposing go/no-go signals, and synthesize an executive release checklist.",
    expectedAttributionSignals: [
      "API Contract Auditor",
      "BYOK Vault Reviewer",
      "Billing Quota Analyst",
      "Accessibility Auditor",
      "Load Latency Modeler",
      "Rollback Planner",
      "Compliance Reviewer",
      "Release Coordinator",
    ],
    expectedConflictSignals: ["go", "no-go", "blocker", "rollback", "risk"],
  },
];

export interface SwarmEvalScorecard {
  taskId: string;
  title: string;
  targetSpecialistCount: number;
  actualSpecialistCount: number;
  completedSpecialistCount: number;
  handoffCount: number;
  handoffRetentionScore: number;
  conflictReconciliationScore: number;
  latencyMs: number;
  totalTokens: number;
  estimatedCostUsd: number;
  overallScore: number;
  passed: boolean;
}

export function scoreSwarmEvalRun(params: {
  task: CanonicalSwarmEvalTask;
  modelId: string;
  finalContent: string;
  agents: ReadonlyArray<{
    name: string;
    status: string;
    usage?: { inputTokens: number; outputTokens: number; totalTokens: number } | undefined;
  }>;
  handoffCount: number;
  latencyMs: number;
  leadUsage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number } | undefined;
}): SwarmEvalScorecard {
  const normalizedContent = params.finalContent.toLowerCase();
  const completedAgents = params.agents.filter((a) => a.status === "completed");

  const attributionHits = params.task.expectedAttributionSignals.filter((sig) =>
    normalizedContent.includes(sig.toLowerCase())
  ).length;
  const attributionRatio =
    params.task.expectedAttributionSignals.length > 0
      ? attributionHits / params.task.expectedAttributionSignals.length
      : 1;
  const specialistCompletionRatio =
    params.task.targetSpecialistCount > 0
      ? Math.min(1, completedAgents.length / params.task.targetSpecialistCount)
      : 1;
  const handoffRetentionScore = Math.round(
    (attributionRatio * 0.65 + specialistCompletionRatio * 0.35) * 100
  );

  const conflictHits = params.task.expectedConflictSignals.filter((sig) =>
    normalizedContent.includes(sig.toLowerCase())
  ).length;
  const conflictReconciliationScore =
    params.task.expectedConflictSignals.length > 0
      ? Math.round(
          Math.min(1, conflictHits / Math.min(2, params.task.expectedConflictSignals.length)) * 100
        )
      : 100;

  let totalInput = Math.max(0, params.leadUsage?.inputTokens ?? 0);
  let totalOutput = Math.max(0, params.leadUsage?.outputTokens ?? 0);
  let totalTokens = Math.max(totalInput + totalOutput, params.leadUsage?.totalTokens ?? 0);
  for (const agent of params.agents) {
    if (agent.usage) {
      totalInput += Math.max(0, agent.usage.inputTokens);
      totalOutput += Math.max(0, agent.usage.outputTokens);
      totalTokens += Math.max(
        agent.usage.totalTokens,
        agent.usage.inputTokens + agent.usage.outputTokens
      );
    }
  }
  const estimatedCostUsd = estimateRunCostUsd({
    modelId: params.modelId,
    inputTokens: totalInput,
    outputTokens: totalOutput,
  });

  const overallScore = Math.round(handoffRetentionScore * 0.6 + conflictReconciliationScore * 0.4);
  const passed =
    overallScore >= 70 &&
    completedAgents.length >= Math.max(2, Math.floor(params.task.targetSpecialistCount * 0.5));

  return {
    taskId: params.task.id,
    title: params.task.title,
    targetSpecialistCount: params.task.targetSpecialistCount,
    actualSpecialistCount: params.agents.length,
    completedSpecialistCount: completedAgents.length,
    handoffCount: params.handoffCount,
    handoffRetentionScore,
    conflictReconciliationScore,
    latencyMs: Math.max(0, Math.round(params.latencyMs)),
    totalTokens,
    estimatedCostUsd,
    overallScore,
    passed,
  };
}
