import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { ChatSidebar } from "./ChatSidebar";
import { ChatMessages } from "./ChatMessages";
import { ChatInput } from "./ChatInput";
import { ChatClarificationPanel } from "./ChatClarificationPanel";
import { DiagramPreviewContext, type DiagramPreview } from "./intelligent-ui/DiagramPreviewContext";
import { DiagramPreviewTools } from "./intelligent-ui/DiagramPreviewTools";
import {
  ChevronDown,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { CustomizeCategory } from "../../customize";
import {
  ChatWorkspaceScreens,
  type ChatWorkspaceView,
} from "../pages/ChatPage/ChatWorkspaceScreens";
import { getKeyForModel, getProviderChatRequestConfig } from "../../customize/publicApi";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import {
  authenticatedChatFetch,
  cancelSubagent,
  consumeChatStream,
  formatChatRequestError,
} from "../../../app/api/chatApi";
import {
  chatAttachmentsForContext,
  chatImageAttachments,
  type ChatAttachmentFile,
} from "../../../app/files/chatAttachments";
import { base64ToBlob, uploadBlobForProcessing } from "../../../app/files/storageUploads";
import type { ChatConversation, ChatMessage, AiModelId, EffortLevel } from "./chatTypes";
import {
  getModelMeta,
  type ChatClarificationRequest,
  type ComputedRow,
} from "@charan-interiors/contracts";
import { getConversationSkills, SkillsMenuModal, type SkillItem } from "../../skills";
import { WelcomeCinematicModal } from "./WelcomeCinematicModal";
import { SubagentLifecycleDock } from "./SubagentLifecycleDock";
import { chatRunStore } from "../state/chatRunStore";
import { useFeatureIntroModal } from "../../../app/hooks/useFeatureIntroModal";
import {
  applyChatProgressEvent,
  extractVisualRepairStatus,
  getInitialChatProgress,
  parseChatClarificationRequest,
  type LiveChatProgress,
} from "./thinkingProgress";

const DEFAULT_CHAT_MODEL: AiModelId = "openrouter-nemotron-3.5-lightning-free";

interface ScopedDiagramPreview {
  conversationKey: string;
  preview: DiagramPreview;
}

function getSelectableChatModel(model?: AiModelId): AiModelId {
  return model && getModelMeta(model).isChatModel ? model : DEFAULT_CHAT_MODEL;
}

function isDraftConversationId(id: string): boolean {
  return id.startsWith("draft:") || id.startsWith("chat-");
}

const GhostIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "text-neutral-700",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M3 13a9 9 0 0 1 18 0v8q-3-3.5-6 0q-3-3.5-6 0q-3-3.5-6 0Z" />
    <circle cx="9" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="11.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

function printDevTimingReport() {
  if (!import.meta.env.DEV) return;
  try {
    const sendMark = performance.getEntriesByName("chat:send-click").pop();
    const userMsgMark = performance.getEntriesByName("chat:user-message-rendered").pop();
    const convCreatedMark = performance.getEntriesByName("chat:conversation-created").pop();
    const headersMark = performance.getEntriesByName("chat:stream-headers-received").pop();
    const firstTokenMark = performance.getEntriesByName("chat:first-token-rendered").pop();

    const base = sendMark ? sendMark.startTime : 0;
    const formatDelta = (mark?: PerformanceEntry) =>
      mark ? `${(mark.startTime - base).toFixed(1)} ms` : "N/A";
    const formatAbs = (mark?: PerformanceEntry) =>
      mark ? `${mark.startTime.toFixed(1)} ms` : "N/A";

    console.table([
      {
        Milestone: "1. Send Click",
        "Elapsed from Send": "0.0 ms",
        "Mark Timestamp": formatAbs(sendMark),
      },
      {
        Milestone: "2. User Message Rendered",
        "Elapsed from Send": formatDelta(userMsgMark),
        "Mark Timestamp": formatAbs(userMsgMark),
      },
      {
        Milestone: "3. Conversation Created",
        "Elapsed from Send": formatDelta(convCreatedMark),
        "Mark Timestamp": formatAbs(convCreatedMark),
      },
      {
        Milestone: "4. Stream Headers Received",
        "Elapsed from Send": formatDelta(headersMark),
        "Mark Timestamp": formatAbs(headersMark),
      },
      {
        Milestone: "5. First Token Rendered",
        "Elapsed from Send": formatDelta(firstTokenMark),
        "Mark Timestamp": formatAbs(firstTokenMark),
      },
    ]);
  } catch (err) {
    console.warn("Failed to generate chat latency table:", err);
  }
}

export interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  chapters?: ComputedRow[];
  docTitle?: string;
  initialCustomizeCategory?: CustomizeCategory;
  initialView?:
    | "chat"
    | "projects"
    | "artifacts"
    | "customize"
    | "plugins"
    | "benchmarks"
    | "chapters"
    | "roadmaps"
    | "scheduled"
    | "archived"
    | "feedback";
  onViewChange?: (
    view:
      | "chat"
      | "projects"
      | "artifacts"
      | "customize"
      | "plugins"
      | "benchmarks"
      | "chapters"
      | "roadmaps"
      | "scheduled"
      | "archived"
      | "feedback"
  ) => void;
  onOpenScheduledTasks?: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  isOpen,
  onClose,
  chapters = [],
  docTitle = "Document",
  initialCustomizeCategory = "Connectors",
  initialView = "chat",
  onViewChange,
  onOpenScheduledTasks,
}) => {
  const { user } = useChatAuth();
  const currentUserId = user?.uid ?? null;
  const currentUserIdRef = useRef<string | null>(currentUserId);
  currentUserIdRef.current = currentUserId;
  const [activeView, setActiveView] = useState<
    | "chat"
    | "projects"
    | "artifacts"
    | "customize"
    | "plugins"
    | "benchmarks"
    | "chapters"
    | "roadmaps"
    | "scheduled"
    | "archived"
    | "feedback"
  >(initialView);
  const viewHistoryRef = useRef<ChatWorkspaceView[]>([]);
  const [customizeInitialCategory, setCustomizeInitialCategory] =
    useState<CustomizeCategory>(initialCustomizeCategory);
  const processedInitialViewRef = useRef<typeof initialView | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () =>
      window.matchMedia("(min-width: 640px)").matches &&
      !(
        initialView === "scheduled" ||
        initialView === "benchmarks" ||
        initialView === "chapters" ||
        initialView === "roadmaps"
      )
  );
  const { isOpen: isWelcomeIntroOpen, closeIntro: handleCloseWelcomeIntro } =
    useFeatureIntroModal("welcome_screen");
  const [isScheduledTasksInternalOpen, setIsScheduledTasksInternalOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState<AiModelId>(
    "openrouter-nemotron-3.5-lightning-free"
  );
  const [composerDraftPrompt, setComposerDraftPrompt] = useState("");
  const [composerDraftNonce, setComposerDraftNonce] = useState(0);
  const chatDialogRef = useRef<HTMLDivElement | null>(null);
  const focusReturnRef = useRef<HTMLElement | null>(null);
  const attachmentPreviewUrlsRef = useRef(new Set<string>());
  const attachmentPreviewRequestsRef = useRef(new Map<string, Promise<string | undefined>>());
  const attachmentPreviewCacheRef = useRef(new Map<string, string>());

  useLayoutEffect(() => {
    if (!isOpen) return;
    const activeElement = document.activeElement;
    focusReturnRef.current = activeElement instanceof HTMLElement ? activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      const dialog = chatDialogRef.current;
      const initialTarget =
        dialog?.querySelector<HTMLElement>("[data-chat-initial-focus]") ??
        dialog?.querySelector<HTMLElement>(
          'textarea:not([disabled]), input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
      (initialTarget ?? dialog)?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      const returnTarget = focusReturnRef.current;
      focusReturnRef.current = null;
      if (returnTarget?.isConnected) returnTarget.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const containFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const dialog = chatDialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => {
        const style = window.getComputedStyle(element);
        return (
          element.getAttribute("aria-hidden") !== "true" &&
          element.getClientRects().length > 0 &&
          style.visibility !== "hidden" &&
          style.display !== "none"
        );
      });
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (
        event.shiftKey &&
        (document.activeElement === first || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", containFocus, true);
    return () => document.removeEventListener("keydown", containFocus, true);
  }, [isOpen]);

  useEffect(
    () => () => {
      for (const url of attachmentPreviewUrlsRef.current) URL.revokeObjectURL(url);
      attachmentPreviewUrlsRef.current.clear();
    },
    []
  );

  const userGreetingName = useMemo(() => {
    const raw = user?.displayName?.trim() || user?.email?.split("@")[0] || "";
    if (!raw) return "";
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [user?.displayName, user?.email]);

  const greetingTimeText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 17) return "Good afternoon";
    if (hour >= 17 && hour < 22) return "Good evening";
    return "Good night";
  }, []);
  const [artifactActionError, setArtifactActionError] = useState("");
  const [retryActionError, setRetryActionError] = useState("");
  const pendingUserMessageSavesRef = useRef(
    new Map<string, { conversationId: string; persistedId: Promise<string | null> }>()
  );

  useEffect(() => {
    if (processedInitialViewRef.current === initialView) return;
    processedInitialViewRef.current = initialView;
    if (activeView !== initialView) {
      viewHistoryRef.current = [];
      setActiveView(initialView);
    }
  }, [activeView, initialView]);

  const [projectsNavKey, setProjectsNavKey] = useState(0);
  const [benchmarksNavKey, setBenchmarksNavKey] = useState(0);

  const handleSelectView = useCallback(
    (view: ChatWorkspaceView, options: { recordHistory?: boolean } = {}) => {
      if (view !== activeView && options.recordHistory !== false) {
        if (view === "chat") {
          viewHistoryRef.current = [];
        } else {
          viewHistoryRef.current.push(activeView);
        }
      }
      if (view === "projects" && options.recordHistory !== false) {
        setProjectsNavKey((k) => k + 1);
      }
      if (view === "benchmarks") {
        setBenchmarksNavKey((key) => key + 1);
      }
      const dualViews: ChatWorkspaceView[] = ["scheduled", "benchmarks", "chapters", "roadmaps"];
      if (dualViews.includes(view)) {
        setIsSidebarOpen(false);
      } else if (dualViews.includes(activeView)) {
        if (window.matchMedia("(min-width: 640px)").matches) {
          setIsSidebarOpen(true);
        }
      } else if (window.matchMedia("(max-width: 639px)").matches) {
        setIsSidebarOpen(false);
      }
      if (view === "customize") {
        setCustomizeInitialCategory("Connectors");
      }
      setActiveView(view);
      try {
        const url = new URL(window.location.href);
        if (view === "chat") {
          url.searchParams.delete("view");
        } else {
          url.searchParams.set("view", view);
        }
        if (view === "benchmarks") url.searchParams.delete("tab");
        window.history.replaceState({}, "", url.toString());
      } catch {
        // ignore
      }
      onViewChange?.(view);
    },
    [activeView, onViewChange]
  );

  const handleSidebarBack = useCallback(() => {
    let previousView = viewHistoryRef.current.pop();
    while (previousView === activeView) {
      previousView = viewHistoryRef.current.pop();
    }

    if (previousView) {
      handleSelectView(previousView, { recordHistory: false });
    } else if (activeView !== "chat") {
      handleSelectView("chat", { recordHistory: false });
    } else {
      onClose();
    }
  }, [activeView, handleSelectView, onClose]);

  const handleOpenProvidersTab = useCallback(() => {
    handleSelectView("customize");
    setCustomizeInitialCategory("Providers");
  }, [handleSelectView]);

  const handleOpenSkillsTab = useCallback(() => {
    handleSelectView("customize");
    setCustomizeInitialCategory("Skills");
  }, [handleSelectView]);

  const handleOpenScheduledTasks = useCallback(() => {
    if (onOpenScheduledTasks) {
      onOpenScheduledTasks();
      return;
    }
    handleSelectView("scheduled");
  }, [handleSelectView, onOpenScheduledTasks]);

  const chatRunSnapshots = useSyncExternalStore(
    chatRunStore.subscribe,
    chatRunStore.getSnapshot,
    chatRunStore.getSnapshot
  );
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const [isTemporaryChat, setIsTemporaryChat] = useState(false);
  const [temporaryRunKey, setTemporaryRunKey] = useState(() => `temporary:${crypto.randomUUID()}`);
  const temporaryRunKeyRef = useRef(temporaryRunKey);
  temporaryRunKeyRef.current = temporaryRunKey;
  const currentRunKey = isTemporaryChat ? temporaryRunKey : activeConversationId;
  const currentRunKeyRef = useRef(currentRunKey);
  currentRunKeyRef.current = currentRunKey;
  const currentRun = currentRunKey ? chatRunStore.getRun(currentRunKey) ?? null : null;
  const isThinking = currentRun?.status === "streaming";
  const isResponding = currentRun?.isResponding ?? false;
  const thinkingElapsedSeconds = currentRun?.elapsedSeconds ?? 0;
  const thinkingProgress = currentRun?.thinkingProgress ?? null;
  const visualRepairStatus = currentRun?.visualRepairStatus ?? null;
  const clarificationRequest = currentRun?.clarificationRequest ?? null;
  const imageUploadProgress = currentRun?.imageUploadProgress ?? null;
  const saveMessageWarning = currentRun?.saveMessageWarning ?? "";
  const activeClientRunCount = chatRunSnapshots.filter((run) => !run.streamSettled).length;
  const hasClientRunCapacity = activeClientRunCount < 3;
  const showClientLimitNotice = !hasClientRunCapacity && !isThinking;
  const currentRunStillSettling = Boolean(currentRun && !currentRun.streamSettled);
  const isSendDisabled =
    (!hasClientRunCapacity || currentRunStillSettling) && !isThinking;
  const composerDraftScopeId = `${isTemporaryChat ? "temporary" : "saved"}:${currentRunKey || "new"}`;
  const [diagramPreview, setDiagramPreview] = useState<DiagramPreview | null>(null);
  const [availableDiagramPreviews, setAvailableDiagramPreviews] = useState<ScopedDiagramPreview[]>(
    []
  );
  const diagramConversationKey = `${isTemporaryChat ? "temporary" : "saved"}:${activeConversationId}`;
  const [diagramPreviewWidth, setDiagramPreviewWidth] = useState<number | null>(null);
  const [diagramPreviewZoom, setDiagramPreviewZoom] = useState(1);
  const [diagramPreviewIsFit, setDiagramPreviewIsFit] = useState(true);
  const [diagramPreviewFullscreen, setDiagramPreviewFullscreen] = useState(false);
  const previewViewportRef = useRef<HTMLDivElement | null>(null);
  const previewGraphicRef = useRef<HTMLDivElement | null>(null);
  const previewPanRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const previewSplitRef = useRef<HTMLDivElement | null>(null);
  const previewResizeRef = useRef<{ pointerX: number; width: number } | null>(null);
  const getDefaultPreviewWidth = useCallback(() => {
    const availableWidth =
      previewSplitRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    const minMainWidth = Math.min(380, availableWidth * 0.55);
    const maxPanelWidth = Math.max(0, availableWidth - minMainWidth);
    return Math.min(
      maxPanelWidth,
      Math.max(Math.min(280, maxPanelWidth), availableWidth * 0.48, 360),
      680
    );
  }, []);
  const getPreviewWidthBounds = useCallback(() => {
    const availableWidth =
      previewSplitRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    const defaultWidth = getDefaultPreviewWidth();
    const minMainWidth = Math.min(380, availableWidth * 0.55);
    const max = Math.max(
      defaultWidth,
      Math.min(defaultWidth * 1.3, availableWidth - minMainWidth, 884)
    );
    const min = Math.min(
      defaultWidth,
      Math.max(Math.min(280, max), Math.min(360, availableWidth * 0.36))
    );
    return { min, max };
  }, [getDefaultPreviewWidth]);
  const handlePreviewResizeStart = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const { min, max } = getPreviewWidthBounds();
      const width = Math.max(min, Math.min(max, diagramPreviewWidth ?? getDefaultPreviewWidth()));
      previewResizeRef.current = { pointerX: event.clientX, width };
      setDiagramPreviewWidth(width);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [diagramPreviewWidth, getDefaultPreviewWidth, getPreviewWidthBounds]
  );
  const handlePreviewResizeMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const start = previewResizeRef.current;
      if (!start) return;
      const { min, max } = getPreviewWidthBounds();
      setDiagramPreviewWidth(
        Math.max(min, Math.min(max, start.width + start.pointerX - event.clientX))
      );
    },
    [getPreviewWidthBounds]
  );
  const handlePreviewResizeEnd = useCallback(() => {
    previewResizeRef.current = null;
  }, []);
  const registerDiagramPreview = useCallback(
    (preview: DiagramPreview) => {
      setAvailableDiagramPreviews((current) => {
        const existingIndex = current.findIndex(
          (item) =>
            item.conversationKey === diagramConversationKey && item.preview.id === preview.id
        );
        if (existingIndex === -1)
          return [...current, { conversationKey: diagramConversationKey, preview }];
        const existing = current[existingIndex].preview;
        if (
          existing.source === preview.source &&
          existing.svg === preview.svg &&
          existing.title === preview.title
        )
          return current;
        return current.map((item, index) =>
          index === existingIndex ? { conversationKey: diagramConversationKey, preview } : item
        );
      });
    },
    [diagramConversationKey]
  );
  const openDiagramPreview = useCallback(
    (preview: DiagramPreview) => {
      registerDiagramPreview(preview);
      setDiagramPreview(preview);
    },
    [registerDiagramPreview]
  );
  const updateDiagramPreviewSource = useCallback(
    async (source: string) => {
      const current = diagramPreview;
      if (!current) return;
      const svg = await current.renderSource(source);
      const updated = { ...current, source, svg };
      setDiagramPreview((active) => (active?.id === current.id ? updated : active));
      setAvailableDiagramPreviews((items) =>
        items.map((item) =>
          item.conversationKey === diagramConversationKey && item.preview.id === current.id
            ? { ...item, preview: updated }
            : item
        )
      );
    },
    [diagramConversationKey, diagramPreview]
  );
  const closeDiagramPreview = useCallback(() => {
    setDiagramPreview(null);
    setDiagramPreviewFullscreen(false);
  }, []);
  const fitPreviewToView = useCallback(() => {
    const viewport = previewViewportRef.current;
    const svg = previewGraphicRef.current?.querySelector("svg");
    const values = svg
      ?.getAttribute("viewBox")
      ?.trim()
      .split(/[\s,]+/)
      .map(Number);
    if (!viewport || !values || values.length !== 4 || !values[2] || !values[3]) return;
    const availableWidth = Math.max(1, viewport.clientWidth - 40);
    const availableHeight = Math.max(1, viewport.clientHeight - 40);
    const diagramHeightAtFullWidth = (availableWidth * values[3]) / values[2];
    const heightFitScale = availableHeight / diagramHeightAtFullWidth;
    const readableScale =
      diagramHeightAtFullWidth < 260
        ? Math.min(1.6, Math.max(1, 260 / diagramHeightAtFullWidth))
        : 1;
    const fitScale = Math.max(0.4, Math.min(readableScale, heightFitScale));
    setDiagramPreviewZoom(Number(fitScale.toFixed(2)));
    setDiagramPreviewIsFit(true);
    viewport.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, []);
  const diagramPreviewController = useMemo(
    () => ({
      activeDiagramId: diagramPreview?.id ?? null,
      availableDiagrams: availableDiagramPreviews
        .filter((item) => item.conversationKey === diagramConversationKey)
        .map((item) => item.preview),
      register: registerDiagramPreview,
      open: openDiagramPreview,
      close: closeDiagramPreview,
    }),
    [
      availableDiagramPreviews,
      closeDiagramPreview,
      diagramConversationKey,
      diagramPreview?.id,
      openDiagramPreview,
      registerDiagramPreview,
    ]
  );
  const [temporaryMessages, setTemporaryMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (!isThinking || !currentRunKey) return;

    const updateElapsedTime = () => {
      chatRunStore.updateElapsed(currentRunKey);
    };
    updateElapsedTime();
    const timer = window.setInterval(updateElapsedTime, 250);
    return () => window.clearInterval(timer);
  }, [currentRunKey, isThinking]);

  // Cleared all dummy chats: Start fresh with an empty list
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loadedConversationsUserId, setLoadedConversationsUserId] = useState<string | null>(null);
  const conversationsReady = loadedConversationsUserId === currentUserId;
  const visibleConversations = useMemo(
    () => (conversationsReady ? conversations : []),
    [conversationsReady, conversations]
  );
  const conversationsWithRunStatus = useMemo(
    () =>
      visibleConversations.map((conversation) => {
        const run = chatRunSnapshots.find(
          (candidate) =>
            candidate.conversationId === conversation.id || candidate.runKey === conversation.id
        );
        return {
          ...conversation,
          isLoading: conversation.isLoading || run?.status === "streaming",
          hasDot: conversation.hasDot || run?.hasUnreadCompletion === true,
        };
      }),
    [chatRunSnapshots, visibleConversations]
  );
  const [enabledSkills, setEnabledSkills] = useState<SkillItem[]>([]);
  const [isSkillsModalOpen, setIsSkillsModalOpen] = useState(false);

  useLayoutEffect(() => {
    setAvailableDiagramPreviews((current) =>
      current.filter((item) => item.conversationKey === diagramConversationKey)
    );
  }, [diagramConversationKey]);

  useEffect(() => {
    closeDiagramPreview();
  }, [activeConversationId, closeDiagramPreview, isTemporaryChat]);

  useEffect(() => {
    if (!diagramPreview) return;
    setDiagramPreviewZoom(1);
    setDiagramPreviewIsFit(true);
    const resize = () => {
      const { min, max } = getPreviewWidthBounds();
      setDiagramPreviewWidth((current) =>
        Math.max(min, Math.min(max, current ?? getDefaultPreviewWidth()))
      );
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [diagramPreview, getDefaultPreviewWidth, getPreviewWidthBounds]);

  useEffect(() => {
    if (!diagramPreview || !diagramPreviewIsFit) return;
    const viewport = previewViewportRef.current;
    if (!viewport) return;
    const frame = window.requestAnimationFrame(fitPreviewToView);
    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(fitPreviewToView);
    });
    observer.observe(viewport);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [diagramPreview, diagramPreviewFullscreen, diagramPreviewIsFit, fitPreviewToView]);

  useEffect(() => {
    if (!diagramPreview) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (diagramPreviewFullscreen) {
        setDiagramPreviewFullscreen(false);
      } else {
        closeDiagramPreview();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [closeDiagramPreview, diagramPreview, diagramPreviewFullscreen]);

  useEffect(() => {
    let cancelled = false;
    const targetId = activeConversationId || "guest-chat";
    getConversationSkills(targetId, user?.uid)
      .then((skills) => {
        if (!cancelled) setEnabledSkills(skills);
      })
      .catch(() => {
        if (!cancelled) setEnabledSkills([]);
      });
    return () => {
      cancelled = true;
      for (const url of attachmentPreviewUrlsRef.current) URL.revokeObjectURL(url);
      attachmentPreviewUrlsRef.current.clear();
      attachmentPreviewRequestsRef.current.clear();
      attachmentPreviewCacheRef.current.clear();
    };
  }, [activeConversationId, user?.uid]);

  useEffect(() => {
    chatRunStore.setIdentity(currentUserId);
    setConversations([]);
    setActiveConversationId("");
    setLoadedConversationsUserId(null);
    setTemporaryMessages([]);
    setIsTemporaryChat(false);
    setEnabledSkills([]);
    if (!currentUserId) {
      setLoadedConversationsUserId(null);
      return;
    }
    const userId = currentUserId;
    let cancelled = false;
    setLoadedConversationsUserId(userId);
    void (async () => {
      try {
        const response = await authenticatedChatFetch("/api/conversations", {}, userId);
        if (!response.ok) return;
        const data = (await response.json()) as {
          conversations: Array<{
            id: string;
            title: string;
            model: string;
            isPinned: boolean;
            isArchived: boolean;
            updatedAt: number;
          }>;
        };
        const loaded = await Promise.all(
          data.conversations.map(async (summary) => {
            const detailResponse = await authenticatedChatFetch(
              `/api/conversations/${encodeURIComponent(summary.id)}`,
              {},
              userId
            );
            if (!detailResponse.ok) {
              return {
                ...summary,
                lastUpdated: new Date(summary.updatedAt).toISOString(),
                messages: [] as ChatMessage[],
              };
            }
            const detail = (await detailResponse.json()) as {
              conversation: {
                messages: Array<{
                  id: string;
                  role: "user" | "assistant";
                  content: string;
                  createdAt: number;
                  metadata: Record<string, unknown>;
                }>;
              };
            };
            const messages = detail.conversation.messages.map((message) => {
              const attachments = message.metadata["attachments"];
              return {
                ...message.metadata,
                id: message.id,
                role: message.role,
                content: message.content,
                timestamp: new Date(message.createdAt).toISOString(),
                ...(attachments ? { attachments } : {}),
              } as ChatMessage;
            });
            return {
              ...summary,
              lastUpdated: new Date(summary.updatedAt).toISOString(),
              messages,
            };
          })
        );
        if (!cancelled) {
          setConversations(loaded);
          setActiveConversationId(loaded[0]?.id || "");
          if (loaded[0]?.model) setSelectedModel(getSelectableChatModel(loaded[0].model));
        }
      } catch {
        /* offline state remains usable as temporary local chat */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const activeConversation = useMemo(() => {
    return visibleConversations.find((c) => c.id === activeConversationId) || null;
  }, [visibleConversations, activeConversationId]);

  const loadAttachmentPreview = useCallback(
    (messageId: string, attachmentIndex: number, storagePath: string, mimeType: string) => {
      const conversationId = activeConversationId;
      const userId = user?.uid;
      if (!userId || !conversationId || isTemporaryChat || isDraftConversationId(conversationId)) {
        return Promise.resolve(undefined);
      }
      const requestKey = `${conversationId}:${messageId}:${attachmentIndex}:${storagePath}`;
      const cached = attachmentPreviewCacheRef.current.get(requestKey);
      if (cached) return Promise.resolve(cached);
      const existing = attachmentPreviewRequestsRef.current.get(requestKey);
      if (existing) return existing;

      const request = Promise.resolve().then(async () => {
        try {
          const response = await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/attachments/${attachmentIndex}`,
            {},
            userId
          );
          if (
            !response.ok ||
            activeConversationIdRef.current !== conversationId ||
            currentUserIdRef.current !== userId
          ) {
            return undefined;
          }
          const blob = await response.blob();
          if (
            activeConversationIdRef.current !== conversationId ||
            currentUserIdRef.current !== userId
          ) {
            return undefined;
          }
          const previewUrl = URL.createObjectURL(blob);
          attachmentPreviewUrlsRef.current.add(previewUrl);
          attachmentPreviewCacheRef.current.set(requestKey, previewUrl);
          return previewUrl;
        } catch {
          return undefined;
        } finally {
          if (attachmentPreviewRequestsRef.current.get(requestKey) === request) {
            attachmentPreviewRequestsRef.current.delete(requestKey);
          }
        }
      });
      attachmentPreviewRequestsRef.current.set(requestKey, request);
      return request;
    },
    [activeConversationId, isTemporaryChat, user?.uid]
  );

  // Keyboard navigation: Escape key closes layered elements cleanly
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector('[data-benchmark-modal="open"]')) return;
        if (isSidebarOpen && window.matchMedia("(max-width: 639px)").matches) {
          e.stopPropagation();
          setIsSidebarOpen(false);
          return;
        }
        if (document.querySelector('[data-roadmap-detail-open="true"]')) return;
        if (activeView !== "chat") {
          e.stopPropagation();
          handleSidebarBack();
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, isSidebarOpen, activeView, handleSidebarBack]);

  // Handle + New chat
  const handleNewChat = useCallback(() => {
    setActiveView("chat");
    const newId = `draft:${crypto.randomUUID()}`;
    const newChat: ChatConversation = {
      id: newId,
      title: "New chat",
      model: selectedModel,
      messages: [],
    };
    // Show the empty chat immediately. The conversation is persisted when its first message is sent.
    setConversations((prev) => [
      newChat,
      ...prev.filter(
        (conversation) => conversation.messages.length > 0 || !isDraftConversationId(conversation.id)
      ),
    ]);
    setActiveConversationId(newId);
  }, [selectedModel]);

  // Server-backed conversation actions only update local state after the server confirms them.
  const updateConversation = useCallback(
    async (
      id: string,
      changes: Partial<Pick<ChatConversation, "isPinned" | "title" | "isArchived">>
    ) => {
      try {
        if (user && !isDraftConversationId(id)) {
          const response = await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(changes),
            },
            user.uid
          );
          if (!response.ok) throw new Error("Conversation update was rejected");
        }
        setConversations((previous) =>
          previous.map((conversation) =>
            conversation.id === id ? { ...conversation, ...changes } : conversation
          )
        );
        setRetryActionError("");
      } catch {
        setRetryActionError("This chat could not be updated. Check your connection and try again.");
      }
    },
    [user]
  );

  // Handle Pin conversation
  const handlePinConversation = useCallback(
    (id: string) => {
      const current = conversations.find((conversation) => conversation.id === id);
      if (current) void updateConversation(id, { isPinned: !current.isPinned });
    },
    [conversations, updateConversation]
  );

  // Handle Rename conversation
  const handleRenameConversation = useCallback(
    (id: string, newTitle: string) => {
      void updateConversation(id, { title: newTitle });
    },
    [updateConversation]
  );

  // Handle Archive conversation
  const handleArchiveConversation = useCallback(
    (id: string) => {
      void updateConversation(id, { isArchived: true });
    },
    [updateConversation]
  );

  const handleRestoreConversation = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        if (user && !isDraftConversationId(id)) {
          const response = await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isArchived: false }),
            },
            user.uid
          );
          if (!response.ok) return false;
        }
        setConversations((previous) =>
          previous.map((conversation) =>
            conversation.id === id ? { ...conversation, isArchived: false } : conversation
          )
        );
        return true;
      } catch {
        return false;
      }
    },
    [user]
  );

  const handleOpenArchivedConversation = useCallback(
    async (id: string): Promise<boolean> => {
      if (!(await handleRestoreConversation(id))) return false;
      setIsTemporaryChat(false);
      chatRunStore.clearUnread(id);
      setActiveConversationId(id);
      const conversation = conversations.find((item) => item.id === id);
      if (conversation?.model) setSelectedModel(getSelectableChatModel(conversation.model));
      handleSelectView("chat");
      return true;
    },
    [conversations, handleRestoreConversation, handleSelectView]
  );

  const stopGeneration = useCallback(() => {
    if (!currentRunKey) return;
    chatRunStore.stopRun(currentRunKey);
  }, [currentRunKey]);

  // Handle BYOK routing and stream each chat turn into the active conversation.
  const handleSendMessage = useCallback(
    async (
      text: string,
      model: AiModelId,
      effort: EffortLevel = "Medium",
      priorMessagesOverride?: ChatMessage[],
      attachments: ChatAttachmentFile[] = []
    ) => {
      let targetId = activeConversationId;
      const existingTarget = conversations.find((conversation) => conversation.id === targetId);
      const isEmptyLocalDraft = Boolean(
        targetId && isDraftConversationId(targetId) && existingTarget?.messages.length === 0
      );
      const startsNewConversation = Boolean(
        !isTemporaryChat && (!targetId || !existingTarget || isEmptyLocalDraft)
      );
      if (startsNewConversation && !(targetId && isDraftConversationId(targetId))) {
        targetId = `draft:${crypto.randomUUID()}`;
      }
      let runKey = isTemporaryChat ? temporaryRunKey : targetId;
      if (!runKey) {
        runKey = `draft:${crypto.randomUUID()}`;
        targetId = runKey;
      }
      setDiagramPreview(null);
      const ownerUserId = user?.uid ?? null;
      const controller = new AbortController();
      const startedAt = Date.now();
      const runStart = chatRunStore.startRun({
        runKey,
        conversationId:
          isTemporaryChat || isDraftConversationId(runKey) ? null : runKey,
        ownerUserId,
        abortController: controller,
        startedAt,
      });
      if (!runStart.ok) {
        setComposerDraftPrompt(text);
        setComposerDraftNonce((nonce) => nonce + 1);
        return;
      }
      chatRunStore.updateRun(runKey, (run) => ({
        ...run,
        thinkingProgress: getInitialChatProgress(),
        clarificationRequest: null,
        visualRepairStatus: null,
        imageUploadProgress: null,
        saveMessageWarning: null,
        isResponding: false,
      }));
      let requestProgress: LiveChatProgress = getInitialChatProgress();
      const generationStartMs = startedAt;
      chatRunStore.updateElapsed(runKey, startedAt + 1000);
      const requestTimeoutId: ReturnType<typeof setTimeout> = setTimeout(
        () => controller.abort(),
        90000
      );
      const stoppedForIdentityChange = () => {
        if (currentUserIdRef.current === ownerUserId) return false;
        clearTimeout(requestTimeoutId);
        return true;
      };
      let pendingStreamMessageId: string | null = null;
      let streamedAssistantMessage: ChatMessage | null = null;
      let userMessageSavePromise: Promise<void> | null = null;
      let userMessageWasSaved = false;
      let flushPendingStreamText = () => {};
      let cancelPendingStreamText = () => {};

      try {
        if (import.meta.env.DEV) {
          performance.clearMarks("chat:send-click");
          performance.clearMarks("chat:user-message-rendered");
          performance.clearMarks("chat:conversation-created");
          performance.clearMarks("chat:stream-headers-received");
          performance.clearMarks("chat:first-token-rendered");
          performance.mark("chat:send-click");
        }
        setRetryActionError("");
        const userMessage: ChatMessage = {
          id: `msg-u-${crypto.randomUUID()}`,
          role: "user",
          content: text,
          timestamp: new Date().toISOString(),
          ...(attachments.length > 0
            ? {
                attachments: attachments.map(
                  ({ id, name, size, type, previewUrl, base64Data, mimeType }) => ({
                    id: id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    name,
                    size,
                    type,
                    previewUrl:
                      previewUrl ||
                      (base64Data
                        ? `data:${mimeType || type || "image/jpeg"};base64,${base64Data}`
                        : undefined),
                    base64Data,
                    mimeType,
                  })
                ),
              }
            : {}),
        };
        const optimisticAssistantMessage: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: "assistant",
          content: "",
          timestamp: new Date().toISOString(),
          isStreaming: true,
        };
        pendingStreamMessageId = optimisticAssistantMessage.id;
        streamedAssistantMessage = optimisticAssistantMessage;
        const imageCount = chatImageAttachments(attachments).length;
        if (imageCount > 0) {
          chatRunStore.updateRun(runKey, (run) => ({
            ...run,
            imageUploadProgress: { messageId: userMessage.id, total: imageCount, completed: 0 },
          }));
        }

        let isNewConversation = startsNewConversation;
        if (isTemporaryChat) {
          setTemporaryMessages((prev) => [
            ...(priorMessagesOverride ?? prev),
            userMessage,
            optimisticAssistantMessage,
          ]);
          if (import.meta.env.DEV) {
            requestAnimationFrame(() => performance.mark("chat:user-message-rendered"));
          }
        } else if (startsNewConversation) {
          const tempId = targetId;
          const newConv: ChatConversation = {
            id: tempId,
            title: text.slice(0, 24) + (text.length > 24 ? "..." : ""),
            model,
            messages: [...(priorMessagesOverride ?? []), userMessage, optimisticAssistantMessage],
          };
          // Optimistic update: make user message and thinking state immediately visible on screen (<16ms)
          setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== tempId)]);
          setActiveConversationId(tempId);
          if (import.meta.env.DEV) {
            requestAnimationFrame(() => performance.mark("chat:user-message-rendered"));
          }

          if (user) {
            let createdRealId: string | null = null;
            try {
              const created = await authenticatedChatFetch(
                "/api/conversations",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ title: text.slice(0, 200) || "New chat", model }),
                  signal: controller.signal,
                },
                user.uid
              );
              if (created.ok) {
                const data = (await created.json()) as { conversation: { id: string } };
                createdRealId = data.conversation.id;
                if (import.meta.env.DEV) {
                  performance.mark("chat:conversation-created");
                }
              } else {
                throw new Error("Failed to create conversation.");
              }
            } catch {
              if (stoppedForIdentityChange()) return;
              // Roll back the draft if the server could not create its persisted conversation.
              setConversations((prev) => prev.filter((c) => c.id !== tempId));
              setActiveConversationId((prev) => (prev === tempId ? "" : prev));
              setComposerDraftPrompt(text);
              setComposerDraftNonce((n) => n + 1);
              return;
            }

            if (stoppedForIdentityChange()) return;

            if (createdRealId) {
              const realId = createdRealId;
              targetId = realId;
              chatRunStore.promoteDraft(runKey, realId);
              runKey = realId;
              // Swap temporary client ID to real server ID without losing messages or stream state
              setConversations((prev) =>
                prev.map((c) => (c.id === tempId ? { ...c, id: realId } : c))
              );
              setActiveConversationId((prev) => (prev === tempId ? realId : prev));
            }
          }
        } else {
          setConversations((prev) =>
            prev.map((conv) => {
              if (conv.id === targetId) {
                const baseMessages = priorMessagesOverride ?? conv.messages;
                const isFirst = baseMessages.length === 0;
                return {
                  ...conv,
                  model,
                  title: isFirst ? text.slice(0, 24) + (text.length > 24 ? "..." : "") : conv.title,
                  messages: [...baseMessages, userMessage, optimisticAssistantMessage],
                };
              }
              return conv;
            })
          );
          if (import.meta.env.DEV) {
            requestAnimationFrame(() => performance.mark("chat:user-message-rendered"));
          }
        }
        if (import.meta.env.DEV && !isNewConversation) {
          performance.mark("chat:conversation-created");
        }
        if (user && !isTemporaryChat && !isDraftConversationId(targetId)) {
          const currentTargetId = targetId;
          const currentClientId = userMessage.id;
          const savePayload = {
            id: currentClientId,
            role: "user" as const,
            content: text,
            ...(userMessage.attachments?.length
              ? {
                  metadata: {
                    attachments: userMessage.attachments.map(
                      ({ id, name, size, type, mimeType }) => ({
                        id,
                        name,
                        size,
                        type,
                        mimeType,
                      })
                    ),
                  },
                }
              : {}),
          };

          userMessageSavePromise = (async () => {
            if (stoppedForIdentityChange()) return;

            // Pre-existing empty conversation title update if needed
            if (
              !isNewConversation &&
              (!activeConversation || activeConversation.messages.length === 0)
            ) {
              try {
                const titleResponse = await authenticatedChatFetch(
                  `/api/conversations/${encodeURIComponent(currentTargetId)}`,
                  {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ title: text.slice(0, 200) || "New chat" }),
                    signal: controller.signal,
                  },
                  user.uid
                );
                if (!titleResponse.ok) {
                  chatRunStore.updateRun(runKey, (run) => ({
                    ...run,
                    saveMessageWarning:
                      "This chat's title could not be updated, but your message is still being sent.",
                  }));
                }
              } catch (e) {
                if (!controller.signal.aborted) {
                  chatRunStore.updateRun(runKey, (run) => ({
                    ...run,
                    saveMessageWarning:
                      "This chat's title could not be updated, but your message is still being sent.",
                  }));
                }
                console.warn("Failed to update conversation title:", e);
              }
            }

            const attemptSave = async () => {
              const res = await authenticatedChatFetch(
                `/api/conversations/${encodeURIComponent(currentTargetId)}/messages`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(savePayload),
                  signal: chatRunStore.getIdentitySignal(ownerUserId),
                },
                user.uid
              );
              if (!res.ok) {
                throw new Error(`Failed to save user message: HTTP ${res.status}`);
              }
              return res;
            };

            let res: Response | null = null;
            try {
              res = await attemptSave();
            } catch (err) {
              console.warn("User message save failed, retrying in 1s...", err);
              await new Promise((resolve) => setTimeout(resolve, 1000));
              if (stoppedForIdentityChange()) return;
              try {
                res = await attemptSave();
              } catch (retryErr) {
                console.warn("User message save failed after retry:", retryErr);
                if (!stoppedForIdentityChange()) {
                  chatRunStore.updateRun(runKey, (run) => ({
                    ...run,
                    saveMessageWarning: "User message could not be saved to conversation history.",
                  }));
                }
                return;
              }
            }

            if (res && res.ok && !stoppedForIdentityChange()) {
              userMessageWasSaved = true;
              try {
                const savedData = (await res.json()) as {
                  message?: { id?: string };
                };
                if (stoppedForIdentityChange()) return;
                const savedId = savedData.message?.id;
                if (savedId) {
                  chatRunStore.updateRun(runKey, (run) => ({
                    ...run,
                    imageUploadProgress:
                      run.imageUploadProgress?.messageId === currentClientId
                        ? { ...run.imageUploadProgress, messageId: savedId }
                        : run.imageUploadProgress,
                  }));
                  userMessage.id = savedId;
                  setConversations((prev) =>
                    prev.map((conv) =>
                      conv.id === currentTargetId
                        ? {
                            ...conv,
                            messages: conv.messages.map((m) =>
                              m.id === currentClientId ? { ...m, id: savedId } : m
                            ),
                          }
                        : conv
                    )
                  );
                }
              } catch (e) {
                console.warn("Error parsing saved message response:", e);
              }
            }
          })();
          const pendingUserMessageSave = {
            conversationId: currentTargetId,
            persistedId: userMessageSavePromise.then(() =>
              userMessageWasSaved ? userMessage.id : null
            ),
          };
          pendingUserMessageSavesRef.current.set(currentClientId, pendingUserMessageSave);
          if (pendingUserMessageSavesRef.current.size > 100) {
            const oldestPendingSaveId = pendingUserMessageSavesRef.current.keys().next().value;
            if (oldestPendingSaveId) {
              pendingUserMessageSavesRef.current.delete(oldestPendingSaveId);
            }
          }
        }

        const priorMessages = priorMessagesOverride ??
          (isTemporaryChat ? temporaryMessages : existingTarget?.messages || []);

        // Resolve BYOK credentials for the selected model
        const providerConfig = getProviderChatRequestConfig(model, user?.uid ?? null);
        const { providerName, modelName } = providerConfig;

        let uploadedImageCount = 0;
        const imageAttachments = await Promise.all(
          chatImageAttachments(attachments).map(async (image) => {
            const blob = base64ToBlob(image.base64Data, image.mimeType);
            const storagePath = await uploadBlobForProcessing(
              blob,
              image.name || "chat-image",
              "image",
              user?.uid,
              controller.signal
            );
            uploadedImageCount += 1;
            chatRunStore.updateRun(runKey, (run) => ({
              ...run,
              imageUploadProgress: run.imageUploadProgress
                ? { ...run.imageUploadProgress, completed: uploadedImageCount }
                : null,
            }));
            return {
              id: image.id,
              name: image.name,
              size: image.size,
              mimeType: image.mimeType,
              storagePath,
            };
          })
        );
        if (controller.signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
        if (currentUserIdRef.current !== ownerUserId) return;
        if (
          imageAttachments.length > 0 &&
          user &&
          !isTemporaryChat &&
          targetId &&
          !isDraftConversationId(targetId) &&
          userMessageSavePromise
        ) {
          await userMessageSavePromise;
          if (userMessageWasSaved) {
            const durableAttachments = attachments.map((attachment) => {
              const uploadedImage = imageAttachments.find((image) => image.id === attachment.id);
              return {
                id: attachment.id,
                name: attachment.name,
                size: attachment.size,
                ...(attachment.type ? { type: attachment.type } : {}),
                ...(uploadedImage
                  ? {
                      mimeType: uploadedImage.mimeType,
                      storagePath: uploadedImage.storagePath,
                    }
                  : attachment.mimeType
                    ? { mimeType: attachment.mimeType }
                    : {}),
              };
            });
            const attachmentResponse = await authenticatedChatFetch(
              `/api/conversations/${encodeURIComponent(targetId)}/messages/${encodeURIComponent(userMessage.id)}/attachments`,
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ attachments: durableAttachments }),
                signal: chatRunStore.getIdentitySignal(ownerUserId),
              },
              user.uid
            );
            if (!attachmentResponse.ok) {
              chatRunStore.updateRun(runKey, (run) => ({
                ...run,
                saveMessageWarning:
                  "Your images were sent, but couldn’t be saved to this message’s history.",
              }));
            } else {
              setConversations((previous) =>
                previous.map((conversation) =>
                  conversation.id === targetId
                    ? {
                        ...conversation,
                        messages: conversation.messages.map((message) =>
                          message.id === userMessage.id
                            ? {
                                ...message,
                                attachments: durableAttachments.map((attachment) => ({
                                  ...attachment,
                                  previewUrl: userMessage.attachments?.find(
                                    (existing) => existing.id === attachment.id
                                  )?.previewUrl,
                                })),
                              }
                            : message
                        ),
                      }
                    : conversation
                )
              );
            }
          }
        }
        const body = JSON.stringify({
          ...(targetId ? { conversationId: targetId } : {}),
          messages: [...priorMessages, userMessage].map((message) => ({
            role: message.role,
            content: message.content,
          })),
          context: {
            docTitle,
            projectFiles: chatAttachmentsForContext(attachments),
            chapters: chapters.slice(0, 20).map((chapter) => ({
              title: chapter.merchant || `Chapter ${chapter.row}`,
              summary: chapter.category || "",
              pageRange: `Page ${chapter.printed_total || 1}`,
            })),
          },
          ...(imageAttachments.length > 0 ? { images: imageAttachments } : {}),
          model,
          ...providerConfig.customModelFields,
          effort,
          packageSkillIds: enabledSkills.map((skill) => skill.id),
        });
        const requestInit = {
          method: "POST",
          headers: providerConfig.headers,
          signal: controller.signal,
          body,
        };
        const response = user
          ? await authenticatedChatFetch("/api/chat/stream", requestInit, user.uid)
          : await fetch("/api/chat/stream", requestInit);
        if (import.meta.env.DEV) {
          performance.mark("chat:stream-headers-received");
        }
        if (currentUserIdRef.current !== ownerUserId) return;
        if (response.ok) {
          const msgId = optimisticAssistantMessage.id;
          pendingStreamMessageId = msgId;
          let assistantMessage = optimisticAssistantMessage;
          streamedAssistantMessage = assistantMessage;
          const updateAssistant = (patch: Partial<ChatMessage>) => {
            if (currentUserIdRef.current !== ownerUserId) return;
            assistantMessage = { ...assistantMessage, ...patch };
            streamedAssistantMessage = assistantMessage;
            chatRunStore.updateRun(runKey, (run) => ({
              ...run,
              streamingContent: assistantMessage.content,
            }));
            if (isTemporaryChat)
              setTemporaryMessages((prev) =>
                prev.map((m) => (m.id === msgId ? assistantMessage : m))
              );
            else
              setConversations((prev) =>
                prev.map((conv) =>
                  conv.id === targetId
                    ? {
                        ...conv,
                        messages: conv.messages.map((m) => (m.id === msgId ? assistantMessage : m)),
                      }
                    : conv
                )
              );
          };
          let queuedText = "";
          let rafId: number | null = null;
          let lastTickAt = 0;
          const CADENCE_MS = 25;

          const stepPacer = (now: number) => {
            rafId = null;
            if (!queuedText) return;

            const elapsed = now - lastTickAt;
            if (elapsed < CADENCE_MS) {
              rafId = window.requestAnimationFrame(stepPacer);
              return;
            }

            lastTickAt = now;
            const len = queuedText.length;
            const sliceSize =
              len <= 4
                ? len
                : len <= 16
                  ? Math.min(len, 4)
                  : len <= 60
                    ? Math.ceil(len / 3)
                    : Math.ceil(len / 2);

            const chunk = queuedText.slice(0, sliceSize);
            queuedText = queuedText.slice(sliceSize);
            updateAssistant({ content: assistantMessage.content + chunk });

            if (queuedText.length > 0) {
              rafId = window.requestAnimationFrame(stepPacer);
            }
          };

          flushPendingStreamText = () => {
            if (rafId !== null) {
              window.cancelAnimationFrame(rafId);
              rafId = null;
            }
            if (!queuedText) return;
            const remaining = queuedText;
            queuedText = "";
            updateAssistant({ content: assistantMessage.content + remaining });
          };

          cancelPendingStreamText = () => {
            if (rafId !== null) {
              window.cancelAnimationFrame(rafId);
              rafId = null;
            }
            queuedText = "";
          };

          const queueStreamText = (delta: string, flushNow = false) => {
            queuedText += delta;
            if (flushNow) {
              flushPendingStreamText();
            } else if (rafId === null) {
              rafId = window.requestAnimationFrame(stepPacer);
            }
          };
          let firstTokenAt: number | null = null;
          let clarificationReceived = false;
          const finalResponseContent = await consumeChatStream(
            response,
            (delta) => {
              if (!delta || currentUserIdRef.current !== ownerUserId) return;
              if (firstTokenAt === null) {
                firstTokenAt = Date.now();
                if (import.meta.env.DEV) {
                  requestAnimationFrame(() => {
                    performance.mark("chat:first-token-rendered");
                    printDevTimingReport();
                  });
                }
                const elapsedThinking = Math.max(
                  1,
                  Math.ceil((firstTokenAt - generationStartMs) / 1000)
                );
                chatRunStore.updateRun(runKey, (run) => ({
                  ...run,
                  elapsedSeconds: elapsedThinking,
                  isResponding: true,
                }));
                updateAssistant({ thinkingTime: `${elapsedThinking}s` });
                queueStreamText(delta);
                return;
              }
              queueStreamText(delta);
            },
            (event) => {
              if (currentUserIdRef.current !== ownerUserId) return;
              if (event.type === "ai-sdk-ui" && event.data.type === "reset-step") {
                cancelPendingStreamText();
                updateAssistant({
                  content: typeof event.data.content === "string" ? event.data.content : "",
                });
                return;
              }
              if (event.type === "done") {
                requestProgress =
                  applyChatProgressEvent(requestProgress, {
                    type: "done",
                    swarmState: event.data.swarmState,
                  }) ?? requestProgress;
                if (requestProgress.mode === "swarm") {
                  chatRunStore.updateRun(runKey, (run) => ({
                    ...run,
                    thinkingProgress: requestProgress,
                  }));
                }
                return;
              }
              if (event.type !== "progress") return;
              const repairStatus = extractVisualRepairStatus(event);
              if (repairStatus) {
                chatRunStore.updateRun(runKey, (run) => ({
                  ...run,
                  visualRepairStatus: repairStatus,
                }));
              }
              const clarification = parseChatClarificationRequest(event.data);
              if (clarification) {
                clarificationReceived = true;
                requestProgress = getInitialChatProgress();
                chatRunStore.updateRun(runKey, (run) => ({
                  ...run,
                  clarificationRequest: clarification,
                  thinkingProgress: null,
                  visualRepairStatus: null,
                  isResponding: true,
                }));
                return;
              }
              requestProgress =
                applyChatProgressEvent(requestProgress, event.data) ?? requestProgress;
              chatRunStore.updateRun(runKey, (run) => ({
                ...run,
                thinkingProgress: requestProgress,
              }));
            }
          );
          flushPendingStreamText();
          if (finalResponseContent !== assistantMessage.content) {
            updateAssistant({ content: finalResponseContent });
          }
          if (currentUserIdRef.current !== ownerUserId) return;
          if (clarificationReceived) {
            pendingStreamMessageId = null;
            if (isTemporaryChat) {
              setTemporaryMessages((prev) => prev.filter((message) => message.id !== msgId));
            } else {
              setConversations((prev) =>
                prev.map((conversation) =>
                  conversation.id === targetId
                    ? {
                        ...conversation,
                        messages: conversation.messages.filter((message) => message.id !== msgId),
                      }
                    : conversation
                )
              );
            }
            if (userMessageSavePromise) await userMessageSavePromise;
            chatRunStore.updateRun(runKey, (run) => ({ ...run, isResponding: false }));
            chatRunStore.completeRun(runKey, currentRunKeyRef.current);
            return;
          }
          const elapsedThinking = firstTokenAt
            ? Math.max(1, Math.ceil((firstTokenAt - generationStartMs) / 1000))
            : Math.max(1, Math.ceil((Date.now() - generationStartMs) / 1000));
          updateAssistant({
            isStreaming: false,
            timestamp: new Date().toISOString(),
            thinkingTime: `${elapsedThinking}s`,
            ...(requestProgress.mode === "tasks" ? { taskPlan: requestProgress.tasks } : {}),
            ...(requestProgress.mode === "swarm" ? { swarmState: requestProgress.swarm } : {}),
          });
          pendingStreamMessageId = null;
          chatRunStore.updateRun(runKey, (run) => ({ ...run, isResponding: false }));
          if (userMessageSavePromise) {
            await userMessageSavePromise;
          }
          if (
            user &&
            !isTemporaryChat &&
            !isDraftConversationId(targetId) &&
            assistantMessage.content
          ) {
            try {
              const saveResponse = await authenticatedChatFetch(
                `/api/conversations/${encodeURIComponent(targetId)}/messages`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    role: "assistant",
                    content: assistantMessage.content,
                    metadata: {
                      thinkingTime: assistantMessage.thinkingTime,
                      actionChips: assistantMessage.actionChips,
                      ...(requestProgress.mode === "swarm"
                        ? { swarmState: requestProgress.swarm }
                        : {}),
                      ...(assistantMessage.taskPlan ? { taskPlan: assistantMessage.taskPlan } : {}),
                    },
                  }),
                  signal: chatRunStore.getIdentitySignal(ownerUserId),
                },
                user.uid
              );
              if (!saveResponse.ok) {
                chatRunStore.updateRun(runKey, (run) => ({
                  ...run,
                  saveMessageWarning:
                    "Your reply is visible here, but could not be saved to chat history.",
                }));
              }
            } catch (error: unknown) {
              chatRunStore.updateRun(runKey, (run) => ({
                ...run,
                saveMessageWarning:
                  "Your reply is visible here, but could not be saved to chat history.",
              }));
              console.warn("Assistant response could not be saved to conversation history:", error);
            }
          }
          chatRunStore.completeRun(runKey, currentRunKeyRef.current);
        } else {
          const errData = await response.json().catch(() => ({}));
          if (currentUserIdRef.current !== ownerUserId) return;
          if (
            response.status === 401 &&
            typeof errData.error === "string" &&
            errData.error.startsWith("MISSING_API_KEY:")
          ) {
            const assistantMessage: ChatMessage = {
              ...optimisticAssistantMessage,
              role: "assistant",
              content: `**${providerName} key unavailable**\n\nThe saved key could not be loaded for this request. Retry once; if it continues, check the provider connection in Customize → Providers.`,
              timestamp: new Date().toISOString(),
              isStreaming: false,
              actionChips: ["Check provider connection"],
              retryPayload: { prompt: text, model, effort, attachments },
            };

            if (isTemporaryChat) {
              setTemporaryMessages((prev) =>
                prev.map((message) =>
                  message.id === optimisticAssistantMessage.id ? assistantMessage : message
                )
              );
            } else {
              setConversations((prev) =>
                prev.map((conv) =>
                  conv.id === targetId
                    ? {
                        ...conv,
                        messages: conv.messages.map((message) =>
                          message.id === optimisticAssistantMessage.id ? assistantMessage : message
                        ),
                      }
                    : conv
                )
              );
            }
            pendingStreamMessageId = null;
            return;
          }
          const validationDetails = Array.isArray(errData.details)
            ? errData.details
                .map((detail: { path?: unknown; message?: unknown }) =>
                  [detail.path, detail.message].filter(Boolean).join(": ")
                )
                .filter(Boolean)
                .join("; ")
            : "";
          throw new Error(
            [formatChatRequestError(errData, response.status), validationDetails]
              .filter(Boolean)
              .join("\n")
          );
        }
      } catch (error: unknown) {
        if (currentUserIdRef.current !== ownerUserId) return;
        flushPendingStreamText();
        chatRunStore.updateRun(runKey, (run) => ({ ...run, clarificationRequest: null }));
        const elapsedSeconds = Math.max(1, Math.ceil((Date.now() - generationStartMs) / 1000));
        if (chatRunStore.getRun(runKey)?.status === "stopped") {
          if (streamedAssistantMessage) {
            if (!streamedAssistantMessage.content.trim() && requestProgress.mode !== "swarm") {
              if (isTemporaryChat) {
                setTemporaryMessages((previous) =>
                  previous.filter((message) => message.id !== streamedAssistantMessage?.id)
                );
              } else {
                setConversations((previous) =>
                  previous.map((conversation) =>
                    conversation.id === targetId
                      ? {
                          ...conversation,
                          messages: conversation.messages.filter(
                            (message) => message.id !== streamedAssistantMessage?.id
                          ),
                        }
                      : conversation
                  )
                );
              }
              return;
            }
            const stoppedMessage: ChatMessage = {
              ...streamedAssistantMessage,
              isStreaming: false,
              timestamp: new Date().toISOString(),
              generationStatus: "stopped",
              thinkingTime: streamedAssistantMessage.thinkingTime ?? `${elapsedSeconds}s`,
              ...(requestProgress.mode === "tasks" ? { taskPlan: requestProgress.tasks } : {}),
              ...(requestProgress.mode === "swarm"
                ? { swarmState: { ...requestProgress.swarm, phase: "cancelled" as const } }
                : {}),
              retryPayload: { prompt: text, model, effort, attachments },
            };
            if (isTemporaryChat) {
              setTemporaryMessages((prev) =>
                prev.map((message) => (message.id === stoppedMessage.id ? stoppedMessage : message))
              );
            } else {
              setConversations((prev) =>
                prev.map((conversation) =>
                  conversation.id === targetId
                    ? {
                        ...conversation,
                        messages: conversation.messages.map((message) =>
                          message.id === stoppedMessage.id ? stoppedMessage : message
                        ),
                      }
                    : conversation
                )
              );
              if (user && !isDraftConversationId(targetId) && stoppedMessage.content) {
                if (userMessageSavePromise) {
                  await userMessageSavePromise;
                }
                await authenticatedChatFetch(
                  `/api/conversations/${encodeURIComponent(targetId)}/messages`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      role: "assistant",
                      content: stoppedMessage.content,
                      metadata: {
                        thinkingTime: stoppedMessage.thinkingTime,
                        ...(stoppedMessage.taskPlan ? { taskPlan: stoppedMessage.taskPlan } : {}),
                        ...(stoppedMessage.swarmState
                          ? { swarmState: stoppedMessage.swarmState }
                          : {}),
                      },
                    }),
                    signal: chatRunStore.getIdentitySignal(ownerUserId),
                  },
                  user.uid
                ).catch(() => undefined);
              }
            }
          }
          return;
        }
        const errorMessage =
          error instanceof Error
            ? error.name === "AbortError"
              ? "The chat request was cancelled or timed out. Please try again."
              : error.message
            : "Chat service unavailable. Please try again.";

        const errorAssistantMessage: ChatMessage = {
          ...(streamedAssistantMessage ?? {}),
          id: pendingStreamMessageId ?? streamedAssistantMessage?.id ?? `msg-a-${Date.now()}`,
          role: "assistant",
          content: streamedAssistantMessage?.content
            ? `${streamedAssistantMessage.content}\n\n_Response stopped early: ${errorMessage}_`
            : `I couldn’t get a response from the model. ${errorMessage}`,
          timestamp: new Date().toISOString(),
          isStreaming: false,
          generationStatus: "error",
          ...(requestProgress.mode === "tasks" ? { taskPlan: requestProgress.tasks } : {}),
          ...(requestProgress.mode === "swarm"
            ? {
                swarmState: {
                  ...requestProgress.swarm,
                  phase:
                    requestProgress.swarm.phase === "completed" ||
                    requestProgress.swarm.phase === "failed" ||
                    requestProgress.swarm.phase === "cancelled"
                      ? requestProgress.swarm.phase
                      : error instanceof Error && error.name === "AbortError"
                        ? "cancelled"
                        : "failed",
                },
              }
            : {}),
          retryPayload: { prompt: text, model, effort, attachments },
        };

        if (pendingStreamMessageId) {
          if (isTemporaryChat) {
            setTemporaryMessages((prev) =>
              prev.map((message) =>
                message.id === pendingStreamMessageId ? errorAssistantMessage : message
              )
            );
          } else {
            setConversations((prev) =>
              prev.map((conv) =>
                conv.id === targetId
                  ? {
                      ...conv,
                      messages: conv.messages.map((message) =>
                        message.id === pendingStreamMessageId ? errorAssistantMessage : message
                      ),
                    }
                  : conv
              )
            );
          }
        }
        if (
          user &&
          !isTemporaryChat &&
          !isDraftConversationId(targetId) &&
          requestProgress.mode === "swarm" &&
          errorAssistantMessage.content
        ) {
          if (userMessageSavePromise) await userMessageSavePromise;
          await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(targetId)}/messages`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                role: "assistant",
                content: errorAssistantMessage.content,
                metadata: {
                  generationStatus: "error",
                  swarmState: errorAssistantMessage.swarmState,
                  thinkingTime: `${elapsedSeconds}s`,
                },
              }),
              signal: chatRunStore.getIdentitySignal(ownerUserId),
            },
            user.uid
          ).catch(() => undefined);
        }
        chatRunStore.failRun(runKey, errorMessage);
      } finally {
        cancelPendingStreamText();
        if (requestTimeoutId) clearTimeout(requestTimeoutId);
        if (currentUserIdRef.current === ownerUserId) {
          chatRunStore.clearUploadProgress(runKey);
          const run = chatRunStore.getRun(runKey);
          if (run?.status === "streaming") {
            chatRunStore.failRun(runKey, run.error ?? "The chat stream ended before completion.");
          }
          chatRunStore.settleRun(runKey);
        }
      }
    },
    [
      activeConversation,
      activeConversationId,
      chapters,
      conversations,
      docTitle,
      isTemporaryChat,
      temporaryRunKey,
      temporaryMessages,
      user,
      enabledSkills,
    ]
  );

  const currentMessages = useMemo(
    () => (isTemporaryChat ? temporaryMessages : (activeConversation?.messages ?? [])),
    [isTemporaryChat, temporaryMessages, activeConversation?.messages]
  );
  const isEmptyChat = currentMessages.length === 0 && !isThinking;
  const handleModelChange = useCallback(
    (model: AiModelId) => {
      setSelectedModel(model);
      if (!isTemporaryChat && activeConversationId) {
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === activeConversationId ? { ...conversation, model } : conversation
          )
        );
        if (user && !isDraftConversationId(activeConversationId)) {
          void authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(activeConversationId)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ model }),
            },
            user.uid
          ).catch(() => undefined);
        }
      }
    },
    [activeConversationId, isTemporaryChat, user]
  );

  const handleEditMessage = useCallback(
    async (messageId: string, newContent: string) => {
      const messageIndex = currentMessages.findIndex((message) => message.id === messageId);
      if (messageIndex < 0) return;
      const messageToEdit = currentMessages[messageIndex];
      const priorMessages = currentMessages.slice(0, messageIndex);
      if (isTemporaryChat) {
        setTemporaryMessages(priorMessages);
      } else if (activeConversation) {
        setConversations((prev) =>
          prev.map((conversation) =>
            conversation.id === activeConversation.id
              ? { ...conversation, messages: priorMessages }
              : conversation
          )
        );
        if (user && !isDraftConversationId(activeConversation.id)) {
          await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(activeConversation.id)}/messages/${encodeURIComponent(messageId)}`,
            { method: "DELETE" },
            user.uid
          ).catch(() => undefined);
        }
      }
      const attachmentsToPass: ChatAttachmentFile[] | undefined = messageToEdit?.attachments?.map(
        (a) => ({
          id: a.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: a.name,
          size: a.size,
          type: a.type,
          uploadedAt: a.uploadedAt,
          content: a.content,
          base64Data: a.base64Data,
          mimeType: a.mimeType,
          previewUrl: a.previewUrl,
        })
      );
      await handleSendMessage(
        newContent,
        selectedModel,
        "Medium",
        priorMessages,
        attachmentsToPass
      );
    },
    [activeConversation, currentMessages, handleSendMessage, isTemporaryChat, selectedModel, user]
  );

  const handleSaveAssistantArtifact = useCallback(
    async (message: ChatMessage) => {
      const messageIndex = currentMessages.findIndex((item) => item.id === message.id);
      const previousUserMessage = currentMessages
        .slice(0, messageIndex)
        .reverse()
        .find((item) => item.role === "user")?.content;
      const { extractArtifactDraftFromAssistantMessage } =
        await import("../../artifacts/utils/artifactFormats");
      const { category, language, content, title } = extractArtifactDraftFromAssistantMessage(
        message.content,
        previousUserMessage
      );
      const { persistArtifactItem } = await import("../../artifacts");
      const { modelName } = getKeyForModel(selectedModel, user?.uid ?? null);
      await persistArtifactItem(
        {
          title,
          category,
          content,
          language,
          modelUsed: modelName,
          isShared: false,
        },
        user?.uid ?? null
      );
    },
    [currentMessages, selectedModel, user?.uid]
  );

  if (!isOpen) return null;
  return (
    <div
      ref={chatDialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Chat"
      tabIndex={-1}
      className="fixed inset-0 z-50 bg-white flex font-sans select-none overflow-hidden text-neutral-900 animate-in fade-in duration-150 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* Left history and navigation drawer */}
      <ChatSidebar
        conversations={conversationsWithRunStatus}
        activeConversationId={isTemporaryChat ? "" : activeConversationId}
        onSelectConversation={(id) => {
          setIsTemporaryChat(false);
          chatRunStore.clearUnread(id);
          setActiveConversationId(id);
          const conversation = visibleConversations.find((item) => item.id === id);
          if (conversation?.model) setSelectedModel(getSelectableChatModel(conversation.model));
        }}
        onNewChat={() => {
          setIsTemporaryChat(false);
          void handleNewChat();
        }}
        onBack={handleSidebarBack}
        isOpen={isSidebarOpen}
        onToggleOpen={() => setIsSidebarOpen((v) => !v)}
        onDeleteConversation={(id, e) => {
          e.stopPropagation();
          if (user && !isDraftConversationId(id))
            void authenticatedChatFetch(
              `/api/conversations/${encodeURIComponent(id)}`,
              {
                method: "DELETE",
              },
              user.uid
            );
          setConversations((prev) => prev.filter((c) => c.id !== id));
          if (activeConversationId === id) {
            const remaining = visibleConversations.filter((c) => c.id !== id);
            setActiveConversationId(remaining[0]?.id || "");
          }
        }}
        onPinConversation={handlePinConversation}
        onRenameConversation={handleRenameConversation}
        onArchiveConversation={handleArchiveConversation}
        onOpenScheduledTasks={handleOpenScheduledTasks}
        activeView={activeView}
        onSelectView={handleSelectView}
      />

      <ChatWorkspaceScreens
        activeView={activeView}
        customizeInitialCategory={customizeInitialCategory}
        projectsNavKey={projectsNavKey}
        benchmarksNavKey={benchmarksNavKey}
        isScheduledTasksOpen={isScheduledTasksInternalOpen}
        conversations={conversationsWithRunStatus}
        onSelectView={handleSelectView}
        onRestoreConversation={handleRestoreConversation}
        onOpenArchivedConversation={handleOpenArchivedConversation}
        onNavigateToChat={(prompt) => {
          setComposerDraftPrompt(prompt || "");
          setComposerDraftNonce((n) => n + 1);
          handleSelectView("chat");
        }}
        onCloseScheduledTasks={() => setIsScheduledTasksInternalOpen(false)}
        onOpenProviders={handleOpenProvidersTab}
        onOpenSkills={handleOpenSkillsTab}
        onOpenProjects={() => handleSelectView("projects")}
        onOpenPlugins={() => handleSelectView("plugins")}
        onOpenBenchmarks={() => handleSelectView("benchmarks")}
        onOpenArtifacts={() => handleSelectView("artifacts")}
      />

      {isSidebarOpen && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(false)}
          aria-label="Close navigation"
          className="absolute inset-0 z-30 bg-neutral-950/20 backdrop-blur-[1px] sm:hidden"
        />
      )}

      {!isSidebarOpen && activeView !== "chat" && activeView !== "chapters" && (
        <button
          type="button"
          onClick={() => setIsSidebarOpen(true)}
          title="Open sidebar"
          aria-label="Open sidebar"
          className="fixed top-2.5 left-3 sm:left-[64px] z-30 h-11 w-11 md:h-8 md:w-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0 bg-transparent shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <PanelLeft size={16} strokeWidth={1.75} />
        </button>
      )}

      {activeView === "chat" ? (
        <main
          aria-label="Chat canvas"
          className="relative flex h-full min-w-0 flex-1 flex-col justify-between overflow-hidden bg-white"
        >
          {/* Top Header Bar: Responsive Navigation, Brand, Temporary Chat Indicator & Profile */}
          <header className="w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-3 z-30 shrink-0 relative bg-white border-b-0">
            {/* Left: Sidebar toggle (when sidebar closed) + Conversation Title with subtle dropdown chevron */}
            <div className="flex items-center gap-2 min-w-0">
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  title="Open sidebar"
                  aria-label="Open sidebar"
                  className="h-11 w-11 md:h-8 md:w-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                >
                  <PanelLeft size={16} strokeWidth={1.75} />
                </button>
              )}
              <div className="flex items-center gap-1.5 min-w-0 group cursor-default">
                <p
                  className="truncate text-[14px] font-semibold text-neutral-800 max-w-[240px] sm:max-w-[400px] md:max-w-[560px]"
                  title={
                    isTemporaryChat ? "Temporary chat" : activeConversation?.title || "New chat"
                  }
                >
                  {isTemporaryChat ? "Temporary chat" : activeConversation?.title || "New chat"}
                </p>
                <ChevronDown size={14} className="text-neutral-400 shrink-0" />
              </div>
            </div>

            {/* Center/Right: Temporary Chat Toggle Button */}
            <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
              {/* Temporary Chat Toggle Button */}
              <button
                type="button"
                onClick={() => {
                  setIsTemporaryChat((prev) => !prev);
                }}
                title={
                  isTemporaryChat
                    ? "Turn off temporary chat"
                    : "Turn on temporary chat (history not saved)"
                }
                aria-label="Temporary chat"
                className={`h-11 w-11 lg:w-auto lg:h-7 px-2.5 rounded-full flex items-center gap-1.5 text-[12px] font-medium transition-all duration-150 cursor-pointer border ${
                  isTemporaryChat
                    ? "bg-neutral-900 text-white border-neutral-900 shadow-2xs"
                    : "text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 border-neutral-200/80 bg-white"
                }`}
              >
                {isTemporaryChat && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
                <GhostIcon
                  size={14}
                  className={isTemporaryChat ? "text-white" : "text-neutral-500"}
                />
                <span className="hidden lg:inline">
                  {isTemporaryChat ? "Temporary on" : "Temporary"}
                </span>
              </button>
            </div>
          </header>

          {isEmptyChat ? (
            <div className="relative isolate flex w-full flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-12 select-none animate-in fade-in duration-200 sm:pb-16">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
              >
                <div className="new-chat-ambient absolute left-[44%] sm:left-[42%] top-[46%] h-[32rem] w-[min(94vw,76rem)] -translate-x-1/2 -translate-y-1/2 rounded-full" />
                <div className="new-chat-ambient-accent absolute left-[38%] sm:left-[36%] top-[50%] h-[22rem] w-[min(68vw,52rem)] -translate-x-1/2 -translate-y-1/2 rounded-full" />
              </div>
              <div className="relative z-10 flex w-full max-w-[960px] -translate-y-6 flex-col items-center px-4 sm:px-6">
                {/* Hero Heading */}
                {isTemporaryChat ? (
                  <div className="mb-6 text-center animate-landing-hero">
                    <div className="w-12 h-12 rounded-full bg-neutral-900 text-white flex items-center justify-center mx-auto mb-4 shadow-xs">
                      <GhostIcon size={22} className="text-white" />
                    </div>
                    <h2 className="font-serif text-[32px] md:text-[38px] font-normal tracking-tight text-neutral-950 leading-tight">
                      Temporary Chat
                    </h2>
                    <p className="mt-3 text-[14px] leading-6 text-neutral-500 max-w-md mx-auto">
                      Chats in this mode won&apos;t be saved in your history, won&apos;t use
                      memories, and disappear when you leave.
                    </p>
                  </div>
                ) : (
                  <div className="mb-6 text-center animate-landing-hero">
                    <h2 className="font-serif text-[32px] sm:text-[36px] lg:text-[40px] font-normal tracking-[-0.035em] text-neutral-950 leading-[1.12]">
                      {userGreetingName
                        ? `${greetingTimeText}, ${userGreetingName}.`
                        : "What can I help with?"}
                    </h2>
                    <p className="mt-3 text-[14px] leading-6 text-neutral-500">
                      Ask a question or drop in a file to get started.
                    </p>
                  </div>
                )}

                {/* Centered Input Box */}
                <div className="w-full animate-landing-composer">
                  {showClientLimitNotice && (
                    <p className="mb-2 text-center text-xs text-neutral-500" role="status">
                      Up to 3 chats can run at once. Wait for one to finish or stop an active chat.
                    </p>
                  )}
                  <ChatInput
                    landingMode
                    draftScopeId={composerDraftScopeId}
                    initialText={composerDraftPrompt}
                    initialTextNonce={composerDraftNonce}
                    isTemporaryChat={isTemporaryChat}
                    onSendMessage={(msg, m, eff, files) => {
                      setComposerDraftPrompt("");
                      void handleSendMessage(msg, m, eff, undefined, files);
                    }}
                    isThinking={isThinking}
                    isSendDisabled={isSendDisabled}
                    onStopThinking={stopGeneration}
                    placeholder={isTemporaryChat ? "Message Temporary Chat…" : "Ask anything…"}
                    selectedModel={selectedModel}
                    onChangeModel={handleModelChange}
                    onOpenProjects={() => handleSelectView("projects")}
                    onOpenPlugins={() => handleSelectView("plugins")}
                    onOpenSkills={handleOpenSkillsTab}
                    onOpenBenchmarks={() => handleSelectView("benchmarks")}
                    onOpenProviders={handleOpenProvidersTab}
                    onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
                    starterPrompts={[
                      { label: "Explain a concept", prompt: "Explain a concept to me simply: " },
                      { label: "Help me write", prompt: "Help me write: " },
                      { label: "Summarize a document", prompt: "Summarize this document: " },
                    ]}
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div
                ref={previewSplitRef}
                className={`chat-preview-split relative flex min-h-0 flex-1 overflow-hidden ${diagramPreview ? "has-diagram-preview" : ""}`}
                style={
                  {
                    "--diagram-preview-width": `${diagramPreviewWidth ?? getDefaultPreviewWidth()}px`,
                  } as React.CSSProperties
                }
              >
                <div className="chat-preview-main flex min-h-0 min-w-0 flex-1 flex-col">
                  {/* Scrollable Conversation Thread */}
                  <DiagramPreviewContext.Provider value={diagramPreviewController}>
                    <ChatMessages
                      messages={currentMessages}
                      isThinking={isThinking}
                      isResponding={isResponding}
                      interactiveUiStateUserId={isTemporaryChat ? undefined : user?.uid}
                      interactiveUiStateConversationId={
                        isTemporaryChat ? undefined : activeConversationId
                      }
                      thinkingElapsedSeconds={thinkingElapsedSeconds}
                      thinkingProgress={thinkingProgress}
                      visualRepairStatus={visualRepairStatus}
                      imageUploadProgress={imageUploadProgress}
                      onLoadAttachmentPreview={loadAttachmentPreview}
                      onContinueFromSelection={(selection) => {
                        setComposerDraftPrompt(
                          "Continue from this passage:\n\n“" + selection + "”\n\n"
                        );
                        setComposerDraftNonce((n) => n + 1);
                      }}
                      onSaveArtifact={handleSaveAssistantArtifact}
                      onSelectActionChip={(chip, messageId) => {
                        if (chip === "Export findings" || chip === "Export sequence") {
                          const assistantMessage = currentMessages.find(
                            (item) => item.id === messageId
                          );
                          if (!assistantMessage) return;
                          setArtifactActionError("");
                          void handleSaveAssistantArtifact(assistantMessage)
                            .then(() => handleSelectView("artifacts"))
                            .catch(() =>
                              setArtifactActionError(
                                "Could not save the artifact. Your conversation is still available; try again when the connection is back."
                              )
                            );
                          return;
                        }
                        if (chip === "Connect API Key") {
                          handleOpenProvidersTab();
                          return;
                        }
                        if (chip === "Check provider connection") {
                          handleOpenProvidersTab();
                          return;
                        }
                        handleSendMessage(chip, selectedModel);
                      }}
                      onEditMessage={handleEditMessage}
                      onRetryMessage={async (messageId, retryPayload) => {
                        setRetryActionError("");
                        const failedIndex = currentMessages.findIndex(
                          (message) => message.id === messageId
                        );
                        if (failedIndex < 0) return;
                        let previousUserIndex = -1;
                        for (let index = 0; index < failedIndex; index += 1) {
                          if (currentMessages[index]?.role === "user") previousUserIndex = index;
                        }
                        const priorMessages = currentMessages.slice(
                          0,
                          Math.max(0, previousUserIndex)
                        );
                        const previousUserMessage =
                          previousUserIndex >= 0 ? currentMessages[previousUserIndex] : undefined;
                        let persistedUserMessageId = previousUserMessage?.id;
                        if (persistedUserMessageId?.startsWith("msg-u-")) {
                          const pendingSave =
                            pendingUserMessageSavesRef.current.get(persistedUserMessageId);
                          if (
                            pendingSave &&
                            pendingSave.conversationId === activeConversation?.id
                          ) {
                            persistedUserMessageId = (await pendingSave.persistedId) ?? undefined;
                          } else {
                            // Without a completed save request, this optimistic ID has no server row.
                            persistedUserMessageId = undefined;
                          }
                        }
                        try {
                          if (
                            user &&
                            !isTemporaryChat &&
                            activeConversation &&
                            !isDraftConversationId(activeConversation.id) &&
                            persistedUserMessageId
                          ) {
                            const response = await authenticatedChatFetch(
                              `/api/conversations/${encodeURIComponent(activeConversation.id)}/messages/${encodeURIComponent(persistedUserMessageId)}`,
                              { method: "DELETE" },
                              user.uid
                            );
                            if (!response.ok && response.status !== 404) {
                              setRetryActionError(
                                "Could not prepare this retry because the saved conversation could not be updated. Please try again."
                              );
                              return;
                            }
                          }
                        } catch {
                          setRetryActionError(
                            "Could not prepare this retry because the saved conversation could not be updated. Please try again."
                          );
                          return;
                        }
                        if (isTemporaryChat) setTemporaryMessages(priorMessages);
                        else if (activeConversation) {
                          setConversations((prev) =>
                            prev.map((conversation) =>
                              conversation.id === activeConversation.id
                                ? { ...conversation, messages: priorMessages }
                                : conversation
                            )
                          );
                        }
                        if (previousUserMessage?.id.startsWith("msg-u-")) {
                          pendingUserMessageSavesRef.current.delete(previousUserMessage.id);
                        }
                        setSelectedModel(retryPayload.model);
                        void handleSendMessage(
                          retryPayload.prompt,
                          retryPayload.model,
                          retryPayload.effort,
                          priorMessages,
                          retryPayload.attachments
                        );
                      }}
                    />
                  </DiagramPreviewContext.Provider>
                  {artifactActionError && (
                    <p
                      role="alert"
                      className="mx-auto mb-3 w-[min(800px,calc(100%-2.5rem))] rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 shadow-2xs"
                    >
                      {artifactActionError}
                    </p>
                  )}
                  {retryActionError && (
                    <p
                      role="alert"
                      className="mx-auto mb-3 w-[min(800px,calc(100%-2.5rem))] rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 shadow-2xs"
                    >
                      {retryActionError}
                    </p>
                  )}
                  {saveMessageWarning && (
                    <p
                      role="alert"
                      className="mx-auto mb-3 w-[min(800px,calc(100%-2.5rem))] rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 shadow-2xs"
                    >
                      {saveMessageWarning}
                    </p>
                  )}
                  <div className="relative z-10 w-full shrink-0 animate-in fade-in duration-150 pt-1 pb-2 sm:pb-2.5 bg-gradient-to-t from-white via-white/95 to-transparent">
                    {showClientLimitNotice && (
                      <p className="mb-2 text-center text-xs text-neutral-500" role="status">
                        Up to 3 chats can run at once. Wait for one to finish or stop an active chat.
                      </p>
                    )}
                    {thinkingProgress?.mode === "swarm" &&
                      !["completed", "failed", "cancelled"].includes(thinkingProgress.swarm.phase) &&
                      thinkingProgress.swarm.agents.some((agent) => agent.status === "running") && (
                        <SubagentLifecycleDock
                          swarmId={thinkingProgress.swarm.swarmId}
                          agents={thinkingProgress.swarm.agents}
                          onSelectAgent={(agentId) => {
                            const panel = Array.from(
                              document.querySelectorAll<HTMLElement>("[data-testid='chat-agent-swarm']")
                            ).find((candidate) => candidate.querySelector(`[data-agent-id="${CSS.escape(agentId)}"]`));
                            const toggle = panel?.querySelector<HTMLButtonElement>(
                              ":scope > button[aria-expanded='false']"
                            );
                            toggle?.click();
                            requestAnimationFrame(() => {
                              panel
                                ?.querySelector<HTMLElement>(`[data-agent-id="${CSS.escape(agentId)}"]`)
                                ?.scrollIntoView({ behavior: "smooth", block: "center" });
                            });
                          }}
                          onCancelAgent={async (swarmId, agentId) => {
                            const result = await cancelSubagent(swarmId, agentId, currentUserId ?? undefined);
                            return result === "cancelled";
                          }}
                        />
                      )}
                    <ChatInput
                      draftScopeId={composerDraftScopeId}
                      initialText={composerDraftPrompt}
                      initialTextNonce={composerDraftNonce}
                      isTemporaryChat={isTemporaryChat}
                      onSendMessage={(msg, m, eff, files) => {
                        setComposerDraftPrompt("");
                        handleSendMessage(msg, m, eff, undefined, files);
                      }}
                      isThinking={isThinking}
                      isSendDisabled={isSendDisabled}
                      onStopThinking={stopGeneration}
                      placeholder={isTemporaryChat ? "Message Temporary Chat…" : "Ask anything…"}
                      selectedModel={selectedModel}
                      onChangeModel={handleModelChange}
                      onOpenProjects={() => handleSelectView("projects")}
                      onOpenPlugins={() => handleSelectView("plugins")}
                      onOpenSkills={handleOpenSkillsTab}
                      onOpenBenchmarks={() => handleSelectView("benchmarks")}
                      onOpenProviders={handleOpenProvidersTab}
                      onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
                    />
                  </div>
                </div>
                {diagramPreview && (
                  <>
                    <div
                      role="separator"
                      aria-label="Resize diagram preview"
                      aria-orientation="vertical"
                      aria-valuemin={Math.round(getPreviewWidthBounds().min)}
                      aria-valuemax={Math.round(getPreviewWidthBounds().max)}
                      aria-valuenow={Math.round(diagramPreviewWidth ?? getDefaultPreviewWidth())}
                      tabIndex={0}
                      className="chat-diagram-preview-resizer group absolute inset-y-0 z-20 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none xl:flex"
                      onPointerDown={handlePreviewResizeStart}
                      onPointerMove={handlePreviewResizeMove}
                      onPointerUp={handlePreviewResizeEnd}
                      onPointerCancel={handlePreviewResizeEnd}
                      onKeyDown={(event) => {
                        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                        event.preventDefault();
                        const { min, max } = getPreviewWidthBounds();
                        const direction = event.key === "ArrowLeft" ? 1 : -1;
                        setDiagramPreviewWidth((current) =>
                          Math.max(
                            min,
                            Math.min(max, (current ?? getDefaultPreviewWidth()) + direction * 24)
                          )
                        );
                      }}
                    >
                      <span className="h-12 w-1 rounded-full bg-transparent transition-colors group-hover:bg-neutral-900/40 group-focus-visible:bg-neutral-900" />
                    </div>
                    <aside
                      aria-label="Diagram preview panel"
                      className={`chat-diagram-preview absolute inset-0 z-30 flex min-h-0 min-w-0 flex-col bg-white border-l border-neutral-200/80 animate-in slide-in-from-right-2 duration-200 xl:relative xl:inset-auto xl:z-10 xl:h-full xl:min-w-0 xl:max-w-[min(68%,884px)] xl:shrink-0 ${diagramPreviewFullscreen ? "chat-diagram-preview-fullscreen" : ""}`}
                    >
                      <header className="flex min-h-16 shrink-0 items-center gap-4 px-5 sm:px-6">
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                            Preview
                          </p>
                          <h2 className="mt-0.5 truncate font-serif text-[16px] font-normal tracking-tight text-neutral-900">
                            {diagramPreview.title}
                          </h2>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDiagramPreviewIsFit(false);
                              setDiagramPreviewZoom((zoom) =>
                                Math.max(0.25, +(zoom - 0.2).toFixed(1))
                              );
                            }}
                            aria-label="Zoom out"
                            className="grid size-8 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            <ZoomOut size={16} />
                          </button>
                          <span
                            className="w-10 text-center text-[11px] tabular-nums text-neutral-500"
                            aria-live="polite"
                          >
                            {Math.round(diagramPreviewZoom * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDiagramPreviewIsFit(false);
                              setDiagramPreviewZoom((zoom) =>
                                Math.min(2.5, +(zoom + 0.2).toFixed(1))
                              );
                            }}
                            aria-label="Zoom in"
                            className="grid size-8 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            <ZoomIn size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={fitPreviewToView}
                            aria-label="Fit diagram to preview"
                            title="Fit diagram"
                            className="grid size-8 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            <RotateCcw size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDiagramPreviewFullscreen((fullscreen) => !fullscreen)}
                            aria-label={
                              diagramPreviewFullscreen
                                ? "Exit fullscreen preview"
                                : "Expand preview fullscreen"
                            }
                            className="grid size-8 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            {diagramPreviewFullscreen ? (
                              <Minimize2 size={15} />
                            ) : (
                              <Maximize2 size={15} />
                            )}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={closeDiagramPreview}
                          aria-label="Close diagram preview"
                          className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                        >
                          <X size={17} />
                        </button>
                      </header>
                      <DiagramPreviewTools
                        key={diagramPreview.id}
                        preview={diagramPreview}
                        zoom={diagramPreviewZoom}
                        viewportRef={previewViewportRef}
                        contentRef={previewGraphicRef}
                        onCanvasPointerDown={(event) => {
                          if (diagramPreviewZoom <= 1 || event.button !== 0) return;
                          previewPanRef.current = {
                            x: event.clientX,
                            y: event.clientY,
                            left: event.currentTarget.scrollLeft,
                            top: event.currentTarget.scrollTop,
                          };
                          event.currentTarget.setPointerCapture(event.pointerId);
                        }}
                        onCanvasPointerMove={(event) => {
                          const start = previewPanRef.current;
                          if (!start) return;
                          event.currentTarget.scrollLeft = start.left - (event.clientX - start.x);
                          event.currentTarget.scrollTop = start.top - (event.clientY - start.y);
                        }}
                        onCanvasPointerEnd={() => {
                          previewPanRef.current = null;
                        }}
                        onSourceChange={updateDiagramPreviewSource}
                      />
                    </aside>
                  </>
                )}
              </div>
            </>
          )}
          {clarificationRequest && (
            <div
              className={`chat-clarification-overlay pointer-events-none absolute inset-x-0 bottom-[128px] z-40 px-4 sm:px-6 ${diagramPreview ? "has-diagram-preview" : ""}`}
              style={
                {
                  "--diagram-preview-width": `${diagramPreviewWidth ?? getDefaultPreviewWidth()}px`,
                } as React.CSSProperties
              }
            >
              <ChatClarificationPanel
                request={clarificationRequest}
                onDismiss={() =>
                  currentRunKey &&
                  chatRunStore.updateRun(currentRunKey, (run) => ({
                    ...run,
                    clarificationRequest: null,
                  }))
                }
                onSubmit={(answers) => {
                  if (currentRunKey) {
                    chatRunStore.updateRun(currentRunKey, (run) => ({
                      ...run,
                      clarificationRequest: null,
                    }));
                  }
                  void handleSendMessage(answers, selectedModel);
                }}
              />
            </div>
          )}
        </main>
      ) : null}

      <SkillsMenuModal
        isOpen={isSkillsModalOpen}
        onClose={() => setIsSkillsModalOpen(false)}
        conversationId={activeConversationId}
        userId={user?.uid}
        enabledSkills={enabledSkills}
        onSkillsChange={setEnabledSkills}
      />

      <WelcomeCinematicModal
        isOpen={isWelcomeIntroOpen && activeView === "chat"}
        onClose={handleCloseWelcomeIntro}
      />
    </div>
  );
};
