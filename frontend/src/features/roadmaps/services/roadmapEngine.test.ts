import assert from "node:assert/strict";
import test from "node:test";
import type { ComputedRow } from "@charan-interiors/contracts";
import { generateRoadmapFromChapters } from "./roadmapEngine.js";
import { getCatalogRoadmapChapters } from "../data/catalogRoadmaps.js";

const chapter = (data: Partial<ComputedRow>) => data as ComputedRow;
const CATALOG_ROADMAP_IDS = [
  "frontend",
  "backend",
  "full-stack",
  "devops",
  "ai-engineer",
  "aws",
  "devsecops",
  "skill-react",
  "skill-python",
  "best-practice-aws",
  "best-practice-api-security",
  "system-design",
  "software-architect",
  "docker",
  "kubernetes",
  "backend-performance",
  "frontend-performance",
  "code-review",
  "data-engineer",
  "mlops",
  "ai-agents",
  "prompt-engineering",
];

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
  assert.equal(customChapters[0]!.merchant, "Quantum Computing Foundations & Core Principles");
  assert.equal(customChapters[7]!.merchant, "Production Deployment & Maintenance");
});

test("generateRoadmapFromChapters: produces complete dependency graph with progress metrics", () => {
  const chapters = getCatalogRoadmapChapters("docker", "Docker Mastery");
  const graph = generateRoadmapFromChapters(chapters, "Docker Roadmap", {
    "roadmap-node-1": "completed",
    "roadmap-node-2": "completed",
  });

  assert.equal(graph.totalChapters, chapters.length);
  assert.equal(graph.totalCompleted, 2);
  assert.equal(graph.progressPercent, Math.round((2 / chapters.length) * 100));

  // Verify linear prerequisite chain
  for (let i = 1; i < graph.allNodes.length; i++) {
    const prevNodeId = graph.allNodes[i - 1]!.id;
    assert.deepEqual(graph.allNodes[i]!.prerequisites, [prevNodeId]);
  }
});

test("catalog roadmap keeps every topic and its ordered branch path", () => {
  const chapters = getCatalogRoadmapChapters("frontend", "Frontend Developer");
  const chapterWithFiveTopics = chapters.find((item) => item.key_topics?.length === 5);
  assert.ok(chapterWithFiveTopics, "frontend catalog should include a five-topic chapter");

  const graph = generateRoadmapFromChapters(chapters, "Frontend Developer");
  const chapterNodeId = `roadmap-node-${chapterWithFiveTopics.row}`;
  const topicNodes = graph.flowNodes.filter(
    (node) =>
      node.data.parentId === chapterNodeId ||
      node.data.parentId?.startsWith(`${chapterNodeId}-branch-`)
  );

  assert.deepEqual(
    topicNodes.map((node) => node.data.title),
    chapterWithFiveTopics.key_topics
  );

  const branchIds = chapterWithFiveTopics.key_topics!.map(
    (_, index) => `${chapterNodeId}-branch-${index}`
  );
  const edgePairs = new Set(graph.flowEdges.map((edge) => `${edge.source}->${edge.target}`));
  const nextSpineEdge = graph.flowEdges.find(
    (edge) => edge.source === chapterNodeId && edge.data?.category === "spine-spine"
  );
  assert.ok(nextSpineEdge, "chapter should retain its connection to the next spine node");
  assert.ok(edgePairs.has(`${chapterNodeId}->${branchIds[0]}`));
  assert.ok(edgePairs.has(`${chapterNodeId}->${branchIds[1]}`));
  assert.ok(edgePairs.has(`${branchIds[1]}->${branchIds[2]}`));
  assert.ok(edgePairs.has(`${branchIds[2]}->${branchIds[3]}`));
  assert.ok(edgePairs.has(`${branchIds[3]}->${branchIds[4]}`));
  assert.ok(edgePairs.has(`${branchIds[0]}->${nextSpineEdge.target}`));
  assert.ok(edgePairs.has(`${branchIds[4]}->${nextSpineEdge.target}`));
});

