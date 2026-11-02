import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  MoreHorizontal,
  Smile,
  SmilePlus,
  MessageSquare,
  Image as ImageIcon,
  Gift,
  Clock,
  CalendarPlus,
  CheckCheck,
  Link2,
  CircleUser,
  SquarePen,
  Trash2,
  ChevronRight,
  Send,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { FeedbackItem, FeedbackStatus } from "@charan-interiors/contracts";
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

export const FeedbackScreen: React.FC<FeedbackScreenProps> = ({ onBack }) => {
  const { user } = useChatAuth();

  // Active user identity
  const userDisplayName =
    user?.displayName || (user?.email ? user.email.split("@")[0] : "You");
  const userInitial = userDisplayName ? userDisplayName.charAt(0).toUpperCase() : "U";

  // Data & submissions
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [targetEmail, setTargetEmail] = useState("saraversion4@gmail.com");

  // New feedback composer state
  const [composerText, setComposerText] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Thread replies & inputs
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [submittingReplyId, setSubmittingReplyId] = useState<string | null>(null);
  const replyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Linear-style Popover Menu state
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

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

  // Submit new feedback note
  const handlePostFeedback = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = composerText.trim();
    if (text.length < 3) {
      setComposerError("Please enter your feedback or note.");
      return;
    }

    setComposerError(null);
    setIsPosting(true);

    try {
      const firstLine = text.split("\n")[0]?.trim() || "Feedback note";
      const title = firstLine.length > 80 ? firstLine.slice(0, 80) + "..." : firstLine;

      const result = await submitFeedbackApi({
        title,
        message: text,
        category: "general",
        userName: userDisplayName,
        userEmail: user?.email || undefined,
      });

      setFeedbacks((prev) => [result.feedback, ...prev.filter((f) => f.id !== result.feedback.id)]);
      if (result.targetEmail) {
        setTargetEmail(result.targetEmail);
      }
      setComposerText("");
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : "Failed to post feedback. Please try again."
      );
    } finally {
      setIsPosting(false);
    }
  };

  // Submit reply to a thread
  const handleAddReply = async (feedbackId: string) => {
    const text = replyTextMap[feedbackId]?.trim();
    if (!text) return;

    setSubmittingReplyId(feedbackId);
    try {
      const comment = await addFeedbackCommentApi(
        feedbackId,
        text,
        userDisplayName,
        user?.email || undefined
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

  // Toggle thumbs up reaction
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

  // Toggle resolve status
  const handleToggleStatus = async (id: string, currentStatus: FeedbackStatus) => {
    const nextStatus: FeedbackStatus =
      currentStatus === "resolved" ? "under_discussion" : "resolved";
    try {
      await updateFeedbackStatusApi(id, nextStatus);
      setFeedbacks((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: nextStatus } : f))
      );
      setActiveMenuId(null);
    } catch (err) {
      console.warn("Failed to update status:", err);
    }
  };

  // Copy identifier
  const handleCopyIdentifier = (id: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
    setActiveMenuId(null);
  };

  // Get link
  const handleGetLink = (id: string) => {
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && navigator.clipboard) {
      const link = `${window.location.origin}${window.location.pathname}?feedback=${id}`;
      navigator.clipboard.writeText(link).catch(() => {});
      setCopiedLinkId(id);
      setTimeout(() => setCopiedLinkId(null), 2000);
    }
    setActiveMenuId(null);
  };

  // Focus reply input
  const handleFocusReply = (id: string) => {
    setActiveMenuId(null);
    setTimeout(() => {
      replyInputRefs.current[id]?.focus();
    }, 50);
  };

  // Delete feedback
  const handleDeleteFeedback = async (feedbackId: string) => {
    try {
      await deleteFeedbackApi(feedbackId);
      setFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
      setActiveMenuId(null);
    } catch (err) {
      console.warn("Failed to delete feedback:", err);
    }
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
    <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-[#f6f7f9] text-neutral-900 select-text">
      {/* Top Navigation Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-neutral-200/60 bg-white/80 px-4 sm:px-6 backdrop-blur-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 cursor-pointer"
        >
          <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
          Back to chat
        </button>

        <div className="flex items-center gap-1.5 text-[11.5px] text-neutral-500">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span className="font-mono text-neutral-600">{targetEmail}</span>
        </div>
      </header>

      {/* Main Stream Container */}
      <div className="mx-auto w-full max-w-[580px] px-4 py-8 sm:py-10">
        {/* Top Minimalist Composer Card */}
        <form
          onSubmit={handlePostFeedback}
          className="mb-6 rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3d332a] text-[11px] font-semibold text-white">
              {userInitial}
            </span>
            <span className="text-[13px] font-medium text-neutral-900">{userDisplayName}</span>
          </div>

          <textarea
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void handlePostFeedback();
              }
            }}
            placeholder="Write a thought, bug, or idea..."
            rows={2}
            className="mt-2.5 w-full resize-none border-0 p-0 text-[13px] leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-0"
          />

          {composerError && (
            <p className="mt-1 text-[11.5px] text-rose-600">{composerError}</p>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5">
            <div className="flex items-center gap-2 text-neutral-400">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                <ImageIcon size={14} />
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                <Smile size={14} />
              </span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                <Gift size={14} />
              </span>
            </div>

            <button
              type="submit"
              disabled={isPosting || !composerText.trim()}
              className="inline-flex h-7 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 text-[12px] font-medium text-white transition hover:bg-black disabled:opacity-40 border-0 cursor-pointer"
            >
              {isPosting ? <Loader2 size={12} className="animate-spin" /> : "Post"}
            </button>
          </div>
        </form>

        {/* Feed of Linear-Style Thread Cards */}
        <div className="space-y-4">
          {feedbacks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300/80 bg-white/60 p-8 text-center">
              <p className="text-[13px] font-medium text-neutral-600">No feedback threads yet</p>
              <p className="mt-1 text-[12px] text-neutral-400">
                Post above to start a discussion or send a note to the founders.
              </p>
            </div>
          ) : (
            feedbacks.map((item) => {
              const authorName =
                item.userName || (item.userEmail ? item.userEmail.split("@")[0] : "user");
              const authorInitial = authorName.charAt(0).toUpperCase() || "U";
              const isMenuOpen = activeMenuId === item.id;
              const hasReplies = item.comments && item.comments.length > 0;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
                >
                  {/* Top Header & Content Area */}
                  <div className="p-4 sm:p-5">
                    {/* Header Row (Matching Screenshot 1) */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3d332a] text-[11px] font-medium text-white">
                          {authorInitial}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-neutral-900">
                            {authorName}
                          </span>
                          <span className="text-[12px] text-neutral-400">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      {/* Top Right Action Icons (Matching Screenshot 1) */}
                      <div className="flex items-center gap-1 text-neutral-400">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(item.id)}
                          title="React"
                          aria-label="React"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition border-0 cursor-pointer"
                        >
                          <SmilePlus size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleFocusReply(item.id)}
                          title="Reply"
                          aria-label="Reply"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition border-0 cursor-pointer"
                        >
                          <MessageSquare size={14} />
                        </button>

                        {/* Three dots button with Popover Context Menu */}
                        <div className="relative" data-feedback-menu-container>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuId((curr) => (curr === item.id ? null : item.id))
                            }
                            aria-label="Thread options"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100/90 text-neutral-600 hover:bg-neutral-200/80 transition border-0 cursor-pointer"
                          >
                            <MoreHorizontal size={15} />
                          </button>

                          {/* Linear-Style Context Menu (Matching Screenshot 2 exactly) */}
                          {isMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 top-full mt-1.5 z-40 w-52 overflow-hidden rounded-2xl border border-black/[0.08] bg-white p-1.5 text-[13px] text-neutral-800 shadow-[0_12px_32px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.06)] animate-in fade-in zoom-in-95 duration-100"
                            >
                              {/* 1. Update on > */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleFocusReply(item.id)}
                                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Clock size={15} className="text-neutral-500" />
                                  <span>Update on</span>
                                </div>
                                <ChevronRight size={13} className="text-neutral-400" />
                              </button>

                              {/* 2. Post an update... */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleFocusReply(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <CalendarPlus size={15} className="text-neutral-500" />
                                <span>Post an update...</span>
                              </button>

                              {/* 3. Resolve comment */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleToggleStatus(item.id, item.status)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                {item.status === "resolved" ? (
                                  <>
                                    <RotateCcw size={15} className="text-amber-500" />
                                    <span>Reopen discussion</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCheck size={15} className="text-neutral-500" />
                                    <span>Resolve comment</span>
                                  </>
                                )}
                              </button>

                              {/* 4. Get link */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleGetLink(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <Link2 size={15} className="text-neutral-500" />
                                <span>{copiedLinkId === item.id ? "Link copied!" : "Get link"}</span>
                              </button>

                              {/* 5. Copy identifier */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleCopyIdentifier(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <CircleUser size={15} className="text-neutral-500" />
                                <span>{copiedId === item.id ? "Copied!" : "Copy identifier"}</span>
                              </button>

                              <div className="my-1 border-t border-neutral-100" />

                              {/* 6. Edit reply */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  setEditingId(item.id);
                                  setEditText(item.message);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-neutral-950 border-0 cursor-pointer"
                              >
                                <SquarePen size={15} className="text-neutral-500" />
                                <span>Edit reply</span>
                              </button>

                              {/* 7. Delete */}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleDeleteFeedback(item.id)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-neutral-700 transition hover:bg-neutral-100/80 hover:text-rose-600 border-0 cursor-pointer"
                              >
                                <Trash2 size={15} className="text-neutral-500" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Content (indented under name) */}
                    <div className="mt-2.5 pl-8.5">
                      {editingId === item.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={3}
                            className="w-full rounded-xl border border-neutral-200 p-2.5 text-[13px] text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setFeedbacks((prev) =>
                                  prev.map((f) =>
                                    f.id === item.id ? { ...f, message: editText } : f
                                  )
                                );
                                setEditingId(null);
                              }}
                              className="rounded-lg bg-neutral-900 px-3 py-1 text-[12px] font-medium text-white border-0 cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg px-2.5 py-1 text-[12px] text-neutral-500 hover:text-neutral-800 border-0 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[13px] leading-relaxed text-neutral-900 whitespace-pre-wrap">
                          {item.message}
                        </p>
                      )}

                      {/* Reactions Row (Matching Screenshot 1) */}
                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(item.id)}
                          aria-label="Add reaction"
                          className="flex h-6 w-6 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition border-0 cursor-pointer"
                        >
                          <SmilePlus size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleLike(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-black/[0.04] bg-neutral-100/90 px-2 py-0.5 text-[12px] font-medium text-neutral-800 transition hover:bg-neutral-200/70 cursor-pointer"
                        >
                          <span>👍</span>
                          <span>{item.likesCount > 0 ? item.likesCount : 1}</span>
                        </button>

                        {item.status === "resolved" && (
                          <span className="ml-2 text-[11px] font-medium text-emerald-600">
                            Resolved
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Comments / Discussion Thread Replies */}
                  {hasReplies && (
                    <div className="border-t border-neutral-100 bg-neutral-50/20 px-4 py-3 pl-12.5 space-y-2.5">
                      {item.comments.map((comment) => (
                        <div key={comment.id} className="text-[12.5px]">
                          <div className="flex items-center gap-2 text-neutral-500 mb-0.5">
                            <span className="font-medium text-neutral-900">{comment.authorName}</span>
                            <span className="text-[11px] text-neutral-400">
                              {formatRelativeTime(comment.createdAt)}
                            </span>
                          </div>
                          <p className="text-neutral-800 leading-relaxed">{comment.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Reply Bar (Matching Screenshot 1 bottom area) */}
                  <div className="border-t border-neutral-100 p-3 sm:px-4 sm:py-3">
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
                      placeholder="Write a reply..."
                      className="w-full border-0 bg-transparent p-0 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-0"
                    />

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-neutral-400">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                          <ImageIcon size={14} />
                        </span>
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                          <Smile size={14} />
                        </span>
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-neutral-700 cursor-pointer">
                          <Gift size={14} />
                        </span>
                      </div>

                      {replyTextMap[item.id]?.trim() && (
                        <button
                          type="button"
                          onClick={() => void handleAddReply(item.id)}
                          disabled={submittingReplyId === item.id}
                          className="inline-flex h-6 items-center justify-center rounded-md bg-neutral-900 px-2.5 text-[11.5px] font-medium text-white hover:bg-black border-0 cursor-pointer"
                        >
                          {submittingReplyId === item.id ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Send size={11} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
};
