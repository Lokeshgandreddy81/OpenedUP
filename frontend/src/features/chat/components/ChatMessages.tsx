import React, { useState } from "react";
import type { ComparisonTablePayload } from "@charan-interiors/contracts";
import {
  ArrowDown,
  BookmarkPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Check,
  Copy,
  FileText,
  GitBranch,
  ImageIcon,
  KeyRound,
  Loader2,
  Pencil,
  RotateCcw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Undo2,
  ZoomIn,
} from "lucide-react";
import type { ChatMessage } from "./chatTypes";
import { getMessageVersionMeta } from "../state/responseVersions";
import { isComparisonWorkspaceStage, type LiveChatProgress } from "./thinkingProgress";
import { AgentSwarmPanel } from "./AgentSwarmPanel";
import { AssistantResponse } from "./AssistantResponse";
import { SessionRetryCard } from "./SessionRetryCard";
import { deriveTurnPhase, viewTurnPhase, type TurnRetryState } from "../state/turnPhase";
import {
  applyManualScrollFollow,
  preserveScrollAnchor,
  rearmFollowForNewUserTurn,
  type FollowLatestState,
  type ScrollAnchor,
} from "./chatScrollBehavior";
import { ImageLightboxModal } from "./ImageLightboxModal";
import { ThinkingProgressIndicator } from "./ThinkingProgressIndicator";
import { ComparisonWorkspaceSkeleton } from "../comparison-workspace/ComparisonWorkspace";

const MessageTimestamp: React.FC<{ timestamp?: string }> = ({ timestamp }) => {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  const isValidDate = !Number.isNaN(date.getTime());
  return (
    <time
      dateTime={isValidDate ? timestamp : undefined}
      title={isValidDate ? date.toLocaleString() : undefined}
      className="ml-1 text-[11px] leading-none text-neutral-400 tabular-nums font-mono"
    >
      {isValidDate
        ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        : timestamp}
    </time>
  );
};

type MessageUploadProgress = {
  messageId: string;
  total: number;
  completed: number;
};

const MIN_SCROLL_ANCHOR_VISIBLE_PX = 16;
const MESSAGE_COLLAPSE_HEIGHT_PX = 320;

const CheckpointDivider: React.FC<{
  checkpoint?: { summary: string; coveredThroughSequence: number; createdAt: number } | null;
}> = ({ checkpoint }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      data-testid="conversation-checkpoint-divider"
      role="separator"
      className="my-2 rounded-xl border border-neutral-200/80 bg-neutral-50/70 px-3.5 py-2 text-xs text-neutral-600"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-neutral-200/70 px-2 py-0.5 text-[10px] font-medium text-neutral-700">
            Context compacted
          </span>
          {checkpoint && (
            <span className="text-[11px] text-neutral-500 tabular-nums">
              Through message #{checkpoint.coveredThroughSequence}
            </span>
          )}
        </div>
        {checkpoint?.summary && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="text-[11px] font-medium text-neutral-600 hover:text-neutral-900 border-0 bg-transparent p-0"
          >
            {expanded ? "Hide summary" : "View summary"}
          </button>
        )}
      </div>
      {expanded && checkpoint?.summary && (
        <p className="mt-2 border-t border-neutral-200/70 pt-2 text-[11px] leading-relaxed text-neutral-600 whitespace-pre-wrap">
          {checkpoint.summary}
        </p>
      )}
    </div>
  );
};

