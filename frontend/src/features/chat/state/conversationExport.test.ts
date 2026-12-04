import assert from "node:assert/strict";
import test from "node:test";
import type { ChatMessage } from "../components/chatTypes";
import {
  buildExportFilename,
  formatConversationAsJson,
  formatConversationAsMarkdown,
  triggerTextDownload,
} from "./conversationExport";

test("buildExportFilename slugifies titles, handles special chars, caps length, and falls back", () => {
  assert.equal(
    buildExportFilename("Living Room Marble Spec", "markdown"),
    "living-room-marble-spec.md"
  );
  assert.equal(
    buildExportFilename("Q4 Budget / Floorplan #2!", "json"),
    "q4-budget-floorplan-2.json"
  );
  assert.equal(buildExportFilename("   ---///   ", "markdown"), "conversation.md");
  assert.equal(buildExportFilename("", "json"), "conversation.json");

  const longFilename = buildExportFilename(
    "a".repeat(59) + " extra words beyond limit",
    "markdown"
  );
  assert.equal(longFilename, `${"a".repeat(59)}.md`);
  assert.equal(longFilename.replace(/\.md$/, "").length <= 60, true);

  const exact60 = buildExportFilename("b".repeat(80), "json");
  assert.equal(exact60, `${"b".repeat(60)}.json`);
});

