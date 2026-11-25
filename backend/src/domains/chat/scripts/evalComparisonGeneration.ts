import { generateMultiProviderChat } from "../providers/llm.service.js";
import { generateComparisonWorkspace } from "../application/comparisonGeneration.js";
import { readFileSync, existsSync } from "node:fs";
import { redactSecretsString } from "../../../platform/observability/logger.js";

const prompts = JSON.parse(
  readFileSync(new URL("./eval_prompts.json", import.meta.url), "utf8")
) as string[];

type EvalConfig = { provider: string; model: string; key: string };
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
          typeof item.key === "string" &&
          item.provider.trim() &&
          item.model.trim() &&
          item.key
        )
          configs.push({ provider: item.provider.trim(), model: item.model.trim(), key: item.key });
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
  const key = process.env[`INTELLIGENT_UI_EVAL_API_KEY${suffix}`];
  if (model && key)
    configs.push({
      provider: process.env[`INTELLIGENT_UI_EVAL_PROVIDER${suffix}`]?.trim() || "auto",
      model,
      key,
    });
}

if (!configs.length) {
  process.stdout.write(
    "No eval models configured. Add {provider, model, key} entries to backend/.eval.providers.local.json or set INTELLIGENT_UI_EVAL_MODEL and INTELLIGENT_UI_EVAL_API_KEY.\n"
  );
} else {
  const rows: Array<Record<string, string | number>> = [];
  for (const config of configs) {
    let provider = config.provider;
    let validFirstTry = 0;
    let validAfterRepair = 0;
    let fallbackCount = 0;
    let repairTotal = 0;
    let latencyTotal = 0;
    const failures = new Map<string, number>();
    for (const prompt of prompts) {
      const started = Date.now();
      try {
        const result = await generateComparisonWorkspace({
          messages: [{ role: "user", content: prompt }],
          systemInstruction: "You are Sara, a student study assistant. Be accurate and clear.",
          requestParams: { modelId: config.model, injectedApiKey: config.key },
          enabled: true,
          generate: generateMultiProviderChat,
        });
        latencyTotal += Date.now() - started;
        if (result?.model?.providerUsed) provider = result.model.providerUsed;
        repairTotal += result?.repairs ?? 0;
        if (result?.valid && result.repairs === 0) validFirstTry += 1;
        else if (result?.valid) validAfterRepair += 1;
        else fallbackCount += 1;
        for (const reason of result?.failureReasons ?? []) {
          const safeReason = redactSecretsString(reason)
            .replace(/(?:key|token|authorization)\s*[:=]\s*\S+/gi, "credential=[redacted]")
            .replaceAll(config.key, "[redacted]");
          failures.set(safeReason, (failures.get(safeReason) ?? 0) + 1);
        }
      } catch (error) {
        latencyTotal += Date.now() - started;
        fallbackCount += 1;
        const reason = error instanceof Error ? error.message : "provider error";
        const safeReason = redactSecretsString(reason)
          .replace(/(?:key|token|authorization)\s*[:=]\s*\S+/gi, "credential=[redacted]")
          .replaceAll(config.key, "[redacted]")
          .slice(0, 100);
        failures.set(`provider: ${safeReason}`, (failures.get(`provider: ${safeReason}`) ?? 0) + 1);
      }
    }
    const topFailures =
      [...failures.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([reason, count]) => `${reason} (${count})`)
        .join("; ") || "—";
    rows.push({
      provider,
      model: config.model,
      "valid first try": `${validFirstTry}/${prompts.length}`,
      "valid after repair": `${validAfterRepair}/${prompts.length}`,
      "fallback rate": `${((fallbackCount / prompts.length) * 100).toFixed(1)}%`,
      "avg repair attempts": (repairTotal / prompts.length).toFixed(2),
      "avg latency": `${Math.round(latencyTotal / prompts.length)}ms`,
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