test("curated roadmap graphs preserve catalog topics and dependency integrity", () => {
  for (const roadmapId of CATALOG_ROADMAP_IDS) {
    const chapters = getCatalogRoadmapChapters(roadmapId, roadmapId);
    const graph = generateRoadmapFromChapters(chapters, roadmapId);
    const flowNodeIds = graph.flowNodes.map((node) => node.id);
    const flowNodeIdSet = new Set(flowNodeIds);
    const edgePairs = graph.flowEdges.map((edge) => `${edge.source}->${edge.target}`);
    const edgePairSet = new Set(edgePairs);

    assert.equal(flowNodeIdSet.size, flowNodeIds.length, `${roadmapId}: duplicate flow nodes`);
    assert.equal(edgePairSet.size, edgePairs.length, `${roadmapId}: duplicate edges`);
    assert.ok(
      graph.flowEdges.every(
        (edge) =>
          edge.source !== edge.target &&
          flowNodeIdSet.has(edge.source) &&
          flowNodeIdSet.has(edge.target)
      ),
      `${roadmapId}: self-loop or dangling edge`
    );
    for (let index = 0; index < graph.allNodes.length; index++) {
      const node = graph.allNodes[index]!;
      const previous = graph.allNodes[index - 1];
      const next = graph.allNodes[index + 1];
      assert.deepEqual(
        node.prerequisites,
        previous ? [previous.id] : [],
        `${roadmapId}: prerequisite order`
      );
      assert.deepEqual(node.nextNodes, next ? [next.id] : [], `${roadmapId}: next-node order`);
    }

    for (const node of graph.flowNodes.filter((candidate) => candidate.type === "branchNode")) {
      const parentId = node.data.parentId;
      assert.ok(
        parentId && flowNodeIdSet.has(parentId),
        `${roadmapId}: missing parent for ${node.id}`
      );
      assert.ok(
        edgePairSet.has(`${parentId}->${node.id}`),
        `${roadmapId}: missing parent edge for ${node.id}`
      );
      assert.ok(
        graph.flowEdges.some((edge) => edge.source === node.id),
        `${roadmapId}: branch has no outgoing connection for ${node.id}`
      );
    }

    for (const chapter of chapters) {
      const expectedTopics = (chapter.key_topics ?? []).filter((topic) => topic.trim().length > 0);
      const actualTopics = graph.flowNodes
        .filter((node) => node.type === "branchNode" && node.data.row === chapter.row)
        .map((node) => node.data.title);
      assert.deepEqual(
        actualTopics,
        expectedTopics,
        `${roadmapId}: topic nodes/order for row ${chapter.row}`
      );
    }
  }
});

test("roadmap spine edges connect through a shared vertical anchor", () => {
  for (const roadmapId of CATALOG_ROADMAP_IDS) {
    const chapters = getCatalogRoadmapChapters(roadmapId, roadmapId);
    const graph = generateRoadmapFromChapters(chapters, roadmapId);
    const nodesById = new Map(graph.flowNodes.map((node) => [node.id, node]));
    const spineEdges = graph.flowEdges.filter((edge) => edge.data?.category === "spine-spine");

    assert.ok(spineEdges.length > 0, `${roadmapId}: missing spine edges`);
    for (const edge of spineEdges) {
      const source = nodesById.get(edge.source)!;
      const target = nodesById.get(edge.target)!;
      const sourceWidth = source.width ?? source.measured?.width ?? 220;
      const targetWidth = target.width ?? target.measured?.width ?? 220;
      const sourceAnchorX = source.position.x + sourceWidth / 2;
      const targetAnchorX = target.position.x + targetWidth / 2;

      assert.ok(
        Math.abs(sourceAnchorX - targetAnchorX) <= 1,
        `${roadmapId}: ${edge.source} → ${edge.target} spine anchors differ by ${Math.abs(sourceAnchorX - targetAnchorX)}px`
      );
    }

    for (let first = 0; first < graph.flowNodes.length; first++) {
      const nodeA = graph.flowNodes[first]!;
      const widthA = nodeA.width ?? nodeA.measured?.width ?? 220;
      const heightA = nodeA.height ?? nodeA.measured?.height ?? 70;
      for (let second = first + 1; second < graph.flowNodes.length; second++) {
        const nodeB = graph.flowNodes[second]!;
        const widthB = nodeB.width ?? nodeB.measured?.width ?? 220;
        const heightB = nodeB.height ?? nodeB.measured?.height ?? 70;
        const overlaps =
          nodeA.position.x < nodeB.position.x + widthB &&
          nodeA.position.x + widthA > nodeB.position.x &&
          nodeA.position.y < nodeB.position.y + heightB &&
          nodeA.position.y + heightA > nodeB.position.y;
        assert.ok(!overlaps, `${roadmapId}: ${nodeA.id} overlaps ${nodeB.id}`);
      }
    }
  }
});
