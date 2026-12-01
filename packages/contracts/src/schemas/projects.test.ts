import assert from "node:assert/strict";
import test from "node:test";
import {
  ProjectSnapshotSchema,
  ProjectsCollectionSchema,
  PROJECTS_COLLECTION_MAX_ITEMS,
} from "./index.js";

const validProject = {
  id: "proj-1",
  name: "Sara Design System",
  description: "Editorial workspace and project context",
  colorTag: "stone" as const,
  createdAt: 1700000000000,
  updatedAt: 1700000005000,
  sessionCount: 1,
  sessions: [
    {
      id: "session-1",
      projectId: "proj-1",
      title: "Initial setup",
      createdAt: 1700000000000,
      updatedAt: 1700000005000,
      messages: [
        {
          id: "msg-1",
          role: "user" as const,
          content: "Hello Sara",
          timestamp: "2026-11-11T12:00:00Z",
        },
      ],
    },
  ],
};

test("ProjectSnapshotSchema: validates a well-formed project snapshot", () => {
  const parsed = ProjectSnapshotSchema.safeParse(validProject);
  assert.equal(parsed.success, true);
});

test("ProjectSnapshotSchema: keeps legacy projects valid and accepts bounded task timelines", () => {
  assert.equal(ProjectSnapshotSchema.safeParse(validProject).success, true);
  const parsed = ProjectSnapshotSchema.safeParse({
    ...validProject,
    startDate: "2024-02-29",
    tasks: [
      {
        id: "task-1",
        title: "Confirm scope",
        status: "delayed",
        estimatedDays: 3,
        delayDays: 2,
      },
    ],
  });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.tasks?.[0]?.delayDays, 2);
});

test("ProjectSnapshotSchema: rejects invalid calendar dates, duplicate tasks, and task bounds", () => {
  assert.equal(
    ProjectSnapshotSchema.safeParse({ ...validProject, startDate: "2026-02-29" }).success,
    false
  );
  const repeated = {
    id: "task-1",
    title: "Same task",
    status: "planned",
    estimatedDays: 1,
  };
  assert.equal(
    ProjectSnapshotSchema.safeParse({ ...validProject, tasks: [repeated, repeated] }).success,
    false
  );
  assert.equal(
    ProjectSnapshotSchema.safeParse({
      ...validProject,
      tasks: [{ ...repeated, title: " ", estimatedDays: 366 }],
    }).success,
    false
  );
  assert.equal(
    ProjectSnapshotSchema.safeParse({ ...validProject, tasks: Array(201).fill(repeated) }).success,
    false
  );
});

test("ProjectSnapshotSchema: rejects sessions with mismatched projectId", () => {
  const invalidProject = {
    ...validProject,
    sessions: [
      {
        ...validProject.sessions[0],
        projectId: "proj-mismatch",
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(invalidProject);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("Every session must belong to this project")
      )
    );
  }
});

test("ProjectSnapshotSchema: enforces 120 KB text limit across all project files", () => {
  const oversizedProject = {
    ...validProject,
    files: [
      {
        id: "file-1",
        name: "file-1.txt",
        size: 70_000,
        type: "text/plain",
        uploadedAt: 1700000000000,
        content: "A".repeat(70_000),
      },
      {
        id: "file-2",
        name: "file-2.txt",
        size: 70_000,
        type: "text/plain",
        uploadedAt: 1700000000000,
        content: "B".repeat(60_000),
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(oversizedProject);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("Project file text exceeds the 120 KB limit")
      )
    );
  }
});

test("ProjectSnapshotSchema: enforces valid image MIME types for base64 files", () => {
  const invalidMimeProject = {
    ...validProject,
    files: [
      {
        id: "img-1",
        name: "test.exe",
        size: 500,
        type: "application/pdf",
        mimeType: "application/pdf",
        uploadedAt: 1700000000000,
        base64Data: "AAAA",
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(invalidMimeProject);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("requires a supported image MIME type")
      )
    );
  }
});

