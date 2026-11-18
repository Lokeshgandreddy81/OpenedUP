import type { AIModelBenchmark } from "../types";

export type EvaluationCategory =
  | "Knowledge"
  | "Science"
  | "Reasoning"
  | "Mathematics"
  | "Coding"
  | "Factuality"
  | "Agentic"
  | "Legal"
  | "Long Context"
  | "Preference";

export interface BenchmarkEvaluation {
  /** Stable identifier for the evaluation */
  id: string;
  /** Display name shown as the chart title */
  name: string;
  /** Capability domain used for filtering */
  category: EvaluationCategory;
  /** Short description shown under the chart title */
  subtitle: string;
  /** Score unit rendered with each value */
  unit: "percent" | "elo";
  /** Number of decimal places shown for percentage scores. Defaults to whole numbers. */
  decimalPlaces?: number;
  /** Include explicit zero scores when the source reports them. */
  includeZeroValues?: boolean;
  /** Optional Artificial Analysis evaluation page for this benchmark. */
  sourceUrl?: string;
  /** Optional pill rendered next to the chart title (e.g. "Updated") */
  badge?: string;
  /** Source leaderboard rows, including models not otherwise in the local catalog. */
  results?: readonly EvaluationResult[];
  /** Extracts the evaluation score from a model */
  metric: (model: AIModelBenchmark) => number | null;
}

export interface EvaluationResult {
  id: string;
  name: string;
  creator: AIModelBenchmark["creator"];
  value: number;
  /** Links a leaderboard row to the local model record when one exists. */
  modelId?: string;
}

export const CRITPT_V2_HARD_RESULTS: readonly EvaluationResult[] = [
  {
    id: "claude-fable-5-2-max",
    name: "Claude Fable 5.2 (max)",
    creator: "anthropic",
    value: 76.5,
    modelId: "claude-fable-5-2-max-with-fallback",
  },
  {
    id: "gpt-6-2-astra-max",
    name: "GPT-6.2 Astra (max)",
    creator: "openai",
    value: 71.5,
    modelId: "gpt-6-2-astra-max",
  },
  {
    id: "gemini-4-carbon-high",
    name: "Gemini 4 Carbon (high)",
    creator: "google",
    value: 69,
    modelId: "gemini-4-carbon-high",
  },
  {
    id: "claude-opus-5-5-max",
    name: "Claude Opus 5.5 (max)",
    creator: "anthropic",
    value: 68,
    modelId: "claude-opus-5-5-max-with-fallback",
  },
  {
    id: "gpt-6-2-sol-max",
    name: "GPT-6.2 Sol (max)",
    creator: "openai",
    value: 62.5,
    modelId: "gpt-6-2-sol-max",
  },
  {
    id: "claude-sonnet-5-5-max",
    name: "Claude Sonnet 5.5 (max)",
    creator: "anthropic",
    value: 59,
    modelId: "claude-sonnet-5-5-max-with-fallback",
  },
  {
    id: "gemini-4-hydrogen-xhigh",
    name: "Gemini 4 Hydrogen (xhigh)",
    creator: "google",
    value: 66,
  },
  {
    id: "gpt-6-astra-medium",
    name: "GPT-6 Astra (medium)",
    creator: "openai",
    value: 72,
    modelId: "gpt-6-astra-medium",
  },
  {
    id: "gpt-6-1-terra-max",
    name: "GPT-6.1 Terra (max)",
    creator: "openai",
    value: 68,
    modelId: "gpt-6-1-terra-max",
  },
  {
    id: "muse-wonder-full-max",
    name: "Muse Wonder Full (max)",
    creator: "meta",
    value: 56.5,
    modelId: "muse-wonder-full-max",
  },
  {
    id: "kimi-k3-1-pro",
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    value: 49.5,
    modelId: "kimi-k3-1-pro",
  },
  {
    id: "muse-wonder-max",
    name: "Muse Wonder (max)",
    creator: "meta",
    value: 50.5,
    modelId: "muse-wonder-max",
  },
  { id: "qwen4-max", name: "Qwen4 Max", creator: "alibaba", value: 43, modelId: "qwen4-max" },
  {
    id: "claude-haiku-5-5-max",
    name: "Claude Haiku 5.5 (max)",
    creator: "anthropic",
    value: 43.5,
    modelId: "claude-haiku-5-5-max",
  },
  { id: "muse-ember-max", name: "Muse Ember (max)", creator: "meta", value: 39 },
  {
    id: "grok-4-7-xhigh",
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    value: 33.5,
    modelId: "grok-4-7-xhigh",
  },
  { id: "tencent-hy4", name: "Tencent Hy4", creator: "tencent", value: 39 },
  {
    id: "qwen3-8-max-0902",
    name: "Qwen3.8 Max (0902)",
    creator: "alibaba",
    value: 29.5,
    modelId: "qwen3-8-max-0902",
  },
  {
    id: "deepseek-v4-1-flash-max",
    name: "DeepSeek V4.1 Flash (max)",
    creator: "deepseek",
    value: 25,
    modelId: "deepseek-v4-1-flash-max",
  },
  { id: "glm-5-3-max", name: "GLM-5.3 (max)", creator: "zai", value: 33.5, modelId: "glm-5-3-max" },
  { id: "inkling-2-small", name: "Inkling 2 Small", creator: "thinkingmachines", value: 35 },
  {
    id: "mimo-v2-6-pro",
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    value: 34,
    modelId: "mimo-v2-6-pro",
  },
  {
    id: "ling-3-1-flash",
    name: "Ling 3.1 Flash 1019",
    creator: "inclusionai",
    value: 38.5,
    modelId: "ling-3-1-flash",
  },
  {
    id: "gpt-6-luna-max",
    name: "GPT-6 Luna (max)",
    creator: "openai",
    value: 42.5,
    modelId: "gpt-6-luna-max",
  },
  { id: "mistral-large-4-high", name: "Mistral Large 4 (high)", creator: "mistral", value: 27 },
  {
    id: "qwen3-8-27b-xhigh",
    name: "Qwen3.8 27B (xhigh)",
    creator: "alibaba",
    value: 4,
    modelId: "qwen3-8-27b-xhigh",
  },
  {
    id: "k2-horizon-375b-a23b",
    name: "K2 Horizon 375B A23B",
    creator: "ifm",
    value: 12,
    modelId: "k2-horizon-375b-a23b",
  },
  { id: "beam-1-0", name: "Beam 1.0", creator: "reflection", value: 26.5, modelId: "beam-1-0" },
  {
    id: "nemotron-3-5-super-vl",
    name: "Nemotron 3.5 Super VL",
    creator: "nvidia",
    value: 13.5,
    modelId: "nemotron-3-5-super-vl",
  },
];