test("formatConversationAsMarkdown renders title, metadata, checkpoint, turns, attachments, tasks, and swarm", () => {
  const messages: ChatMessage[] = [
    {
      id: "m-1",
      role: "user",
      content: "Please inspect the floorplan and draft the execution plan.",
      timestamp: "2026-12-02T17:58:00.000Z",
      attachments: [
        {
          id: "att-1",
          name: "floorplan.png",
          size: 204800,
          type: "image",
          mimeType: "image/png",
          base64Data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJSECRETBASE64",
          previewUrl: "blob:https://example.local/preview-123",
          storagePath: "users/u1/floorplan.png",
        },
      ],
    },
    {
      id: "m-2",
      role: "assistant",
      content: "Here is the breakdown with specialist checks.",
      timestamp: "2026-12-02T17:59:00.000Z",
      taskPlan: [
        { id: "t-1", title: "Verify wall dimensions", status: "completed" },
        { id: "t-2", title: "Price travertine slabs", status: "in_progress" },
        { id: "t-3", title: "Finalize schedule", status: "pending" },
      ],
      swarmState: {
        swarmId: "swarm-1",
        goal: "Plan kitchen island",
        phase: "completed",
        agents: [
          {
            id: "ag-1",
            name: "Layout Analyst",
            role: "explorer",
            objective: "Check island clearance and circulation",
            status: "completed",
          },
          {
            id: "ag-2",
            name: "Cost Estimator",
            role: "analyst",
            objective: "Estimate stone and millwork cost",
            status: "running",
          },
        ],
        messages: [],
        toolEvents: [],
      },
    },
    {
      id: "m-3",
      role: "assistant",
      content: "",
      generationStatus: "stopped",
    },
  ];

  const markdown = formatConversationAsMarkdown({
    id: "conv-1",
    title: "  Kitchen Island Study  ",
    model: "gpt-6-astra",
    exportedAt: "2026-12-02T18:00:00.000Z",
    checkpoint: {
      summary: "Confirmed $45k budget.\nPrefer honed Calacatta marble.",
      coveredThroughSequence: 4,
      createdAt: 1_764_700_000_000,
    },
    messages,
  });

  assert.match(markdown, /^# Kitchen Island Study/m);
  assert.match(markdown, /- \*\*Model:\*\* gpt-6-astra/);
  assert.match(markdown, /- \*\*Exported:\*\* 2026-12-02T18:00:00\.000Z/);
  assert.match(markdown, /- \*\*Messages:\*\* 3/);

  assert.match(markdown, /## Context Checkpoint/);
  assert.match(markdown, /> Confirmed \$45k budget\./);
  assert.match(markdown, /> Prefer honed Calacatta marble\./);

  assert.match(markdown, /## You \(2026-12-02T17:58:00\.000Z\)/);
  assert.match(markdown, /- Attachment: floorplan\.png \(204800 bytes\)/);
  assert.doesNotMatch(markdown, /SECRETBASE64/);
  assert.doesNotMatch(markdown, /blob:https:\/\/example\.local/);

  assert.match(markdown, /## Sara \(2026-12-02T17:59:00\.000Z\)/);
  assert.match(markdown, /- \[x\] Verify wall dimensions/);
  assert.match(markdown, /- \[ \] Price travertine slabs/);
  assert.match(markdown, /- \[ \] Finalize schedule/);
  assert.match(
    markdown,
    /- \*\*Layout Analyst\*\* \(completed\): Check island clearance and circulation/
  );
  assert.match(markdown, /- \*\*Cost Estimator\*\* \(running\): Estimate stone and millwork cost/);
  assert.match(markdown, /Here is the breakdown with specialist checks\./);

  assert.match(markdown, /## Sara\n\n_\(No text response\)_/);
});

test("formatConversationAsMarkdown uses Untitled chat fallback and omits blank checkpoints", () => {
  const markdown = formatConversationAsMarkdown({
    title: "   ",
    exportedAt: "2026-12-02T18:00:00.000Z",
    checkpoint: {
      summary: "   ",
      coveredThroughSequence: 1,
      createdAt: 1_764_700_000_000,
    },
    messages: [
      {
        id: "m-err",
        role: "assistant",
        content: "",
        generationStatus: "error",
      },
    ],
  });

  assert.match(markdown, /^# Untitled chat/m);
  assert.doesNotMatch(markdown, /## Context Checkpoint/);
  assert.match(markdown, /_\(No text response\)_/);
});

test("formatConversationAsJson produces valid round-trip JSON and strips bulky/ephemeral attachment fields", () => {
  const inputMessages: ChatMessage[] = [
    {
      id: "msg-1",
      role: "user",
      content: "Review attached quote PDF",
      sequence: 1,
      timestamp: "2026-12-02T17:40:00.000Z",
      attachments: [
        {
          id: "att-pdf",
          name: "millwork-quote.pdf",
          size: 512000,
          type: "pdf",
          mimeType: "application/pdf",
          storagePath: "conversations/conv-99/millwork-quote.pdf",
          uploadedAt: 1_764_699_500_000,
          content: "Very long extracted PDF text that should not bloat export",
          base64Data: "JVBERi0xLjQKBASE64PAYLOAD",
          previewUrl: "blob:http://localhost:5173/temp-pdf-url",
        },
      ],
    },
    {
      id: "msg-2",
      role: "assistant",
      content: "Quote breakdown looks consistent.",
      sequence: 2,
      timestamp: "2026-12-02T17:40:12.000Z",
      usage: {
        inputTokens: 1200,
        outputTokens: 340,
        totalTokens: 1540,
      },
    },
  ];

  const jsonText = formatConversationAsJson({
    id: "conv-99",
    title: "Millwork Quote Review",
    model: "claude-opus-5.5",
    exportedAt: "2026-12-02T18:10:00.000Z",
    checkpoint: null,
    messages: inputMessages,
  });

  assert.doesNotMatch(jsonText, /JVBERi0xLjQKBASE64PAYLOAD/);
  assert.doesNotMatch(jsonText, /blob:http:\/\/localhost:5173\/temp-pdf-url/);

  const parsed = JSON.parse(jsonText) as {
    version: number;
    exportedAt: string;
    id?: string;
    title: string;
    model?: string;
    checkpoint: unknown;
    messages: Array<{
      id: string;
      role: string;
      content: string;
      timestamp?: string;
      usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
      attachments?: Array<Record<string, unknown>>;
    }>;
  };

  assert.equal(parsed.version, 1);
  assert.equal(parsed.exportedAt, "2026-12-02T18:10:00.000Z");
  assert.equal(parsed.id, "conv-99");
  assert.equal(parsed.title, "Millwork Quote Review");
  assert.equal(parsed.model, "claude-opus-5.5");
  assert.equal(parsed.checkpoint, null);
  assert.equal(parsed.messages.length, 2);

  const sanitizedAttachment = parsed.messages[0]?.attachments?.[0];
  assert.deepEqual(sanitizedAttachment, {
    id: "att-pdf",
    name: "millwork-quote.pdf",
    size: 512000,
    type: "pdf",
    mimeType: "application/pdf",
    storagePath: "conversations/conv-99/millwork-quote.pdf",
    uploadedAt: 1_764_699_500_000,
  });
  assert.equal("base64Data" in sanitizedAttachment!, false);
  assert.equal("previewUrl" in sanitizedAttachment!, false);

  assert.equal(parsed.messages[1]?.timestamp, "2026-12-02T17:40:12.000Z");
  assert.deepEqual(parsed.messages[1]?.usage, {
    inputTokens: 1200,
    outputTokens: 340,
    totalTokens: 1540,
  });
});

test("triggerTextDownload returns false without browser DOM and triggers download cleanly when mocked", () => {
  assert.equal(triggerTextDownload("chat.md", "# Hello", "text/markdown"), false);

  const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  const events: string[] = [];
  let createdBlob: Blob | null = null;

  const mockAnchor = {
    href: "",
    download: "",
    rel: "",
    style: { display: "" },
    click() {
      events.push(`click:${this.download}:${this.href}`);
    },
    remove() {
      events.push("remove");
    },
  };

  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      body: {
        appendChild(el: unknown) {
          assert.equal(el, mockAnchor);
          events.push("append");
        },
      },
      createElement(tag: string) {
        assert.equal(tag, "a");
        events.push("createElement");
        return mockAnchor;
      },
    },
  });

  URL.createObjectURL = (blob: Blob | MediaSource) => {
    createdBlob = blob as Blob;
    events.push("createObjectURL");
    return "blob:mock-export-url";
  };
  URL.revokeObjectURL = (url: string) => {
    events.push(`revokeObjectURL:${url}`);
  };

  try {
    const triggered = triggerTextDownload("study.md", "# Study", "text/markdown;charset=utf-8");
    assert.equal(triggered, true);
    assert.ok(createdBlob);
    assert.equal((createdBlob as Blob).type, "text/markdown;charset=utf-8");
    assert.deepEqual(events, [
      "createObjectURL",
      "createElement",
      "append",
      "click:study.md:blob:mock-export-url",
      "remove",
      "revokeObjectURL:blob:mock-export-url",
    ]);
  } finally {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    if (originalDocumentDescriptor) {
      Object.defineProperty(globalThis, "document", originalDocumentDescriptor);
    } else {
      delete (globalThis as Record<string, unknown>).document;
    }
  }
});
