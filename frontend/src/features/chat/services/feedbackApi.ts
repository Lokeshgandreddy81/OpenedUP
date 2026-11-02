import type {
  FeedbackComment,
  FeedbackItem,
  FeedbackStatus,
  FeedbackSubmissionRequest,
} from "@charan-interiors/contracts";
import { getSupabaseAccessToken } from "../../../app/integrations/supabaseAuth";

const LOCAL_FEEDBACK_KEY = "sara_local_feedback_history_v1";

async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const token = await getSupabaseAccessToken().catch(() => null);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

function getLocalFeedback(): FeedbackItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalFeedback(items: FeedbackItem[]): void {
  try {
    localStorage.setItem(LOCAL_FEEDBACK_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchFeedbackList(): Promise<{
  feedbacks: FeedbackItem[];
  targetEmail: string;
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
      };
      if (Array.isArray(data.feedbacks) && data.feedbacks.length > 0) {
        saveLocalFeedback(data.feedbacks);
        return {
          feedbacks: data.feedbacks,
          targetEmail: data.targetEmailConfigured || "saraversion4@gmail.com",
        };
      }
    }
  } catch (err) {
    console.warn("Feedback network fetch failed, using local cache", err);
  }

  return {
    feedbacks: getLocalFeedback(),
    targetEmail: "saraversion4@gmail.com",
  };
}

export async function submitFeedbackApi(
  payload: FeedbackSubmissionRequest
): Promise<{ feedback: FeedbackItem; targetEmail: string }> {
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
      (errorBody && typeof errorBody === "object" && "error" in errorBody && typeof errorBody.error === "string"
        ? errorBody.error
        : null) || `Failed to submit feedback (${res.status})`;
    throw new Error(message);
  }

  const data = (await res.json()) as {
    feedback: FeedbackItem;
    targetEmailConfigured?: string;
  };

  const updated = [data.feedback, ...getLocalFeedback().filter((f) => f.id !== data.feedback.id)];
  saveLocalFeedback(updated);

  return {
    feedback: data.feedback,
    targetEmail: data.targetEmailConfigured || "saraversion4@gmail.com",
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

  // Update local storage
  const current = getLocalFeedback();
  const target = current.find((f) => f.id === feedbackId);
  if (target) {
    target.comments = [...(target.comments || []), data.comment];
    target.updatedAt = Date.now();
    saveLocalFeedback(current);
  }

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

  const current = getLocalFeedback();
  const target = current.find((f) => f.id === feedbackId);
  if (target) {
    target.likesCount = data.likesCount;
    saveLocalFeedback(current);
  }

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

  const filtered = getLocalFeedback().filter((f) => f.id !== feedbackId);
  saveLocalFeedback(filtered);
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

  const current = getLocalFeedback();
  const target = current.find((f) => f.id === feedbackId);
  if (target) {
    target.status = status;
    target.updatedAt = Date.now();
    saveLocalFeedback(current);
  }

  return status;
}
