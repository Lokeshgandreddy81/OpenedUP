import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  MessageSquareQuote,
  Send,
  Sparkles,
  Bug,
  Zap,
  MessageCircle,
  CheckCircle2,
  ThumbsUp,
  MoreHorizontal,
  Copy,
  Trash2,
  Loader2,
  Inbox,
  ShieldCheck,
  Mail,
  CheckCheck,
  Link,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import type {
  FeedbackCategory,
  FeedbackItem,
  FeedbackSentiment,
  FeedbackStatus,
  FeedbackSubmissionRequest,
} from "@charan-interiors/contracts";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import {
  fetchFeedbackList,
  submitFeedbackApi,
  addFeedbackCommentApi,
  toggleFeedbackLikeApi,
  updateFeedbackStatusApi,
  deleteFeedbackApi,
} from "../services/feedbackApi";

interface FeedbackScreenProps {
  onBack: () => void;
}

const CATEGORIES: Array<{
  id: FeedbackCategory;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  description: string;
}> = [
  {
    id: "idea",
    label: "Idea / Feature",
    icon: Sparkles,
    description: "New capability or workflow suggestion",
  },
  {
    id: "bug",
    label: "Bug / Issue",
    icon: Bug,
    description: "Something is broken or not behaving as expected",
  },
  {
    id: "speed",
    label: "Speed / Latency",
    icon: Zap,
    description: "Model delays, sluggish UI, or streaming timeouts",
  },
  {
    id: "general",
    label: "General Feedback",
    icon: MessageCircle,
    description: "Thoughts on design, usability, or overall experience",
  },
];

const SENTIMENTS: Array<{
  id: FeedbackSentiment;
  emoji: string;
  label: string;
}> = [
  { id: "love", emoji: "🤩", label: "Loving it" },
  { id: "good", emoji: "👍", label: "Good" },
  { id: "neutral", emoji: "😐", label: "Neutral" },
  { id: "bad", emoji: "👎", label: "Needs work" },
];

const TOPIC_TAGS = [
  "Chat & Prompting",
  "Model Reasoning",
  "Benchmarks",
  "Chapters / PDFs",
  "Roadmaps",
  "Artifacts",
  "UI & Typography",
  "BYOK / API Keys",
];

