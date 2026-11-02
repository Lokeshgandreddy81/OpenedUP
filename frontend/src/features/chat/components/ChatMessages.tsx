import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  BookmarkPlus,
  CircleAlert,
  Check,
  Copy,
  FileText,
  ImageIcon,
  KeyRound,
  Pencil,
  RotateCcw,
  Square,
  X,
  ZoomIn,
} from "lucide-react";
import type { ChatMessage } from "./chatTypes";
import { AssistantResponse } from "./AssistantResponse";
import { ImageLightboxModal } from "./ImageLightboxModal";
import { TosaraThinkingAnimation } from "./TosaraThinkingAnimation";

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

const ConversationDateDivider: React.FC<{ date: { label: string; iso: string } }> = ({ date }) => (
  <div
    className="my-1 flex justify-center"
    role="separator"
    aria-label={`Messages from ${date.label}`}
  >
    <time
      dateTime={date.iso}
      className="rounded-full bg-neutral-50 px-3 py-1 text-[11px] font-medium text-neutral-400"
    >
      {date.label}
    </time>
  </div>
);

function conversationDate(timestamp?: string) {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
  const label =
    key === todayKey
      ? "Today"
      : key === yesterdayKey
        ? "Yesterday"
        : date.toLocaleDateString([], {
            month: "short",
            day: "numeric",
            ...(date.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
          });
  const iso = [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return { key, label, iso };
}

type MessageUploadProgress = {
  messageId: string;
  total: number;
  completed: number;
};

interface ChatMessagesProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isResponding: boolean;
  thinkingElapsedSeconds: number;
  thinkingLabel?: string;
  imageUploadProgress?: MessageUploadProgress | null;
  onSelectActionChip?: (chipText: string, messageId: string) => void;
  onSelectFollowUp?: (prompt: string, messageId: string) => void;
  onContinueFromSelection?: (text: string, messageId: string) => void;
  onEditMessage?: (messageId: string, currentContent: string) => void;
  onRetryMessage?: (messageId: string, payload: NonNullable<ChatMessage["retryPayload"]>) => void;
  onSaveArtifact?: (message: ChatMessage) => Promise<void>;
  renderMessageSupplement?: (message: ChatMessage) => React.ReactNode;
}

export const ChatMessages: React.FC<ChatMessagesProps> = ({
  messages,
  isThinking,
  isResponding,
  thinkingElapsedSeconds,
  thinkingLabel = "Thinking",
  imageUploadProgress,
  onSelectActionChip,
  onSelectFollowUp,
  onContinueFromSelection,
  onEditMessage,
  onRetryMessage,
  onSaveArtifact,
  renderMessageSupplement,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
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
  const shouldFollowLatestRef = React.useRef(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [closedPreviewId, setClosedPreviewId] = useState<string | null>(null);
  const latestStructuredMessage = [...messages]
    .reverse()
    .find((message) => message.role === "assistant" && /```|^\s*\|.+\|\s*$/m.test(message.content));
  const isPreviewOpen = Boolean(
    latestStructuredMessage && latestStructuredMessage.id !== closedPreviewId
  );
  useEffect(() => {
    if (!latestStructuredMessage) setClosedPreviewId(null);
  }, [latestStructuredMessage?.id]);
  const [savingArtifactId, setSavingArtifactId] = useState<string | null>(null);
  const [savedArtifactIds, setSavedArtifactIds] = useState<Set<string>>(() => new Set());
  const [artifactSaveErrorId, setArtifactSaveErrorId] = useState<string | null>(null);
  const [activeLightboxImage, setActiveLightboxImage] = useState<{
    src: string;
    alt: string;
    fileName?: string;
    fileSize?: string;
  } | null>(null);
  const [dismissedFollowUpId, setDismissedFollowUpId] = useState<string | null>(null);

  const lastUserMessageId = [...messages].reverse().find((message) => message.role === "user")?.id;
  const lastAssistantMessageId = [...messages]
    .reverse()
    .find((message) => message.role === "assistant")?.id;
  const lastUserMessageIdRef = React.useRef(lastUserMessageId);
  const latestMessage = messages[messages.length - 1];
  const hasStreamingAssistant = messages.some(
    (message) => message.role === "assistant" && message.isStreaming
  );

  React.useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;
    if (lastUserMessageId && lastUserMessageId !== lastUserMessageIdRef.current) {
      shouldFollowLatestRef.current = true;
      lastUserMessageIdRef.current = lastUserMessageId;
    }
    if (shouldFollowLatestRef.current) {
      const behavior = isThinking || latestMessage?.isStreaming ? "auto" : "smooth";
      scrollContainer.scrollTo({
        top: scrollContainer.scrollHeight,
        behavior,
      });
      setShowJumpToLatest(false);
    }
  }, [
    messages.length,
    latestMessage?.id,
    latestMessage?.content,
    latestMessage?.isStreaming,
    isThinking,
    lastUserMessageId,
  ]);

  const handleMessagesScroll = () => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;
    const isNearLatest =
      scrollContainer.scrollHeight - scrollContainer.scrollTop - scrollContainer.clientHeight < 112;
    shouldFollowLatestRef.current = isNearLatest;
    setShowJumpToLatest(!isNearLatest);
    updateSelectedResponse();
  };

  const jumpToLatest = () => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;
    shouldFollowLatestRef.current = true;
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
    <div className={`relative flex-1 min-h-0 ${isPreviewOpen ? "chat-preview-split" : ""}`}>
      <div
        ref={scrollContainerRef}
        onScroll={handleMessagesScroll}
        onMouseUp={updateSelectedResponse}
        onKeyUp={updateSelectedResponse}
        role="log"
        aria-live="off"
        aria-label="Chat messages"
        className={`absolute inset-y-0 left-0 overflow-y-auto px-5 sm:px-8 lg:px-10 pt-10 pb-8 md:pt-14 select-text flex flex-col justify-start no-native-scrollbar no-scrollbar ${isPreviewOpen ? "w-1/2 border-r border-neutral-200" : "right-0"}`}
      >
        <div
          className={`w-full mx-auto flex flex-col gap-6 pb-10 flex-1 ${isPreviewOpen ? "max-w-[900px]" : "max-w-[1400px]"}`}
        >
          {messages.map((message, messageIndex) => {
            const date = conversationDate(message.timestamp);
            const previousDate = conversationDate(messages[messageIndex - 1]?.timestamp);
            const showDateDivider = Boolean(date && date.key !== previousDate?.key);
            if (message.role === "user") {
              // Keep user prompts visually distinct while preserving a compact conversation rhythm.
              const isCopied = copiedId === message.id;
              const isEditing = editingMessageId === message.id;

              return (
                <React.Fragment key={message.id}>
                  {showDateDivider && date && <ConversationDateDivider date={date} />}
                  <div className="flex justify-end w-full group/user-msg">
                    <div className="flex flex-col items-end max-w-[min(76%,620px)] w-full">
                      {isEditing ? (
                        /* ─── Inline edit mode: textarea with Cancel / Send ─── */
                        <div className="w-full rounded-2xl border-0 bg-neutral-100 shadow-sm overflow-hidden">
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
                            className="w-full bg-transparent text-[14px] text-neutral-900 leading-relaxed font-normal resize-none outline-none px-5 py-3.5 min-h-[44px] max-h-[220px]"
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-2 px-4 pb-3 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(null);
                                setEditingText("");
                              }}
                              className="px-3 py-1.5 text-[12px] font-medium text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer border-0"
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
                              className="px-4 py-1.5 text-[12px] font-medium text-white bg-neutral-900 hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer border-0"
                            >
                              Send
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* ─── Normal display mode ─── */
                        <>
                          <div className="max-w-full rounded-[22px] rounded-br-[6px] border-0 bg-neutral-100 px-5 py-3 text-[14.5px] font-normal leading-[1.6] text-neutral-900 shadow-xs select-text break-words whitespace-pre-wrap">
                            {message.attachments && message.attachments.length > 0 && (
                              <div className="mb-2.5 flex flex-wrap gap-2.5">
                                {message.attachments.map((file, index) => {
                                  const previewUrl =
                                    file.previewUrl ||
                                    (file.base64Data
                                      ? `data:${file.mimeType || file.type || "image/jpeg"};base64,${file.base64Data}`
                                      : undefined);
                                  const isImg =
                                    Boolean(previewUrl) ||
                                    file.type?.startsWith("image/") ||
                                    /\.(png|jpe?g|webp|gif)$/i.test(file.name);

                                  if (isImg && previewUrl) {
                                    return (
                                      <div
                                        key={file.id ?? `${file.name}-${index}`}
                                        onClick={() =>
                                          setActiveLightboxImage({
                                            src: previewUrl,
                                            alt: file.name,
                                            fileName: file.name,
                                            fileSize: formatFileSize(file.size),
                                          })
                                        }
                                        className="group/img relative rounded-xl overflow-hidden border-0 bg-neutral-200/60 shadow-xs cursor-zoom-in transition-all duration-150 hover:shadow-md"
                                        title={`Click to preview: ${file.name}`}
                                      >
                                        <img
                                          src={previewUrl}
                                          alt={file.name}
                                          className="max-h-60 max-w-xs rounded-xl object-contain block transition-transform duration-200 group-hover/img:scale-[1.02]"
                                        />
                                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                          <span className="flex items-center gap-1.5 rounded-lg bg-neutral-900/80 px-2.5 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-xs">
                                            <ZoomIn size={13} />
                                            Preview
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  }
                                  return (
                                    <span
                                      key={file.id ?? `${file.name}-${index}`}
                                      className="inline-flex max-w-full items-center gap-2 rounded-xl border-0 bg-neutral-200/70 px-3 py-1.5 text-[12px] font-medium leading-4 text-neutral-800 shadow-xs"
                                      title={`${file.name} · ${formatFileSize(file.size)}`}
                                    >
                                      {isImg ? (
                                        <ImageIcon
                                          size={14}
                                          className="shrink-0 text-neutral-500"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <FileText
                                          size={14}
                                          className="shrink-0 text-neutral-500"
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span className="max-w-56 truncate">{file.name}</span>
                                      <span className="shrink-0 text-[11px] font-normal text-neutral-400">
                                        {formatFileSize(file.size)}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            {message.content}
                          </div>
                          {/* Action buttons down below the input text: edit & copy */}
                          <div className="mt-1.5 flex h-7 items-center gap-1 select-none text-neutral-400 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/user-msg:opacity-100 sm:group-focus-within/user-msg:opacity-100">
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
                              className="p-1 rounded-md hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors cursor-pointer border-0"
                            >
                              <Pencil size={13} strokeWidth={1.75} />
                            </button>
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
                              className="p-1 rounded-md hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors cursor-pointer border-0"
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
                          <TosaraThinkingAnimation size="inline" color="#737373" />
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
            const isThinkingOnThisResponse = isThinking && message.isStreaming;
            const isRespondingOnThisResponse = isResponding && isThinkingOnThisResponse;
            const isStopped = message.generationStatus === "stopped";
            const isError = message.generationStatus === "error";
            return (
              <React.Fragment key={message.id}>
                {showDateDivider && date && <ConversationDateDivider date={date} />}
                <div
                  data-message-id={message.id}
                  className="group/assistant flex items-start w-full max-w-full"
                >
                  <div className="min-w-0 flex-1">
                    {(isThinkingOnThisResponse ||
                      (hasCompletedResponse && thinkingDuration) ||
                      isStopped ||
                      isError) && (
                      <div className="mb-2.5">
                        {isThinkingOnThisResponse ? (
                          <div
                            className="chat-thinking-status chat-thinking-active inline-flex items-center gap-1.5 py-0.5 text-[12px] font-medium text-neutral-600 select-none leading-none"
                            role="status"
                          >
                            <TosaraThinkingAnimation size="inline" color="#737373" />
                            <span
                              role="timer"
                              aria-label={`${isRespondingOnThisResponse ? "Responding" : "Thinking"} for ${thinkingElapsedSeconds} seconds`}
                              className="leading-none"
                            >
                              {isRespondingOnThisResponse
                                ? "Responding"
                                : thinkingLabel || "Thinking"}{" "}
                              · {thinkingElapsedSeconds}s
                            </span>
                          </div>
                        ) : isError ? (
                          <div
                            className="chat-thinking-status inline-flex items-center gap-1.5 text-[12px] text-neutral-900 font-medium"
                            role="alert"
                          >
                            <CircleAlert size={14} aria-hidden="true" />
                            <span>Couldn’t complete this response</span>
                          </div>
                        ) : isStopped ? (
                          <div className="chat-thinking-status inline-flex items-center gap-1.5 text-[12px] text-neutral-500">
                            <Square size={12} aria-hidden="true" />
                            <span>Response stopped</span>
                          </div>
                        ) : (
                          <div
                            className={`${message.id === lastAssistantMessageId ? "chat-thinking-status" : ""} chat-thinking-complete inline-flex items-center gap-1.5 py-0.5 text-[12px] font-medium text-neutral-600 select-none leading-none`}
                          >
                            <TosaraThinkingAnimation size="inline" fixedStage={8} color="#737373" />
                            <span className="leading-none">Thought for {thinkingDuration}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {/* Assistant prose and structured Markdown */}
                    <div
                      className={`w-full select-text ${isError ? "rounded-xl border-0 bg-neutral-100 px-4 py-3 text-xs font-medium text-neutral-900" : ""}`}
                    >
                      <AssistantResponse
                        content={message.content}
                        isStreaming={Boolean(message.isStreaming)}
                        isLatestResponse={message.id === lastAssistantMessageId}
                        hideStructuredPreview={
                          isPreviewOpen && message.id === latestStructuredMessage?.id
                        }
                      />
                    </div>
                    {renderMessageSupplement?.(message)}

                    <div
                      className={`mt-2 -ml-2 flex h-8 items-center gap-1 text-[13px] text-neutral-500 ${hasCompletedResponse ? "" : "invisible"}`}
                      aria-hidden={!hasCompletedResponse}
                    >
                      {hasCompletedResponse && !isError && onSaveArtifact && (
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
                      {message.retryPayload && (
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
                      )}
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
                      {copyFailedId === message.id && (
                        <span role="status" className="text-[11px] text-neutral-900 font-medium">
                          Copy failed
                        </span>
                      )}
                      <MessageTimestamp timestamp={message.timestamp} />
                    </div>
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
                                ? "bg-neutral-950 text-white shadow-xs hover:-translate-y-0.5 hover:bg-neutral-800"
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
                    {message.id === lastAssistantMessageId &&
                      latestMessage?.id === message.id &&
                      hasCompletedResponse &&
                      !isError &&
                      !isStopped &&
                      !isThinking &&
                      !message.actionChips?.length &&
                      dismissedFollowUpId !== message.id &&
                      onSelectFollowUp && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 select-none">
                          {[
                            {
                              label: "Example",
                              prompt: "Give a concrete example of your last answer.",
                            },
                            { label: "Simpler", prompt: "Explain your last answer more simply." },
                            {
                              label: "Summary",
                              prompt: "Summarize the key points of your last answer.",
                            },
                          ].map((suggestion) => (
                            <button
                              key={suggestion.label}
                              type="button"
                              onClick={() => onSelectFollowUp?.(suggestion.prompt, message.id)}
                              className="inline-flex h-8 items-center rounded-full border-0 bg-neutral-100 px-3 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-neutral-200 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                            >
                              {suggestion.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setDismissedFollowUpId(message.id)}
                            aria-label="Dismiss follow-up suggestions"
                            title="Dismiss suggestions"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-0 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}

          {isThinking && latestMessage?.role === "user" && !hasStreamingAssistant && (
            <div
              className="chat-thinking-status chat-thinking-active chat-thinking-pill inline-flex max-w-full self-start items-center gap-2 text-[12px] font-medium text-neutral-600 animate-in fade-in duration-200 leading-none"
              role="timer"
              aria-label={`${thinkingLabel} for ${thinkingElapsedSeconds} seconds`}
            >
              <TosaraThinkingAnimation size="inline" color="#737373" />
              <span className="inline-flex items-center gap-1.5 leading-none">
                {thinkingLabel}
                {thinkingElapsedSeconds > 0 ? (
                  <>
                    <span aria-hidden="true" className="text-neutral-400">
                      ·
                    </span>
                    <span className="tabular-nums font-mono text-[11px] font-semibold text-neutral-600">
                      {thinkingElapsedSeconds}s
                    </span>
                  </>
                ) : (
                  "…"
                )}
              </span>
            </div>
          )}
        </div>
      </div>
      {isPreviewOpen && latestStructuredMessage && (
        <section
          className="absolute inset-y-0 right-0 flex w-1/2 min-w-0 flex-col bg-white"
          aria-label="Structured response preview"
        >
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-200 px-5">
            <span className="truncate text-sm font-medium text-neutral-800">Response preview</span>
            <button
              type="button"
              onClick={() => setClosedPreviewId(latestStructuredMessage.id)}
              aria-label="Close preview"
              title="Close"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
            >
              <X size={17} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-auto px-5 py-5">
            <AssistantResponse
              content={latestStructuredMessage.content}
              isStreaming={Boolean(latestStructuredMessage.isStreaming)}
              isLatestResponse={false}
              previewOnly
            />
          </div>
        </section>
      )}
      {selectedResponse && (
        <div
          className="fixed z-40 inline-flex items-center gap-1 rounded-xl border-0 bg-white/95 p-1 shadow-lg backdrop-blur-sm animate-in fade-in zoom-in-95 duration-100"
          style={{ left: selectedResponse.left, top: selectedResponse.top }}
          role="toolbar"
          aria-label="Selected response actions"
        >
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void handleCopySelection()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border-0 px-2.5 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            {selectionCopied ? <Check size={13} /> : <Copy size={13} />}
            {selectionCopied ? "Copied" : selectionCopyFailed ? "Copy failed" : "Copy selection"}
          </button>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleContinueFromSelection}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border-0 bg-neutral-100 px-2.5 text-[12px] font-medium text-neutral-800 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            Continue from this
          </button>
        </div>
      )}
      {showJumpToLatest && (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-5 left-1/2 z-20 inline-flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border-0 bg-transparent text-neutral-900 transition-colors hover:bg-neutral-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 animate-in fade-in slide-in-from-bottom-2 duration-200"
          aria-label="Jump to latest message"
          title="Jump to latest message"
        >
          <ArrowDown size={19} strokeWidth={2.75} aria-hidden="true" />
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

function formatFileSize(bytes: number) {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
