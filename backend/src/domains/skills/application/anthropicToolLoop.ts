import { fetchProvider } from "../../chat/providers/llm.service.js";
import { redactSecretsString } from "../../../platform/observability/logger.js";
import {
  SKILL_TOOL_DEFINITION,
  handleSkillToolCall,
  type SkillToolResult,
} from "./skillToolHandler.js";
import type { SkillChatPort } from "./skillChatPort.js";
import { getSkillChatPort } from "./skillRepositoryProvider.js";
import { readSkillFile } from "./skillStorage.js";
import { parseSkillMd } from "./skillParser.js";

export const MAX_TOOL_ITERATIONS = 20;
const MAX_ACTIVITY_UPDATES = 3;
const ACTIVITY_BY_TOOL: Record<string, string> = {
  Skill: "Applying the selected skill",
  Read: "Reading project context",
  Write: "Writing the requested changes",
  Edit: "Updating the requested file",
  Bash: "Running the requested command",
  Subagent: "Delegating to a specialist subagent",
  define_subagent: "Defining a custom subagent",
  invoke_subagent: "Launching a background subagent",
  send_message: "Messaging a subagent",
  manage_subagents: "Managing active subagents",
  swarm: "Coordinating swarm workers",
  swarm_board_post: "Posting to the swarm board",
  swarm_board_read: "Reading the swarm board",
  run_workflow: "Running a Python workflow",
  schedule: "Scheduling a timer or cron",
  manage_schedules: "Managing active schedules",
};

export interface ToolCallTrace {
  toolName: string;
  input: Record<string, unknown>;
  output: string;
  isError: boolean;
}

export interface AnthropicToolLoopOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  messages: Array<{ role: "user" | "assistant"; content: unknown }>;
  systemInstruction: string;
  conversationId: string;
  userId?: string | null;
  orgId?: string | null;
  tools?: unknown[];
  maxTokens?: number;
  maxIterations?: number;
  repo?: SkillChatPort;
  signal?: AbortSignal;
  fetchFn?: (url: string, init: RequestInit) => Promise<Response>;
  onActivity?: (summary: string) => void;
  consumeSteeringNotes?: () => string[];
  consumePendingNotifications?: () => string[];
  waitForPendingWakeup?: (signal?: AbortSignal) => Promise<string[] | null>;
  registerHistoryAccessor?: (
    accessor: () => Array<{ role: "user" | "assistant"; content: unknown }>
  ) => void;
  executeCustomTool?: (
    name: string,
    input: Record<string, unknown>
  ) => Promise<SkillToolResult> | SkillToolResult;
}

export interface AnthropicToolLoopResult {
  finalText: string;
  iterations: number;
  toolTraces: ToolCallTrace[];
  stopReason: string;
}

/**
 * Executes the standard Anthropic tool use loop:
 * call model -> if stop_reason is tool_use, execute tools, append tool_result, call again -> until end_turn.
 * Capped at 20 iterations.
 */
