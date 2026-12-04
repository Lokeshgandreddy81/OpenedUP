import type { SkillFileRecord, SkillRecord } from "../repositories/skillRepository.js";
export type { SkillRecord } from "../repositories/skillRepository.js";

export interface SkillAgentRecord {
  id: string;
  name: string;
  description: string;
  tools: string[];
  systemPrompt: string;
}

/** Persistence operations the chat flow needs from Skills. */
export interface SkillChatPort {
  getConversationSkills(
    conversationId: string,
    userId?: string | null,
    orgId?: string | null
  ): Promise<SkillRecord[]>;
  listVisible(userId: string, orgId?: string | null): Promise<SkillRecord[]>;
  getUnpreloadedExplicitSkills(
    conversationId: string,
    userId?: string | null,
    orgId?: string | null
  ): Promise<SkillRecord[]>;
  logUsage(conversationId: string | null, skill: string, userId?: string | null): Promise<unknown>;
  markSkillPreloaded(conversationId: string, skillId: string): Promise<void>;
  listFiles(skillId: string): Promise<SkillFileRecord[]>;
  listSkillAgents?(skillId: string): Promise<SkillAgentRecord[]>;
}
