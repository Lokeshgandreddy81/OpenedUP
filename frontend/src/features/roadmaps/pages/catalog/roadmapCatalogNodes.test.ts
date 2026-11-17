import assert from "node:assert/strict";
import test from "node:test";
import { CLAUDE_CODE_SECTIONS } from "./skills/claudeCodeRoadmapData.js";
import { JAVASCRIPT_SECTIONS } from "./skills/javascriptRoadmapData.js";
import { LEETCODE_SECTIONS } from "./skills/leetcodeRoadmapData.js";
import { OPENCLAW_SECTIONS } from "./skills/openclawRoadmapData.js";
import { PHP_SECTIONS } from "./skills/phpRoadmapData.js";

const affectedCatalogs = [
  ["Claude Code", CLAUDE_CODE_SECTIONS],
  ["JavaScript", JAVASCRIPT_SECTIONS],
  ["LeetCode", LEETCODE_SECTIONS],
  ["OpenClaw", OPENCLAW_SECTIONS],
  ["PHP", PHP_SECTIONS],
] as const;

test("skill roadmap branch nodes have stable, unique IDs within each group", () => {
  for (const [catalogName, sections] of affectedCatalogs) {
    for (const section of sections) {
      for (const stage of section.stages) {
        assert.ok(stage.node.id.trim(), `${catalogName}/${stage.id}: missing main node ID`);

        for (const side of ["left", "right"] as const) {
          const groupIds = new Set<string>();
          for (const group of stage[side] ?? []) {
            assert.ok(group.id.trim(), `${catalogName}/${stage.id}/${side}: missing group ID`);
            assert.ok(
              !groupIds.has(group.id),
              `${catalogName}/${stage.id}/${side}: duplicate group ID ${group.id}`
            );
            groupIds.add(group.id);

            const itemIds = new Set<string>();
            for (const item of group.items) {
              assert.ok(item.id.trim(), `${catalogName}/${stage.id}/${group.id}: missing item ID`);
              assert.ok(
                !itemIds.has(item.id),
                `${catalogName}/${stage.id}/${group.id}: duplicate item ID ${item.id}`
              );
              itemIds.add(item.id);
            }
          }
        }
      }
    }
  }
});
