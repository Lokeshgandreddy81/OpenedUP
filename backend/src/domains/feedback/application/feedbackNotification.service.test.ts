import assert from "node:assert/strict";
import test from "node:test";
import type { FeedbackItem } from "@charan-interiors/contracts";
import { FeedbackNotificationService } from "./feedbackNotification.service.js";

test("notification failure logs correlate by feedback ID without content or contact details", async () => {
  const previousResendKey = process.env["RESEND_API_KEY"];
  const previousWebhookUrl = process.env["FEEDBACK_WEBHOOK_URL"];
  process.env["RESEND_API_KEY"] = "test-only";
  delete process.env["FEEDBACK_WEBHOOK_URL"];

  const events: Array<{ context: Record<string, unknown>; message: string }> = [];
  const capture = (context: Record<string, unknown>, message: string): void => {
    events.push({ context, message });
  };
  const feedback: FeedbackItem = {
    id: "e8b813ca-a733-4e72-9c22-f9db7ebf5675",
    userId: "user-123",
    userEmail: "user-contact-sensitive@example.test",
    userName: "Private Sender Name",
    category: "bug",
    visibility: "private",
    title: "Private feedback title sentinel",
    message: "Private feedback message sentinel",
    tags: [],
    metadata: {},
    status: "received",
    likesCount: 0,
    comments: [],
    createdAt: 1,
    updatedAt: 1,
  };
  const service = new FeedbackNotificationService("founder-destination@example.test", {
    logger: { info: capture, warn: capture, error: capture },
    fetcher: async () =>
      new Response("Private feedback title sentinel user-contact-sensitive@example.test", {
        status: 400,
      }),
  });

  try {
    assert.deepEqual(await service.notifyFounders(feedback), { accepted: false, method: "failed" });
    assert(events.some((event) => event.context["status"] === 400));
    assert(events.some((event) => event.context["feedbackId"] === feedback.id));
    const serializedLogs = JSON.stringify(events);
    for (const privateValue of [
      feedback.title,
      feedback.message,
      feedback.userEmail || "missing-email-sentinel",
      "Private Sender Name",
      "founder-destination@example.test",
    ]) {
      assert.equal(serializedLogs.includes(privateValue), false);
    }
  } finally {
    if (previousResendKey === undefined) delete process.env["RESEND_API_KEY"];
    else process.env["RESEND_API_KEY"] = previousResendKey;
    if (previousWebhookUrl === undefined) delete process.env["FEEDBACK_WEBHOOK_URL"];
    else process.env["FEEDBACK_WEBHOOK_URL"] = previousWebhookUrl;
  }
});
