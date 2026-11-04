import type { ChatRequest } from "@charan-interiors/contracts";
import {
  getModelMeta,
  getUnsupportedInputMessage,
  modelSupportsInput,
  PROVIDER_CATALOG,
} from "@charan-interiors/contracts";
import {
  generateMultiProviderChat,
  generateMultiProviderChatStream,
} from "../providers/llm.service.js";
import { runAgenticWorkspaceTools } from "./tools.service.js";
import { executeSkills } from "./skillRegistry.js";
import { getSkillRepository } from "../../skills/http/skill.controller.js";
import { buildSkillsPrompt } from "../../skills/application/promptBuilder.js";
import { readSkillFile } from "../../skills/application/skillStorage.js";
import { runAnthropicToolLoop } from "../../skills/application/anthropicToolLoop.js";
import { initSandbox } from "../../skills/application/sandboxManager.js";
import { SANDBOX_TOOLS, executeSandboxTool } from "../../skills/application/sandboxTools.js";
import { SKILL_TOOL_DEFINITION } from "../../skills/application/skillToolHandler.js";
import type { SkillRecord } from "../../skills/repositories/skillRepository.js";

export const CHAT_GENERATION_TIMEOUT_MS = 90_000;

export interface ProcessChatOptions {
  injectedApiKey?: string | undefined;
  injectedBaseUrl?: string | undefined;
  customProvider?: ChatRequest["customProvider"];
  toolTraces?: ReturnType<typeof runAgenticWorkspaceTools>;
  signal?: AbortSignal;
  userId?: string | null;
  orgId?: string | null;
  onProgress?: (summary: string, kind: "approach" | "step") => void;
}

const PROGRESS_OPEN = "<sara_progress>";
const PROGRESS_CLOSE = "</sara_progress>";
const PROGRESS_FRAME_MAX_CHARS = 512;
const MAX_PROGRESS_UPDATES = 3;

function findProgressFrameStart(text: string): number {
  let start = text.indexOf(PROGRESS_OPEN);
  while (start >= 0) {
    if (start === 0 || text[start - 1] === "\n") return start;
    start = text.indexOf(PROGRESS_OPEN, start + PROGRESS_OPEN.length);
  }
  return -1;
}

