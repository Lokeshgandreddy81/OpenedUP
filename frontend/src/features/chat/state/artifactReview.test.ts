import test from "node:test";
import assert from "node:assert/strict";
import {
  buildArtifactApprovalPrompt,
  buildArtifactChangeRequestPrompt,
  isReviewableArtifactMessage,
} from "./artifactReview";

test("isReviewableArtifactMessage identifies plans and visual artifacts on completed non-error assistant messages", () => {
  assert.equal(
    isReviewableArtifactMessage({
      id: "a-1",
      role: "assistant",
      content: "Simple text reply.",
    }),
    false
  );

  assert.equal(
    isReviewableArtifactMessage({
      id: "a-2",
      role: "assistant",
      content: "## Rollout Plan\n```sara-ui:composite\n{}\n```",
      isStreaming: true,
    }),
    false
  );

  assert.equal(
    isReviewableArtifactMessage({
      id: "a-3",
      role: "assistant",
      content: "## Rollout Plan\n```mermaid\ngraph TD\n```",
    }),
    true
  );

  assert.equal(
    isReviewableArtifactMessage({
      id: "a-4",
      role: "assistant",
      content: "Plan ready.",
      taskPlan: [{ id: "1", title: "Step 1", status: "completed" }],
    }),
    true
  );
});

test("approval and revision prompt builders format cleanly", () => {
  assert.equal(
    buildArtifactApprovalPrompt({
      id: "a-1",
      role: "assistant",
      content: "## Architecture Blueprint\nDetails...",
    }),
    'Approved "Architecture Blueprint" — please proceed with the next step.'
  );
  assert.equal(
    buildArtifactChangeRequestPrompt("  Split step 2 into backend and frontend  "),
    "Please revise the previous artifact/plan: Split step 2 into backend and frontend"
  );
});
