import { SkillRepository } from "../repositories/skillRepository.js";
import type { SkillChatPort } from "./skillChatPort.js";

let activeRepository: SkillRepository | null = null;

/** Provides the Skills application repository to in-process consumers. */
export function getSkillRepository(): SkillRepository {
  activeRepository ??= new SkillRepository();
  return activeRepository;
}

/** Exposes only the Skills operations used by Chat. */
export function getSkillChatPort(): SkillChatPort {
  return getSkillRepository();
}

/** Replaces the repository for isolated tests and composition. */
export function setSkillRepository(repo: SkillRepository | null): void {
  activeRepository = repo;
}
