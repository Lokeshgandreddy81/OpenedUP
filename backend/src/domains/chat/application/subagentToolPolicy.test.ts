import test from "node:test";
import assert from "node:assert/strict";
import {
  filterSpecialistCoordinationTools,
  isSpecialistCoordinationTool,
} from "./subagentToolPolicy.js";

test("specialist release policy keeps workforce coordination and excludes general tools", () => {
  for (const name of [
    "define_subagent",
    "invoke_subagent",
    "send_message",
    "manage_subagents",
    "post_note",
    "read_board",
    "write_scratch",
    "read_scratch",
    "list_scratch",
  ]) {
    assert.equal(isSpecialistCoordinationTool(name), true, name);
  }

  for (const name of [
    "Read",
    "Glob",
    "list_files",
    "read_file",
    "search_files",
    "web_search",
    "browser_navigate",
    "generate_image",
    "Write",
    "Bash",
    "mcp_remote_tool",
    "run_workflow",
  ]) {
    assert.equal(isSpecialistCoordinationTool(name), false, name);
  }

  assert.deepEqual(
    filterSpecialistCoordinationTools([
      { name: "invoke_subagent" },
      { name: "list_files" },
      { name: "send_message" },
    ]).map((tool) => tool.name),
    ["invoke_subagent", "send_message"]
  );
});
