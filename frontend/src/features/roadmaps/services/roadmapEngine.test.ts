import assert from "node:assert/strict";
import test from "node:test";
import type { ComputedRow } from "@charan-interiors/contracts";
import { generateRoadmapFromChapters } from "./roadmapEngine.js";
import { getCatalogRoadmapChapters } from "../data/catalogRoadmaps.js";

const chapter = (data: Partial<ComputedRow>) => data as ComputedRow;

test("roadmap progress uses saved statuses and keeps chapter prerequisites ordered", () => {
  const graph = generateRoadmapFromChapters(
    [
      chapter({
        row: 1,
        chapter_number: 1,
        chapter_title: "Chapter 1: Foundations",
        start_page: 1,
        end_page: 1,
        key_topics: ["Core setup"],
        word_count: 160,
      }),
      chapter({
        row: 2,
        chapter_number: 2,
        chapter_title: "Chapter 2: Advanced Topics",
        start_page: 2,
        end_page: 3,
        key_topics: ["Optimization"],
        word_count: 320,
      }),
    ],
    "Synthetic Roadmap",
    { "roadmap-node-1": "completed" }
  );

  assert.deepEqual(
    graph.allNodes.map((node) => ({ title: node.cleanTitle, status: node.status })),
    [
      { title: "Foundations", status: "completed" },
      { title: "Advanced Topics", status: "todo" },
    ]
  );
  assert.equal(graph.totalChapters, 2);
  assert.equal(graph.totalCompleted, 1);
  assert.equal(graph.progressPercent, 50);
  assert.deepEqual(graph.allNodes[1]?.prerequisites, ["roadmap-node-1"]);
});

test("getCatalogRoadmapChapters: retrieves curated roadmaps and strips prefixes", () => {
  // 1. Curated 'frontend' roadmap
  const frontendChapters = getCatalogRoadmapChapters("frontend", "Frontend Developer");
  assert.ok(frontendChapters.length >= 8);
  assert.equal(frontendChapters[0]!.row, 1);
  assert.equal(frontendChapters[0]!.merchant, "Internet & Web Fundamentals");
  assert.ok(frontendChapters[0]!.key_topics!.length > 0);

  // 2. Curated 'full-stack' roadmap
  const fullstackChapters = getCatalogRoadmapChapters("full-stack", "Full Stack Developer");
  assert.equal(fullstackChapters.length, 12);
  assert.equal(fullstackChapters[0]!.merchant, "Internet & Web Protocols");
  assert.equal(fullstackChapters[11]!.merchant, "Cloud Infrastructure, Deployment & Scalability");

  // 3. Prefix stripping ('skill-aws' -> 'aws')
  const skillAwsChapters = getCatalogRoadmapChapters("skill-aws", "AWS Cloud Architect");
  assert.ok(skillAwsChapters.length >= 6);

  // 4. Fallback alias ('cloud' -> 'aws')
  const cloudChapters = getCatalogRoadmapChapters("cloud", "Cloud Engineering");
  assert.ok(cloudChapters.length >= 6);
  assert.equal(cloudChapters[0]!.merchant, skillAwsChapters[0]!.merchant);

  // 5. Uncataloged arbitrary roadmap generates default 8-step curriculum
  const customChapters = getCatalogRoadmapChapters("quantum-computing", "Quantum Computing");
  assert.equal(customChapters.length, 8);
  assert.equal(
    customChapters[0]!.merchant,
    "Quantum Computing Foundations & Core Principles"
  );
  assert.equal(
    customChapters[7]!.merchant,
    "Production Deployment & Maintenance"
  );
});

test("generateRoadmapFromChapters: produces complete dependency graph with progress metrics", () => {
  const chapters = getCatalogRoadmapChapters("docker", "Docker Mastery");
  const graph = generateRoadmapFromChapters(chapters, "Docker Roadmap", {
    "roadmap-node-1": "completed",
    "roadmap-node-2": "completed",
  });

  assert.equal(graph.totalChapters, chapters.length);
  assert.equal(graph.totalCompleted, 2);
  assert.equal(
    graph.progressPercent,
    Math.round((2 / chapters.length) * 100)
  );

  // Verify linear prerequisite chain
  for (let i = 1; i < graph.allNodes.length; i++) {
    const prevNodeId = graph.allNodes[i - 1]!.id;
    assert.deepEqual(graph.allNodes[i]!.prerequisites, [prevNodeId]);
  }
});

