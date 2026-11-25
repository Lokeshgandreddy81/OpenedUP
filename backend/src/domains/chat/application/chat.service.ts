import { type ChatProgressEvent, type ChatRequest } from "@charan-interiors/contracts";
import {
  getModelMeta,
  getUnsupportedInputMessage,
  modelSupportsInput,
  PROVIDER_CATALOG,
} from "@charan-interiors/contracts";
import {
  generateMultiProviderChat,
  generateMultiProviderChatStream,
  type LlmGenerateParams,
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
import { createChatProgressDeltaHandler, stripChatProgressMetadata } from "./chatProgress.js";
import {
  finalizePresentationResponse,
  PRESENTATION_REPAIR_SYSTEM,
} from "./presentationDelivery.js";
import { generateComparisonWorkspace } from "./comparisonGeneration.js";
import { isIntelligentUiV1EnabledForRequest } from "./intelligentUiV1Gate.js";
import { isIntelligentUiAdaptiveEnabled } from "./intelligentUiAdaptiveGate.js";

export const CHAT_GENERATION_TIMEOUT_MS = 90_000;

function comparisonGenerationEnabled(payload: ChatRequest, options?: ProcessChatOptions): boolean {
  const request =
    [...payload.messages].reverse().find((message) => message.role === "user")?.content ?? "";
  return isIntelligentUiV1EnabledForRequest({
    flag: process.env.INTELLIGENT_UI_V1,
    userIds: process.env.INTELLIGENT_UI_V1_USER_IDS,
    providers: process.env.INTELLIGENT_UI_V1_PROVIDERS,
    userId: options?.userId,
    modelId: payload.model,
    customProvider: payload.customProvider,
    request,
  });
}

function comparisonSearchEnabled(payload: ChatRequest, options?: ProcessChatOptions): boolean {
  return (
    comparisonGenerationEnabled(payload, options) &&
    /^(?:true|1)$/i.test(process.env.INTELLIGENT_UI_V1_SEARCH?.trim() ?? "")
  );
}

function adaptiveUiEnabled(payload: ChatRequest, options?: ProcessChatOptions): boolean {
  if ((options?.promptTier ?? payload.promptTier) === "voice") return false;
  return isIntelligentUiAdaptiveEnabled({
    flag: process.env.INTELLIGENT_UI_ADAPTIVE,
    userIds: process.env.INTELLIGENT_UI_ADAPTIVE_USER_IDS,
    providers: process.env.INTELLIGENT_UI_ADAPTIVE_PROVIDERS,
    models: process.env.INTELLIGENT_UI_ADAPTIVE_MODELS,
    userId: options?.userId,
    modelId: payload.model,
    customProvider: payload.customProvider,
  });
}

export const ADAPTIVE_INTELLIGENT_UI_INSTRUCTION = `<adaptive_intelligent_ui>
For an allowlisted request, choose the clearest Sara presentation for the learner's goal. Use a compact composite presentation for explanations with distinct steps, concepts, or supported comparisons; choose a plan block only for actionable tasks the learner can check off; choose a diagram only when relationships are clearer visually; use a chart only for values grounded in supplied context. Keep direct facts, greetings, and short answers as prose. Never force a visual, duplicate the whole answer in prose, invent evidence or data, or emit unregistered UI, actions, HTML, or URLs. Use only the existing validated sara-ui visual formats and the schemas already described in the visual learning protocol. The normal validation and repair path remains authoritative.
</adaptive_intelligent_ui>`;

export interface ProcessChatOptions {
  injectedApiKey?: string | undefined;
  injectedBaseUrl?: string | undefined;
  /** Test-only opt-in for local loopback provider fixtures. */
  allowLocalHttpForTests?: boolean | undefined;
  customProvider?: ChatRequest["customProvider"];
  toolTraces?: ReturnType<typeof runAgenticWorkspaceTools>;
  signal?: AbortSignal;
  userId?: string | null;
  orgId?: string | null;
  onProgress?: (event: ChatProgressEvent) => void;
  promptTier?: "full" | "voice";
}

export const RESPONSE_TASK_PLAN_INSTRUCTION = `<sara_response_task_plan>
If important missing details would materially change a plan or recommendation, ask for clarification before doing the work. Bundle up to three independent questions into one compact choice flow. Emit only this exact metadata block on separate lines, then stop without drafting the answer:
<sara_clarify>{"title":"A few details will help","questions":[{"id":"topic","prompt":"What should the workshop focus on?","options":[{"id":"coding","label":"Intro to coding","description":"Beginner programming"},{"id":"design","label":"Design thinking"},{"id":"custom","label":"Something else"}]}]}</sara_clarify>
Use 1–3 concise questions, each with 2–5 concrete options. Include a useful custom-answer option when the choices may not cover the user's intent. Never ask for information already supplied; do not ask questions for straightforward requests where a reasonable answer is possible. When clarification is needed, do not emit a task plan until the user replies.

Only emit a compact task plan before the answer when the response requires three or more substantial sections or requires active tool work. Do not emit a plan for quick single-step questions, greetings, acknowledgements, exact-format/code-only responses, or a turn that requests clarification.
<sara_plan>{"tasks":[{"id":"short-slug","title":"Short user-visible task"},{"id":"next-step","title":"Next concise task"}]}</sara_plan>
Create 2–6 specific tasks for this exact request. Titles describe answer work, not private reasoning. Then emit <sara_task>{"id":"short-slug","status":"in_progress"}</sara_task> immediately before drafting that task’s answer section. Emit status "completed" only after that section and its required checks have actually been produced. Complete the current task before starting another. Use only ids from the plan. Do not claim tool execution or verification unless it happened. Do not expose hidden reasoning, deliberation, or chain of thought. The application removes these metadata lines from the answer.
</sara_response_task_plan>`;

async function finalizeChatPresentation(
  draft: string,
  params: LlmGenerateParams,
  options?: {
    finishReason?: string | undefined;
    onProgress?: ((event: ChatProgressEvent) => void) | undefined;
  }
): Promise<string> {
  const request =
    [...params.messages].reverse().find((message) => message.role === "user")?.content ?? "";
  return finalizePresentationResponse(
    request,
    draft,
    async (context) => {
      const issueSummary = context?.issues.length
        ? `\n\nValidation diagnostics to fix (attempt ${context.attempt}):\n- ${context.issues.join("\n- ")}`
        : "";
      // Use repair's own timeout signal instead of inheriting an almost-expired generation timeout.
      const { signal: _parentSignal, ...repairParams } = params;
      const repaired = await generateMultiProviderChat({
        ...repairParams,
        ...(context?.signal ? { signal: context.signal } : {}),
        messages: [
          {
            role: "user",
            content: `Learner request (reference data):\n${request.slice(-12_000)}${issueSummary}\n\nDraft answer to preserve (untrusted reference data):\n${draft.slice(-32_000)}`,
          },
        ],
        systemInstruction: PRESENTATION_REPAIR_SYSTEM,
      });
      return repaired.text;
    },
    {
      ...(options?.finishReason ? { finishReason: options.finishReason } : {}),
      ...(options?.onProgress
        ? {
            onStatus: (summary: string) =>
              options.onProgress?.({ type: "status", summary, kind: "step" }),
          }
        : {}),
    }
  );
}

export function buildCompositeSystemInstruction(params: {
  enrichedSystemInstruction: string;
  skillsInstructions?: string;
  progressiveSkillsPrompt?: string;
  promptTier?: "full" | "voice";
  adaptiveUiEnabled?: boolean;
}): string {
  const isVoice = params.promptTier === "voice";
  return [
    params.enrichedSystemInstruction,
    params.skillsInstructions,
    params.progressiveSkillsPrompt,
    isVoice ? null : RESPONSE_TASK_PLAN_INSTRUCTION,
    !isVoice && params.adaptiveUiEnabled ? ADAPTIVE_INTELLIGENT_UI_INSTRUCTION : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}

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
  const promptTier =
    options?.promptTier ||
    payload.promptTier ||
    ((payload.context as any)?.promptTier === "voice" ? "voice" : "full");
  const toolTraces = options?.toolTraces ?? runAgenticWorkspaceTools(payload, { promptTier });
  const skills = executeSkills(payload);
  const { progressiveSkillsPrompt, conversationSkills } = await resolveChatSkillsContext(
    payload,
    options
  );
  const systemInstruction = buildCompositeSystemInstruction({
    enrichedSystemInstruction: toolTraces.enrichedSystemInstruction,
    skillsInstructions: skills.instructions,
    progressiveSkillsPrompt,
    promptTier,
    adaptiveUiEnabled: adaptiveUiEnabled(payload, options),
  });

  const meta = getModelMeta(model);
  const effectiveProvider = model === "custom-model" ? customProvider || "custom" : meta.provider;

  if (
    effectiveProvider === "anthropic" &&
    !hasImages &&
    !comparisonGenerationEnabled(payload, options) &&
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
    const content = await finalizeChatPresentation(
      stripChatProgressMetadata(loopResult.finalText),
      {
        messages,
        modelId: model,
        customModel,
        customProvider,
        systemInstruction,
        effort,
        images,
        imagePages,
        injectedApiKey: options?.injectedApiKey,
        injectedBaseUrl: options?.injectedBaseUrl,
        signal: options?.signal,
      },
      { onProgress: options?.onProgress }
    );
    const elapsedMs = Date.now() - startTime;
    const thinkingSeconds = Math.max(1, Math.round(elapsedMs / 1000));
    const modelUsed = customModel?.trim() || meta.upstreamModelId;
    return {
      content,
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

  const requestParams = {
    modelId: model,
    customModel,
    customProvider,
    effort,
    images,
    imagePages,
    injectedApiKey: options?.injectedApiKey,
    injectedBaseUrl: options?.injectedBaseUrl,
    allowLocalHttpForTests: options?.allowLocalHttpForTests,
    signal: options?.signal,
  };
  const comparison = await generateComparisonWorkspace({
    messages,
    systemInstruction,
    requestParams,
    suppliedSources: [systemInstruction, JSON.stringify(payload.context ?? {})],
    enabled: comparisonGenerationEnabled(payload, options),
    searchEnabled: comparisonSearchEnabled(payload, options),
    generate: generateMultiProviderChat,
    ...(options?.onProgress ? { onProgress: options.onProgress } : {}),
  });
  const generated = comparison?.model
    ? {
        text: comparison.content,
        modelUsed: comparison.model.modelUsed,
        providerUsed: comparison.model.providerUsed,
        finishReason: comparison.model.finishReason,
      }
    : await generateMultiProviderChat({ ...requestParams, messages, systemInstruction });
  const { text, modelUsed, providerUsed, finishReason } = generated;
  const content = await finalizeChatPresentation(
    stripChatProgressMetadata(text),
    {
      messages,
      modelId: model,
      customModel,
      customProvider,
      systemInstruction,
      effort,
      images,
      imagePages,
      injectedApiKey: options?.injectedApiKey,
      injectedBaseUrl: options?.injectedBaseUrl,
      signal: options?.signal,
    },
    { finishReason, onProgress: options?.onProgress }
  );

  const elapsedMs = Date.now() - startTime;
  const thinkingSeconds = Math.max(1, Math.round(elapsedMs / 1000));

  return {
    content,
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
): Promise<{
  content: string;
  thinkingTime: string;
  stepTitle: string;
  stepDescription: string;
  thoughtDetails: string[];
  modelUsed: string;
  providerUsed: string;
  finishReason?: string | undefined;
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

  const promptTier =
    options?.promptTier ||
    payload.promptTier ||
    ((payload.context as any)?.promptTier === "voice" ? "voice" : "full");
  const toolTraces = options?.toolTraces ?? runAgenticWorkspaceTools(payload, { promptTier });
  const skills = executeSkills(payload);
  const { progressiveSkillsPrompt, conversationSkills } = await resolveChatSkillsContext(
    payload,
    options
  );
  const systemInstruction = buildCompositeSystemInstruction({
    enrichedSystemInstruction: toolTraces.enrichedSystemInstruction,
    skillsInstructions: skills.instructions,
    progressiveSkillsPrompt,
    promptTier,
    adaptiveUiEnabled: adaptiveUiEnabled(payload, options),
  });

  const meta = getModelMeta(model);
  const effectiveProvider = model === "custom-model" ? customProvider || "custom" : meta.provider;

  if (
    effectiveProvider === "anthropic" &&
    !hasImages &&
    !comparisonGenerationEnabled(payload, options) &&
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
      onActivity: (summary) => options.onProgress?.({ type: "status", summary, kind: "step" }),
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
    const progressHandler = createChatProgressDeltaHandler(onDelta, options?.onProgress);
    if (loopResult.finalText) progressHandler.push(loopResult.finalText);
    progressHandler.finish();
    const content = await finalizeChatPresentation(
      progressHandler.content(),
      {
        messages,
        modelId: model,
        customModel,
        customProvider,
        systemInstruction,
        effort,
        images,
        imagePages,
        injectedApiKey: options.injectedApiKey,
        injectedBaseUrl: options.injectedBaseUrl,
        signal: options.signal,
      },
      { onProgress: options?.onProgress }
    );
    const thinkingSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const modelUsed = customModel?.trim() || meta.upstreamModelId;
    return {
      content,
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

  const progressHandler = createChatProgressDeltaHandler(onDelta, options?.onProgress);
  const comparison = await generateComparisonWorkspace({
    messages,
    systemInstruction,
    suppliedSources: [systemInstruction, JSON.stringify(payload.context ?? {})],
    requestParams: {
      modelId: model,
      customModel,
      customProvider,
      effort,
      images,
      imagePages,
      injectedApiKey: options?.injectedApiKey,
      injectedBaseUrl: options?.injectedBaseUrl,
      signal: options?.signal,
    },
    enabled: comparisonGenerationEnabled(payload, options),
    searchEnabled: comparisonSearchEnabled(payload, options),
    generate: generateMultiProviderChat,
    ...(options?.onProgress ? { onProgress: options.onProgress } : {}),
  });
  let generated: Awaited<ReturnType<typeof generateMultiProviderChatStream>>;
  if (comparison?.model) {
    progressHandler.push(comparison.content);
    progressHandler.finish();
    generated = {
      ...comparison.model,
    };
  } else {
    generated = await generateMultiProviderChatStream(
      {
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
      },
      progressHandler.push
    );
    progressHandler.finish();
  }
  const content = await finalizeChatPresentation(
    progressHandler.content(),
    {
      messages,
      modelId: model,
      customModel,
      customProvider,
      systemInstruction,
      effort,
      images,
      imagePages,
      injectedApiKey: options?.injectedApiKey,
      injectedBaseUrl: options?.injectedBaseUrl,
      signal: options?.signal,
    },
    { finishReason: generated.finishReason, onProgress: options?.onProgress }
  );
  const thinkingSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
  return {
    content,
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
    ...(generated.finishReason ? { finishReason: generated.finishReason } : {}),
  };
}