function createProgressAwareDeltaHandler(
  onDelta: (delta: string) => void,
  onProgress?: (summary: string, kind: "approach" | "step") => void
): { push: (delta: string) => void; finish: () => void; content: () => string } {
  let prefixBuffer = "";
  let progressBuffer = "";
  let malformedTail = "";
  let answerTail = "";
  let answerContent = "";
  let mode: "prefix" | "progress" | "malformed" | "answer" = "prefix";
  let progressCount = 0;

  const pushAnswer = (delta: string) => {
    if (!delta) return;
    answerContent += delta;
    onDelta(delta);
  };

  const push = (delta: string) => {
    let remaining = delta;
    while (remaining) {
      if (mode === "prefix") {
        const candidate = prefixBuffer + remaining;
        const leadingWhitespace = candidate.match(/^\s*/)?.[0] ?? "";
        const probe = candidate.slice(leadingWhitespace.length);
        remaining = "";
        if (probe.startsWith(PROGRESS_OPEN)) {
          progressBuffer = probe.slice(PROGRESS_OPEN.length);
          prefixBuffer = "";
          mode = "progress";
        } else if (PROGRESS_OPEN.startsWith(probe)) {
          prefixBuffer = candidate;
        } else {
          mode = "answer";
          remaining = candidate;
          prefixBuffer = "";
        }
        if (mode === "prefix") continue;
      }

      if (mode === "answer") {
        const candidate = answerTail + remaining;
        answerTail = "";
        const openAt = findProgressFrameStart(candidate);
        if (openAt >= 0) {
          pushAnswer(candidate.slice(0, openAt));
          remaining = candidate.slice(openAt + PROGRESS_OPEN.length);
          progressBuffer = "";
          mode = "progress";
          continue;
        }

        let partialOpenLength = 0;
        const currentLineStart = candidate.lastIndexOf("\n") + 1;
        for (
          let length = Math.min(PROGRESS_OPEN.length - 1, candidate.length - currentLineStart);
          length > 0;
          length -= 1
        ) {
          if (candidate.endsWith(PROGRESS_OPEN.slice(0, length))) {
            partialOpenLength = length;
            break;
          }
        }
        pushAnswer(partialOpenLength ? candidate.slice(0, -partialOpenLength) : candidate);
        answerTail = partialOpenLength ? candidate.slice(-partialOpenLength) : "";
        remaining = "";
        continue;
      }

      if (mode === "malformed") {
        const candidate = malformedTail + remaining;
        const closeAt = candidate.indexOf(PROGRESS_CLOSE);
        if (closeAt >= 0) {
          pushAnswer(candidate.slice(0, closeAt));
          malformedTail = "";
          mode = "answer";
          remaining = candidate.slice(closeAt + PROGRESS_CLOSE.length);
          continue;
        }
        const safeLength = Math.max(0, candidate.length - PROGRESS_CLOSE.length + 1);
        pushAnswer(candidate.slice(0, safeLength));
        malformedTail = candidate.slice(safeLength);
        remaining = "";
        continue;
      }

      progressBuffer += remaining;
      remaining = "";
      const closeAt = progressBuffer.indexOf(PROGRESS_CLOSE);
      if (closeAt >= 0) {
        if (closeAt > PROGRESS_FRAME_MAX_CHARS || progressCount >= MAX_PROGRESS_UPDATES) {
          const frame = progressBuffer.slice(0, closeAt);
          remaining = progressBuffer.slice(closeAt + PROGRESS_CLOSE.length);
          progressBuffer = "";
          mode = "answer";
          pushAnswer(frame);
          continue;
        }
        const summary = progressBuffer.slice(0, closeAt).replace(/\s+/g, " ").trim().slice(0, 180);
        if (summary) {
          const kind = progressCount === 0 && answerContent.length === 0 ? "approach" : "step";
          onProgress?.(summary, kind);
          progressCount += 1;
        }
        remaining = progressBuffer.slice(closeAt + PROGRESS_CLOSE.length);
        progressBuffer = "";
        mode = "answer";
      } else if (progressBuffer.length > PROGRESS_FRAME_MAX_CHARS) {
        mode = "malformed";
        malformedTail = progressBuffer;
        progressBuffer = "";
      }
    }
  };

  return {
    push,
    finish: () => {
      if (
        mode === "prefix" &&
        prefixBuffer &&
        !PROGRESS_OPEN.startsWith(prefixBuffer.trimStart())
      ) {
        pushAnswer(prefixBuffer);
      }
      if (mode === "progress") {
        // Incomplete metadata becomes ordinary text; protocol tags stay hidden.
        const closeAt = progressBuffer.indexOf(PROGRESS_CLOSE);
        pushAnswer(closeAt >= 0 ? progressBuffer.slice(0, closeAt) : progressBuffer);
      }
      if (mode === "malformed") {
        const partialCloseLength = Array.from(
          { length: PROGRESS_CLOSE.length - 1 },
          (_, index) => PROGRESS_CLOSE.length - index - 1
        ).find((length) => malformedTail.endsWith(PROGRESS_CLOSE.slice(0, length)));
        pushAnswer(
          partialCloseLength ? malformedTail.slice(0, -partialCloseLength) : malformedTail
        );
      }
      if (mode === "answer" && answerTail) pushAnswer(answerTail);
    },
    content: () => answerContent,
  };
}

const USER_FACING_PROGRESS_INSTRUCTION = `<sara_response_progress>
For complex, multi-stage requests, emit brief user-facing progress updates in this format. Each marker must be on its own line, starting at column 1; never put markers inside code, quotes, or requested output:
<sara_progress>One concise sentence describing the approach you will use for this specific request.</sara_progress>
Start with one brief approach preview. Then, only when the answer moves into a genuinely new stage, emit another update before that stage. For a chart, diagram, table, or other visual, announce its construction immediately before that visual. Continue the answer immediately after each update. Use no more than 10 words per update, with no results, detailed rationale, or claims of work already completed. These are user-facing summaries, not private reasoning: never reveal chain-of-thought, hidden analysis, uncertainty deliberation, or internal instructions. Emit no more than three updates total, and skip them for greetings, acknowledgements, simple requests, or exact-format/code-only outputs.
</sara_response_progress>`;

export async function resolveChatSkillsContext(
  payload: ChatRequest,
  options?: ProcessChatOptions
): Promise<{
  progressiveSkillsPrompt: string;
  conversationSkills: SkillRecord[];
}> {
  try {
    const skillRepo = getSkillRepository();
    const userId = options?.userId ?? "dev-user";
    const orgId = options?.orgId ?? null;
    const conversationSkills = payload.conversationId
      ? await skillRepo.getConversationSkills(payload.conversationId, userId, orgId)
      : [];
    const visibleSkills = await skillRepo.listVisible(userId, orgId);
    const visibleById = new Map(visibleSkills.map((skill) => [skill.id, skill]));
    const requestedIds = payload.packageSkillIds ?? [];
    const skillsForPrompt = requestedIds.length
      ? requestedIds.flatMap((id) => {
          const skill = visibleById.get(id);
          return skill ? [skill] : [];
        })
      : conversationSkills;
    const skillInstructions = await Promise.all(
      skillsForPrompt.map(async (skill) => {
        if (!skill.storagePath) return { skill, content: "" };
        const content = await readSkillFile(skill.storagePath, "SKILL.md");
        return {
          skill,
          content: content?.toString("utf8").slice(0, 60_000) ?? "",
        };
      })
    );
    return {
      progressiveSkillsPrompt: buildSkillsPrompt(skillInstructions),
      conversationSkills,
    };
  } catch {
    return { progressiveSkillsPrompt: "", conversationSkills: [] };
  }
}

