import { MAX_CUSTOM_INSTRUCTIONS_LENGTH, type ChatPreferences } from "@charan-interiors/contracts";
import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import {
  asDatabaseClient,
  type DatabaseClient,
} from "../../../platform/database/databaseClient.js";

interface ChatPreferencesRow {
  custom_instructions: string;
  updated_at: number;
}

/**
 * Owner-scoped storage for per-account chat preferences. Every query binds the
 * caller's `userId`, so one account can never read or overwrite another
 * account's instructions.
 */
export class ChatPreferencesRepository {
  private readonly db: DatabaseClient;

  constructor(db?: DatabaseClient | BetterSqliteDatabase) {
    this.db = asDatabaseClient(db);
  }

  async get(userId: string): Promise<ChatPreferences> {
    const row = await this.db.get<ChatPreferencesRow>(
      `SELECT custom_instructions, updated_at
       FROM user_chat_preferences
       WHERE user_id = ?`,
      [userId]
    );
    return {
      customInstructions: row?.custom_instructions ?? "",
      updatedAt: row?.updated_at ?? null,
    };
  }

  async save(userId: string, customInstructions: string): Promise<ChatPreferences> {
    const content = customInstructions.slice(0, MAX_CUSTOM_INSTRUCTIONS_LENGTH);
    const updatedAt = Date.now();
    await this.db.run(
      `INSERT INTO user_chat_preferences (user_id, custom_instructions, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         custom_instructions = excluded.custom_instructions,
         updated_at = excluded.updated_at`,
      [userId, content, updatedAt]
    );
    return { customInstructions: content, updatedAt };
  }
}
