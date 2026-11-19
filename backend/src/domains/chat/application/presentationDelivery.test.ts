import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeCompositePresentationFences } from "@charan-interiors/contracts";
import { finalizePresentationResponse } from "./presentationDelivery.js";

test("keeps an already-valid presentation without another provider call", async () => {
  const valid = `\`\`\`sara-ui:composite
{"type":"composite","title":"Queue flow","blocks":[{"kind":"text","body":"Persist before acknowledging."}]}
\`\`\``;
  let repairCalls = 0;

  const result = await finalizePresentationResponse(
    "Make a presentation about durable queues.",
    valid,
    async () => {
      repairCalls += 1;
      return "";
    }
  );

  assert.equal(canonicalizeCompositePresentationFences(result).presentationCount, 1);
  assert.equal(repairCalls, 0);
});

test("preserves a valid Mermaid diagram instead of replacing it with a text card", async () => {
  const diagram = `Here is the flow.\n\n\`\`\`mermaid\nflowchart TD\n  A[Start] --> B[Finish]\n\`\`\``;
  let repairCalls = 0;
  const result = await finalizePresentationResponse("Give me a flow chart.", diagram, async () => {
    repairCalls += 1;
    return "";
  });

  assert.equal(result, diagram);
  assert.equal(repairCalls, 0);
});

test("preserves a valid sara-ui:chart without unnecessary repair", async () => {
  const chart = `\`\`\`sara-ui:chart
{"type":"chart","chartType":"bar","title":"Latency","xAxisLabels":["P50","P99"],"series":[{"label":"ms","values":[12,84]}]}
\`\`\``;
  let repairCalls = 0;
  const result = await finalizePresentationResponse("Plot a bar chart of P50=12ms and P99=84ms.", chart, async () => {
    repairCalls += 1;
    return "";
  });

  assert.equal(repairCalls, 0);
  assert.match(result, /sara-ui:chart/);
});

test("repairs an unsupported visual envelope into the canonical presentation contract", async () => {
  const draft = '```sara-ui:unknown\n{"sections":[]}\n```';
  const repaired = `\`\`\`sara-ui:composite
{"type":"composite","title":"Safe submissions","blocks":[{"kind":"steps","steps":[{"title":"Write","body":"Persist the submission."},{"title":"Confirm","body":"Acknowledge only after commit."}]}]}
\`\`\``;

  const result = await finalizePresentationResponse(
    "Present a design for safe submissions.",
    draft,
    async () => repaired
  );

  const canonical = canonicalizeCompositePresentationFences(result);
  assert.equal(canonical.presentationCount, 1);
  assert.match(canonical.content, /sara-ui:composite/);
});

test("never silently replaces a failed diagram with a text-only Presentation card", async () => {
  let repairCalls = 0;
  const result = await finalizePresentationResponse(
    "Draw a flowchart diagram of durable queues.",
    "A durable queue stores the submission before the system confirms it.\n\n```mermaid\nflowchart TD\n  A -->\n```",
    async () => {
      repairCalls += 1;
      throw new Error("repair unavailable");
    }
  );

  assert.equal(repairCalls, 2);
  assert.equal(canonicalizeCompositePresentationFences(result).presentationCount, 0);
  assert.match(result, /durable queue stores the submission/);
  assert.match(result, /Visual could not be rendered/i);
});