test("ProjectSnapshotSchema: accepts valid image base64 files", () => {
  const validImageProject = {
    ...validProject,
    files: [
      {
        id: "img-png",
        name: "preview.png",
        size: 1024,
        type: "image/png",
        mimeType: "image/png",
        uploadedAt: 1700000000000,
        base64Data:
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(validImageProject);
  assert.equal(parsed.success, true);
});

test("ProjectsCollectionSchema: rejects duplicate project IDs in collection import", () => {
  const duplicateCollection = {
    projects: [
      validProject,
      {
        ...validProject,
        name: "Duplicate project with same ID",
      },
    ],
  };
  const parsed = ProjectsCollectionSchema.safeParse(duplicateCollection);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("Project IDs must be unique within an import")
      )
    );
  }
});

test("ProjectsCollectionSchema: enforces maximum items cap", () => {
  const cappedProjects = Array.from({ length: PROJECTS_COLLECTION_MAX_ITEMS + 1 }, (_, i) => ({
    ...validProject,
    id: `proj-${i}`,
    sessions: [],
  }));
  const parsed = ProjectsCollectionSchema.safeParse({ projects: cappedProjects });
  assert.equal(parsed.success, false);
});

test("ProjectSnapshotSchema: validates colorTag enum values and rejects invalid tags", () => {
  const validTags = ["stone", "terracotta", "indigo", "emerald", "amber", "rose"] as const;
  for (const tag of validTags) {
    const res = ProjectSnapshotSchema.safeParse({ ...validProject, colorTag: tag });
    assert.equal(res.success, true, `Expected valid colorTag: ${tag}`);
  }

  const invalidRes = ProjectSnapshotSchema.safeParse({ ...validProject, colorTag: "neon-cyan" });
  assert.equal(invalidRes.success, false);
});

test("ProjectSnapshotSchema: rejects blank or whitespace-only project name", () => {
  assert.equal(ProjectSnapshotSchema.safeParse({ ...validProject, name: "" }).success, false);
  assert.equal(ProjectSnapshotSchema.safeParse({ ...validProject, name: "   " }).success, false);
});

test("ProjectSnapshotSchema: enforces 20,000 character cap on customInstructions", () => {
  const validInstructions = "Always format responses in Markdown. ".repeat(100);
  assert.equal(
    ProjectSnapshotSchema.safeParse({ ...validProject, customInstructions: validInstructions })
      .success,
    true
  );

  const oversizedInstructions = "A".repeat(20_001);
  assert.equal(
    ProjectSnapshotSchema.safeParse({
      ...validProject,
      customInstructions: oversizedInstructions,
    }).success,
    false
  );
});

test("ProjectSnapshotSchema: rejects project images exceeding 10 MB limit", () => {
  const oversizedImageProject = {
    ...validProject,
    files: [
      {
        id: "img-1",
        name: "oversized.png",
        size: 10_000_001,
        type: "image/png",
        mimeType: "image/png",
        uploadedAt: 1700000000000,
        base64Data:
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(oversizedImageProject);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("Project images must be 10 MB or smaller")
      )
    );
  }
});

test("ProjectSnapshotSchema: rejects session message history exceeding 8 MB storage limit", () => {
  const hugeMessageProject = {
    ...validProject,
    sessions: [
      {
        ...validProject.sessions[0],
        messages: [
          {
            id: "msg-huge",
            role: "user" as const,
            content: "A".repeat(8_000_001),
            timestamp: "2026-11-11T12:00:00Z",
          },
        ],
      },
    ],
  };
  const parsed = ProjectSnapshotSchema.safeParse(hugeMessageProject);
  assert.equal(parsed.success, false);
  if (!parsed.success) {
    assert.ok(
      parsed.error.issues.some((issue) =>
        issue.message.includes("Project session history exceeds its storage limit")
      )
    );
  }
});