export const FeedbackScreen: React.FC<FeedbackScreenProps> = ({ onBack }) => {
  const { user } = useChatAuth();

  // Navigation & tabs
  const [activeTab, setActiveTab] = useState<"compose" | "history">("compose");

  // Form State
  const [category, setCategory] = useState<FeedbackCategory>("idea");
  const [sentiment, setSentiment] = useState<FeedbackSentiment | null>("good");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [userEmail, setUserEmail] = useState(user?.email || "");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);

  // Submissions & Activity
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [targetEmail, setTargetEmail] = useState("saraversion4@gmail.com");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBanner, setSubmittedBanner] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Thread Replies State
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);

  // Active dropdown menu for Linear-style card
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const replyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Sync user email when auth loads
  useEffect(() => {
    if (user?.email && !userEmail) {
      setUserEmail(user.email);
    }
  }, [user?.email, userEmail]);

  // Load submissions
  useEffect(() => {
    let isMounted = true;
    fetchFeedbackList()
      .then((data) => {
        if (isMounted) {
          setFeedbacks(data.feedbacks);
          if (data.targetEmail) {
            setTargetEmail(data.targetEmail);
          }
        }
      })
      .catch((err) => console.warn("Failed to load feedback list:", err));
    return () => {
      isMounted = false;
    };
  }, []);

  // Close context menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-feedback-menu-container]")) {
        setActiveMenuId(null);
      }
    };
    if (activeMenuId) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [activeMenuId]);

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleStatus = async (id: string, currentStatus: FeedbackStatus) => {
    const nextStatus: FeedbackStatus = currentStatus === "resolved" ? "under_discussion" : "resolved";
    try {
      await updateFeedbackStatusApi(id, nextStatus);
      setFeedbacks((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: nextStatus } : f))
      );
      setActiveMenuId(null);
    } catch (err) {
      console.warn("Failed to toggle status:", err);
    }
  };

  const handleGetLink = (id: string) => {
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && navigator.clipboard) {
      const link = `${window.location.origin}${window.location.pathname}?tab=feedback&id=${id}`;
      navigator.clipboard.writeText(link).catch(() => {});
      setCopiedLinkId(id);
      setTimeout(() => setCopiedLinkId(null), 2000);
    }
    setActiveMenuId(null);
  };

  const handleFocusReply = (id: string) => {
    setActiveMenuId(null);
    setTimeout(() => {
      replyInputRefs.current[id]?.focus();
    }, 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMessage("Please enter a short summary / title.");
      return;
    }
    if (message.trim().length < 5) {
      setErrorMessage("Please share a bit more detail (at least 5 characters).");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const payload: FeedbackSubmissionRequest = {
        category,
        sentiment: sentiment ?? undefined,
        title: title.trim(),
        message: message.trim(),
        userEmail: userEmail.trim() || undefined,
        userName: user?.displayName || (userEmail ? userEmail.split("@")[0] : undefined),
        tags: selectedTags,
        metadata: includeDiagnostics
          ? {
              userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
              screenResolution:
                typeof window !== "undefined"
                  ? `${window.innerWidth}x${window.innerHeight}`
                  : "unknown",
              currentPath: typeof window !== "undefined" ? window.location.pathname : "/chat",
              appVersion: "2.4.0",
            }
          : undefined,
      };

      const result = await submitFeedbackApi(payload);

      setFeedbacks((prev) => [result.feedback, ...prev.filter((f) => f.id !== result.feedback.id)]);
      if (result.targetEmail) {
        setTargetEmail(result.targetEmail);
      }

      // Reset form
      setTitle("");
      setMessage("");
      setSelectedTags([]);
      setSubmittedBanner(
        `Your feedback has been sent directly to the founding team. We will review it personally and reply to ${
          userEmail.trim() || "you"
        }.`
      );
      setActiveTab("history");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to send feedback. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddReply = async (feedbackId: string) => {
    const text = replyTextMap[feedbackId]?.trim();
    if (!text) return;

    setSubmittingReplyId(feedbackId);
    try {
      const comment = await addFeedbackCommentApi(
        feedbackId,
        text,
        user?.displayName || (userEmail ? userEmail.split("@")[0] : "You"),
        userEmail
      );
      setFeedbacks((prev) =>
        prev.map((f) =>
          f.id === feedbackId ? { ...f, comments: [...(f.comments || []), comment] } : f
        )
      );
      setReplyTextMap((prev) => ({ ...prev, [feedbackId]: "" }));
    } catch (err) {
      console.warn("Failed to post reply:", err);
    } finally {
      setSubmittingReplyId(null);
    }
  };

  const handleToggleLike = async (feedbackId: string) => {
    try {
      const newCount = await toggleFeedbackLikeApi(feedbackId);
      setFeedbacks((prev) =>
        prev.map((f) => (f.id === feedbackId ? { ...f, likesCount: newCount } : f))
      );
    } catch (err) {
      console.warn("Failed to like feedback:", err);
    }
  };

  const handleDeleteFeedback = async (feedbackId: string) => {
    try {
      await deleteFeedbackApi(feedbackId);
      setFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
      setActiveMenuId(null);
    } catch (err) {
      console.warn("Failed to delete feedback:", err);
    }
  };

  const handleCopyIdentifier = (id: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
    setActiveMenuId(null);
  };

  const formatRelativeTime = (timestamp: number) => {
    const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSeconds < 60) return "Just now";
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-white text-neutral-900 select-text">
      {/* Top Header Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-100 px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-[12px] font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer"
        >
          <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
          Back to chat
        </button>

        {/* Founder Direct Line Indicator */}
        <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-500">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="hidden sm:inline">Founder Inbox Direct Line</span>
        </div>
      </header>

      {/* Main Canvas Container */}
      <section className="mx-auto w-full max-w-[840px] px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
        {/* Title Block */}
        <div className="mb-6 border-b border-neutral-100 pb-5">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            <MessageSquareQuote size={14} strokeWidth={1.8} aria-hidden="true" />
            Founder Channel
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h1 className="font-serif text-[28px] font-normal leading-tight tracking-[-0.025em] text-neutral-950 sm:text-[32px]">
              Feedback & Discussions
            </h1>
            <div className="mt-1 flex items-center gap-1.5 text-[12px] text-neutral-500 sm:mt-0">
              <Mail size={13} className="text-neutral-400" />
              <span>Delivers to:</span>
              <span className="font-medium text-neutral-800 bg-neutral-100 px-2 py-0.5 rounded text-[11.5px]">
                {targetEmail}
              </span>
            </div>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">
            Have a feature idea, found an unexpected edge case, or want to share thoughts? Your
            message is sent directly to the founding team. We read every submission.
          </p>

          {/* Sub-Tabs: Compose vs Discussions */}
          <div className="mt-6 flex items-center gap-1 border-b border-neutral-200/60">
            <button
              type="button"
              onClick={() => setActiveTab("compose")}
              className={`relative pb-2.5 px-3 text-[13px] font-medium transition-colors border-0 cursor-pointer ${
                activeTab === "compose"
                  ? "text-neutral-950 font-semibold"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              Give Feedback
              {activeTab === "compose" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-950" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`relative pb-2.5 px-3 text-[13px] font-medium transition-colors border-0 cursor-pointer ${
                activeTab === "history"
                  ? "text-neutral-950 font-semibold"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              Activity & Threads
              {feedbacks.length > 0 && (
                <span className="ml-1.5 rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-neutral-600">
                  {feedbacks.length}
                </span>
              )}
              {activeTab === "history" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-950" />
              )}
            </button>
          </div>
        </div>

        {/* Global Alerts / Toasts */}
        {submittedBanner && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-[13px] text-emerald-900 animate-in fade-in slide-in-from-top-1 duration-200">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-emerald-950">Sent to Founders</p>
              <p className="mt-0.5 text-emerald-800 leading-relaxed">{submittedBanner}</p>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedBanner(null)}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-950 border-0 bg-transparent cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-[12.5px] text-rose-800">
            {errorMessage}
          </div>
        )}

        {/* TAB 1: COMPOSE FEEDBACK */}
        {activeTab === "compose" && (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Category Cards */}
            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-2">
                What kind of feedback is this?
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`flex items-start gap-3 rounded-xl p-3 text-left transition border cursor-pointer ${
                        isSelected
                          ? "border-neutral-900 bg-neutral-50/80 shadow-sm ring-1 ring-neutral-900"
                          : "border-neutral-200/80 bg-white hover:border-neutral-300 hover:bg-neutral-50/50"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isSelected
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-100 text-neutral-600"
                        }`}
                      >
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-[13px] font-medium ${
                            isSelected ? "text-neutral-950 font-semibold" : "text-neutral-800"
                          }`}
                        >
                          {cat.label}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-neutral-500">
                          {cat.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sentiment Feeling Pills */}
            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-2">
                How does Sara currently feel to you?
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {SENTIMENTS.map((s) => {
                  const isSelected = sentiment === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSentiment(s.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition cursor-pointer border ${
                        isSelected
                          ? "border-neutral-900 bg-neutral-900 text-white shadow-sm"
                          : "border-neutral-200/80 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                      }`}
                    >
                      <span>{s.emoji}</span>
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title / Summary */}
            <div>
              <label
                htmlFor="feedback-title"
                className="block text-[12px] font-medium text-neutral-700 mb-1.5"
              >
                Subject / Summary <span className="text-neutral-400">*</span>
              </label>
              <input
                id="feedback-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Export artifact revisions as Linear tickets or Git diffs"
                className="w-full rounded-xl border border-neutral-200/90 bg-white px-3.5 py-2.5 text-[13px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                maxLength={200}
                required
              />
            </div>

            {/* Detailed Message */}
            <div>
              <label
                htmlFor="feedback-message"
                className="block text-[12px] font-medium text-neutral-700 mb-1.5"
              >
                Details & Context <span className="text-neutral-400">*</span>
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe what you were doing, what you expected, or your vision for this feature..."
                className="w-full rounded-xl border border-neutral-200/90 bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900 resize-y"
                maxLength={5000}
                required
              />
              <div className="mt-1 flex justify-end text-[11px] text-neutral-400">
                {message.length} / 5000
              </div>
            </div>

            {/* Topic Tags */}
            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-2">
                Related areas (optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TOPIC_TAGS.map((tag) => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleTag(tag)}
                      className={`rounded-lg px-2.5 py-1 text-[11.5px] transition cursor-pointer border ${
                        isSelected
                          ? "border-neutral-900 bg-neutral-100 font-medium text-neutral-950"
                          : "border-neutral-200/70 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contact Email & Diagnostics Row */}
            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-[12px] font-medium text-neutral-700 mb-1"
                >
                  Your Email (for founder replies)
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-neutral-200/90 bg-white px-3.5 py-2 text-[12.5px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
                <p className="mt-1 text-[11px] text-neutral-400">
                  We will only use this to follow up regarding your note.
                </p>
              </div>

              <div className="flex flex-col justify-center rounded-xl border border-neutral-200/60 bg-neutral-50/40 p-3">
                <label className="flex items-start gap-2.5 cursor-pointer text-left">
                  <input
                    type="checkbox"
                    checked={includeDiagnostics}
                    onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                    className="mt-0.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-400 cursor-pointer"
                  />
                  <div>
                    <span className="text-[12px] font-medium text-neutral-800">
                      Include diagnostic metadata
                    </span>
                    <p className="text-[11px] text-neutral-500">
                      Attaches browser, OS, and screen resolution to help troubleshoot bugs.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between border-t border-neutral-100 pt-5">
              <div className="flex items-center gap-2 text-[12px] text-neutral-400">
                <ShieldCheck size={14} className="text-neutral-500" />
                <span>Zero data retention · Direct founder review</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 text-[13px] font-medium text-white shadow-sm transition hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:opacity-60 cursor-pointer border-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>Send to Founders</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: ACTIVITY & THREADS (Styled after Linear discussion screenshot) */}
        {activeTab === "history" && (
          <div className="space-y-4">
            {feedbacks.length === 0 ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/30 px-6 py-12 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                  <Inbox size={20} strokeWidth={1.8} />
                </span>
                <h3 className="text-[14px] font-semibold text-neutral-800">No activity yet</h3>
                <p className="mt-1 max-w-sm text-[12px] text-neutral-500">
                  Submissions and founder discussion threads will appear here.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("compose")}
                  className="mt-4 rounded-lg bg-neutral-900 px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-neutral-800 border-0 cursor-pointer"
                >
                  Write first feedback
                </button>
              </div>
            ) : (
              feedbacks.map((item) => {
                const authorInitial =
                  (item.userName ? item.userName.charAt(0) : null) ||
                  (item.userEmail ? item.userEmail.charAt(0) : "U").toUpperCase();
                const displayName =
                  item.userName || (item.userEmail ? item.userEmail.split("@")[0] : "You");

                const sentimentEmoji =
                  item.sentiment === "love"
                    ? "🤩"
                    : item.sentiment === "good"
                    ? "👍"
                    : item.sentiment === "neutral"
                    ? "😐"
                    : item.sentiment === "bad"
                    ? "👎"
                    : null;

                const isMenuOpen = activeMenuId === item.id;

                return (
                  <div
                    key={item.id}
                    className="relative rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition hover:border-neutral-300"
                  >
                    {/* Header Row: User Avatar, Name, Timestamp, Actions Menu */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-[11.5px] font-bold text-white uppercase tracking-wider">
                          {authorInitial}
                        </span>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-[13px] font-semibold text-neutral-900">
                            {displayName}
                          </span>
                          <span className="text-[11.5px] text-neutral-400">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      {/* Right Top Status & Context Menu */}
                      <div className="flex items-center gap-2">
                        {/* Status Chip */}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize border ${
                            item.status === "resolved"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : item.status === "under_discussion"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-neutral-200 bg-neutral-100 text-neutral-700"
                          }`}
                        >
                          {item.status.replace("_", " ")}
                        </span>

                        {/* Three Dots Context Button (Linear style) */}
                        <div className="relative" data-feedback-menu-container>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuId((curr) => (curr === item.id ? null : item.id))
                            }
                            aria-label="Thread options"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 border-0 transition cursor-pointer"
                          >
                            <MoreHorizontal size={15} />
                          </button>

                          {/* Linear-style Popover Menu (Matching screenshot) */}
                          {isMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 top-full mt-1.5 z-30 w-48 overflow-hidden rounded-xl border border-neutral-200/90 bg-white p-1 text-[12px] text-neutral-700 shadow-xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleFocusReply(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <MessageSquare size={13.5} className="text-neutral-400" />
                                <span>Post an update...</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleToggleStatus(item.id, item.status)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                {item.status === "resolved" ? (
                                  <>
                                    <RotateCcw size={13.5} className="text-amber-500" />
                                    <span>Reopen discussion</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCheck size={13.5} className="text-emerald-500" />
                                    <span>Resolve comment</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleGetLink(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <Link size={13.5} className="text-neutral-400" />
                                <span>{copiedLinkId === item.id ? "Link copied!" : "Get link"}</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleCopyIdentifier(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <Copy size={13.5} className="text-neutral-400" />
                                <span>{copiedId === item.id ? "Copied!" : "Copy identifier"}</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  handleToggleLike(item.id);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <ThumbsUp size={13.5} className="text-neutral-400" />
                                <span>React with thumbs up</span>
                              </button>

                              <div className="my-1 border-t border-neutral-100" />

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleDeleteFeedback(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 border-0 cursor-pointer"
                              >
                                <Trash2 size={13.5} className="text-rose-500" />
                                <span>Delete note</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Feedback Content */}
                    <div className="mt-3 pl-9">
                      <h4 className="text-[14px] font-semibold text-neutral-900 leading-snug">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-[13px] leading-relaxed text-neutral-700 whitespace-pre-wrap">
                        {item.message}
                      </p>

                      {/* Tags & Reaction Row */}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {/* Category pill */}
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600 capitalize">
                          {item.category}
                        </span>

                        {item.tags?.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-neutral-50 border border-neutral-200/60 px-1.5 py-0.5 text-[11px] text-neutral-500"
                          >
                            {t}
                          </span>
                        ))}

                        {/* Sentiment Emoji */}
                        {sentimentEmoji && (
                          <span className="text-[13px]" title={item.sentiment}>
                            {sentimentEmoji}
                          </span>
                        )}

                        {/* Thumbs Up Reaction Pill (Styled as 👍 1 in Linear screenshot) */}
                        <button
                          type="button"
                          onClick={() => handleToggleLike(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium transition cursor-pointer border ${
                            item.likesCount > 0
                              ? "border-amber-200/80 bg-amber-50/70 text-amber-900"
                              : "border-neutral-200/70 bg-white text-neutral-600 hover:border-neutral-300"
                          }`}
                        >
                          <span>👍</span>
                          <span>{item.likesCount > 0 ? item.likesCount : "Like"}</span>
                        </button>
                      </div>

                      {/* Comments / Thread Replies Section */}
                      {item.comments && item.comments.length > 0 && (
                        <div className="mt-4 space-y-2.5 border-t border-neutral-100 pt-3">
                          {item.comments.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl bg-neutral-50/70 p-3 text-[12.5px] text-neutral-800"
                            >
                              <div className="flex items-center justify-between text-[11px] text-neutral-500 mb-1">
                                <span className="font-semibold text-neutral-900">{c.authorName}</span>
                                <span>{formatRelativeTime(c.createdAt)}</span>
                              </div>
                              <p className="leading-relaxed">{c.content}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Reply Input Bar (Matching 'Write a reply...' in Linear screenshot) */}
                      <div className="mt-3.5 flex items-center gap-2">
                        <input
                          ref={(el) => {
                            replyInputRefs.current[item.id] = el;
                          }}
                          type="text"
                          value={replyTextMap[item.id] || ""}
                          onChange={(e) =>
                            setReplyTextMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleAddReply(item.id);
                            }
                          }}
                          placeholder="Write a reply or follow-up..."
                          className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-1.5 text-[12px] text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddReply(item.id)}
                          disabled={
                            submittingReplyId === item.id || !replyTextMap[item.id]?.trim()
                          }
                          className="inline-flex h-8 items-center justify-center rounded-lg bg-neutral-900 px-3 text-[12px] font-medium text-white transition hover:bg-black disabled:opacity-40 cursor-pointer border-0"
                        >
                          {submittingReplyId === item.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            "Reply"
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>
    </main>
  );
};
