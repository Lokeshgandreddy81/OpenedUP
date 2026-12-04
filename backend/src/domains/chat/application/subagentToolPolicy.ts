const SPECIALIST_COORDINATION_TOOLS = new Set([
  "define_subagent",
  "invoke_subagent",
  "send_message",
  "manage_subagents",
  "swarm",
  "swarm_board_post",
  "swarm_board_read",
  "post_note",
  "read_board",
  "write_scratch",
  "read_scratch",
  "list_scratch",
  "publish_artifact",
  "read_artifact",
]);

export function isSpecialistCoordinationTool(toolName: string): boolean {
  return SPECIALIST_COORDINATION_TOOLS.has(toolName);
}

export function filterSpecialistCoordinationTools<T>(tools: readonly T[]): T[] {
  return tools.filter((tool) => {
    if (!tool || typeof tool !== "object" || !("name" in tool)) return false;
    return typeof tool.name === "string" && isSpecialistCoordinationTool(tool.name);
  });
}