export const AA_3D_V1_RESULTS: readonly EvaluationResult[] = [
  {
    id: "gpt-6-2-astra-max",
    name: "GPT-6.2 Astra (max)",
    creator: "openai",
    value: 1318,
    modelId: "gpt-6-2-astra-max",
  },
  {
    id: "claude-fable-5-2-max",
    name: "Claude Fable 5.2 (max)",
    creator: "anthropic",
    value: 1271,
    modelId: "claude-fable-5-2-max-with-fallback",
  },
  {
    id: "gpt-6-2-sol-max",
    name: "GPT-6.2 Sol (max)",
    creator: "openai",
    value: 1259,
    modelId: "gpt-6-2-sol-max",
  },
  {
    id: "claude-sonnet-5-5-max",
    name: "Claude Sonnet 5.5 (max)",
    creator: "anthropic",
    value: 1204,
    modelId: "claude-sonnet-5-5-max-with-fallback",
  },
  {
    id: "claude-opus-5-5-max",
    name: "Claude Opus 5.5 (max)",
    creator: "anthropic",
    value: 1202,
    modelId: "claude-opus-5-5-max-with-fallback",
  },
  {
    id: "gpt-6-astra-max",
    name: "GPT-6 Astra (max)",
    creator: "openai",
    value: 1168,
    modelId: "gpt-6-astra-max",
  },
  {
    id: "gemini-4-argon-high",
    name: "Gemini 4 Argon (high)",
    creator: "google",
    value: 1147,
    modelId: "gemini-4-argon-high",
  },
  {
    id: "claude-fable-5-1-max",
    name: "Claude Fable 5.1 (max)",
    creator: "anthropic",
    value: 1139,
    modelId: "claude-fable-5-1-max-with-fallback",
  },
  { id: "gpt-6-sol-max", name: "GPT-6 Sol (max)", creator: "openai", value: 1131 },
  {
    id: "gpt-6-1-sol-max",
    name: "GPT-6.1 Sol (max)",
    creator: "openai",
    value: 1121,
    modelId: "gpt-6-1-sol-max",
  },
  {
    id: "kimi-k3-1-pro",
    name: "Kimi K3.1 Pro",
    creator: "kimi",
    value: 1112,
    modelId: "kimi-k3-1-pro",
  },
  {
    id: "muse-spark-1-3-max",
    name: "Muse Spark 1.3 (max)",
    creator: "meta",
    value: 1032,
    modelId: "muse-spark-1-3-max",
  },
  { id: "inkling-2-small", name: "Inkling 2 Small", creator: "thinkingmachines", value: 1027 },
  {
    id: "gpt-6-luna-max",
    name: "GPT-6 Luna (max)",
    creator: "openai",
    value: 1000,
    modelId: "gpt-6-luna-max",
  },
  {
    id: "claude-haiku-5-5-max",
    name: "Claude Haiku 5.5 (max)",
    creator: "anthropic",
    value: 998,
    modelId: "claude-haiku-5-5-max",
  },
  {
    id: "grok-4-7-xhigh",
    name: "Grok 4.7 (xhigh)",
    creator: "spacexai",
    value: 992,
    modelId: "grok-4-7-xhigh",
  },
  { id: "kimi-k3-max", name: "Kimi K3 (max)", creator: "kimi", value: 984, modelId: "kimi-k3-max" },
  {
    id: "mimo-v2-6-pro",
    name: "MiMo-V2.6-Pro",
    creator: "xiaomi",
    value: 983,
    modelId: "mimo-v2-6-pro",
  },
  {
    id: "gemini-3-8-flash-high",
    name: "Gemini 3.8 Flash (high)",
    creator: "google",
    value: 974,
    modelId: "gemini-3-8-flash-high",
  },
  {
    id: "qwen3-8-max-0902",
    name: "Qwen3.8 Max (0902)",
    creator: "alibaba",
    value: 954,
    modelId: "qwen3-8-max-0902",
  },
  {
    id: "glm-5-3-flash",
    name: "GLM-5.3-Flash",
    creator: "zai",
    value: 937,
    modelId: "glm-5-3-flash",
  },
  {
    id: "mistral-large-4-preview",
    name: "Mistral Large 4 Preview",
    creator: "mistral",
    value: 882,
    modelId: "mistral-large-4-preview",
  },
  {
    id: "step-5-preview",
    name: "Step 5 Preview",
    creator: "stepfun",
    value: 859,
    modelId: "step-5-preview",
  },
  { id: "glm-5-3-max", name: "GLM-5.3 (max)", creator: "zai", value: 794, modelId: "glm-5-3-max" },
  { id: "minimax-m3", name: "MiniMax-M3", creator: "minimax", value: 746, modelId: "minimax-m3" },
  { id: "inkling-xhigh", name: "Inkling (xhigh)", creator: "thinkingmachines", value: 591 },
  {
    id: "nemotron-3-ultra",
    name: "Nemotron 3 Ultra 550B A55B (Reasoning)",
    creator: "nvidia",
    value: 583,
    modelId: "nemotron-3-ultra",
  },
];

