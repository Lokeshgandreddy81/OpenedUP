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

test("falls back to a valid presentation card if repair fails", async () => {
  const result = await finalizePresentationResponse(
    "Present the answer visually, not as text.",
    "A durable queue stores the submission before the system confirms it.\n\n```sara-ui:unknown\n{}\n```",
    async () => {
      throw new Error("repair unavailable");
    }
  );

  const canonical = canonicalizeCompositePresentationFences(result);
  assert.equal(canonical.presentationCount, 1);
  assert.match(canonical.content, /durable queue stores the submission/);
  assert.doesNotMatch(canonical.content, /sara-ui:unknown/);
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
