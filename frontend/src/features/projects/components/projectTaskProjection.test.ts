import assert from "node:assert/strict";
import test from "node:test";
import { projectTaskFinishDate, toLocalCalendarDate } from "./projectTaskProjection.js";
import type { ProjectTask } from "./projectTypes.js";

const task = (overrides: Partial<ProjectTask> = {}): ProjectTask => ({
  id: "task-1",
  title: "Prepare plan",
  status: "planned",
  estimatedDays: 3,
  delayDays: 0,
  ...overrides,
});

test("projects an ordered serial finish using calendar days", () => {
  const projection = projectTaskFinishDate("2026-01-30", [
    task({ estimatedDays: 2 }),
    task({ id: "task-2", estimatedDays: 3 }),
  ]);
  assert.deepEqual(projection, {
    projectedFinishDate: "2026-02-04",
    remainingCalendarDays: 5,
  });
});

test("excludes complete work and adds explicit delay days", () => {
  const projection = projectTaskFinishDate("2024-02-28", [
    task({ status: "complete", estimatedDays: 8 }),
    task({ id: "task-2", status: "delayed", estimatedDays: 2, delayDays: 3 }),
  ]);
  assert.deepEqual(projection, {
    projectedFinishDate: "2024-03-04",
    remainingCalendarDays: 5,
  });
});

test("returns no projection for a missing or invalid start date", () => {
  assert.equal(projectTaskFinishDate(undefined, [task()]), null);
  assert.equal(projectTaskFinishDate("2026-02-30", [task()]), null);
  assert.equal(projectTaskFinishDate("not-a-date", [task()]), null);
});

test("does not depend on a local time zone when adding calendar days", () => {
  assert.deepEqual(projectTaskFinishDate("2026-03-07", [task({ estimatedDays: 2 })]), {
    projectedFinishDate: "2026-03-09",
    remainingCalendarDays: 2,
  });
});

test("formats a local calendar date without converting it through UTC", () => {
  assert.equal(toLocalCalendarDate(new Date(2026, 0, 2, 23, 45)), "2026-01-02");
});