const hasStructuredMarkdown = (content: string) => /```/.test(content);

function getMessageHighlightClass(
  activeRoundedClass: "rounded-2xl" | "rounded-xl",
  isActiveHighlight: boolean,
  isFindMatch: boolean
): string {
  if (isActiveHighlight) {
    return `${activeRoundedClass} ring-2 ring-neutral-400/80 ring-offset-4 ring-offset-white`;
  }
  if (isFindMatch) {
    return "rounded-xl ring-1 ring-neutral-200 ring-offset-2 ring-offset-white";
  }
  return "";
}

const CollapsibleMessageContent: React.FC<{
  children: React.ReactNode;
  enabled: boolean;
  forceExpanded?: boolean;
}> = ({ children, enabled, forceExpanded = false }) => {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const contentId = React.useId();
  const [isLong, setIsLong] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const isCollapsed = !forceExpanded && enabled && isLong && !isExpanded;

  React.useEffect(() => {
    const content = contentRef.current;
    if (!content || !enabled) {
      setIsLong(false);
      setIsExpanded(false);
      return;
    }

    const measure = () => {
      const nextIsLong = content.scrollHeight > MESSAGE_COLLAPSE_HEIGHT_PX;
      setIsLong(nextIsLong);
      if (!nextIsLong) setIsExpanded(false);
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [enabled]);

  return (
    <div className="min-w-0 w-full">
      <div
        id={contentId}
        ref={contentRef}
        onFocusCapture={() => {
          if (isCollapsed) setIsExpanded(true);
        }}
        className="min-w-0 w-full transition-[max-height] duration-200 ease-out"
        style={
          isCollapsed
            ? {
                maxHeight: MESSAGE_COLLAPSE_HEIGHT_PX,
                overflow: "hidden",
                maskImage: "linear-gradient(to bottom, #000 calc(100% - 32px), transparent)",
                WebkitMaskImage: "linear-gradient(to bottom, #000 calc(100% - 32px), transparent)",
              }
            : undefined
        }
      >
        {children}
      </div>
      {isLong && enabled && (
        <button
          type="button"
          aria-label={isExpanded ? "Collapse message" : "Expand message"}
          aria-expanded={isExpanded}
          aria-controls={contentId}
          data-testid="message-collapse-toggle"
          onClick={() => setIsExpanded((current) => !current)}
          className="mt-1 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          {isExpanded ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
          <span>{isExpanded ? "Show less" : "Show more"}</span>
        </button>
      )}
    </div>
  );
};

function captureVisibleScrollAnchor(
  scrollContainer: HTMLElement,
  contentColumn: HTMLElement
): ScrollAnchor | null {
  const viewport = scrollContainer.getBoundingClientRect();
  const candidates = [
    ...contentColumn.querySelectorAll<HTMLElement>(".assistant-response-content > *"),
  ];

  const createAnchor = (element: HTMLElement): ScrollAnchor => {
    const normalizedText = element.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const responseRoot = element.closest<HTMLElement>(".assistant-response-content");
    const messageRoot = element.closest<HTMLElement>("[data-message-id]");
    const messageId = messageRoot?.getAttribute("data-message-id");
    const anchorCandidates = responseRoot
      ? ([...responseRoot.children] as HTMLElement[])
      : candidates;
    const sameContentBlocks = anchorCandidates.filter(
      (candidate) =>
        candidate.tagName === element.tagName &&
        (candidate.textContent?.replace(/\s+/g, " ").trim() ?? "") === normalizedText
    );
    const occurrence = sameContentBlocks.indexOf(element);
    const blockIndex = anchorCandidates.indexOf(element);

    return {
      element,
      viewportOffset: element.getBoundingClientRect().top - viewport.top,
      resolveElement: () => {
        const currentMessage = messageId
          ? [...contentColumn.querySelectorAll<HTMLElement>("[data-message-id]")].find(
              (candidate) => candidate.getAttribute("data-message-id") === messageId
            )
          : messageRoot?.isConnected
            ? messageRoot
            : null;
        const currentResponse = responseRoot?.isConnected
          ? responseRoot
          : currentMessage?.querySelector<HTMLElement>(".assistant-response-content");
        const currentCandidates = currentResponse
          ? ([...currentResponse.children] as HTMLElement[])
          : [];
        const currentBlocks = currentCandidates.filter(
          (candidate) =>
            candidate.tagName === element.tagName &&
            (candidate.textContent?.replace(/\s+/g, " ").trim() ?? "") === normalizedText
        );
        if (occurrence >= 0 && currentBlocks[occurrence]) return currentBlocks[occurrence];
        if (blockIndex >= 0 && currentCandidates[blockIndex]) return currentCandidates[blockIndex];
        return currentMessage ?? null;
      },
    };
  };

  for (const element of candidates) {
    const bounds = element.getBoundingClientRect();
    const visibleHeight =
      Math.min(bounds.bottom, viewport.bottom) - Math.max(bounds.top, viewport.top);
    if (visibleHeight >= MIN_SCROLL_ANCHOR_VISIBLE_PX) {
      return createAnchor(element);
    }
  }

  for (const element of contentColumn.querySelectorAll<HTMLElement>("[data-message-id]")) {
    const bounds = element.getBoundingClientRect();
    const visibleHeight =
      Math.min(bounds.bottom, viewport.bottom) - Math.max(bounds.top, viewport.top);
    if (visibleHeight >= MIN_SCROLL_ANCHOR_VISIBLE_PX) {
      return createAnchor(element);
    }
  }

  return null;
}

interface ChatMessagesProps {
  messages: ChatMessage[];
  checkpoint?: { summary: string; coveredThroughSequence: number; createdAt: number } | null;
  isThinking: boolean;
  isResponding: boolean;
  thinkingElapsedSeconds: number;
  thinkingProgress?: LiveChatProgress | null;
  navigationHighlightId?: string | null;
  findMatchedMessageIds?: ReadonlySet<string>;
  activeFindMessageId?: string | null;
  visualRepairStatus?: string | null;
  thinkingLabel?: string;
  imageUploadProgress?: MessageUploadProgress | null;
  onSelectActionChip?: (chipText: string, messageId: string) => void;
  onSaveRecommendationAsTask?: (
    recommendation: NonNullable<ComparisonTablePayload["recommendation"]>
  ) => void;
  onContinueFromSelection?: (text: string, messageId: string) => void;
  onEditMessage?: (messageId: string, currentContent: string) => void;
  onRevertMessage?: (messageId: string) => void;
  onRetryMessage?: (messageId: string, payload: NonNullable<ChatMessage["retryPayload"]>) => void;
  onRegenerateMessage?: (messageId: string) => void;
  onSelectResponseVersion?: (messageId: string, versionIndex: number) => void;
  onMessageFeedback?: (messageId: string, rating: "up" | "down" | null) => void;
  retryState?: TurnRetryState | null;
  onStopRetry?: () => void;
  onForkFromMessage?: (messageId: string) => void;
  forkingMessageId?: string | null;
  onLoadAttachmentPreview?: (
    messageId: string,
    attachmentIndex: number,
    storagePath: string,
    mimeType: string
  ) => Promise<string | undefined>;
  onSaveArtifact?: (message: ChatMessage) => Promise<void>;
  onInspectAgent?: (swarmId: string, agentId: string) => void;
  inspectorAgentId?: string | null;
  inspectorSwarmId?: string | null;
  onCloseInspector?: () => void;
  onCancelAgent?: (swarmId: string, agentId: string) => Promise<boolean>;
  onResizeAgentPreview?: (event: React.PointerEvent<HTMLDivElement>) => void;
  showInlineAgentPreview?: boolean;
  renderMessageSupplement?: (message: ChatMessage) => React.ReactNode;
  interactiveUiStateUserId?: string;
  interactiveUiStateConversationId?: string;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  checkpoint = null,
  isThinking,
  isResponding,
  thinkingElapsedSeconds,
  thinkingProgress = null,
  navigationHighlightId = null,
  findMatchedMessageIds,
  activeFindMessageId = null,
  visualRepairStatus = null,
  thinkingLabel = "Thinking",
  imageUploadProgress,
  onSelectActionChip,
  onSaveRecommendationAsTask,
  onContinueFromSelection,
  onEditMessage,
  onRevertMessage,
  onRetryMessage,
  onRegenerateMessage,
  onSelectResponseVersion,
  onMessageFeedback,
  retryState = null,
  onStopRetry,
  onForkFromMessage,
  forkingMessageId = null,
  onLoadAttachmentPreview,
  onSaveArtifact,
  onInspectAgent,
  inspectorAgentId,
  inspectorSwarmId,
  onCloseInspector,
  onCancelAgent,
  onResizeAgentPreview,
  showInlineAgentPreview = true,
  renderMessageSupplement,
  interactiveUiStateUserId,
  interactiveUiStateConversationId,
}) => {
  const checkpointBoundaryMessageId = checkpoint
    ? messages.find((message) => (message.sequence ?? -1) > checkpoint.coveredThroughSequence)?.id
    : undefined;
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
  const [selectionCopied, setSelectionCopied] = useState(false);
  const [selectionCopyFailed, setSelectionCopyFailed] = useState(false);
  const [selectedResponse, setSelectedResponse] = useState<{
    text: string;
    messageId: string;
    left: number;
    top: number;
  } | null>(null);
  const copyFeedbackTimerRef = React.useRef<number | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>("");
  const editTextareaRef = React.useRef<HTMLTextAreaElement>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const contentColumnRef = React.useRef<HTMLDivElement>(null);
  const manualScrollAnchorRef = React.useRef<ScrollAnchor | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [savingArtifactId, setSavingArtifactId] = useState<string | null>(null);
  const [savedArtifactIds, setSavedArtifactIds] = useState<Set<string>>(() => new Set());
  const [artifactSaveErrorId, setArtifactSaveErrorId] = useState<string | null>(null);
  const [activeLightboxImage, setActiveLightboxImage] = useState<{
    src: string;
    alt: string;
    fileName?: string;
    fileSize?: string;
  } | null>(null);

  const lastAssistantMessageId = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.id;
  const latestUserMessageId = [...messages]
    .reverse()
    .find((message) => message.role === "user")?.id;
  const latestMessage = messages[messages.length - 1];
  const isGeneratingLatest = isThinking || Boolean(latestMessage?.isStreaming);
  const followLatestRef = React.useRef<FollowLatestState>({
    shouldFollow: true,
    observedUserMessageId: latestUserMessageId,
  });

  React.useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;
    const nextFollow = rearmFollowForNewUserTurn(
      followLatestRef.current,
      latestUserMessageId
    );
    if (nextFollow !== followLatestRef.current) {
      followLatestRef.current = nextFollow;
      manualScrollAnchorRef.current = null;
    }
    if (followLatestRef.current.shouldFollow) {
      if (isThinking || latestMessage?.isStreaming) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      } else {
        scrollContainer.scrollTo({
          top: scrollContainer.scrollHeight,
          behavior: "smooth",
        });
      }
      setShowJumpToLatest(false);
    }
  }, [
    messages.length,
    latestUserMessageId,
    latestMessage?.id,
    latestMessage?.content,
    latestMessage?.isStreaming,
    isThinking,
  ]);

  React.useEffect(() => {
    const contentColumn = contentColumnRef.current;
    const scrollContainer = scrollContainerRef.current;
    if (!contentColumn || !scrollContainer || typeof ResizeObserver === "undefined") return;

    const resizeObserver = new ResizeObserver(() => {
      if (followLatestRef.current.shouldFollow) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
        setShowJumpToLatest(false);
        return;
      }

      const anchor = manualScrollAnchorRef.current;
      if (!anchor) return;
      const adjustment = preserveScrollAnchor(scrollContainer, anchor);
      if (adjustment !== 0) {
        manualScrollAnchorRef.current = anchor;
      }
    });
    resizeObserver.observe(contentColumn);
    return () => resizeObserver.disconnect();
  }, []);

  const handleMessagesScroll = () => {
    const scrollContainer = scrollContainerRef.current;
    const contentColumn = contentColumnRef.current;
    if (!scrollContainer || !contentColumn) return;
    followLatestRef.current = applyManualScrollFollow(
      followLatestRef.current,
      scrollContainer
    );
    const isFollowing = followLatestRef.current.shouldFollow;
    manualScrollAnchorRef.current = isFollowing
      ? null
      : captureVisibleScrollAnchor(scrollContainer, contentColumn);
    setShowJumpToLatest(!isFollowing);
    updateSelectedResponse();
  };

  const jumpToLatest = () => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;
    followLatestRef.current = { ...followLatestRef.current, shouldFollow: true };
    manualScrollAnchorRef.current = null;
    scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: "smooth" });
    setShowJumpToLatest(false);
  };

  React.useEffect(
    () => () => {
      if (copyFeedbackTimerRef.current !== null) {
        window.clearTimeout(copyFeedbackTimerRef.current);
      }
    },
    []
  );

  const updateSelectedResponse = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      setSelectedResponse(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const element = node instanceof Element ? node : node.parentElement;
    const response = element?.closest(".assistant-response-content");
    const message = response?.closest<HTMLElement>("[data-message-id]");
    const rect = range.getBoundingClientRect();
    if (!response || !message?.dataset.messageId || rect.width === 0 || rect.height === 0) {
      setSelectedResponse(null);
      return;
    }
    const toolbarWidth = 240;
    setSelectedResponse({
      text: selection.toString().trim(),
      messageId: message.dataset.messageId,
      left: Math.min(
        Math.max(rect.left + rect.width / 2 - toolbarWidth / 2, 12),
        Math.max(12, window.innerWidth - toolbarWidth - 12)
      ),
      top: Math.max(rect.top - 50, 8),
    });
  };

  const clearSelectedResponse = () => {
    window.getSelection()?.removeAllRanges();
    setSelectedResponse(null);
    setSelectionCopied(false);
    setSelectionCopyFailed(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await writeTextToClipboard(text);
      setCopiedId(id);
      setCopyFailedId(null);
    } catch {
      setCopiedId(null);
      setCopyFailedId(id);
    }
    if (copyFeedbackTimerRef.current !== null) {
      window.clearTimeout(copyFeedbackTimerRef.current);
    }
    copyFeedbackTimerRef.current = window.setTimeout(() => {
      setCopiedId(null);
      setCopyFailedId(null);
      setSelectionCopied(false);
      setSelectionCopyFailed(false);
      copyFeedbackTimerRef.current = null;
    }, 2000);
  };

  const handleCopySelection = async () => {
    if (!selectedResponse) return;
    try {
      await writeTextToClipboard(selectedResponse.text);
      setSelectionCopied(true);
      setSelectionCopyFailed(false);
    } catch {
      setSelectionCopied(false);
      setSelectionCopyFailed(true);
    }
    if (copyFeedbackTimerRef.current !== null) {
      window.clearTimeout(copyFeedbackTimerRef.current);
    }
    copyFeedbackTimerRef.current = window.setTimeout(() => {
      setSelectionCopied(false);
      setSelectionCopyFailed(false);
      copyFeedbackTimerRef.current = null;
    }, 2000);
  };

  const handleContinueFromSelection = () => {
    if (!selectedResponse) return;
    onContinueFromSelection?.(selectedResponse.text, selectedResponse.messageId);
    clearSelectedResponse();
  };

  return (
    <div className="relative z-10 flex-1 min-h-0">
      <div
        ref={scrollContainerRef}
        data-testid="chat-message-scroll-container"
        onScroll={handleMessagesScroll}
        onMouseUp={updateSelectedResponse}
        onKeyUp={updateSelectedResponse}
        role="log"
        aria-live="off"
        aria-label="Chat messages"
        className="absolute inset-0 overflow-y-auto pt-10 pb-8 md:pt-14 select-text flex flex-col justify-start no-native-scrollbar no-scrollbar"
      >
        <div
          ref={contentColumnRef}
          data-testid="chat-message-content"
          className="chat-content-column flex flex-1 flex-col gap-6 pb-10"
        >
          {messages.map((message) => {
            if (message.role === "user") {
              // Keep user prompts visually distinct while preserving a compact conversation rhythm.
              const isCopied = copiedId === message.id;
              const isEditing = editingMessageId === message.id;
              const isFindMatch = findMatchedMessageIds?.has(message.id) ?? false;
              const isActiveFind = activeFindMessageId === message.id;
              const isNavigationHighlight = navigationHighlightId === message.id;
              const highlightClass = getMessageHighlightClass(
                "rounded-2xl",
                isActiveFind || isNavigationHighlight,
                isFindMatch
              );

              return (
                <React.Fragment key={message.id}>
                  {checkpointBoundaryMessageId === message.id && (
                    <CheckpointDivider checkpoint={checkpoint} />
                  )}
                  <div
                    data-message-id={message.id}
                    data-message-role={message.role}
                    data-navigation-highlight={
                      isNavigationHighlight ? "true" : undefined
                    }
                    data-find-match={isFindMatch ? "true" : undefined}
                    data-find-active={isActiveFind ? "true" : undefined}
                    className={`scroll-mt-16 relative flex justify-end w-full group/user-msg ${highlightClass}`}
                  >
                    <div className="relative flex flex-col items-end max-w-[min(82%,64ch)] w-full">
                      {isEditing ? (
                        /* ─── Inline edit mode: textarea with Cancel / Send ─── */
                        <div className="w-full rounded-[10px] border-0 bg-[#f2f2f2] shadow-none overflow-hidden">
                          <textarea
                            ref={editTextareaRef}
                            value={editingText}
                            onChange={(e) => {
                              setEditingText(e.target.value);
                              e.target.style.height = "auto";
                              e.target.style.height = `${Math.min(220, e.target.scrollHeight)}px`;
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                const trimmed = editingText.trim();
                                if (trimmed) {
                                  onEditMessage?.(message.id, trimmed);
                                  setEditingMessageId(null);
                                  setEditingText("");
                                }
                              }
                              if (e.key === "Escape") {
                                setEditingMessageId(null);
                                setEditingText("");
                              }
                            }}
                            className="w-full bg-transparent text-[14px] text-[#161616] leading-[1.5] font-[440] resize-none outline-none px-3 py-2 min-h-[44px] max-h-[220px]"
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-2 px-4 pb-3 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(null);
                                setEditingText("");
                              }}
                              className="px-3.5 py-1.5 text-[12px] font-medium text-neutral-600 hover:text-neutral-900 rounded-full hover:bg-neutral-200 transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = editingText.trim();
                                if (trimmed) {
                                  onEditMessage?.(message.id, trimmed);
                                  setEditingMessageId(null);
                                  setEditingText("");
                                }
                              }}
                              disabled={!editingText.trim()}
                              className="px-4 py-1.5 text-[12px] font-medium text-neutral-800 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-full transition-colors cursor-pointer border-0 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                            >
                              Send
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* ─── Normal display mode ─── */
                        <>
                          <CollapsibleMessageContent enabled forceExpanded={isActiveFind}>
                            <div className="max-w-full rounded-[10px] border-0 bg-[#f2f2f2] px-3 py-2 text-[14px] font-[440] leading-[1.5] text-[#161616] shadow-none select-text break-words whitespace-pre-wrap">
                              {message.attachments && message.attachments.length > 0 && (
                                <div className="mb-2.5 flex flex-wrap gap-2.5">
                                  {message.attachments.map((file, index) => {
                                    const mimeType =
                                      file.mimeType || file.type || "application/octet-stream";
                                    const previewUrl =
                                      file.previewUrl ||
                                      (file.base64Data
                                        ? `data:${mimeType};base64,${file.base64Data}`
                                        : undefined);
                                    const isImg =
                                      mimeType.startsWith("image/") ||
                                      /\.(png|jpe?g|webp|gif|avif|heic)$/i.test(file.name);

                                    if (isImg && (previewUrl || file.storagePath)) {
                                      return (
                                        <ChatImageAttachmentPreview
                                          key={file.id ?? `${file.name}-${index}`}
                                          file={file}
                                          messageId={message.id}
                                          attachmentIndex={index}
                                          previewUrl={previewUrl}
                                          onLoad={onLoadAttachmentPreview}
                                          onOpen={(src) =>
                                            setActiveLightboxImage({
                                              src,
                                              alt: file.name,
                                              fileName: file.name,
                                              fileSize: formatFileSize(file.size),
                                            })
                                          }
                                        />
                                      );
                                    }
                                    return (
                                      <ChatFileAttachment
                                        key={file.id ?? `${file.name}-${index}`}
                                        file={file}
                                        mimeType={mimeType}
                                        previewUrl={previewUrl}
                                        messageId={message.id}
                                        attachmentIndex={index}
                                        onLoad={onLoadAttachmentPreview}
                                        isImage={isImg}
                                      />
                                    );
                                  })}
                                </div>
                              )}
                              {message.quotes && message.quotes.length > 0 && (
                                <div className="mb-2 space-y-1.5" aria-label="Quoted passages">
                                  {message.quotes.map((quote) => (
                                    <div
                                      key={quote.id}
                                      className="flex items-start gap-2 rounded-lg border border-neutral-200/80 bg-white/80 px-2.5 py-1.5 text-xs text-neutral-600"
                                    >
                                      <span className="mt-0.5 h-3.5 w-0.5 shrink-0 rounded-full bg-neutral-400" aria-hidden="true" />
                                      <span className="line-clamp-3 whitespace-pre-wrap">{quote.text}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {message.content}
                            </div>
                          </CollapsibleMessageContent>
                          {/* Action buttons down below the input text: edit & copy */}
                          <div className="mt-1.5 flex h-6 items-center gap-1 select-none text-neutral-400 opacity-100 transition-opacity sm:absolute sm:right-0 sm:top-full sm:mt-0 sm:opacity-0 sm:group-hover/user-msg:opacity-100 sm:group-focus-within/user-msg:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(message.id);
                                setEditingText(message.content);
                                // Auto-resize textarea on next tick after render
                                setTimeout(() => {
                                  if (editTextareaRef.current) {
                                    editTextareaRef.current.style.height = "auto";
                                    editTextareaRef.current.style.height = `${Math.min(220, editTextareaRef.current.scrollHeight)}px`;
                                    editTextareaRef.current.focus();
                                    // Place cursor at end
                                    const len = editTextareaRef.current.value.length;
                                    editTextareaRef.current.setSelectionRange(len, len);
                                  }
                                }, 0);
                              }}
                              title="Edit input"
                              aria-label="Edit input"
                              className="p-1 rounded-full hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                            >
                              <Pencil size={13} strokeWidth={1.75} />
                            </button>
                            {onRevertMessage && (
                              <button
                                type="button"
                                onClick={() => onRevertMessage(message.id)}
                                disabled={isThinking}
                                title="Revert turn into composer"
                                aria-label="Revert turn into composer"
                                className="p-1 rounded-full hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Undo2 size={13} strokeWidth={1.75} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopy(message.id, message.content)}
                              title={
                                isCopied
                                  ? "Copied!"
                                  : copyFailedId === message.id
                                    ? "Copy failed"
                                    : "Copy input"
                              }
                              aria-label={
                                isCopied
                                  ? "Copied input"
                                  : copyFailedId === message.id
                                    ? "Copy failed"
                                    : "Copy input"
                              }
                              className="p-1 rounded-full hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                            >
                              {isCopied ? (
                                <Check size={12} className="text-neutral-900" strokeWidth={2} />
                              ) : copyFailedId === message.id ? (
                                <CircleAlert
                                  size={13}
                                  className="text-neutral-900"
                                  strokeWidth={1.75}
                                />
                              ) : (
                                <Copy size={13} strokeWidth={1.75} />
                              )}
                            </button>
                            {copyFailedId === message.id && (
                              <span
                                role="status"
                                className="text-[11px] text-neutral-900 font-medium"
                              >
                                Copy failed
                              </span>
                            )}
                            <MessageTimestamp timestamp={message.timestamp} />
                          </div>
                        </>
                      )}
                      {imageUploadProgress?.messageId === message.id && (
                        <div
                          className="mt-2 flex w-full max-w-56 items-center gap-2 text-[11px] text-neutral-500"
                          role="status"
                          aria-label={`Uploading images: ${imageUploadProgress.completed} of ${imageUploadProgress.total} ready`}
                        >
                          <span className="truncate">
                            Uploading images · {imageUploadProgress.completed}/
                            {imageUploadProgress.total}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            // Assistant responses use readable prose and structured Markdown.
            const hasCompletedResponse = !message.isStreaming && message.content.trim().length > 0;
            const thinkingDuration = message.thinkingTime?.replace(/^thinking\s*/i, "").trim();
            const isThinkingOnThisResponse =
              isThinking && message.isStreaming && (!isResponding || Boolean(thinkingProgress));
            const isLiveTaskPlan =
              isThinking &&
              message.id === lastAssistantMessageId &&
              thinkingProgress?.mode === "tasks";
            const isLiveSwarm =
              isThinking &&
              message.id === lastAssistantMessageId &&
              thinkingProgress?.mode === "swarm";
            const responsePhaseLabel = thinkingLabel || "Thinking";
            const isComparisonWorkspaceLoading =
              isThinking &&
              message.id === lastAssistantMessageId &&
              isComparisonWorkspaceStage(thinkingProgress);
            const isStopped = message.generationStatus === "stopped";
            const isError = message.generationStatus === "error";
            const isFindMatch = findMatchedMessageIds?.has(message.id) ?? false;
            const isActiveFind = activeFindMessageId === message.id;
            const isNavigationHighlight = navigationHighlightId === message.id;
            const highlightClass = getMessageHighlightClass(
              "rounded-xl",
              isActiveFind || isNavigationHighlight,
              isFindMatch
            );
            return (
              <React.Fragment key={message.id}>
                {checkpointBoundaryMessageId === message.id && (
                  <CheckpointDivider checkpoint={checkpoint} />
                )}
                <div
                  data-message-id={message.id}
                  data-message-role={message.role}
                  data-navigation-highlight={
                    isNavigationHighlight ? "true" : undefined
                  }
                  data-find-match={isFindMatch ? "true" : undefined}
                  data-find-active={isActiveFind ? "true" : undefined}
                  className={`scroll-mt-16 group/assistant flex items-start w-full max-w-full ${highlightClass}`}
                >
                  <div className="min-w-0 flex-1">
                    {((isThinkingOnThisResponse &&
                      thinkingProgress?.mode !== "tasks" &&
                      thinkingProgress?.mode !== "swarm") ||
                      (hasCompletedResponse && thinkingDuration) ||
                      isStopped ||
                      isError) && (
                      <div className="mb-2.5">
                        {isThinkingOnThisResponse ? (
                          thinkingProgress?.mode === "status" ? (
                            <ThinkingProgressIndicator
                              progress={thinkingProgress}
                              elapsedSeconds={thinkingElapsedSeconds}
                              collapseAfterResponse={isResponding}
                            />
                          ) : (
                            <div className="chat-thinking-status inline-flex items-center gap-2 py-1 text-[13px] font-[530] leading-5 tracking-[-0.04px] text-[#5c5c5c]">
                              <span>{responsePhaseLabel}</span>
                            </div>
                          )
                        ) : isError ? (
                          <div
                            className="chat-thinking-status inline-flex items-center gap-1.5 text-[12px] text-neutral-900 font-medium"
                            role="alert"
                          >
                            <CircleAlert size={14} aria-hidden="true" />
                            <span>Couldn’t complete this response</span>
                          </div>
                        ) : isStopped ? (
                          <div className="chat-thinking-status inline-flex items-center gap-1.5 text-[13px] font-[440] text-[#808080]">
                            <Square size={12} aria-hidden="true" />
                            <span>Response stopped</span>
                          </div>
                        ) : (
                          <div
                            className={`${message.id === lastAssistantMessageId ? "chat-thinking-status" : ""} chat-thinking-complete inline-flex items-center gap-1.5 py-0.5 text-[13px] font-[440] text-[#808080] select-none leading-5`}
                          >
                            <span className="leading-5">Thought for {thinkingDuration}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {isLiveSwarm && thinkingProgress?.mode === "swarm" && (
                      <div className="mb-4">
                        <AgentSwarmPanel
                          swarm={thinkingProgress.swarm}
                          elapsedSeconds={thinkingElapsedSeconds}
                          collapseAfterResponse={isResponding}
                          activities={thinkingProgress.activities}
                          inspectorAgentId={inspectorAgentId}
                          inspectorSwarmId={inspectorSwarmId}
                          onInspectAgent={onInspectAgent}
                          onCloseInspector={onCloseInspector}
                          onCancelAgent={onCancelAgent}
                          onResizeAgentPreview={onResizeAgentPreview}
                          showInlineAgentPreview={showInlineAgentPreview}
                        />
                      </div>
                    )}
                    {!isLiveSwarm && message.swarmState && (
                      <div className="mb-4">
                        <AgentSwarmPanel
                          swarm={message.swarmState}
                          defaultExpanded={
                            message.id === lastAssistantMessageId && Boolean(message.isStreaming)
                          }
                          showCompletionDuration={false}
                          inspectorAgentId={inspectorAgentId}
                          inspectorSwarmId={inspectorSwarmId}
                          onInspectAgent={onInspectAgent}
                          onCloseInspector={onCloseInspector}
                          onCancelAgent={onCancelAgent}
                          onResizeAgentPreview={onResizeAgentPreview}
                          showInlineAgentPreview={showInlineAgentPreview}
                        />
                      </div>
                    )}
                    {isLiveTaskPlan && thinkingProgress?.mode === "tasks" && (
                      <div className="mb-4">
                        <ThinkingProgressIndicator
                          progress={thinkingProgress}
                          elapsedSeconds={thinkingElapsedSeconds}
                          collapseAfterResponse={isResponding}
                        />
                      </div>
                    )}
                    {isComparisonWorkspaceLoading && <ComparisonWorkspaceSkeleton />}
                    {!isLiveTaskPlan && message.taskPlan && (
                      <div className="mb-4">
                        <ThinkingProgressIndicator
                          progress={{ mode: "tasks", tasks: message.taskPlan }}
                          elapsedSeconds={0}
                          isArchived
                          defaultExpanded={message.id === lastAssistantMessageId}
                        />
                      </div>
                    )}
                    {/* Assistant prose and structured Markdown */}
                    <div
                      className={`w-full select-text ${isError ? "rounded-xl border-0 bg-neutral-100 px-4 py-3 text-xs font-medium text-neutral-900" : ""}`}
                    >
                      <CollapsibleMessageContent
                        enabled={!message.isStreaming && !hasStructuredMarkdown(message.content)}
                        forceExpanded={isActiveFind}
                      >
                        <AssistantResponse
                          content={message.content}
                          isStreaming={Boolean(message.isStreaming)}
                          isLatestResponse={message.id === lastAssistantMessageId}
                          repairStatus={
                            message.id === lastAssistantMessageId ? visualRepairStatus : null
                          }
                          onSelectSuggestion={(prompt) => onSelectActionChip?.(prompt, message.id)}
                          onSaveRecommendationAsTask={onSaveRecommendationAsTask}
                          interactiveUiStateScope={
                            interactiveUiStateUserId &&
                            interactiveUiStateConversationId &&
                            !interactiveUiStateConversationId.startsWith("chat-")
                              ? {
                                  userId: interactiveUiStateUserId,
                                  conversationId: interactiveUiStateConversationId,
                                  messageId: message.id,
                                }
                              : undefined
                          }
                        />
                      </CollapsibleMessageContent>
                    </div>
                    {renderMessageSupplement?.(message)}

                    <div
                      className={`mt-2 -ml-2 flex h-8 items-center gap-1 text-[13px] text-neutral-500 ${hasCompletedResponse ? "" : "invisible"}`}
                      aria-hidden={!hasCompletedResponse}
                    >
                      {hasCompletedResponse &&
                        !isError &&
                        message.canSaveArtifact !== false &&
                        onSaveArtifact && (
                          <button
                            type="button"
                            disabled={
                              savingArtifactId === message.id || savedArtifactIds.has(message.id)
                            }
                            onClick={async () => {
                              setSavingArtifactId(message.id);
                              setArtifactSaveErrorId(null);
                              try {
                                await onSaveArtifact(message);
                                setSavedArtifactIds((current) => new Set(current).add(message.id));
                              } catch {
                                setArtifactSaveErrorId(message.id);
                              } finally {
                                setSavingArtifactId(null);
                              }
                            }}
                            title={
                              savedArtifactIds.has(message.id)
                                ? "Saved to Artifacts"
                                : "Save to Artifacts"
                            }
                            aria-label={
                              savedArtifactIds.has(message.id)
                                ? "Saved to Artifacts"
                                : "Save response to Artifacts"
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-default disabled:opacity-80"
                          >
                            {savedArtifactIds.has(message.id) ? (
                              <Check size={14} className="text-neutral-900" />
                            ) : (
                              <BookmarkPlus size={14} />
                            )}
                            <span className="text-xs">
                              {savingArtifactId === message.id
                                ? "Saving…"
                                : savedArtifactIds.has(message.id)
                                  ? "Saved"
                                  : "Save"}
                            </span>
                          </button>
                        )}
                      {message.retryPayload ? (
                        <button
                          type="button"
                          onClick={() => onRetryMessage?.(message.id, message.retryPayload!)}
                          disabled={isThinking}
                          title="Retry response"
                          aria-label="Retry response"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <RotateCcw size={13} strokeWidth={1.75} />
                          <span className="text-xs">Retry</span>
                        </button>
                      ) : (
                        hasCompletedResponse &&
                        !isError &&
                        onRegenerateMessage && (
                          <button
                            type="button"
                            onClick={() => onRegenerateMessage(message.id)}
                            disabled={isThinking}
                            title="Regenerate response"
                            aria-label="Regenerate response"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <RotateCcw size={13} strokeWidth={1.75} />
                            <span className="text-xs">Regenerate</span>
                          </button>
                        )
                      )}
                      {(() => {
                        const versionMeta = getMessageVersionMeta(message);
                        if (!versionMeta.hasMultiple || Boolean(message.isStreaming) || !onSelectResponseVersion) {
                          return null;
                        }
                        return (
                          <div
                            className="inline-flex items-center gap-0.5 rounded-full border border-neutral-200 bg-neutral-50/80 px-1 py-0.5 text-[11px] font-medium text-neutral-600 tabular-nums"
                            role="group"
                            aria-label="Response versions"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onSelectResponseVersion(message.id, versionMeta.currentIndex - 1)
                              }
                              disabled={!versionMeta.canPrev}
                              aria-label="Previous response version"
                              title="Previous version"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ChevronLeft size={12} strokeWidth={2} />
                            </button>
                            <span className="px-1 select-none">
                              {versionMeta.currentIndex + 1}/{versionMeta.total}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onSelectResponseVersion(message.id, versionMeta.currentIndex + 1)
                              }
                              disabled={!versionMeta.canNext}
                              aria-label="Next response version"
                              title="Next version"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <ChevronRight size={12} strokeWidth={2} />
                            </button>
                          </div>
                        );
                      })()}
                      {hasCompletedResponse && !isError && onMessageFeedback && (
                        <div className="inline-flex items-center gap-0.5" role="group" aria-label="Response feedback">
                          <button
                            type="button"
                            onClick={() =>
                              onMessageFeedback(
                                message.id,
                                message.feedback === "up" ? null : "up"
                              )
                            }
                            aria-pressed={message.feedback === "up"}
                            aria-label="Thumbs up"
                            title="Helpful response"
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                              message.feedback === "up"
                                ? "bg-neutral-900 text-white"
                                : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                            }`}
                          >
                            <ThumbsUp size={13} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onMessageFeedback(
                                message.id,
                                message.feedback === "down" ? null : "down"
                              )
                            }
                            aria-pressed={message.feedback === "down"}
                            aria-label="Thumbs down"
                            title="Needs improvement"
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                              message.feedback === "down"
                                ? "bg-neutral-900 text-white"
                                : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                            }`}
                          >
                            <ThumbsDown size={13} strokeWidth={1.75} />
                          </button>
                        </div>
                      )}
                      {hasCompletedResponse && !isError && onForkFromMessage && (
                        <button
                          type="button"
                          onClick={() => onForkFromMessage(message.id)}
                          disabled={isThinking || Boolean(forkingMessageId)}
                          title="Branch conversation from here"
                          aria-label="Branch conversation from here"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <GitBranch size={13} strokeWidth={1.75} />
                          <span className="text-xs">
                            {forkingMessageId === message.id ? "Branching…" : "Branch"}
                          </span>
                        </button>
                      )}
                      {!viewTurnPhase(
                        deriveTurnPhase({
                          isStreaming: Boolean(message.isStreaming),
                          isThinking: Boolean(message.isThinking),
                          hasVisibleText: Boolean(message.content.trim()),
                          retry: message.id === lastAssistantMessageId ? retryState : null,
                          generationStatus: message.generationStatus,
                        })
                      ).hideCopy && (
                        <button
                          type="button"
                          onClick={() => handleCopy(message.id, message.content)}
                          title={
                            copiedId === message.id
                              ? "Copied!"
                              : copyFailedId === message.id
                                ? "Copy failed"
                                : "Copy response"
                          }
                          aria-label={
                            copiedId === message.id
                              ? "Copied response"
                              : copyFailedId === message.id
                                ? "Copy failed"
                                : "Copy response"
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                        >
                          {copiedId === message.id ? (
                            <Check size={14} className="text-neutral-900" strokeWidth={2} />
                          ) : copyFailedId === message.id ? (
                            <CircleAlert size={14} className="text-neutral-900" strokeWidth={1.75} />
                          ) : (
                            <Copy size={14} strokeWidth={1.75} />
                          )}
                        </button>
                      )}
                      {message.id === lastAssistantMessageId && retryState && (
                        <SessionRetryCard retry={retryState} onCancel={onStopRetry} />
                      )}
                      {copyFailedId === message.id && (
                        <span role="status" className="text-[11px] text-neutral-900 font-medium">
                          Copy failed
                        </span>
                      )}
                      {message.sources && message.sources.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSourcesId((prev) =>
                              prev === message.id ? null : message.id
                            )
                          }
                          aria-expanded={expandedSourcesId === message.id}
                          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-900 tabular-nums"
                        >
                          <span>Sources ({message.sources.length})</span>
                        </button>
                      )}
                      <div className="hidden sm:inline-flex items-center gap-2 text-[11px] text-neutral-400 tabular-nums">
                        {message.model && <span>{message.model}</span>}
                        {typeof message.tokensPerSecond === "number" && message.tokensPerSecond > 0 && (
                          <span>{message.tokensPerSecond} tok/s</span>
                        )}
                      </div>
                      <MessageTimestamp timestamp={message.timestamp} />
                    </div>
                    {expandedSourcesId === message.id && message.sources && message.sources.length > 0 && (
                      <div
                        className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-2.5 text-xs text-neutral-700 space-y-1.5"
                        aria-label="Turn sources"
                      >
                        {message.sources.map((src, idx) => (
                          <div key={`${src.url ?? src.title}-${idx}`} className="flex flex-col gap-0.5">
                            {src.url ? (
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-neutral-900 underline decoration-neutral-300 hover:decoration-neutral-700 truncate"
                              >
                                {src.title}
                              </a>
                            ) : (
                              <span className="font-medium text-neutral-900 truncate">{src.title}</span>
                            )}
                            {src.snippet && (
                              <p className="text-[11px] text-neutral-500 line-clamp-2">{src.snippet}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {artifactSaveErrorId === message.id && (
                      <p className="text-xs text-neutral-900 font-medium" role="alert">
                        Could not save this response. Your chat is still here; retry when your
                        connection is available.
                      </p>
                    )}

                    {/* Action suggestion chips */}
                    {message.actionChips && message.actionChips.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 mt-4 select-none">
                        {message.actionChips.map((chip, cIdx) => (
                          <button
                            key={cIdx}
                            type="button"
                            onClick={() => onSelectActionChip?.(chip, message.id)}
                            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-[background-color,color,box-shadow,transform] duration-150 cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 active:scale-[0.98] ${
                              chip === "Connect API Key"
                                ? "bg-neutral-100 text-neutral-800 shadow-xs hover:-translate-y-0.5 hover:bg-neutral-200"
                                : "bg-neutral-100 text-neutral-800 shadow-2xs hover:bg-neutral-200 hover:text-neutral-950 hover:-translate-y-0.5"
                            }`}
                          >
                            {chip === "Connect API Key" && (
                              <KeyRound size={14} strokeWidth={1.75} />
                            )}
                            <span>{chip}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          {checkpoint && !checkpointBoundaryMessageId && (
            <CheckpointDivider checkpoint={checkpoint} />
          )}
        </div>
      </div>
      {selectedResponse && (
        <div
          className="fixed z-40 inline-flex items-center gap-1.5 rounded-full border-0 bg-white/95 p-1 shadow-[0_6px_20px_rgba(0,0,0,0.10),0_1px_3px_rgba(0,0,0,0.06)] backdrop-blur-sm animate-in fade-in zoom-in-95 duration-100"
          style={{ left: selectedResponse.left, top: selectedResponse.top }}
          role="toolbar"
          aria-label="Selected response actions"
        >
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void handleCopySelection()}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            {selectionCopied ? <Check size={13} /> : <Copy size={13} />}
            {selectionCopied ? "Copied" : selectionCopyFailed ? "Copy failed" : "Copy selection"}
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleContinueFromSelection}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border-0 bg-[#f5f5f5] px-3 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-[#eaeaea] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            Continue from this
          </button>
        </div>
      )}
      {showJumpToLatest && (
        <button
          type="button"
          onClick={jumpToLatest}
          className={`chat-jump-to-latest group absolute bottom-4 z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 ${isGeneratingLatest ? "is-generating" : ""}`}
          aria-label={
            isGeneratingLatest
              ? "Generating response. Jump to latest message"
              : "Jump to latest message"
          }
          title={
            isGeneratingLatest ? "Generating response · Jump to latest" : "Jump to latest message"
          }
        >
          <ArrowDown
            size={16}
            strokeWidth={2.2}
            className={`transition-transform duration-200 ease-out group-hover:translate-y-0.5 ${
              isGeneratingLatest
                ? "animate-bounce text-neutral-800"
                : "text-neutral-600 group-hover:text-neutral-950"
            }`}
            aria-hidden="true"
          />
          {isGeneratingLatest && (
            <span className="absolute -top-0.5 -right-0.5 flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-blue-500" />
            </span>
          )}
        </button>
      )}

      {activeLightboxImage && (
        <ImageLightboxModal
          src={activeLightboxImage.src}
          alt={activeLightboxImage.alt}
          fileName={activeLightboxImage.fileName}
          fileSize={activeLightboxImage.fileSize}
          onClose={() => setActiveLightboxImage(null)}
        />
      )}
    </div>
  );
};

async function writeTextToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const fallback = document.createElement("textarea");
  fallback.value = text;
  fallback.setAttribute("readonly", "");
  fallback.style.position = "fixed";
  fallback.style.opacity = "0";
  document.body.appendChild(fallback);
  let copied = false;
  try {
    fallback.select();
    copied = document.execCommand("copy");
  } finally {
    fallback.remove();
  }
  if (!copied) throw new Error("Clipboard copy was unavailable");
}

function formatFileSize(bytes?: number) {
  if (!bytes || Number.isNaN(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function ChatFileAttachment({
  file,
  mimeType,
  previewUrl,
  messageId,
  attachmentIndex,
  onLoad,
  isImage,
}: {
  file: NonNullable<ChatMessage["attachments"]>[number];
  mimeType: string;
  previewUrl?: string;
  messageId: string;
  attachmentIndex: number;
  onLoad?: ChatMessagesProps["onLoadAttachmentPreview"];
  isImage: boolean;
}) {
  const [loadedUrl, setLoadedUrl] = useState<string | undefined>(previewUrl);
  const [isLoading, setIsLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isPdfPreviewOpen, setIsPdfPreviewOpen] = useState(false);
  const isPdf = mimeType === "application/pdf" || /\.pdf$/i.test(file.name);
  const fileKind = isPdf
    ? "PDF"
    : isImage
      ? "Image"
      : mimeType.includes("spreadsheet") || /\.(csv|xlsx?)$/i.test(file.name)
        ? "Spreadsheet"
        : mimeType.includes("presentation") || /\.(pptx?)$/i.test(file.name)
          ? "Presentation"
          : mimeType.includes("word") || /\.(docx?)$/i.test(file.name)
            ? "Document"
            : "File";

  const prepareFile = async () => {
    if (!file.storagePath || !onLoad || isLoading) return;
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const url = await onLoad(messageId, attachmentIndex, file.storagePath, mimeType);
      if (url) setLoadedUrl(url);
      else setLoadFailed(true);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const action = loadedUrl ? (
    <>
      {isPdf && (
        <button
          type="button"
          onClick={() => setIsPdfPreviewOpen((open) => !open)}
          aria-expanded={isPdfPreviewOpen}
          aria-label={`${isPdfPreviewOpen ? "Hide" : "Preview"} ${file.name}`}
          className="shrink-0 text-neutral-700 underline underline-offset-2 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          {isPdfPreviewOpen ? "Hide preview" : "Preview"}
        </button>
      )}
      <a
        href={loadedUrl}
        target={isPdf ? "_blank" : undefined}
        rel={isPdf ? "noopener noreferrer" : undefined}
        download={isPdf ? undefined : file.name}
        aria-label={`${isPdf ? "Open" : "Download"} ${file.name}`}
        className="shrink-0 text-neutral-700 underline underline-offset-2 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
      >
        {isPdf ? "Open" : "Download"}
      </a>
    </>
  ) : file.storagePath && onLoad ? (
    <button
      type="button"
      onClick={() => void prepareFile()}
      disabled={isLoading}
      className="shrink-0 text-neutral-700 underline underline-offset-2 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:opacity-60"
    >
      {isLoading ? "Preparing…" : loadFailed ? "Retry" : isPdf ? "Load PDF" : "Prepare"}
    </button>
  ) : null;

  return (
    <div className={`min-w-0 max-w-full ${isPdf && loadedUrl && isPdfPreviewOpen ? "w-full" : ""}`}>
      <div
        className="inline-flex max-w-full items-center gap-2 rounded-xl border-0 bg-neutral-200/70 px-3 py-1.5 text-[12px] font-medium leading-4 text-neutral-800 shadow-xs"
        title={`${file.name} · ${fileKind} · ${formatFileSize(file.size)}`}
      >
        <FileText size={14} className="shrink-0 text-neutral-500" aria-hidden="true" />
        <span className="max-w-56 truncate">{file.name}</span>
        <span className="shrink-0 text-[10px] font-medium text-neutral-500">{fileKind}</span>
        <span className="shrink-0 text-[11px] font-normal text-neutral-400">
          {formatFileSize(file.size)}
        </span>
        {action}
      </div>
      {isPdf && loadedUrl && isPdfPreviewOpen && (
        <div
          id={`pdf-preview-${messageId}-${attachmentIndex}`}
          className="mt-2 w-full max-w-3xl overflow-hidden rounded-xl bg-neutral-100"
        >
          <iframe
            src={loadedUrl}
            title={`PDF preview: ${file.name}`}
            className="block h-[min(70vh,48rem)] min-h-80 w-full border-0 bg-white"
          />
        </div>
      )}
    </div>
  );
}

function ChatImageAttachmentPreview({
  file,
  messageId,
  attachmentIndex,
  previewUrl,
  onLoad,
  onOpen,
}: {
  file: NonNullable<ChatMessage["attachments"]>[number];
  messageId: string;
  attachmentIndex: number;
  previewUrl?: string;
  onLoad?: (
    messageId: string,
    attachmentIndex: number,
    storagePath: string,
    mimeType: string
  ) => Promise<string | undefined>;
  onOpen: (url: string) => void;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [loadedUrl, setLoadedUrl] = useState(previewUrl);
  const [isLoading, setIsLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const requestPreview = React.useCallback(
    async (isCurrent: () => boolean = () => true) => {
      if (!file.storagePath || !file.mimeType || !onLoad) return;
      setLoadFailed(false);
      setIsLoading(true);
      try {
        const url = await onLoad(messageId, attachmentIndex, file.storagePath, file.mimeType);
        if (!isCurrent()) return;
        if (url) setLoadedUrl(url);
        else setLoadFailed(true);
      } catch {
        if (isCurrent()) setLoadFailed(true);
      } finally {
        if (isCurrent()) setIsLoading(false);
      }
    },
    [attachmentIndex, file.mimeType, file.storagePath, messageId, onLoad]
  );

  React.useEffect(() => {
    setLoadedUrl(previewUrl);
  }, [previewUrl]);

  React.useEffect(() => {
    if (loadedUrl || !file.storagePath || !file.mimeType || !onLoad) {
      return;
    }

    const target = containerRef.current;
    if (!target) return;
    let cancelled = false;
    const loadPreview = () => {
      void requestPreview(() => !cancelled);
    };
    if (typeof IntersectionObserver === "undefined") {
      loadPreview();
      return () => {
        cancelled = true;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadPreview();
      },
      { rootMargin: "240px" }
    );
    observer.observe(target);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [file.storagePath, file.mimeType, loadedUrl, requestPreview]);

  return (
    <div
      ref={containerRef}
      role={loadedUrl ? "button" : undefined}
      tabIndex={loadedUrl ? 0 : undefined}
      onClick={loadedUrl ? () => onOpen(loadedUrl) : undefined}
      onKeyDown={
        loadedUrl
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onOpen(loadedUrl);
              }
            }
          : undefined
      }
      aria-busy={!loadedUrl && isLoading}
      aria-label={loadedUrl ? `Preview attachment: ${file.name}` : undefined}
      title={loadedUrl ? `Click to preview: ${file.name}` : file.name}
      className={`group/img relative min-h-20 min-w-28 overflow-hidden rounded-xl bg-neutral-100 ${loadedUrl ? "cursor-zoom-in shadow-xs transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400" : ""}`}
    >
      {loadedUrl ? (
        <>
          <img
            src={loadedUrl}
            alt={file.name}
            loading="lazy"
            className="block max-h-60 max-w-xs rounded-xl object-contain"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover/img:opacity-100">
            <span className="flex items-center gap-1.5 rounded-lg bg-neutral-900/80 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
              <ZoomIn size={13} />
              Preview
            </span>
          </div>
        </>
      ) : (
        <span className="flex min-h-20 items-center gap-2 px-3 text-[11px] text-neutral-500">
          <ImageIcon size={14} aria-hidden="true" />
          {isLoading ? (
            <span className="max-w-28 truncate">Loading image…</span>
          ) : loadFailed ? (
            <>
              <span className="max-w-28 truncate">Image unavailable</span>
              <button
                type="button"
                onClick={() => void requestPreview()}
                className="shrink-0 text-neutral-700 underline underline-offset-2 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
              >
                Retry
              </button>
            </>
          ) : (
            <span className="max-w-28 truncate">{file.name}</span>
          )}
        </span>
      )}
    </div>
  );
}
