import type { ChatRequest } from "@charan-interiors/contracts";
import { buildSkillsPrompt } from "./promptBuilder.js";
import { readSkillFile } from "./skillStorage.js";
import { getSkillChatPort } from "./skillRepositoryProvider.js";

export interface ChatSkill {
  id: string;
  name: string;
  description: string;
  scope: "builtin" | "org" | "user" | "directory";
  storagePath: string;
}

export interface ChatSkillsContext {
  progressiveSkillsPrompt: string;
  conversationSkills: ChatSkill[];
}

export interface ChatSkillsIdentity {
  userId?: string | null;
  orgId?: string | null;
}

export async function loadChatSkillsContext(
  payload: ChatRequest,
  identity?: ChatSkillsIdentity
): Promise<ChatSkillsContext> {
  try {
    const skillPort = getSkillChatPort();
    const userId = identity?.userId ?? "dev-user";
    const orgId = identity?.orgId ?? null;
    const conversationSkills = payload.conversationId
      ? await skillPort.getConversationSkills(payload.conversationId, userId, orgId)
      : [];
    const visibleSkills = await skillPort.listVisible(userId, orgId);
    const visibleById = new Map(visibleSkills.map((skill) => [skill.id, skill]));
    const requestedIds = payload.packageSkillIds ?? [];
    const skillsForPrompt = requestedIds.length
      ? requestedIds.flatMap((id) => {
          const skill = visibleById.get(id);
          return skill ? [skill] : [];
        })
      : conversationSkills;
    const skillInstructions = await Promise.all(
      skillsForPrompt.map(async (skill) => {
        if (!skill.storagePath) return { skill, content: "" };
        const content = await readSkillFile(skill.storagePath, "SKILL.md");
        return {
          skill,
          content: content?.toString("utf8").slice(0, 60_000) ?? "",
        };
      })
    );
    return {
      progressiveSkillsPrompt: buildSkillsPrompt(skillInstructions),
      conversationSkills: conversationSkills.map(
        ({ id, name, description, scope, storagePath }) => ({
          id,
          name,
          description,
          scope,
          storagePath,
        })
      ),
    };
  } catch (error) {
    console.warn(
      "[loadChatSkillsContext] Failed to load conversation skills:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return { progressiveSkillsPrompt: "", conversationSkills: [] };
  }
}
