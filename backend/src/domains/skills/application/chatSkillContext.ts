import type { ChatRequest } from "@charan-interiors/contracts";
import { buildSkillsPrompt } from "./promptBuilder.js";
import type { SkillAgentRecord } from "./skillChatPort.js";
import { readSkillFile } from "./skillStorage.js";
import { getSkillChatPort } from "./skillRepositoryProvider.js";

export interface ChatSkill {
  id: string;
  name: string;
  description: string;
  scope: "builtin" | "org" | "user" | "directory";
  storagePath: string;
}

export type ChatSkillAgentSpec = SkillAgentRecord & { skillName: string };

export interface ChatSkillsContext {
  progressiveSkillsPrompt: string;
  conversationSkills: ChatSkill[];
  skillAgents?: ChatSkillAgentSpec[] | undefined;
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

    const skillAgents: ChatSkillAgentSpec[] = [];
    if (typeof skillPort.listSkillAgents === "function" && skillsForPrompt.length > 0) {
      const seenSkillIds = new Set<string>();
      const uniqueSkills = skillsForPrompt.filter((skill) => {
        if (seenSkillIds.has(skill.id)) return false;
        seenSkillIds.add(skill.id);
        return true;
      });
      const perSkillAgents = await Promise.all(
        uniqueSkills.map(async (skill) => {
          try {
            const agents = (await skillPort.listSkillAgents?.(skill.id)) ?? [];
            return agents.map((agent) => ({
              ...agent,
              skillName: skill.name,
            }));
          } catch {
            return [] as ChatSkillAgentSpec[];
          }
        })
      );
      for (const batch of perSkillAgents) {
        skillAgents.push(...batch);
      }
    }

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
      skillAgents,
    };
  } catch (error) {
    console.warn(
      "[loadChatSkillsContext] Failed to load conversation skills:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return { progressiveSkillsPrompt: "", conversationSkills: [], skillAgents: [] };
  }
}
