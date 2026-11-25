import { generateMultiProviderChat, resolveProviderCredentials } from "../providers/llm.service.js";
import { generateComparisonWorkspace } from "../application/comparisonGeneration.js";
import { readFileSync, existsSync } from "node:fs";
import { redactSecretsString } from "../../../platform/observability/logger.js";

const prompts = JSON.parse(
  readFileSync(new URL("./eval_prompts.json", import.meta.url), "utf8")
) as string[];

type EvalConfig = { provider: string; model: string; key: string };
type ResolvedEvalConfig = EvalConfig & { resolvedProvider: string };
const configs: EvalConfig[] = [];
const localConfigPath = new URL("../../../../.eval.providers.local.json", import.meta.url);
if (existsSync(localConfigPath)) {
  try {
    const parsed = JSON.parse(readFileSync(localConfigPath, "utf8")) as unknown;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (
          item &&
          typeof item === "object" &&
          typeof item.provider === "string" &&
          typeof item.model === "string" &&
          item.provider.trim() &&
          item.model.trim()
        ) {
          configs.push({
            provider: item.provider.trim(),
            model: item.model.trim(),
            key: typeof item.key === "string" ? item.key : "",
          });
        }
      }
    }
  } catch {
    process.stderr.write(
      "Could not parse backend/.eval.providers.local.json; skipping local entries.\n"
    );
  }
}

for (const suffix of ["", "_2"]) {
  const model = process.env[`INTELLIGENT_UI_EVAL_MODEL${suffix}`]?.trim();
  const key = process.env[`INTELLIGENT_UI_EVAL_API_KEY${suffix}`] ?? "";
  if (model)
    configs.push({
      provider: process.env[`INTELLIGENT_UI_EVAL_PROVIDER${suffix}`]?.trim() || "auto",
      model,
      key,
    });
}

const runnableConfigs: EvalConfig[] = [];
for (const config of configs) {
  const key = config.key.trim();
  if (!key || key === "PASTE_KEY_HERE") {
    process.stdout.write(`${config.provider}/${config.model}: skipped: no key\n`);
    continue;
  }
  runnableConfigs.push({ ...config, key });
}

