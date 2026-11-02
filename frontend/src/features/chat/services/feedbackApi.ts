import type {
  FeedbackComment,
  FeedbackItem,
  FeedbackStatus,
  FeedbackSubmissionRequest,
} from "@charan-interiors/contracts";
import { getSupabaseAccessToken } from "../../../app/integrations/supabaseAuth";

try {
  localStorage.removeItem("sara_local_feedback_history_v1");
} catch {
  // Storage may be unavailable in restricted browser contexts.
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const token = await getSupabaseAccessToken().catch(() => null);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function fetchFeedbackList(): Promise<{
  feedbacks: FeedbackItem[];
  targetEmail: string;
  canManageFeedback: boolean;
}> {
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch("/api/feedback", {
      headers: {
        Accept: "application/json",
        ...authHeaders,
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        feedbacks: FeedbackItem[];
        targetEmailConfigured?: string;
        canManageFeedback?: boolean;
      };
      if (Array.isArray(data.feedbacks)) {
        return {
          feedbacks: data.feedbacks,
          targetEmail: data.targetEmailConfigured || "saraversion4@gmail.com",
          canManageFeedback: Boolean(data.canManageFeedback),
        };
      }
    }
  } catch (err) {
    console.warn("Feedback network fetch failed", err);
  }

  return {
    // Never fall back to browser-wide cached feedback, which could belong to another user.
    feedbacks: [],
    targetEmail: "saraversion4@gmail.com",
    canManageFeedback: false,
  };
}

export async function submitFeedbackApi(payload: FeedbackSubmissionRequest): Promise<{
  feedback: FeedbackItem;
  targetEmail: string;
  notification: { accepted: boolean; method: "resend" | "webhook" | "not_configured" | "failed" };
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    const message =
      (errorBody &&
      typeof errorBody === "object" &&
      "error" in errorBody &&
      typeof errorBody.error === "string"
        ? errorBody.error
        : null) || `Failed to submit feedback (${res.status})`;
    throw new Error(message);
  }

  const data = (await res.json()) as {
    feedback: FeedbackItem;
    targetEmailConfigured?: string;
    notification?: {
      accepted: boolean;
      method: "resend" | "webhook" | "not_configured" | "failed";
    };
  };

  return {
    feedback: data.feedback,
    targetEmail: data.targetEmailConfigured || "saraversion4@gmail.com",
    notification: data.notification || { accepted: false, method: "not_configured" },
  };
}

export async function addFeedbackCommentApi(
  feedbackId: string,
  content: string,
  authorName?: string,
  authorEmail?: string
): Promise<FeedbackComment> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/feedback/${feedbackId}/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({ content, authorName, authorEmail }),
  });

  if (!res.ok) {
    throw new Error(`Failed to post comment (${res.status})`);
  }

  const data = (await res.json()) as { comment: FeedbackComment };

  return data.comment;
}

export async function toggleFeedbackLikeApi(feedbackId: string): Promise<number> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/feedback/${feedbackId}/like`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      ...authHeaders,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to like feedback (${res.status})`);
  }

  const data = (await res.json()) as { likesCount: number };

  return data.likesCount;
}

export async function deleteFeedbackApi(feedbackId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/feedback/${feedbackId}`, {
    method: "DELETE",
    headers: {
      ...authHeaders,
    },
  });

  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete feedback (${res.status})`);
  }
}

export async function updateFeedbackStatusApi(
  feedbackId: string,
  status: FeedbackStatus
): Promise<FeedbackStatus> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`/api/feedback/${feedbackId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    throw new Error(`Failed to update status (${res.status})`);
  }

  return status;
}
