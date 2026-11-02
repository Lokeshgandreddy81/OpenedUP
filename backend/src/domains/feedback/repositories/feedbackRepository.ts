import { randomUUID } from "node:crypto";
import type {
  FeedbackCategory,
  FeedbackComment,
  FeedbackItem,
  FeedbackSentiment,
  FeedbackStatus,
  FeedbackSubmissionRequest,
} from "@charan-interiors/contracts";
import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import {
  asDatabaseClient,
  type DatabaseClient,
} from "../../../platform/database/databaseClient.js";

export class FeedbackRepository {
  private readonly db: DatabaseClient;

  constructor(db?: DatabaseClient | BetterSqliteDatabase) {
    this.db = asDatabaseClient(db);
  }

  async list(userId?: string, isAdmin = false): Promise<FeedbackItem[]> {
    const rows = (await this.db
      .prepare(
        isAdmin
          ? `SELECT id, user_id, user_email, user_name, category, visibility, sentiment, title, message,
             tags_json, metadata_json, status, likes_count, created_at, updated_at
             FROM user_feedbacks ORDER BY created_at DESC LIMIT 50`
          : userId
            ? `SELECT id, user_id, user_email, user_name, category, visibility, sentiment, title, message,
                    tags_json, metadata_json, status, likes_count, created_at, updated_at
             FROM user_feedbacks WHERE visibility = 'public' OR user_id = ?
             ORDER BY created_at DESC LIMIT 50`
            : `SELECT id, user_id, user_email, user_name, category, visibility, sentiment, title, message,
                    tags_json, metadata_json, status, likes_count, created_at, updated_at
             FROM user_feedbacks WHERE visibility = 'public' ORDER BY created_at DESC LIMIT 50`
      )
      .all(...(isAdmin || !userId ? [] : [userId]))) as Array<Record<string, unknown>>;

    if (rows.length === 0) {
      return [];
    }

    const feedbackIds = rows.map((r) => String(r["id"]));
    const commentsByFeedbackId = await this.getCommentsForFeedbackIds(feedbackIds);

    return rows.map((row) =>
      this.mapFeedback(row, commentsByFeedbackId.get(String(row["id"])) || [])
    );
  }

  async getById(id: string): Promise<FeedbackItem | null> {
    const row = (await this.db
      .prepare(
        `SELECT id, user_id, user_email, user_name, category, visibility, sentiment, title, message,
                tags_json, metadata_json, status, likes_count, created_at, updated_at
         FROM user_feedbacks WHERE id = ?`
      )
      .get(id)) as Record<string, unknown> | undefined;

    if (!row) return null;

    const comments = await this.getComments(id);
    return this.mapFeedback(row, comments);
  }

  async create(userId: string, input: FeedbackSubmissionRequest): Promise<FeedbackItem> {
    const id = randomUUID();
    const now = Date.now();
    const tags = input.tags ?? [];
    const metadata = input.metadata ?? {};

    await this.db
      .prepare(
        `INSERT INTO user_feedbacks(
          id, user_id, user_email, user_name, category, visibility, sentiment, title, message,
          tags_json, metadata_json, status, likes_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', 0, ?, ?)`
      )
      .run(
        id,
        userId,
        input.userEmail?.trim() || null,
        input.userName?.trim() || null,
        input.category,
        input.visibility ?? "private",
        input.sentiment || null,
        input.title.trim(),
        input.message.trim(),
        JSON.stringify(tags),
        JSON.stringify(metadata),
        now,
        now
      );

    return {
      id,
      userId,
      userEmail: input.userEmail?.trim() || undefined,
      userName: input.userName?.trim() || undefined,
      category: input.category,
      visibility: input.visibility ?? "private",
      sentiment: input.sentiment,
      title: input.title.trim(),
      message: input.message.trim(),
      tags,
      metadata,
      status: "received",
      likesCount: 0,
      comments: [],
      createdAt: now,
      updatedAt: now,
    };
  }