export const AA_ROBOTICS_V0_1_RESULTS: readonly EvaluationResult[] = [
  {
    id: "gpt-6-astra-max",
    name: "GPT-6 Astra",
    creator: "openai",
    value: 69.4,
    modelId: "gpt-6-astra-max",
  },
  {
    id: "gpt-6-1-sol-max",
    name: "GPT-6.1 Sol",
    creator: "openai",
    value: 64.6,
    modelId: "gpt-6-1-sol-max",
  },
  {
    id: "gemini-4-argon-high",
    name: "Gemini 4 Argon",
    creator: "google",
    value: 55.3,
    modelId: "gemini-4-argon-high",
  },
  {
    id: "claude-opus-5-5-max",
    name: "Claude Opus 5.5",
    creator: "anthropic",
    value: 48.8,
    modelId: "claude-opus-5-5-max-with-fallback",
  },
  {
    id: "claude-fable-5-1-max",
    name: "Claude Fable 5.1",
    creator: "anthropic",
    value: 46.3,
    modelId: "claude-fable-5-1-max-with-fallback",
  },
];

export const BENCHMARK_EVALUATIONS: BenchmarkEvaluation[] = [
  {
    id: "critpt-v2-hard-subset",
    name: "CritPt v2 (Hard Subset)",
    category: "Science",
    subtitle:
      "Research-level physics reasoning · 40-question hard subset · Intelligence Index v5.0.1",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/critpt-v2?critpt-subset=hard",
    results: CRITPT_V2_HARD_RESULTS,
    metric: (model) => model.quality.critPtV2HardSubset ?? null,
  },
  {
    id: "aa3d-v1-0",
    name: "AA-3D v1.0",
    category: "Agentic",
    subtitle: "Interactive 3D scene quality · blind human-vote Elo · standalone evaluation",
    unit: "elo",
    badge: "Standalone",
    sourceUrl: "https://artificialanalysis.ai/evaluations/aa-3d",
    results: AA_3D_V1_RESULTS,
    metric: (model) => model.quality.aa3dElo ?? null,
  },
  {
    id: "aa-robotics-v0-1",
    name: "AA-Robotics v0.1",
    category: "Agentic",
    subtitle: "Robot-arm task score · research preview · standalone evaluation",
    unit: "percent",
    badge: "Research preview",
    sourceUrl: "https://artificialanalysis.ai/articles/aa-robotics",
    results: AA_ROBOTICS_V0_1_RESULTS,
    metric: (model) => model.quality.aaRobotics01 ?? null,
  },
  {
    id: "swe-bench-verified",
    name: "SWE-bench Verified",
    category: "Coding",
    subtitle: "Real-world GitHub issues software engineering resolve rate",
    unit: "percent",
    badge: "Gold Standard",
    metric: (model) => model.quality.sweBenchVerified,
  },
  {
    id: "gpqa-diamond",
    name: "GPQA Diamond",
    category: "Reasoning",
    subtitle: "Graduate-level expert scientific QA accuracy",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Frontier",
    metric: (model) => model.quality.gpqaDiamond,
  },
  {
    id: "mmlu-pro",
    name: "MMLU-Pro",
    category: "Knowledge",
    subtitle: "Complex multi-task reasoning & professional understanding",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Legacy",
    sourceUrl: "https://artificialanalysis.ai/evaluations/mmlu-pro",
    metric: (model) => model.quality.mmluPro,
  },
  {
    id: "math-500",
    name: "MATH-500",
    category: "Mathematics",
    subtitle: "Competition-level mathematics problem solving",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Legacy",
    sourceUrl: "https://artificialanalysis.ai/evaluations/math-500",
    metric: (model) => model.quality.math500,
  },
  {
    id: "chatbot-arena-elo",
    name: "LMArena Text Arena Elo",
    category: "Preference",
    subtitle: "Crowdsourced blind human preference rating · Nov 11, 2026 snapshot",
    unit: "elo",
    badge: "Community",
    sourceUrl: "https://arena.ai/leaderboard/chat/text",
    metric: (model) => model.quality.chatbotArenaElo,
  },
  {
    id: "aa-briefcase-v1-1",
    name: "AA-Briefcase v1.1",
    category: "Agentic",
    subtitle: "Agentic knowledge work, Elo",
    unit: "elo",
    badge: "Index v5.0.1",
    metric: (model) => model.quality.briefcaseV11,
  },
  {
    id: "omniscience-accuracy",
    name: "AA-Omniscience v1.1 Accuracy",
    category: "Knowledge",
    subtitle: "Factual recall accuracy",
    unit: "percent",
    badge: "Index v5.0.1",
    metric: (model) => model.quality.omniscienceAccuracy,
  },
  {
    id: "omniscience-non-hallucination",
    name: "AA-Omniscience v1.1 Non-Hallucination Rate",
    category: "Factuality",
    subtitle: "1 - hallucination rate",
    unit: "percent",
    badge: "Index v5.0.1",
    metric: (model) => model.quality.omniscienceNonHallucination,
  },
  {
    id: "automationbench-aa",
    name: "AutomationBench-AA",
    category: "Agentic",
    subtitle: "Agentic SaaS workflows",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Index v5.0.1",
    metric: (model) => model.quality.automationBenchAa,
  },
  {
    id: "gdpval-aa-v2-1",
    name: "GDPval-AA v2.1",
    category: "Agentic",
    subtitle: "Agentic real-world work tasks, Elo",
    unit: "elo",
    badge: "Separate",
    metric: (model) => model.quality.gdpvalAa,
  },
  {
    id: "humanitys-last-exam",
    name: "Humanity's Last Exam",
    category: "Reasoning",
    subtitle: "Reasoning & knowledge",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Legacy",
    sourceUrl: "https://artificialanalysis.ai/evaluations/humanitys-last-exam",
    metric: (model) => model.quality.humanitiesLastExam,
  },
  {
    id: "terminal-bench-4-0",
    name: "Terminal-Bench 4.0",
    category: "Coding",
    subtitle: "Agentic coding & terminal use",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Index v5.0.1",
    metric: (model) => model.quality.terminalBench40,
  },
  {
    id: "frontiercode-2-0",
    name: "FrontierCode-AA 2.0",
    category: "Coding",
    subtitle: "Agentic software engineering in open-source repositories",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/frontiercode-2-0",
    metric: (model) => model.quality.frontierCode20,
  },
  {
    id: "aa-analyst-agent",
    name: "AA-AnalystAgent",
    category: "Agentic",
    subtitle: "Quantitative analysis on spreadsheets & documents",
    unit: "percent",
    decimalPlaces: 1,
    metric: (model) => model.quality.analystAgentAa,
  },
  {
    id: "itbench-aa",
    name: "ITBench-AA",
    category: "Agentic",
    subtitle: "Kubernetes incident root-cause analysis",
    unit: "percent",
    decimalPlaces: 1,
    metric: (model) => model.quality.itBenchAa,
  },
  {
    id: "harvey-lab-aa-v1-1",
    name: "Harvey LAB-AA v1.1",
    category: "Legal",
    subtitle: "Hallucination-gated legal work all-pass rate",
    unit: "percent",
    decimalPlaces: 1,
    includeZeroValues: true,
    sourceUrl: "https://artificialanalysis.ai/evaluations/harvey-lab-aa",
    metric: (model) => model.quality.harveyLabAa,
  },
  {
    id: "gdp-pdf",
    name: "GDP.pdf",
    category: "Long Context",
    subtitle: "Professional document reasoning, all-pass rate",
    unit: "percent",
    decimalPlaces: 1,
    includeZeroValues: true,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/gdp-pdf",
    metric: (model) => model.quality.gdpPdfAllPass,
  },
  {
    id: "hle-diamond",
    name: "HLE-Diamond",
    category: "Reasoning",
    subtitle: "Refined 1,000-question expert reasoning and knowledge accuracy",
    unit: "percent",
    decimalPlaces: 1,
    includeZeroValues: true,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/hle-diamond",
    metric: (model) => model.quality.hleDiamond,
  },
  {
    id: "terminal-bench-science-01",
    name: "Terminal-Bench-Science 0.1",
    category: "Science",
    subtitle: "Agentic scientific research workflows, pass@1 averaged over three repeats",
    unit: "percent",
    decimalPlaces: 1,
    includeZeroValues: true,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/terminal-bench-science",
    metric: (model) => model.quality.terminalBenchScience01,
  },
];

export const EVALUATION_CATEGORIES: EvaluationCategory[] = [
  "Knowledge",
  "Reasoning",
  "Science",
  "Coding",
  "Mathematics",
  "Factuality",
  "Agentic",
  "Legal",
  "Long Context",
  "Preference",
];

export function formatEvaluationValue(evaluation: BenchmarkEvaluation, value: number): string {
  if (evaluation.unit === "elo") return `${Math.round(value)}`;
  const decimalPlaces = evaluation.decimalPlaces ?? 0;
  return `${value.toFixed(decimalPlaces)}%`;
}
