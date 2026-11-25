import { generateMultiProviderChat } from "../providers/llm.service.js";
import { generateComparisonWorkspace } from "../application/comparisonGeneration.js";

const prompts = [
  "Compare a Chromebook and a Windows laptop for a high school student on a tight budget.",
  "Which is better for note taking, a tablet with a keyboard or a lightweight laptop?",
  "Compare computer science and information systems for someone who likes programming and business.",
  "Should I take biology or environmental science next year? Compare workload and usefulness.",
  "Compare two study methods: flashcards and practice tests for vocabulary.",
  "Is a community college or a four-year college a better first step if I want to save money?",
  "Compare studying alone and studying with a small group before exams.",
  "Which is a better way to learn algebra, worked examples or video lessons?",
  "Compare AP Biology and dual enrollment biology for a student planning to study medicine.",
  "Should I choose a morning class or an afternoon class? Compare focus and schedule fit.",
  "Compare mitosis vs meiosis in purpose, number of divisions, and resulting cells.",
  "What are the differences between renewable and nonrenewable energy for a science project?",
  "Compare the water cycle and the carbon cycle for my earth science revision.",
  "Which is easier to maintain for a school project, Python or JavaScript?",
  "Compare two ways to organize homework: a planner app and a paper notebook.",
  "Should I join debate club or robotics club? Compare skills, time, and teamwork.",
  "Compare online tutoring and in-person tutoring for getting help with geometry.",
  "What's the difference between a public university and a private university for cost and class size?",
  "Compare a part-time job and volunteering for building experience before college.",
  "Can you compare reading notes again with making a one-page summary for a history test?",
];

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
