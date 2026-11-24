import type { FeedbackItem } from "@charan-interiors/contracts";
import { logger } from "../../../platform/observability/logger.js";

/**
 * Default destination email for incoming user feedback.
 * Can be overridden via the FEEDBACK_DESTINATION_EMAIL environment variable
 * or updated with the founder's designated address.
 */
export const TARGET_FEEDBACK_EMAIL =
  process.env["FEEDBACK_DESTINATION_EMAIL"]?.trim() || "saraversion4@gmail.com";

export interface FeedbackEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string | undefined;
}

export interface FeedbackNotificationResult {
  accepted: boolean;
  method: "resend" | "webhook" | "not_configured" | "failed";
}

interface FeedbackNotificationLogger {
  info: (context: Record<string, unknown>, message: string) => void;
  warn: (context: Record<string, unknown>, message: string) => void;
  error: (context: Record<string, unknown>, message: string) => void;
}

export class FeedbackNotificationService {
  private readonly destinationEmail: string;
  private readonly logger: FeedbackNotificationLogger;
  private readonly fetcher: typeof fetch;

  constructor(
    destinationEmail: string = TARGET_FEEDBACK_EMAIL,
    dependencies: { logger?: FeedbackNotificationLogger; fetcher?: typeof fetch } = {}
  ) {
    this.destinationEmail = destinationEmail;
    this.logger = dependencies.logger ?? logger;
    this.fetcher = dependencies.fetcher ?? fetch;
  }

  getDestinationEmail(): string {
    return this.destinationEmail;
  }

  /**
   * Prepares the email notification and dispatches to the founder's inbox.
   */
  async notifyFounders(feedback: FeedbackItem): Promise<FeedbackNotificationResult> {
    const email = this.buildEmail(feedback);

    this.logger.info(
      {
        feedbackId: feedback.id,
        category: feedback.category,
        sentiment: feedback.sentiment,
      },
      "Founder feedback notification queued for dispatch"
    );

    // 1. If Resend API key is present in environment, dispatch via Resend API.
    const resendApiKey = process.env["RESEND_API_KEY"]?.trim();
    if (resendApiKey) {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const response = await this.fetcher("https://api.resend.com/emails", {
            method: "POST",
            signal: AbortSignal.timeout(10_000),
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json",
              "Idempotency-Key": `feedback-${feedback.id}`,
            },
            body: JSON.stringify({
              from: process.env["FEEDBACK_FROM_EMAIL"] || "Sara Feedback <system@tosara.in>",
              to: [this.destinationEmail],
              reply_to: email.replyTo,
              subject: email.subject,
              html: email.html,
              text: email.text,
            }),
          });

          if (response.ok) {
            const result = (await response.json().catch(() => ({}))) as { id?: string };
            this.logger.info(
              { feedbackId: feedback.id, emailId: result.id },
              "Feedback email accepted by Resend"
            );
            return { accepted: true, method: "resend" };
          }

          this.logger.warn(
            { feedbackId: feedback.id, status: response.status, attempt },
            "Resend dispatch failed"
          );
          await response.body?.cancel().catch(() => undefined);
          if (response.status < 500 && response.status !== 429) break;
        } catch (err) {
          this.logger.warn(
            {
              feedbackId: feedback.id,
              errorType: err instanceof Error ? err.name : "UnknownError",
              attempt,
            },
            "Network error during Resend email dispatch"
          );
        }

