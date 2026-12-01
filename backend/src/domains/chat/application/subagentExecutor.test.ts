import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ChatProgressEvent } from "@charan-interiors/contracts";
import { createAnthropicCustomToolExecutor, SUBAGENT_TOOL_DEFINITION } from "./subagentExecutor.js";

test("anthropic Subagent supports isolated scratch writes, cross-subagent handoffFrom reads, and handoffContext", async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "anthropic-subagent-"));
  const previousBaseDir = process.env["SANDBOX_BASE_DIR"];
  process.env["SANDBOX_BASE_DIR"] = base;
  try {
    const progressEvents: ChatProgressEvent[] = [];
    const seenToolNames: string[] = [];
    const seenPrompts: string[] = [];
    let readResultFromSub2 = "";
    let deniedResultFromSub2 = "";

    const executor = createAnthropicCustomToolExecutor({
      upstreamModelId: "claude-sonnet-4-5",
      conversationId: "conv-subagent-test",
      apiKey: "sk-ant-test",
      onProgress: (ev) => progressEvents.push(ev),
      baseSubagentTools: [{ name: "Skill" }, { name: "Read" }],
      executeSandboxTool: async (name) => ({ content: `sandbox:${name}` }),
      runToolLoop: async ({ tools, messages, executeCustomTool }) => {
        seenToolNames.push(...(tools as Array<{ name: string }>).map((t) => t.name));
        const userText = String(messages[0]?.content ?? "");
        seenPrompts.push(userText);

        if (userText.includes("Author")) {
          const res = await executeCustomTool?.("write_scratch", {
            path: "notes.md",
            content: "Tier B validated at $99.\n",
          });
          assert.equal(Boolean(res?.isError), false);
          return { finalText: "Wrote notes.md cleanly." };
        }

        const okRead = await executeCustomTool?.("read_scratch", {
          path: "notes.md",
          fromAgentId: "pricing-author",
        });
        readResultFromSub2 = okRead?.content ?? "";
        const deniedRead = await executeCustomTool?.("read_scratch", {
          path: "notes.md",
          fromAgentId: "unknown-agent",
        });
        deniedResultFromSub2 = deniedRead?.content ?? "";
        return { finalText: "Reviewed upstream pricing notes." };
      },
    });

    assert.equal(SUBAGENT_TOOL_DEFINITION.input_schema.properties.agentId.type, "string");
    assert.equal(SUBAGENT_TOOL_DEFINITION.input_schema.properties.handoffContext.type, "string");

    const sub1 = await executor("Subagent", {
      role: "Pricing Author",
      prompt: "Author tier breakdown.",
      agentId: "pricing-author",
    });
    assert.equal(sub1.content.includes("Wrote notes.md cleanly."), true);
    assert.equal(sub1.content.includes("agentId=pricing-author, scratchFiles=notes.md"), true);

    const sub2 = await executor("Subagent", {
      role: "Pricing Critic",
      prompt: "Audit the draft.",
      agentId: "pricing-critic",
      handoffContext: "Check Tier B bounds <verify>",
      handoffFrom: ["pricing-author"],
    });
    assert.equal(sub2.content, "Reviewed upstream pricing notes.");
    assert.equal(readResultFromSub2.includes("Tier B validated at $99."), true);
    assert.equal(deniedResultFromSub2.includes("handoff_access_denied"), true);
    assert.equal(seenPrompts[1]?.includes("&lt;verify&gt;"), true);
    assert.equal(seenToolNames.includes("write_scratch"), true);
    assert.equal(seenToolNames.includes("read_scratch"), true);
    assert.equal(seenToolNames.includes("list_scratch"), true);

    const sandboxFallback = await executor("Read", { path: "README.md" });
    assert.equal(sandboxFallback.content, "sandbox:Read");

    const agentActivities = progressEvents.filter(
      (ev): ev is Extract<ChatProgressEvent, { type: "activity" }> =>
        ev.type === "activity" && ev.kind === "agent"
    );
    assert.equal(agentActivities.length, 4);
    assert.equal(agentActivities[0]?.status, "active");
    assert.equal(agentActivities[1]?.status, "completed");
  } finally {
    await fs.rm(base, { recursive: true, force: true });
    if (previousBaseDir === undefined) delete process.env["SANDBOX_BASE_DIR"];
    else process.env["SANDBOX_BASE_DIR"] = previousBaseDir;
  }
});
