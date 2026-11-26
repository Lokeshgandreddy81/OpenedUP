import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import type { DatabaseClient } from "../platform/database/databaseClient.js";
import { ProjectRepository } from "../domains/projects/repositories/projectRepository.js";
import { SkillRepository } from "../domains/skills/repositories/skillRepository.js";

export function createProjectRepository(
  db?: DatabaseClient | BetterSqliteDatabase
): ProjectRepository {
  return new ProjectRepository(db, {
    async removeAssignmentsOutsideProjects(transaction, userId, retainedProjectIds) {
      await new SkillRepository(transaction).removeProjectAssignmentsOutsideProjects(
        userId,
        retainedProjectIds
      );
    },
  });
}
