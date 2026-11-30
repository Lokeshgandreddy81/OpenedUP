import { randomUUID } from "node:crypto";
import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import {
  asDatabaseClient,
  type DatabaseClient,
} from "../../../platform/database/databaseClient.js";

export interface ProjectSkillInheritancePort {
  inheritProjectSkills(
    transaction: DatabaseClient,
    input: {
      conversationId: string;
      projectId: string;
      userId: string;
      orgId?: string | null | undefined;
    }
  ): Promise<void>;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "complete" | "interrupted";
  metadata: Record<string, unknown>;
  createdAt: number;
  sequence: number;
}

export interface StoredConversation {
  id: string;
  title: string;
  model: string;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: number;
  updatedAt: number;
  messages: StoredMessage[];
  checkpoint: ConversationCheckpoint | null;
}

export interface ConversationCheckpoint {
  summary: string;
  coveredThroughSequence: number;
  createdAt: number;
}

export class ConversationRepository {
  private readonly db: DatabaseClient;

  constructor(
    db?: DatabaseClient | BetterSqliteDatabase,
    private readonly projectSkillInheritance?: ProjectSkillInheritancePort
  ) {
    this.db = asDatabaseClient(db);
  }

  async list(userId: string): Promise<StoredConversation[]> {
    const rows = await this.db.all(
      `SELECT id, title, model, is_pinned, is_archived, created_at, updated_at
       FROM conversations WHERE user_id = ? ORDER BY is_pinned DESC, updated_at DESC`,
      [userId]
    );
    return rows.map((row) => this.mapConversation(row));
  }

  async get(userId: string, id: string): Promise<StoredConversation | null> {
    const row = await this.db.get(
      `SELECT id, title, model, is_pinned, is_archived, created_at, updated_at
       FROM conversations WHERE user_id = ? AND id = ?`,
      [userId, id]
    );
    if (!row) return null;
    const messageRows = await this.db.all(
      `SELECT id, role, content, status, metadata_json, created_at, sequence
       FROM chat_messages WHERE user_id = ? AND conversation_id = ? ORDER BY sequence ASC`,
      [userId, id]
    );
    const checkpoint = await this.getCheckpoint(userId, id);
    return {
      ...this.mapConversation(row),
      checkpoint,
      messages: messageRows.map((message) => ({
        id: String(message["id"]),
        role: message["role"] as StoredMessage["role"],
        content: String(message["content"]),
        status: message["status"] as StoredMessage["status"],
        metadata: JSON.parse(String(message["metadata_json"])) as Record<string, unknown>,
        createdAt: Number(message["created_at"]),
        sequence: Number(message["sequence"]),
      })),
    };
  }

  async getCheckpoint(userId: string, conversationId: string): Promise<ConversationCheckpoint | null> {
    const row = await this.db.get(
      `SELECT summary, covered_through_sequence, created_at
       FROM conversation_checkpoints WHERE user_id = ? AND conversation_id = ?`,
      [userId, conversationId]
    );
    return row ? {
      summary: String(row["summary"]),
      coveredThroughSequence: Number(row["covered_through_sequence"]),
      createdAt: Number(row["created_at"]),
    } : null;
  }

  async saveCheckpoint(
    userId: string,
    conversationId: string,
    summary: string,
    coveredThroughSequence: number
  ): Promise<boolean> {
    const result = await this.db.run(
      `INSERT INTO conversation_checkpoints(user_id, conversation_id, summary, covered_through_sequence, created_at)
       SELECT ?, ?, ?, ?, ? WHERE EXISTS (
         SELECT 1 FROM conversations WHERE user_id = ? AND id = ?
       )
       ON CONFLICT(user_id, conversation_id) DO UPDATE SET
         summary = excluded.summary,
         covered_through_sequence = excluded.covered_through_sequence,
         created_at = excluded.created_at
       WHERE excluded.covered_through_sequence > conversation_checkpoints.covered_through_sequence`,
      [userId, conversationId, summary, coveredThroughSequence, Date.now(), userId, conversationId]
    );
    return result.changes > 0;
  }

