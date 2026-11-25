import { generateMultiProviderChat } from "../providers/llm.service.js";
import { generateComparisonWorkspace } from "../application/comparisonGeneration.js";
import { readFileSync } from "node:fs";

const prompts = JSON.parse(
  readFileSync(new URL("./eval_prompts.json", import.meta.url), "utf8")
) as string[];

const evalConfigs = [
  {
    label: "provider-1",
    modelId: process.env.INTELLIGENT_UI_EVAL_MODEL,
    apiKey: process.env.INTELLIGENT_UI_EVAL_API_KEY,
  },
  {
    label: "provider-2",
    modelId: process.env.INTELLIGENT_UI_EVAL_MODEL_2,
    apiKey: process.env.INTELLIGENT_UI_EVAL_API_KEY_2,
  },
].filter((config): config is { label: string; modelId: string; apiKey: string } =>
  Boolean(config.modelId && config.apiKey)
);

if (!evalConfigs.length) {
  console.error(
    "Set INTELLIGENT_UI_EVAL_MODEL and INTELLIGENT_UI_EVAL_API_KEY (and optionally the _2 pair for a second provider) to run the live evaluation."
  );
  process.exitCode = 2;
} else {
  for (const config of evalConfigs) {
    let valid = 0;
    let totalRepairs = 0;
    process.stdout.write(`\n${config.label}: ${config.modelId}\n`);
    for (const [index, prompt] of prompts.entries()) {
      try {
        const result = await generateComparisonWorkspace({
          messages: [{ role: "user", content: prompt }],
          systemInstruction: "You are Sara, a student study assistant. Be accurate and clear.",
          requestParams: { modelId: config.modelId, injectedApiKey: config.apiKey },
          enabled: true,
          generate: generateMultiProviderChat,
        });
        if (result?.valid) valid += 1;
        totalRepairs += result?.repairs ?? 0;
        const status = result?.valid ? "valid" : "fallback";
        const reasons = result?.failureReasons?.length
          ? `; failure: ${result.failureReasons.join(" | ")}`
          : "";
        process.stdout.write(
          `${index + 1}/20 ${status} (${result?.repairs ?? 0} repairs)${reasons}\n`
        );
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        process.stdout.write(`${index + 1}/20 provider error: ${reason}\n`);
      }
    }
    process.stdout.write(
      `${config.label} valid-spec rate: ${valid}/20 (${Math.round((valid / prompts.length) * 100)}%); repairs: ${totalRepairs}\n`
    );
  }
}