test("rejects a text-only Presentation card for a diagram request and repairs it into a real diagram", async () => {
  const textOnlyDraft = `\`\`\`sara-ui:composite
{"type":"composite","title":"Presentation","blocks":[{"kind":"text","body":"Steps A then B."}]}
\`\`\``;
  let repairCalls = 0;
  const result = await finalizePresentationResponse(
    "Draw an architecture diagram of the API gateway.",
    textOnlyDraft,
    async () => {
      repairCalls += 1;
      return `\`\`\`mermaid\nflowchart LR\n  Client["Client"] --> Gateway["API Gateway"]\n\`\`\``;
    }
  );

  assert.equal(repairCalls, 1);
  assert.match(result, /```mermaid/);
  assert.match(result, /API Gateway/);
});

test("preserves honest missing-data prose when user requests a chart without data", async () => {
  const honestProse =
    "I cannot plot a chart because no actual sales data was provided. Share the numbers and labels and I will plot them.";
  let repairCalls = 0;
  const result = await finalizePresentationResponse(
    "Make a bar chart of our Q4 sales.",
    honestProse,
    async () => {
      repairCalls += 1;
      return "";
    }
  );

  assert.equal(repairCalls, 0);
  assert.equal(result, honestProse);
});

test("detects truncated visual output via finishReason and repairs it", async () => {
  const truncated = "Here is the sequence:\n\n```mermaid\nsequenceDiagram\n  Client->>Server: Request";
  let sawTruncatedFlag = false;
  const result = await finalizePresentationResponse(
    "Draw a sequence diagram for login.",
    truncated,
    async (ctx) => {
      sawTruncatedFlag = Boolean(ctx?.hasTruncatedFence);
      return `\`\`\`mermaid\nsequenceDiagram\n  Client->>Server: POST /login\n  Server-->>Client: 200 OK\n\`\`\``;
    },
    { finishReason: "MAX_TOKENS" }
  );

  assert.equal(sawTruncatedFlag, true);
  assert.match(result, /Server-->>Client: 200 OK/);
});

test("does not make a second model call for ordinary prose requests", async () => {
  let repairCalls = 0;
  const draft = "Explain durable queues in a paragraph.";

  const result = await finalizePresentationResponse("Explain durable queues.", draft, async () => {
    repairCalls += 1;
    return "";
  });

  assert.equal(result, draft);
  assert.equal(repairCalls, 0);
});

test("[audit #3] triggers zero repair calls for valid normalized alias payloads", async () => {
  const aliases = [
    {
      req: "Plot a pie chart of market share",
      draft: '```sara-ui:chart\n{"chartType":"pie","title":"Market Share","data":[{"name":"A","value":65},{"name":"B","value":35}]}\n```',
    },
    {
      req: "Draw a gantt chart for FCFS",
      draft: '```sara-ui:gantt\n{"title":"FCFS","processes":[{"id":"P1","burst":5},{"id":"P2","burst":3}]}\n```',
    },
    {
      req: "Visualize binary search array",
      draft: '```sara-ui:array\n{"type":"array","array":[2,5,8,12],"target":8,"steps":[{"step":1,"low":0,"high":3,"mid":1,"action":"eliminate_left","explanation":"go right"}]}\n```',
    },
  ];
  for (const item of aliases) {
    let repairCalls = 0;
    const out = await finalizePresentationResponse(item.req, item.draft, async () => {
      repairCalls += 1;
      return "";
    });
    assert.equal(repairCalls, 0, `Expected 0 repair calls for ${item.req}`);
    assert.ok(out.length > 0);
  }
});

test("[audit #4] slow repair times out on its own budget, emits status, and preserves original prose", async () => {
  const statuses: string[] = [];
  const draft = "Here is the explanation of TCP handshakes.\n\n```mermaid\nflowchart TD\n  A -->\n```";
  const result = await finalizePresentationResponse(
    "Draw a flowchart of TCP handshakes.",
    draft,
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return "```mermaid\nflowchart TD\n  A[SYN] --> B[SYN-ACK]\n```";
    },
    {
      maxRepairAttempts: 1,
      repairTimeoutMs: 25,
      onStatus: (status) => statuses.push(status),
    }
  );

  assert.ok(statuses.length >= 1, "Expected repair status event to be emitted");
  assert.match(result, /Here is the explanation of TCP handshakes\./);
  assert.match(result, /Visual could not be rendered/i);
});

test("[audit #9] stripBrokenVisualFences preserves valid sibling visual blocks and trailing prose on fallback", async () => {
  // 1. Valid Mermaid + broken JSON chart -> valid Mermaid MUST survive when repair fails
  const mixedDraft = [
    "Overview of the architecture:",
    "",
    "```mermaid",
    "flowchart LR",
    '  Client["Client"] --> API["API Gateway"]',
    "```",
    "",
    "```sara-ui:chart",
    '{"type":"chart","chartType":"bar","xAxisLabels":["A"],"series":[{"label":"ms","values":[broken',
    "```",
  ].join("\n");

  const mixedResult = await finalizePresentationResponse(
    "Draw an architecture diagram and chart.",
    mixedDraft,
    async () => {
      throw new Error("repair failed");
    },
    { maxRepairAttempts: 1 }
  );

  assert.match(mixedResult, /```mermaid[\s\S]*API Gateway[\s\S]*```/, "Valid sibling Mermaid block must survive");
  assert.doesNotMatch(mixedResult, /"values":\[broken/, "Broken JSON fence must be stripped");
  assert.match(mixedResult, /Visual could not be rendered/i);

  // 2. Unclosed broken fence followed by a prose paragraph after a blank line -> trailing prose MUST survive
  const unclosedWithProse = [
    "Intro paragraph.",
    "",
    "```sara-ui:chart",
    '{"type":"chart","chartType":"bar","title":"Cut off',
    "",
    "Key takeaway: Latency drops by 40% after caching is enabled.",
  ].join("\n");

  const unclosedResult = await finalizePresentationResponse(
    "Plot a bar chart of latency.",
    unclosedWithProse,
    async () => {
      throw new Error("repair failed");
    },
    { maxRepairAttempts: 1 }
  );

  assert.match(unclosedResult, /Intro paragraph\./);
  assert.match(unclosedResult, /Key takeaway: Latency drops by 40% after caching is enabled\./);
  assert.doesNotMatch(unclosedResult, /"title":"Cut off/);
});
