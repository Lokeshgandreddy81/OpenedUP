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
  /** Extracts the evaluation score from a model */
  metric: (model: AIModelBenchmark) => number | null;
}

export const BENCHMARK_EVALUATIONS: BenchmarkEvaluation[] = [
  {
    id: "critpt-v2-hard-subset",
    name: "CritPt v2 (Hard Subset)",
    category: "Science",
    subtitle: "Research-level physics reasoning · 40-question hard subset · Intelligence Index v5.0.1",
    unit: "percent",
    decimalPlaces: 1,
    badge: "Index v5.0.1",
    sourceUrl: "https://artificialanalysis.ai/evaluations/critpt-v2?critpt-subset=hard",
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
