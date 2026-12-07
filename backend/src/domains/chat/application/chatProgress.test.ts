import test from "node:test";
import assert from "node:assert/strict";
import type { ChatProgressEvent } from "@charan-interiors/contracts";
import { createChatProgressDeltaHandler, stripChatProgressMetadata } from "./chatProgress.js";

test("chatProgress emits validated permission event from <sara_permission> and strips tag", () => {
  const events: ChatProgressEvent[] = [];
  let streamed = "";
  const handler = createChatProgressDeltaHandler(
    (delta) => {
      streamed += delta;
    },
    (event) => {
      events.push(event);
    }
  );

  handler.push(
    'Prepared workspace update.\n<sara_permission>{"id":"perm-1","title":"Overwrite Project Roadmap","actionKind":"project_mutation","target":"Q4 Renovation Plan","summary":"Replace 4 existing milestone rows with updated dates.","details":["Update milestone dates","Archive stale task"],"sandboxScope":"workspace"}</sara_permission>\nThis unapproved text should be held.'
  );
  handler.finish();

  assert.equal(streamed, "Prepared workspace update.\n");
  assert.equal(events.length, 1);
  assert.deepEqual(events[0], {
    type: "permission",
    id: "perm-1",
    title: "Overwrite Project Roadmap",
    actionKind: "project_mutation",
    target: "Q4 Renovation Plan",
    summary: "Replace 4 existing milestone rows with updated dates.",
    details: ["Update milestone dates", "Archive stale task"],
    sandboxScope: "workspace",
  });

  const stripped = stripChatProgressMetadata(
    'Hello\n<sara_permission>{"id":"perm-2","title":"Delete Chapter","actionKind":"chapter_mutation","target":"Chapter 3","summary":"Remove chapter notes."}</sara_permission>'
  );
  assert.equal(stripped, "Hello\n");
});

test("chatProgress emits <sara_clarify> even when <sara_plan> and <sara_task> preceded it before answer prose", () => {
  const events: ChatProgressEvent[] = [];
  let streamed = "";
  const handler = createChatProgressDeltaHandler(
    (delta) => {
      streamed += delta;
    },
    (event) => {
      events.push(event);
    }
  );

  handler.push(
    '<sara_plan>{"tasks":[{"id":"step-1","title":"Collect preferences"},{"id":"step-2","title":"Explain architecture"}]}</sara_plan>\n' +
      '<sara_task>{"id":"step-1","status":"in_progress"}</sara_task>\n' +
      '<sara_clarify>{"title":"Choose depth","questions":[{"id":"q1","prompt":"Which depth?","options":[{"id":"o1","label":"Overview"},{"id":"o2","label":"Deep dive"}]}]}</sara_clarify>\n' +
      "Trailing prose that should wait for user reply."
  );
  handler.finish();

  assert.equal(streamed.trim(), "");
  assert.equal(
    events.some((event) => event.type === "plan"),
    true
  );
  assert.equal(
    events.some((event) => event.type === "task"),
    true
  );
  const clarify = events.find((event) => event.type === "clarification");
  assert.deepEqual(clarify, {
    type: "clarification",
    title: "Choose depth",
    questions: [
      {
        id: "q1",
        prompt: "Which depth?",
        options: [
          { id: "o1", label: "Overview" },
          { id: "o2", label: "Deep dive" },
        ],
      },
    ],
  });
});
