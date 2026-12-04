import assert from "node:assert/strict";
import test from "node:test";
import type { ChatProgressEvent } from "@charan-interiors/contracts";
import {
  TODO_WRITE_TOOL_DEFINITION,
  executeTodoWrite,
  normalizeTodoId,
  summarizeTodos,
} from "./todoTool.js";

test("TODO_WRITE_TOOL_DEFINITION exposes todowrite schema contract", () => {
  assert.equal(TODO_WRITE_TOOL_DEFINITION.name, "todowrite");
  assert.equal(TODO_WRITE_TOOL_DEFINITION.input_schema.type, "object");
  assert.deepEqual(TODO_WRITE_TOOL_DEFINITION.input_schema.required, ["todos"]);
  const todosSchema = TODO_WRITE_TOOL_DEFINITION.input_schema.properties.todos;
  assert.equal(todosSchema.type, "array");
  assert.equal(todosSchema.maxItems, 12);
  assert.deepEqual(todosSchema.items.properties.status.enum, [
    "pending",
    "in_progress",
    "completed",
    "cancelled",
  ]);
  assert.deepEqual(todosSchema.items.required, ["content", "status"]);
});

test("normalizeTodoId preserves valid slugs and falls back cleanly", () => {
  assert.equal(normalizeTodoId("  Step_01-Auth  ", "Anything", 0), "step_01-auth");
  assert.equal(normalizeTodoId("My Custom ID!", "Other", 0), "my-custom-id");
  assert.equal(normalizeTodoId(undefined, "Inspect auth flow", 0), "inspect-auth-flow");
  assert.equal(normalizeTodoId("", "Fix bug #42!", 1), "fix-bug-42");
  assert.equal(normalizeTodoId(undefined, "日本語タスク", 2), "todo-3");

  const overlong = normalizeTodoId("a".repeat(48), "Ignored", 0);
  assert.equal(overlong.length, 32);
  assert.match(overlong, /^[a-z0-9][a-z0-9_-]{0,31}$/);
});

test("summarizeTodos formats empty and mixed status summaries", () => {
  assert.equal(summarizeTodos([]), "Todos cleared");

  const summary = summarizeTodos([
    { content: "Read context", status: "completed" },
    { content: "Write todo tool", status: "in_progress" },
    { content: "Run tests", status: "pending" },
    { content: "Old subtask", status: "cancelled" },
  ]);
  assert.equal(
    summary,
    'Todos updated: 1/4 completed, 1 in progress, 1 pending, 1 cancelled. In progress: "Write todo tool"'
  );
});

test("executeTodoWrite clears todos on empty array without error or plan emission", () => {
  const events: ChatProgressEvent[] = [];
  const result = executeTodoWrite(
    { todos: [] },
    {
      onProgress: (event) => events.push(event),
    }
  );
  assert.equal(result.isError, undefined);
  assert.equal(result.content, "Todos cleared");
  assert.deepEqual(result.todos, []);
  assert.deepEqual(result.activeIds, []);
  assert.equal(events.length, 0);
});

test("executeTodoWrite normalizes items, maps cancelled to completed in ChatProgressTask, and emits plan + task events", () => {
  const events: ChatProgressEvent[] = [];
  const longContent = `Verify   schema alignment across ${"x".repeat(80)}`;
  const result = executeTodoWrite(
    {
      todos: [
        { id: "Audit_1", content: "  Audit   existing context  ", status: "completed" },
        { content: "Implement todo tool", status: "in_progress" },
        { content: "Implement todo tool", status: "pending" },
        { content: longContent, status: "cancelled" },
      ],
    },
    {
      onProgress: (event) => events.push(event),
    }
  );

  assert.equal(result.isError, undefined);
  assert.equal(result.todos?.length, 4);
  assert.deepEqual(result.activeIds, [
    "audit_1",
    "implement-todo-tool",
    "implement-todo-tool-2",
    result.todos![3]!.id,
  ]);
  assert.equal(result.todos![3]!.status, "cancelled");
  assert.match(
    result.content,
    /^Todos updated: 1\/4 completed, 1 in progress, 1 pending, 1 cancelled\./
  );

  const planEvent = events[0];
  assert.ok(planEvent && planEvent.type === "plan");
  assert.equal(planEvent.tasks.length, 4);
  for (const task of planEvent.tasks) {
    assert.match(task.id, /^[a-z0-9][a-z0-9_-]{0,31}$/);
    assert.ok(task.title.length >= 3 && task.title.length <= 80);
  }
  assert.equal(planEvent.tasks[0]!.status, "completed");
  assert.equal(planEvent.tasks[1]!.status, "in_progress");
  assert.equal(planEvent.tasks[2]!.status, "pending");
  assert.equal(planEvent.tasks[3]!.status, "completed");

  const taskEvents = events.slice(1);
  assert.deepEqual(taskEvents, [
    { type: "task", taskId: "audit_1", status: "completed" },
    { type: "task", taskId: "implement-todo-tool", status: "in_progress" },
    { type: "task", taskId: result.todos![3]!.id, status: "completed" },
  ]);
});

test("executeTodoWrite skips redundant plan event when previousIds match current IDs", () => {
  const firstEvents: ChatProgressEvent[] = [];
  const first = executeTodoWrite(
    {
      todos: [
        { id: "step-1", content: "Inspect repository", status: "in_progress" },
        { id: "step-2", content: "Verify typecheck", status: "pending" },
      ],
    },
    { onProgress: (event) => firstEvents.push(event) }
  );
  assert.equal(firstEvents[0]?.type, "plan");

  const secondEvents: ChatProgressEvent[] = [];
  executeTodoWrite(
    {
      todos: [
        { id: "step-1", content: "Inspect repository", status: "completed" },
        { id: "step-2", content: "Verify typecheck", status: "in_progress" },
      ],
    },
    {
      previousIds: new Set(first.activeIds),
      onProgress: (event) => secondEvents.push(event),
    }
  );
  assert.deepEqual(secondEvents, [
    { type: "task", taskId: "step-1", status: "completed" },
    { type: "task", taskId: "step-2", status: "in_progress" },
  ]);
});

test("executeTodoWrite rejects invalid inputs without emitting progress events", () => {
  const events: ChatProgressEvent[] = [];
  const onProgress = (event: ChatProgressEvent) => events.push(event);

  const cases: Array<Record<string, unknown>> = [
    {},
    { todos: "not-an-array" },
    {
      todos: Array.from({ length: 13 }, (_, idx) => ({
        content: `Task ${idx + 1}`,
        status: "pending",
      })),
    },
    { todos: [null] },
    { todos: [{ id: 123, content: "Valid content", status: "pending" }] },
    { todos: [{ content: "  ab  ", status: "pending" }] },
    { todos: [{ content: 42, status: "pending" }] },
    { todos: [{ content: "Valid content", status: "done" }] },
  ];

  for (const input of cases) {
    const res = executeTodoWrite(input, { onProgress });
    assert.equal(res.isError, true);
    assert.match(res.content, /^Error: /);
    assert.equal(res.todos, undefined);
  }
  assert.equal(events.length, 0);
});