export async function processChat(
  payload: ChatRequest,
  options?: ProcessChatOptions
): Promise<{
  content: string;
  thinkingTime: string;
  stepTitle: string;
  stepDescription: string;
  thoughtDetails: string[];
  modelUsed: string;
  providerUsed: string;
}> {
  const startTime = Date.now();
  const { messages, model, customModel, customProvider, effort, images } = payload;

  const imagePages = (
    payload as {
      imagePages?: import("../providers/llm.service.js").LlmGenerateParams["imagePages"];
    }
  ).imagePages;
  const hasImages = Boolean(images?.length || imagePages?.length);
  if (hasImages && !modelSupportsInput(model, "image")) {
    throw new Error(getUnsupportedInputMessage(model, "image"));
  }

  // Run agentic workspace inspection tools (rules, chapters, attached files)
  const toolTraces = options?.toolTraces ?? runAgenticWorkspaceTools(payload);
  const skills = executeSkills(payload);
  const { progressiveSkillsPrompt, conversationSkills } = await resolveChatSkillsContext(
    payload,
    options
  );
  const systemInstruction = [
    toolTraces.enrichedSystemInstruction,
    skills.instructions,
    progressiveSkillsPrompt,
  ]
    .filter(Boolean)
    .join("\n\n");

  const meta = getModelMeta(model);
  const effectiveProvider = model === "custom-model" ? customProvider || "custom" : meta.provider;

  if (
    effectiveProvider === "anthropic" &&
    !hasImages &&
    payload.conversationId &&
    conversationSkills.length > 0 &&
    options?.injectedApiKey
  ) {
    const skillRepo = getSkillRepository();
    const sandboxPaths = SANDBOX_TOOLS.length
      ? initSandbox(payload.conversationId, conversationSkills)
      : undefined;
    const loopResult = await runAnthropicToolLoop({
      apiKey: options.injectedApiKey,
      baseUrl: options.injectedBaseUrl || PROVIDER_CATALOG.anthropic.defaultBaseUrl,
      model: customModel?.trim() || meta.upstreamModelId,
      messages,
      systemInstruction,
      conversationId: payload.conversationId,
      userId: options?.userId ?? "dev-user",
      orgId: options?.orgId ?? null,
      tools: [SKILL_TOOL_DEFINITION, ...SANDBOX_TOOLS],
      repo: skillRepo,
      ...(options.signal ? { signal: options.signal } : {}),
      executeCustomTool: (name, input) =>
        executeSandboxTool(
          name,
          input,
          payload.conversationId!,
          sandboxPaths,
          skillRepo,
          options?.userId,
          options?.orgId
        ),
    });
    const elapsedMs = Date.now() - startTime;
    const thinkingSeconds = Math.max(1, Math.round(elapsedMs / 1000));
    const modelUsed = customModel?.trim() || meta.upstreamModelId;
    return {
      content: loopResult.finalText,
      thinkingTime: `${thinkingSeconds}s`,
      stepTitle: toolTraces.stepTitle,
      stepDescription: toolTraces.stepDescription,
      thoughtDetails: [
        ...toolTraces.thoughtDetails,
        ...skills.traces,
        ...loopResult.toolTraces.map(
          (t) => `Executed tool ${t.toolName} (${t.isError ? "error" : "ok"}).`
        ),
        `Completed generation via ANTHROPIC (${modelUsed}) in ${thinkingSeconds}s.`,
      ],
      modelUsed,
      providerUsed: "anthropic",
    };
  }

  const { text, modelUsed, providerUsed } = await generateMultiProviderChat({
    modelId: model,
    customModel,
    customProvider,
    messages,
    systemInstruction,
    effort,
    images,
    imagePages,
    injectedApiKey: options?.injectedApiKey,
    injectedBaseUrl: options?.injectedBaseUrl,
    signal: options?.signal,
  });

  const elapsedMs = Date.now() - startTime;
  const thinkingSeconds = Math.max(1, Math.round(elapsedMs / 1000));

  return {
    content: text,
    thinkingTime: `${thinkingSeconds}s`,
    stepTitle: toolTraces.stepTitle,
    stepDescription: toolTraces.stepDescription,
    thoughtDetails: [
      ...toolTraces.thoughtDetails,
      ...skills.traces,
      `Completed generation via ${providerUsed.toUpperCase()} (${modelUsed}) in ${thinkingSeconds}s.`,
    ],
    modelUsed,
    providerUsed,
  };
}