export async function runAnthropicToolLoop(
  options: AnthropicToolLoopOptions
): Promise<AnthropicToolLoopResult> {
  const cleanApiKey = options.apiKey.replace(/[^\x21-\x7E]/g, "");
  const endpoint = `${options.baseUrl.replace(/\/+$/, "")}/messages`;
  const maxIterations = options.maxIterations ?? MAX_TOOL_ITERATIONS;
  const tools = options.tools ?? [SKILL_TOOL_DEFINITION];
  const maxTokens = options.maxTokens ?? 4096;
  const repo = options.repo ?? getSkillChatPort();

  const conversationHistory = [...options.messages];
  options.registerHistoryAccessor?.(() => [...conversationHistory]);
  const toolTraces: ToolCallTrace[] = [];
  let iteration = 0;
  let finalText = "";
  let lastStopReason = "end_turn";

  // Force-load explicitly selected skills once into context as synthetic tool_use/tool_result pair
  const unpreloadedExplicitSkills = await repo.getUnpreloadedExplicitSkills(
    options.conversationId,
    options.userId,
    options.orgId
  );
  for (const [skillIndex, skill] of unpreloadedExplicitSkills.entries()) {
    let body = "";
    if (skill.storagePath) {
      const fileData = await readSkillFile(skill.storagePath, "SKILL.md");
      if (fileData) {
        body = parseSkillMd(fileData).body;
      }
    }
    if (!body) {
      body = skill.description;
    }
    const MAX_SKILL_MD_CHARS = 60_000;
    if (body.length > MAX_SKILL_MD_CHARS) {
      body = `${body.slice(0, MAX_SKILL_MD_CHARS)}\n\n[Truncated after 60,000 characters]`;
    }

    const syntheticToolId = `synthetic-skill-${skill.name}-${Date.now()}-${skillIndex}`;
    conversationHistory.push({
      role: "assistant",
      content: [
        {
          type: "tool_use",
          id: syntheticToolId,
          name: "Skill",
          input: { skill: skill.name },
        },
      ],
    });
    conversationHistory.push({
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: syntheticToolId,
          content: body,
        },
      ],
    });

    toolTraces.push({
      toolName: "Skill",
      input: { skill: skill.name, explicitlySelected: true },
      output: body,
      isError: false,
    });
    await repo.logUsage(options.conversationId, skill.name, options.userId ?? null);
    await repo.markSkillPreloaded(options.conversationId, skill.id);
  }

  const fetchImpl = options.fetchFn ?? fetchProvider;
  let activityUpdateCount = 0;
  const publishActivity = (summary: string) => {
    if (activityUpdateCount >= MAX_ACTIVITY_UPDATES) return;
    activityUpdateCount += 1;
    options.onActivity?.(summary);
  };

  publishActivity("Using your selected skill");

  while (iteration < maxIterations) {
    if (options.signal?.aborted) {
      break;
    }
    const steeringNotes = options.consumeSteeringNotes?.() ?? [];
    if (steeringNotes.length > 0) {
      conversationHistory.push({
        role: "user",
        content: `[Mid-turn steering from user]:\n${steeringNotes.join("\n\n")}`,
      });
      options.onActivity?.(
        `Steered turn: ${steeringNotes[steeringNotes.length - 1]!.slice(0, 90)}`
      );
    }
    const pendingNotifications = options.consumePendingNotifications?.() ?? [];
    if (pendingNotifications.length > 0) {
      conversationHistory.push({
        role: "user",
        content: pendingNotifications.join("\n\n"),
      });
    }
    iteration++;

    const payload = {
      model: options.model,
      max_tokens: maxTokens,
      system: options.systemInstruction,
      messages: conversationHistory,
      tools,
    };

    const response = await fetchImpl(endpoint, {
      method: "POST",
      ...(options.signal ? { signal: options.signal } : {}),
      headers: {
        "Content-Type": "application/json",
        "x-api-key": cleanApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      const safeErr = redactSecretsString(errBody || response.statusText);
      throw new Error(`Anthropic API error (${response.status}): ${safeErr}`);
    }

    const data = (await response.json()) as {
      stop_reason?: string;
      content?: Array<{
        type: string;
        text?: string;
        id?: string;
        name?: string;
        input?: Record<string, unknown>;
      }>;
    };

    lastStopReason = data.stop_reason || "end_turn";
    const contentBlocks = data.content || [];

    // Extract any text from this turn
    const textPieces = contentBlocks
      .filter((b) => b.type === "text" && typeof b.text === "string")
      .map((b) => b.text!);

    if (textPieces.length > 0) {
      finalText = textPieces.join("\n");
    }

    // Check if the model called any tools
    const toolUseBlocks = contentBlocks.filter((b) => b.type === "tool_use");

    if (data.stop_reason !== "tool_use" || toolUseBlocks.length === 0) {
      const wakeupNotifications = options.waitForPendingWakeup
        ? await options.waitForPendingWakeup(options.signal)
        : null;
      if (wakeupNotifications && wakeupNotifications.length > 0 && !options.signal?.aborted) {
        if (contentBlocks.length > 0) {
          conversationHistory.push({
            role: "assistant",
            content: contentBlocks,
          });
        }
        conversationHistory.push({
          role: "user",
          content: wakeupNotifications.join("\n\n"),
        });
        continue;
      }
      // Completed turn
      break;
    }

    // Append assistant's turn with tool_use blocks to conversation history
    conversationHistory.push({
      role: "assistant",
      content: contentBlocks,
    });

    // Execute all requested tools
    const toolResults: Array<{
      type: "tool_result";
      tool_use_id: string;
      content: string;
      is_error?: boolean;
    }> = [];

    const settledTools = await Promise.all(
      toolUseBlocks.map(async (block) => {
        const toolUseId = block.id || "toolu_unknown";
        const toolName = block.name || "";
        const toolInput = block.input || {};
        if (options.signal?.aborted) {
          return {
            trace: {
              toolName,
              input: toolInput,
              output: "Error: Tool execution was cancelled.",
              isError: true,
            },
            result: {
              type: "tool_result" as const,
              tool_use_id: toolUseId,
              content: "Error: Tool execution was cancelled.",
              is_error: true,
            },
          };
        }

        publishActivity(ACTIVITY_BY_TOOL[toolName] ?? "Using a workspace tool");

        const toolStartTime = Date.now();
        let result: SkillToolResult;

        const skillName =
          toolName === "Skill"
            ? String(toolInput["skill"] || "unknown")
            : String(toolInput["skill"] || toolName);

        try {
          if (toolName === "Skill") {
            result = await handleSkillToolCall(
              skillName,
              options.conversationId,
              options.userId,
              repo,
              options.orgId
            );
          } else if (options.executeCustomTool) {
            result = await options.executeCustomTool(toolName, toolInput);
          } else {
            result = { content: `Error: Unknown tool '${toolName}'.`, isError: true };
          }
        } catch (err) {
          result = {
            content: `Error: ${err instanceof Error ? err.message : "Tool execution failed."}`,
            isError: true,
          };
        }

        const durationMs = Date.now() - toolStartTime;
        const outcome: "success" | "error" = result.isError ? "error" : "success";

        console.log(
          JSON.stringify({
            level: "info",
            type: "structured_tool_log",
            conversationId: options.conversationId,
            skill: skillName,
            toolName,
            durationMs,
            outcome,
            timestamp: Date.now(),
          })
        );

        return {
          trace: {
            toolName,
            input: toolInput,
            output: result.content,
            isError: Boolean(result.isError),
          },
          result: {
            type: "tool_result" as const,
            tool_use_id: toolUseId,
            content: result.content,
            ...(result.isError ? { is_error: true } : {}),
          },
        };
      })
    );

    for (const entry of settledTools) {
      toolTraces.push(entry.trace);
      toolResults.push(entry.result);
    }

    // Append user turn containing tool results
    conversationHistory.push({
      role: "user",
      content: toolResults,
    });
  }

  if (options.signal?.aborted) {
    throw options.signal.reason instanceof Error
      ? options.signal.reason
      : new DOMException("The operation was aborted.", "AbortError");
  }

  return {
    finalText: finalText || "Task completed.",
    iterations: iteration,
    toolTraces,
    stopReason: lastStopReason,
  };
}