  async addComment(
    feedbackId: string,
    authorName: string,
    authorEmail: string | undefined,
    content: string
  ): Promise<FeedbackComment> {
    const id = randomUUID();
    const now = Date.now();

    await this.db
      .prepare(
        `INSERT INTO feedback_comments(id, feedback_id, author_name, author_email, content, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, feedbackId, authorName.trim(), authorEmail?.trim() || null, content.trim(), now);

    // Bump feedback updated_at
    await this.db
      .prepare(`UPDATE user_feedbacks SET updated_at = ? WHERE id = ?`)
      .run(now, feedbackId);

    return {
      id,
      authorName: authorName.trim(),
      authorEmail: authorEmail?.trim() || undefined,
      content: content.trim(),
      createdAt: now,
    };
  }

  async toggleLike(feedbackId: string): Promise<number> {
    await this.db
      .prepare(`UPDATE user_feedbacks SET likes_count = likes_count + 1 WHERE id = ?`)
      .run(feedbackId);

    const row = (await this.db
      .prepare(`SELECT likes_count FROM user_feedbacks WHERE id = ?`)
      .get(feedbackId)) as { likes_count: number } | undefined;

    return Number(row?.likes_count ?? 1);
  }

  async updateStatus(id: string, status: FeedbackStatus): Promise<FeedbackStatus> {
    const now = Date.now();
    await this.db
      .prepare(`UPDATE user_feedbacks SET status = ?, updated_at = ? WHERE id = ?`)
      .run(status, now, id);
    return status;
  }

  async delete(feedbackId: string, userId: string, isAdmin = false): Promise<boolean> {
    const result = await this.db
      .prepare(
        isAdmin
          ? `DELETE FROM user_feedbacks WHERE id = ?`
          : `DELETE FROM user_feedbacks WHERE id = ? AND user_id = ?`
      )
      .run(...(isAdmin ? [feedbackId] : [feedbackId, userId]));

    return result.changes > 0;
  }

  private async getComments(feedbackId: string): Promise<FeedbackComment[]> {
    const rows = (await this.db
      .prepare(
        `SELECT id, author_name, author_email, content, created_at
         FROM feedback_comments WHERE feedback_id = ? ORDER BY created_at ASC`
      )
      .all(feedbackId)) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r["id"]),
      authorName: String(r["author_name"]),
      authorEmail: r["author_email"] ? String(r["author_email"]) : undefined,
      content: String(r["content"]),
      createdAt: Number(r["created_at"]),
    }));
  }

  private async getCommentsForFeedbackIds(
    feedbackIds: string[]
  ): Promise<Map<string, FeedbackComment[]>> {
    const map = new Map<string, FeedbackComment[]>();
    for (const fid of feedbackIds) {
      map.set(fid, []);
    }

    // SQLite/Postgres batch fetch or iterative if small list
    for (const fid of feedbackIds) {
      const comments = await this.getComments(fid);
      map.set(fid, comments);
    }
    return map;
  }

  private mapFeedback(row: Record<string, unknown>, comments: FeedbackComment[]): FeedbackItem {
    let tags: string[] = [];
    try {
      const parsed = JSON.parse(String(row["tags_json"] || "[]"));
      if (Array.isArray(parsed)) tags = parsed.map(String);
    } catch {
      tags = [];
    }

    let metadata: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(String(row["metadata_json"] || "{}"));
      if (parsed && typeof parsed === "object") metadata = parsed as Record<string, unknown>;
    } catch {
      metadata = {};
    }

    return {
      id: String(row["id"]),
      userId: String(row["user_id"]),
      userEmail: row["user_email"] ? String(row["user_email"]) : undefined,
      userName: row["user_name"] ? String(row["user_name"]) : undefined,
      category: String(row["category"]) as FeedbackCategory,
      visibility: String(row["visibility"] || "private") as FeedbackItem["visibility"],
      sentiment: row["sentiment"] ? (String(row["sentiment"]) as FeedbackSentiment) : undefined,
      title: String(row["title"]),
      message: String(row["message"]),
      tags,
      metadata,
      status: String(row["status"] || "received") as FeedbackStatus,
      likesCount: Number(row["likes_count"] || 0),
      comments,
      createdAt: Number(row["created_at"]),
      updatedAt: Number(row["updated_at"]),
    };
  }
}