const geminiEvalModels = new Set(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
const resolvedConfigs: ResolvedEvalConfig[] = [];
for (const config of runnableConfigs) {
  try {
    const resolvedProvider = resolveProviderCredentials(config.model, config.key).provider;
    if (geminiEvalModels.has(config.model) && resolvedProvider !== "google") {
      process.stderr.write(
        `${config.provider}/${config.model}: aborted before request; resolved provider is ${resolvedProvider}, expected google.\n`
      );
      continue;
    }
    resolvedConfigs.push({ ...config, resolvedProvider });
  } catch (error) {
    const message = error instanceof Error ? error.message : "provider resolution failed";
    const safeMessage = redactSecretsString(message)
      .replace(/(?:key|token|authorization)\s*[:=]\s*\S+/gi, "credential=[redacted]")
      .replaceAll(config.key, "[redacted]");
    process.stderr.write(
      `${config.provider}/${config.model}: aborted before request; provider resolution failed (${safeMessage}).\n`
    );
  }
}

const lastGeminiRequestAt = new Map<string, number>();
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateEvalRequest(
  config: EvalConfig,
  params: Parameters<typeof generateMultiProviderChat>[0],
  attemptMetrics: { requestLatencyMs: number }
) {
  if (/gemini/i.test(config.model)) {
    const modelKey = config.model.toLowerCase();
    const lastStartedAt = lastGeminiRequestAt.get(modelKey) ?? 0;
    const waitMs = Math.max(0, lastStartedAt + 5_000 - Date.now());
    if (waitMs) await delay(waitMs);
    lastGeminiRequestAt.set(modelKey, Date.now());
  }
  const requestStartedAt = Date.now();
  try {
    return await generateMultiProviderChat(params);
  } finally {
    attemptMetrics.requestLatencyMs += Date.now() - requestStartedAt;
  }
}

function failureText(result: { failureReasons?: string[] } | null, error: unknown): string {
  return [
    ...(result?.failureReasons ?? []),
    error instanceof Error ? error.message : error == null ? "" : String(error),
  ].join("\n");
}

function failureKind(text: string): "quota" | "unavailable" | null {
  if (/\b429\b|quota|rate.?limit|resource_exhausted/i.test(text)) return "quota";
  if (/\b503\b|high demand|temporarily unavailable|status.?unavailable/i.test(text))
    return "unavailable";
  return null;
}

function safeFailureReason(reason: string, key: string): string {
  return redactSecretsString(reason)
    .replace(/(?:key|token|authorization)\s*[:=]\s*\S+/gi, "credential=[redacted]")
    .replaceAll(key, "[redacted]")
    .slice(0, 500);
}

if (!configs.length) {
  process.stdout.write(
    "No eval models configured. Add {provider, model, key} entries to backend/.eval.providers.local.json or set INTELLIGENT_UI_EVAL_MODEL and INTELLIGENT_UI_EVAL_API_KEY.\n"
  );
} else if (!runnableConfigs.length) {
  process.stdout.write("No configured eval models have keys; live evaluation skipped.\n");
} else if (!resolvedConfigs.length) {
  process.stdout.write("No configured eval models could be resolved; live evaluation skipped.\n");
} else {
  const rows: Array<Record<string, string | number>> = [];
  for (const config of resolvedConfigs) {
    let validFirstTry = 0;
    let validAfterRepair = 0;
    let fallbackCount = 0;
    let quotaExcluded = 0;
    let providerUnavailable = 0;
    let repairTotal = 0;
    let latencyTotal = 0;
    const promptLatencies: number[] = [];
    let over15sCount = 0;
    const failures = new Map<string, number>();
    for (const prompt of prompts) {
      let quotaRetried = false;
      let unavailableRetried = false;
      while (true) {
        const attemptMetrics = { requestLatencyMs: 0 };
        let result: Awaited<ReturnType<typeof generateComparisonWorkspace>> = null;
        let error: unknown;
        try {
          result = await generateComparisonWorkspace({
            messages: [{ role: "user", content: prompt }],
            systemInstruction: "You are Sara, a student study assistant. Be accurate and clear.",
            requestParams: { modelId: config.model, injectedApiKey: config.key },
            enabled: true,
            generate: (params) => generateEvalRequest(config, params, attemptMetrics),
            ...(config.resolvedProvider === "custom" ? { timeoutMs: 45_000 } : {}),
          });
        } catch (caught) {
          error = caught;
        }
        const failure = failureText(result, error);
        const kind = result?.valid ? null : failureKind(failure);
        if (kind === "quota") {
          if (!quotaRetried) {
            quotaRetried = true;
            await delay(65_000);
            continue;
          }
          quotaExcluded += 1;
          break;
        }
        if (kind === "unavailable") {
          if (!unavailableRetried) {
            unavailableRetried = true;
            await delay(10_000);
            continue;
          }
          providerUnavailable += 1;
          break;
        }

        latencyTotal += attemptMetrics.requestLatencyMs;
        promptLatencies.push(attemptMetrics.requestLatencyMs);
        if (attemptMetrics.requestLatencyMs > 15_000) over15sCount += 1;
        repairTotal += result?.repairs ?? 0;
        if (result?.valid && result.repairs === 0) validFirstTry += 1;
        else if (result?.valid) validAfterRepair += 1;
        else fallbackCount += 1;

        const reasons = result?.failureReasons ?? (error ? [failure] : []);
        for (const reason of reasons) {
          const safeReason = safeFailureReason(reason, config.key);
          failures.set(safeReason, (failures.get(safeReason) ?? 0) + 1);
        }
        break;
      }
    }
    const eligiblePrompts = prompts.length - quotaExcluded - providerUnavailable;
    const sortedLatencies = [...promptLatencies].sort((a, b) => a - b);
    const p95Latency = sortedLatencies.length
      ? sortedLatencies[Math.ceil(sortedLatencies.length * 0.95) - 1]!
      : null;
    const topFailures =
      [...failures.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([reason, count]) => `${reason} (${count})`)
        .join("; ") || "—";
    rows.push({
      provider: config.provider,
      model: config.model,
      "valid first try": `${validFirstTry}/${eligiblePrompts}`,
      "valid after repair": `${validAfterRepair}/${eligiblePrompts}`,
      "fallback rate": eligiblePrompts
        ? `${((fallbackCount / eligiblePrompts) * 100).toFixed(1)}%`
        : "n/a",
      "avg repair attempts": eligiblePrompts ? (repairTotal / eligiblePrompts).toFixed(2) : "n/a",
      "avg latency": eligiblePrompts ? `${Math.round(latencyTotal / eligiblePrompts)}ms` : "n/a",
      "p95 latency": p95Latency === null ? "n/a" : `${p95Latency}ms`,
      "over 15s count": over15sCount,
      "quota-excluded": quotaExcluded,
      "provider-unavailable": providerUnavailable,
      "top failure reasons": topFailures,
    });
  }
  const columns = [
    "provider",
    "model",
    "valid first try",
    "valid after repair",
    "fallback rate",
    "avg repair attempts",
    "avg latency",
    "p95 latency",
    "over 15s count",
    "quota-excluded",
    "provider-unavailable",
    "top failure reasons",
  ];
  const widths = columns.map((column) =>
    Math.max(column.length, ...rows.map((row) => String(row[column]).length))
  );
  const line = (values: string[]) =>
    `| ${values.map((value, i) => value.padEnd(widths[i]!)).join(" | ")} |`;
  process.stdout.write(
    [
      line(columns),
      line(widths.map((width) => "-".repeat(width))),
      ...rows.map((row) => line(columns.map((column) => String(row[column])))),
    ].join("\n") + "\n"
  );
}
