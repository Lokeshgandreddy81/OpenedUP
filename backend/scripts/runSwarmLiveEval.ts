import { appendFile, chmod } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { MODEL_REGISTRY, PROVIDER_IDS, type ProviderId } from "@charan-interiors/contracts";
import { processChat } from "../src/domains/chat/application/chat.service.js";
import {
  CANONICAL_SWARM_EVAL_TASKS,
  scoreSwarmEvalRun,
  type SwarmEvalScorecard,
} from "./swarmLiveEvalCore.js";

const CONFIRMATION = "I_UNDERSTAND_THIS_MAY_COST";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function readConfig(): {
  provider: ProviderId;
  modelId: string;
  customModel?: string;
  apiKey: string;
  baseUrl?: string;
  taskFilter?: string;
  resultsFile?: string;
} {
  if (process.env["SWARM_LIVE_EVAL_CONFIRM"] !== CONFIRMATION) {
    throw new Error(
      `Live swarm eval is opt-in and disabled by default.\nSet SWARM_LIVE_EVAL_CONFIRM=${CONFIRMATION}, BYOK_LIVE_PROVIDER, BYOK_LIVE_MODEL_ID, and BYOK_LIVE_API_KEY to run.`
    );
  }
  const provider = required("BYOK_LIVE_PROVIDER") as ProviderId;
  if (!PROVIDER_IDS.includes(provider)) {
    throw new Error(`Unsupported BYOK_LIVE_PROVIDER '${provider}'.`);
  }
  const modelId = required("BYOK_LIVE_MODEL_ID");
  const meta = MODEL_REGISTRY[modelId];
  if (!meta || !meta.isChatModel) {
    throw new Error(`BYOK_LIVE_MODEL_ID '${modelId}' is not a catalog chat model.`);
  }
  const customModel = modelId === "custom-model" ? required("BYOK_LIVE_CUSTOM_MODEL") : undefined;
  if (modelId !== "custom-model" && meta.provider !== provider) {
    throw new Error("BYOK_LIVE_PROVIDER does not match BYOK_LIVE_MODEL_ID.");
  }
  const apiKey = required("BYOK_LIVE_API_KEY");
  const baseUrl = process.env["BYOK_LIVE_BASE_URL"]?.trim() || undefined;
  const taskFilter = process.env["SWARM_LIVE_EVAL_TASK"]?.trim() || undefined;
  const resultsFile = process.env["SWARM_LIVE_EVAL_RESULTS_FILE"]?.trim() || undefined;
  return {
    provider,
    modelId,
    ...(customModel ? { customModel } : {}),
    apiKey,
    ...(baseUrl ? { baseUrl } : {}),
    ...(taskFilter ? { taskFilter } : {}),
    ...(resultsFile ? { resultsFile } : {}),
  };
}

async function main(): Promise<void> {
  let config: ReturnType<typeof readConfig>;
  try {
    config = readConfig();
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 2;
    return;
  }

  const tasks = config.taskFilter
    ? CANONICAL_SWARM_EVAL_TASKS.filter((t) => t.id === config.taskFilter)
    : CANONICAL_SWARM_EVAL_TASKS;
  if (tasks.length === 0) {
    process.stderr.write(`No canonical eval task matched '${config.taskFilter}'.\n`);
    process.exitCode = 2;
    return;
  }

  const scorecards: SwarmEvalScorecard[] = [];

  for (const task of tasks) {
    const startedAt = Date.now();
    const conversationId = `eval-swarm-${task.id}-${randomUUID().slice(0, 8)}`;
    const result = await processChat(
      {
        model: config.modelId,
        ...(config.customModel ? { customModel: config.customModel } : {}),
        ...(config.modelId === "custom-model" ? { customProvider: config.provider } : {}),
        conversationId,
        messages: [{ role: "user", content: task.prompt }],
      },
      {
        injectedApiKey: config.apiKey,
        ...(config.baseUrl ? { injectedBaseUrl: config.baseUrl } : {}),
        budgetMs: 240_000,
      }
    );

    const swarmState = result.swarmState;
    const handoffCount =
      swarmState?.messages.filter((m) => m.kind === "handoff" || m.kind === "reconciliation")
        .length ?? 0;

    const card = scoreSwarmEvalRun({
      task,
      modelId: result.modelUsed,
      finalContent: result.content,
      agents: swarmState?.agents ?? [],
      handoffCount,
      latencyMs: Date.now() - startedAt,
      leadUsage: result.usage,
    });
    scorecards.push(card);

    const line = `${JSON.stringify({ checkedAt: new Date().toISOString(), provider: config.provider, modelId: result.modelUsed, ...card })}\n`;
    process.stdout.write(line);
    if (config.resultsFile) {
      await appendFile(config.resultsFile, line, { encoding: "utf8", mode: 0o600 });
      await chmod(config.resultsFile, 0o600);
    }
  }

  const passedCount = scorecards.filter((c) => c.passed).length;
  const avgScore = Math.round(
    scorecards.reduce((sum, c) => sum + c.overallScore, 0) / Math.max(1, scorecards.length)
  );
  const totalCostUsd = Number(
    scorecards.reduce((sum, c) => sum + c.estimatedCostUsd, 0).toFixed(6)
  );
  process.stdout.write(
    `${JSON.stringify({
      summary: true,
      tasksRun: scorecards.length,
      tasksPassed: passedCount,
      avgScore,
      totalCostUsd,
    })}\n`
  );

  if (passedCount < scorecards.length) {
    process.exitCode = 1;
  }
}

await main();
