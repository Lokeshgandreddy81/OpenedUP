import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import type { DatabaseClient } from "../platform/database/databaseClient.js";
import { ConversationRepository } from "../domains/conversations/repositories/conversationRepository.js";
import { SkillRepository } from "../domains/skills/repositories/skillRepository.js";

export function createConversationRepository(
  db?: DatabaseClient | BetterSqliteDatabase
): ConversationRepository {
  return new ConversationRepository(db, {
    async inheritProjectSkills(transaction, input) {
      await new SkillRepository(transaction).inheritProjectSkills(
        input.conversationId,
        input.projectId,
        input.userId,
        input.orgId
      );
    },
  });
}