        if (attempt < 3)
          await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)));
      }
    }

    // 2. If a Slack or Discord webhook is configured, dispatch summary notification
    const webhookUrl = process.env["FEEDBACK_WEBHOOK_URL"]?.trim();
    if (webhookUrl) {
      try {
        const response = await this.fetcher(webhookUrl, {
          method: "POST",
          signal: AbortSignal.timeout(10_000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `📬 *New Feedback [${feedback.category.toUpperCase()}]*\n*Title:* ${feedback.title}\n*From:* ${feedback.userName || "Anonymous"} (${feedback.userEmail || "No email"})\n*Message:* ${feedback.message}\n*Sentiment:* ${feedback.sentiment || "n/a"}`,
          }),
        });
        if (response.ok) return { accepted: true, method: "webhook" };
        await response.body?.cancel().catch(() => undefined);
        this.logger.warn(
          { feedbackId: feedback.id, status: response.status },
          "Feedback webhook returned an error"
        );
      } catch (err) {
        this.logger.warn(
          {
            feedbackId: feedback.id,
            errorType: err instanceof Error ? err.name : "UnknownError",
          },
          "Webhook notification failed"
        );
      }
    }

    // The feedback itself is already persisted; do not report that as a delivered notification.
    const method = resendApiKey || webhookUrl ? "failed" : "not_configured";
    this.logger.error(
      {
        feedbackId: feedback.id,
        method,
      },
      method === "not_configured"
        ? "Feedback notification has no delivery provider configured"
        : "Feedback notification could not be delivered"
    );
    return { accepted: false, method };
  }

  buildEmail(feedback: FeedbackItem): FeedbackEmailPayload {
    const categoryLabels: Record<string, string> = {
      idea: "Feature Request / Idea",
      bug: "Bug Report / Issue",
      speed: "Performance / Latency",
      general: "General Feedback",
    };

    const sentimentEmojis: Record<string, string> = {
      love: "😍 Loving it",
      good: "👍 Good",
      neutral: "😐 Neutral",
      bad: "👎 Needs work",
    };

    const categoryLabel = categoryLabels[feedback.category] || feedback.category;
    const sentimentLabel = feedback.sentiment
      ? sentimentEmojis[feedback.sentiment] || feedback.sentiment
      : "Not specified";
    const userLabel: string =
      feedback.userName ||
      (feedback.userEmail ? feedback.userEmail.split("@")[0] || "User" : "Anonymous user");
    const replyEmail = feedback.userEmail?.trim() || undefined;

    const subject = `[Sara Feedback] [${feedback.category.toUpperCase()}] ${feedback.title}`;

    const text = `
New User Feedback Received for Sara
====================================
Category: ${categoryLabel}
Sentiment: ${sentimentLabel}
User: ${userLabel} (${feedback.userEmail || "No contact email provided"})
User ID: ${feedback.userId}
Submitted At: ${new Date(feedback.createdAt).toISOString()}

Title:
${feedback.title}

Message:
${feedback.message}

Tags: ${feedback.tags.length > 0 ? feedback.tags.join(", ") : "None"}

System / Context:
${JSON.stringify(feedback.metadata, null, 2)}
`.trim();

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #171717; background-color: #f9fafb; padding: 24px; margin: 0;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
    <div style="background: #0a0a0a; color: #ffffff; padding: 20px 24px;">
      <h1 style="margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.02em;">Sara User Feedback</h1>
      <p style="margin: 4px 0 0; font-size: 13px; color: #a3a3a3;">Dispatched directly to the founding team</p>
    </div>
    <div style="padding: 24px;">
      <div style="display: flex; gap: 8px; margin-bottom: 16px;">
        <span style="display: inline-block; padding: 4px 10px; background: #f3f4f6; color: #1f2937; border-radius: 6px; font-size: 12px; font-weight: 600; text-transform: uppercase;">
          ${categoryLabel}
        </span>
        <span style="display: inline-block; padding: 4px 10px; background: #f3f4f6; color: #374151; border-radius: 6px; font-size: 12px;">
          ${sentimentLabel}
        </span>
      </div>

      <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 600; color: #111827;">${escapeHtml(feedback.title)}</h2>
      
      <div style="background: #f9fafb; border-left: 3px solid #111827; padding: 14px 16px; margin: 16px 0; border-radius: 4px; white-space: pre-wrap; font-size: 14px; color: #1f2937;">
${escapeHtml(feedback.message)}
      </div>

      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #f3f4f6; font-size: 12px; color: #6b7280;">
        <p style="margin: 4px 0;"><strong>Sender:</strong> ${escapeHtml(userLabel)} &lt;${escapeHtml(feedback.userEmail || "anonymous")}&gt;</p>
        <p style="margin: 4px 0;"><strong>User ID:</strong> <code style="font-family: monospace;">${escapeHtml(feedback.userId)}</code></p>
        <p style="margin: 4px 0;"><strong>Feedback ID:</strong> <code style="font-family: monospace;">${escapeHtml(feedback.id)}</code></p>
        <p style="margin: 4px 0;"><strong>Submitted:</strong> ${new Date(feedback.createdAt).toUTCString()}</p>
      </div>

      ${
        replyEmail
          ? `<div style="margin-top: 20px;">
              <a href="mailto:${encodeURIComponent(replyEmail)}?subject=${encodeURIComponent("Re: " + feedback.title)}"
                 style="display: inline-block; padding: 10px 18px; background: #000000; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 500;">
                Reply to ${escapeHtml(replyEmail)}
              </a>
            </div>`
          : ""
      }
    </div>
  </div>
</body>
</html>
`.trim();

    return {
      to: this.destinationEmail,
      subject,
      html,
      text,
      replyTo: replyEmail,
    };
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