  async create(
    userId: string,
    title: string,
    model: string,
    projectId?: string,
    orgId?: string | null
  ): Promise<StoredConversation> {
    const projectSkillInheritance = this.projectSkillInheritance;
    if (projectId && !projectSkillInheritance) {
      throw new Error("Project skill inheritance is not configured for conversation creation.");
    }

    const now = Date.now();
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO conversations(id, user_id, title, model, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, userId, title, model, now, now]
      );
      if (projectId && projectSkillInheritance) {
        await projectSkillInheritance.inheritProjectSkills(tx, {
          conversationId: id,
          projectId,
          userId,
          orgId,
        });
      }
    })();

    return {
      id,
      title,
      model,
      isPinned: false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
      checkpoint: null,
    };
  }

  async update(
    userId: string,
    id: string,
    patch: {
      title?: string | undefined;
      model?: string | undefined;
      isPinned?: boolean | undefined;
      isArchived?: boolean | undefined;
    }
  ): Promise<boolean> {
    const result = await this.db.run(
      `UPDATE conversations SET
        title = COALESCE(?, title),
        model = COALESCE(?, model),
        is_pinned = COALESCE(?, is_pinned),
        is_archived = COALESCE(?, is_archived),
        updated_at = ?
       WHERE user_id = ? AND id = ?`,
      [
        patch.title ?? null,
        patch.model ?? null,
        patch.isPinned === undefined ? null : Number(patch.isPinned),
        patch.isArchived === undefined ? null : Number(patch.isArchived),
        Date.now(),
        userId,
        id,
      ]
    );
    return result.changes > 0;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const result = await this.db.run("DELETE FROM conversations WHERE user_id = ? AND id = ?", [
      userId,
      id,
    ]);
    return result.changes > 0;
  }

  async deleteMessagesFrom(
    userId: string,
    conversationId: string,
    messageId: string
  ): Promise<boolean> {
    const deletedSequence = await this.db.get<{ sequence: number }>(
      `SELECT sequence FROM chat_messages WHERE user_id = ? AND conversation_id = ? AND id = ?`,
      [userId, conversationId, messageId]
    );
    if (deletedSequence) {
      await this.db.run(
        `DELETE FROM conversation_checkpoints
         WHERE user_id = ? AND conversation_id = ? AND covered_through_sequence >= ?`,
        [userId, conversationId, Number(deletedSequence.sequence)]
      );
    }
    const result = await this.db.run(
      `DELETE FROM chat_messages
       WHERE user_id = ? AND conversation_id = ? AND sequence >= (
         SELECT sequence FROM chat_messages
         WHERE user_id = ? AND conversation_id = ? AND id = ?
       )`,
      [userId, conversationId, userId, conversationId, messageId]
    );
    if (result.changes > 0) {
      await this.db.run(`UPDATE conversations SET updated_at = ? WHERE user_id = ? AND id = ?`, [
        Date.now(),
        userId,
        conversationId,
      ]);
    }
    return result.changes > 0;
  }

  async updateMessageAttachments(
    userId: string,
    conversationId: string,
    messageId: string,
    attachments: Array<{
      id?: string | undefined;
      name: string;
      size: number;
      type?: string | undefined;
      mimeType?: string | undefined;
      storagePath?: string | undefined;
    }>
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const row = await tx.get<{ metadata_json: string }>(
        `SELECT metadata_json FROM chat_messages
         WHERE user_id = ? AND conversation_id = ? AND id = ? AND role = 'user'`,
        [userId, conversationId, messageId]
      );
      if (!row) return false;
      const metadata = JSON.parse(row.metadata_json) as Record<string, unknown>;
      metadata["attachments"] = attachments;
      await tx.run(
        `UPDATE chat_messages SET metadata_json = ?
         WHERE user_id = ? AND conversation_id = ? AND id = ? AND role = 'user'`,
        [JSON.stringify(metadata), userId, conversationId, messageId]
      );
      return true;
    })();
  }

  async getReferencedUploadPaths(): Promise<Set<string>> {
    const rows = await this.db.all<{ metadata_json: string }>(
      `SELECT metadata_json FROM chat_messages WHERE role = 'user'`
    );
    const paths = new Set<string>();
    for (const row of rows) {
      const metadata = JSON.parse(row.metadata_json) as Record<string, unknown>;
      const attachments = metadata["attachments"];
      if (!Array.isArray(attachments)) continue;
      for (const attachment of attachments) {
        if (
          attachment &&
          typeof attachment === "object" &&
          "storagePath" in attachment &&
          typeof attachment.storagePath === "string"
        ) {
          paths.add(attachment.storagePath);
        }
      }
    }
    return paths;
  }

  async appendMessage(
    userId: string,
    conversationId: string,
    message: Omit<StoredMessage, "id" | "createdAt" | "sequence"> & { id?: string | undefined }
  ): Promise<StoredMessage | null> {
    return this.db.transaction(async (tx) => {
      const conversation = await tx.get<{ id: string; title: string }>(
        "SELECT id, title FROM conversations WHERE user_id = ? AND id = ?",
        [userId, conversationId]
      );
      if (!conversation) return null;
      if (message.id) {
        const existing = await tx.get(
          `SELECT id, role, content, status, metadata_json, created_at, sequence
           FROM chat_messages
           WHERE id = ? AND user_id = ? AND conversation_id = ?`,
          [message.id, userId, conversationId]
        );
        if (existing) {
          return {
            id: String(existing["id"]),
            role: existing["role"] as StoredMessage["role"],
            content: String(existing["content"]),
            status: existing["status"] as StoredMessage["status"],
            metadata: JSON.parse(String(existing["metadata_json"])) as Record<string, unknown>,
            createdAt: Number(existing["created_at"]),
            sequence: Number(existing["sequence"]),
          };
        }
      }
      const sequenceRow = await tx.get<{ next_sequence: number }>(
        `SELECT COALESCE(MAX(sequence), -1) + 1 AS next_sequence
         FROM chat_messages WHERE user_id = ? AND conversation_id = ?`,
        [userId, conversationId]
      );
      const nextSequence = Number(sequenceRow?.next_sequence ?? 0);
      const now = Date.now();
      const id = message.id || randomUUID();
      await tx.run(
        `INSERT INTO chat_messages(id, conversation_id, user_id, role, content, status, metadata_json, sequence, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          conversationId,
          userId,
          message.role,
          message.content,
          message.status,
          JSON.stringify(message.metadata),
          nextSequence,
          now,
        ]
      );
      const title =
        message.role === "user" && nextSequence === 0
          ? message.content.slice(0, 24) + (message.content.length > 24 ? "..." : "")
          : conversation.title;
      await tx.run(
        "UPDATE conversations SET title = ?, updated_at = ? WHERE user_id = ? AND id = ?",
        [title, now, userId, conversationId]
      );
      return {
        id,
        role: message.role,
        content: message.content,
        status: message.status,
        metadata: message.metadata,
        createdAt: now,
        sequence: nextSequence,
      };
    })();
  }

  private mapConversation(row: Record<string, unknown>): StoredConversation {
    return {
      id: String(row["id"]),
      title: String(row["title"]),
      model: String(row["model"]),
      isPinned: Boolean(row["is_pinned"]),
      isArchived: Boolean(row["is_archived"]),
      createdAt: Number(row["created_at"]),
      updatedAt: Number(row["updated_at"]),
      messages: [],
      checkpoint: null,
    };
  }
}