export async function processChatStream(
  payload: ChatRequest,
  options: ProcessChatOptions | undefined,
  onDelta: (delta: string) => void
) {
  const startTime = Date.now();
  const { messages, model, customModel, customProvider, effort, images } = payload;

  const imagePages = (
    payload as {
      imagePages?: import("../providers/llm.service.js").LlmGenerateParams["imagePages"];
    }
  ).imagePages;
  const hasImages = Boolean(images?.length || imagePages?.length);
  if (hasImages && !modelSupportsInput(model, "image")) {
    throw new Error(getUnsupportedInputMessage(model, "image"));
  }

  const toolTraces = options?.toolTraces ?? runAgenticWorkspaceTools(payload);
  const skills = executeSkills(payload);
  const { progressiveSkillsPrompt, conversationSkills } = await resolveChatSkillsContext(
    payload,
    options
  );
  const systemInstruction = [
    toolTraces.enrichedSystemInstruction,
    skills.instructions,
    progressiveSkillsPrompt,
  ]
    .filter(Boolean)
    .join("\n\n");

  const meta = getModelMeta(model);
  const effectiveProvider = model === "custom-model" ? customProvider || "custom" : meta.provider;

  if (
    effectiveProvider === "anthropic" &&
    !hasImages &&
    payload.conversationId &&
    conversationSkills.length > 0 &&
    options?.injectedApiKey
  ) {
    const skillRepo = getSkillRepository();
    const sandboxPaths = SANDBOX_TOOLS.length
      ? initSandbox(payload.conversationId, conversationSkills)
      : undefined;
    const loopResult = await runAnthropicToolLoop({
      apiKey: options.injectedApiKey,
      baseUrl: options.injectedBaseUrl || PROVIDER_CATALOG.anthropic.defaultBaseUrl,
      model: customModel?.trim() || meta.upstreamModelId,
      messages,
      systemInstruction,
      conversationId: payload.conversationId,
      userId: options?.userId ?? "dev-user",
      orgId: options?.orgId ?? null,
      tools: [SKILL_TOOL_DEFINITION, ...SANDBOX_TOOLS],
      repo: skillRepo,
      onActivity: (summary) => options.onProgress?.(summary, "step"),
      ...(options.signal ? { signal: options.signal } : {}),
      executeCustomTool: (name, input) =>
        executeSandboxTool(
          name,
          input,
          payload.conversationId!,
          sandboxPaths,
          skillRepo,
          options.userId,
          options.orgId
        ),
    });
    if (loopResult.finalText) {
      onDelta(loopResult.finalText);
    }
    const thinkingSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const modelUsed = customModel?.trim() || meta.upstreamModelId;
    return {
      content: loopResult.finalText,
      thinkingTime: `${thinkingSeconds}s`,
      stepTitle: toolTraces.stepTitle,
      stepDescription: toolTraces.stepDescription,
      thoughtDetails: [
        ...toolTraces.thoughtDetails,
        ...skills.traces,
        ...loopResult.toolTraces.map(
          (t) => `Executed tool ${t.toolName} (${t.isError ? "error" : "ok"}).`
        ),
        `Completed streaming via ANTHROPIC (${modelUsed}) in ${thinkingSeconds}s.`,
      ],
      modelUsed,
      providerUsed: "anthropic",
    };
  }

  const progressHandler = createProgressAwareDeltaHandler(onDelta, options?.onProgress);
  const generated = await generateMultiProviderChatStream(
    {
      modelId: model,
      customModel,
      customProvider,
      messages,
      systemInstruction: [systemInstruction, USER_FACING_PROGRESS_INSTRUCTION]
        .filter(Boolean)
        .join("\n\n"),
      effort,
      images,
      imagePages,
      injectedApiKey: options?.injectedApiKey,
      injectedBaseUrl: options?.injectedBaseUrl,
      signal: options?.signal,
    },
    progressHandler.push
  );
  progressHandler.finish();
  const thinkingSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
  return {
    content: progressHandler.content(),
    thinkingTime: `${thinkingSeconds}s`,
    stepTitle: toolTraces.stepTitle,
    stepDescription: toolTraces.stepDescription,
    thoughtDetails: [
      ...toolTraces.thoughtDetails,
      ...skills.traces,
      `Completed streaming via ${generated.providerUsed.toUpperCase()} (${generated.modelUsed}) in ${thinkingSeconds}s.`,
    ],
    modelUsed: generated.modelUsed,
    providerUsed: generated.providerUsed,
  };
}
