import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { ChatSidebar, type ActiveRunSidebarItem } from "./ChatSidebar";
import { ChatMessages } from "./ChatMessages";
import { ConversationScrubber } from "./ConversationScrubber";
import { AgentInspectorDrawer } from "./AgentInspectorDrawer";
import { ChatInput, type ChatInputContextUsage } from "./ChatInput";
import { InThreadFindBar } from "./InThreadFindBar";
import { ContextCompactionControls } from "./ContextCompactionControls";
import { ChatClarificationPanel } from "./ChatClarificationPanel";
import { DiagramPreviewContext, type DiagramPreview } from "./intelligent-ui/DiagramPreviewContext";
import { DiagramPreviewTools } from "./intelligent-ui/DiagramPreviewTools";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { CustomizeCategory } from "../../customize";
import {
  ChatWorkspaceScreens,
  type ChatWorkspaceView,
} from "../pages/ChatPage/ChatWorkspaceScreens";
import { getKeyForModel } from "../../customize/publicApi";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import { useProviderKeys } from "../../customize/publicApi";
import {
  authenticatedChatFetch,
  cancelSubagent,
} from "../../../app/api/chatApi";
import {
  type ChatAttachmentFile,
  revokeChatAttachmentPreviewUrls,
} from "../../../app/files/chatAttachments";
import type { ChatConversation, ChatMessage, AiModelId, EffortLevel, SwarmMode } from "./chatTypes";
import {
  getModelMeta,
  type ChatClarificationRequest,
  type ComputedRow,
  type ConversationSearchHit,
} from "@charan-interiors/contracts";
import { getConversationSkills, SkillsMenuModal, type SkillItem } from "../../skills";
import { getStoredArtifacts, type ArtifactItem } from "../../artifacts/services/artifactStore";
import { getLocalProjects } from "../../projects/components/projectStore";
import type { ProjectItem } from "../../projects/components/projectTypes";
import { WelcomeCinematicModal } from "./WelcomeCinematicModal";
import { SubagentLifecycleDock } from "./SubagentLifecycleDock";
import { chatRunStore, MAX_QUEUED_FOLLOW_UPS } from "../state/chatRunStore";
import { chatConversationStore } from "../state/chatConversationStore";
import { chatRunUiStore } from "../state/chatRunUiStore";
import { createQueuedRunRequest, pendingUserMessageSaves } from "../state/chatRunExecutor";
import { useFeatureIntroModal } from "../../../app/hooks/useFeatureIntroModal";
import { estimateConversationContextTokens, shouldAutoCompactContext } from "../state/contextCompaction";
import { findMatchesInMessages, stepFindMatchIndex } from "../state/inThreadFind";
import {
  buildClientForkConversation,
  mapStoredConversationToChatConversation,
  type StoredConversationInput,
} from "../state/conversationFork";
import {
  buildExportFilename,
  formatConversationAsJson,
  formatConversationAsMarkdown,
  triggerTextDownload,
  type ConversationExportFormat,
} from "../state/conversationExport";

const DEFAULT_CHAT_MODEL: AiModelId = "openrouter-nemotron-3.5-lightning-free";

interface ScopedDiagramPreview {
  conversationKey: string;
  preview: DiagramPreview;
}

function getSelectableChatModel(model?: AiModelId): AiModelId {
  return model && getModelMeta(model).isChatModel ? model : DEFAULT_CHAT_MODEL;
}

function calculateAgentPreviewWidthBounds(containerWidth: number) {
  return {
    min: 360,
    max: Math.max(360, Math.min(900, Math.floor(containerWidth - 420), Math.floor(containerWidth * 0.52))),
  };
}

function isDraftConversationId(id: string): boolean {
  return id.startsWith("draft:") || id.startsWith("chat-");
}

function mergeHydratedMessages(
  serverMessages: ChatMessage[],
  cachedMessages: readonly ChatMessage[]
): ChatMessage[] {
  const unmatched = [...cachedMessages];
  const merged = serverMessages.map((serverMessage) => {
    const matchIndex = unmatched.findIndex(
      (cachedMessage) =>
        cachedMessage.role === serverMessage.role && cachedMessage.content === serverMessage.content
    );
    if (matchIndex < 0) return serverMessage;
    const [cachedMessage] = unmatched.splice(matchIndex, 1);
    return { ...cachedMessage, ...serverMessage, id: serverMessage.id };
  });
  return [...merged, ...unmatched];
}

async function readSettledJsonArray<T>(
  result: PromiseSettledResult<Response>,
  extract: (payload: Record<string, unknown>) => unknown
): Promise<T[]> {
  if (result.status !== "fulfilled" || !result.value.ok) return [];
  try {
    const payload = (await result.value.json()) as Record<string, unknown>;
    const items = extract(payload);
    return Array.isArray(items) ? (items as T[]) : [];
  } catch {
    return [];
  }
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
  const [selectedEffort, setSelectedEffort] = useState<EffortLevel>("Medium");
  const [swarmMode, setSwarmMode] = useState<SwarmMode>("auto");
  const [composerDraftPrompt, setComposerDraftPrompt] = useState("");
  const [composerDraftNonce, setComposerDraftNonce] = useState(0);
  const [inspectedSubagent, setInspectedSubagent] = useState<{
    runKey: string;
    swarmId: string;
    agentId: string;
  } | null>(null);
  const [agentPreviewWidth, setAgentPreviewWidth] = useState(560);
  const chatDialogRef = useRef<HTMLDivElement | null>(null);
  const focusReturnRef = useRef<HTMLElement | null>(null);
  const attachmentPreviewUrlsRef = useRef(new Set<string>());
  const attachmentPreviewRequestsRef = useRef(new Map<string, Promise<string | undefined>>());
  const attachmentPreviewCacheRef = useRef(new Map<string, string>());
  const chatPreviewMainRef = useRef<HTMLDivElement | null>(null);
  const messageNavigationTimerRef = useRef<number | null>(null);
  const [activeMessageMarkerId, setActiveMessageMarkerId] = useState<string | null>(null);
  const [navigationHighlightId, setNavigationHighlightId] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (messageNavigationTimerRef.current !== null) {
        window.clearTimeout(messageNavigationTimerRef.current);
      }
    },
    []
  );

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

  const [artifactActionError, setArtifactActionError] = useState("");
  const [retryActionError, setRetryActionError] = useState("");
  const [forkingMessageId, setForkingMessageId] = useState<string | null>(null);
  const [forkActionError, setForkActionError] = useState("");
  const [isHeaderExportMenuOpen, setIsHeaderExportMenuOpen] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [exportActionError, setExportActionError] = useState("");
  const headerExportMenuRef = useRef<HTMLDivElement>(null);
  const copiedTranscriptTimeoutRef = useRef<number | null>(null);
  const [isFindOpen, setIsFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const inThreadFindInputRef = useRef<HTMLInputElement | null>(null);
  const [isCompacting, setIsCompacting] = useState(false);
  const [checkpointStatus, setCheckpointStatus] = useState("");
  const autoCompactedConversationRef = useRef<{ conversationId: string; messageCount: number } | null>(null);
  const compactAbortControllerRef = useRef<AbortController | null>(null);
  const { customModelId, customModelProvider } = useProviderKeys();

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
  const conversationSnapshot = useSyncExternalStore(
    chatConversationStore.subscribe,
    chatConversationStore.getSnapshot,
    chatConversationStore.getSnapshot
  );
  const runUiAction = useSyncExternalStore(
    chatRunUiStore.subscribe,
    chatRunUiStore.getSnapshot,
    chatRunUiStore.getSnapshot
  );
  const activeConversationId = conversationSnapshot.activeConversationId;
  const setActiveConversationId = chatConversationStore.setActiveConversationId;
  const activeConversationIdRef = useRef(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const isTemporaryChat = conversationSnapshot.isTemporaryChat;
  const setIsTemporaryChat = chatConversationStore.setTemporaryChatEnabled;
  const temporaryRunKey = conversationSnapshot.temporaryRunKey;
  const setTemporaryRunKey = chatConversationStore.setTemporaryRunKey;
  const temporaryRunKeyRef = useRef(temporaryRunKey);
  temporaryRunKeyRef.current = temporaryRunKey;
  const currentRunKey = isTemporaryChat ? temporaryRunKey : activeConversationId;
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
  useEffect(() => {
    if (!runUiAction || runUiAction.ownerUserId !== currentUserId) return;
    if (runUiAction.type === "restore_composer") {
      setComposerDraftPrompt(runUiAction.prompt);
      setComposerDraftNonce((nonce) => nonce + 1);
    } else if (runUiAction.type === "dismiss_diagram") {
      setDiagramPreview(null);
    } else if (runUiAction.type === "clear_retry_error") {
      setRetryActionError("");
    }
  }, [runUiAction]);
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
    // Zoom > 1 overflows availableWidth horizontally because the unzoomed SVG fills availableWidth.
    const fitScale = Math.max(0.4, Math.min(1, heightFitScale));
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
  const temporaryMessages = conversationSnapshot.temporaryMessages as ChatMessage[];
  const setTemporaryMessages = chatConversationStore.setTemporaryMessages;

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
  const conversations = conversationSnapshot.conversations as ChatConversation[];
  const setConversations = chatConversationStore.setConversations;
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
  const activeRunItems = useMemo<ActiveRunSidebarItem[]>(() => {
    return chatRunSnapshots.flatMap((run) => {
      const active = run.status === "streaming";
      const unread = run.status === "completed" && run.hasUnreadCompletion;
      if (!active && !unread) return [];
      const conversation = conversations.find(
        (item) => item.id === run.conversationId || item.id === run.runKey
      );
      const swarm = run.thinkingProgress?.mode === "swarm" ? run.thinkingProgress.swarm : null;
      const subagentCount = swarm?.agents.filter((agent) => agent.status === "running").length ?? 0;
      const phase = swarm
        ? subagentCount === 0 && ["planning", "spawning"].includes(swarm.phase)
          ? "Delegating"
          : swarm.phase === "synthesizing"
            ? "Synthesizing"
            : undefined
        : undefined;
      return [{
        runKey: run.runKey,
        title: run.isTemporaryChat
          ? "Temporary chat"
          : conversation?.title || run.runKey,
        status: active ? "streaming" as const : "completed" as const,
        ...(phase ? { phase } : {}),
        ...(subagentCount ? { subagentCount } : {}),
        isUnread: unread,
      }];
    });
  }, [chatRunSnapshots, conversations]);
  const [enabledSkills, setEnabledSkills] = useState<SkillItem[]>([]);
  const [mentionProjects, setMentionProjects] = useState<ProjectItem[]>([]);
  const [mentionArtifacts, setMentionArtifacts] = useState<ArtifactItem[]>([]);
  const [isSkillsModalOpen, setIsSkillsModalOpen] = useState(false);
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState("");
  const [remoteSearchResults, setRemoteSearchResults] = useState<ConversationSearchHit[]>([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const [pendingSearchJump, setPendingSearchJump] = useState<{
    conversationId: string;
    messageId: string;
  } | null>(null);

  useEffect(() => {
    setComposerDraftPrompt("");
    setAvailableDiagramPreviews([]);
    setArtifactActionError("");
    setRetryActionError("");
    setForkActionError("");
    setForkingMessageId(null);
    setEnabledSkills([]);
    setMentionProjects([]);
    setMentionArtifacts([]);
    setSidebarSearchQuery("");
    setRemoteSearchResults((prev) => (prev.length === 0 ? prev : []));
    setIsSearchingRemote(false);
    setPendingSearchJump(null);
  }, [currentUserId]);

  useEffect(() => {
    const trimmed = sidebarSearchQuery.trim();
    if (!trimmed || !currentUserId) {
      setRemoteSearchResults((prev) => (prev.length === 0 ? prev : []));
      setIsSearchingRemote(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const isActiveRequest = () =>
      !cancelled && !controller.signal.aborted && currentUserIdRef.current === currentUserId;
    setRemoteSearchResults((prev) => (prev.length === 0 ? prev : []));
    setIsSearchingRemote(true);

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await authenticatedChatFetch(
            `/api/conversations/search?q=${encodeURIComponent(trimmed)}&limit=25`,
            { signal: controller.signal },
            currentUserId
          );
          if (!response.ok) {
            if (isActiveRequest()) {
              setRemoteSearchResults((prev) => (prev.length === 0 ? prev : []));
            }
            return;
          }
          const data = (await response.json()) as { results?: ConversationSearchHit[] };
          if (isActiveRequest()) {
            setRemoteSearchResults(Array.isArray(data.results) ? data.results : []);
          }
        } catch {
          if (isActiveRequest()) {
            setRemoteSearchResults((prev) => (prev.length === 0 ? prev : []));
          }
        } finally {
          if (isActiveRequest()) {
            setIsSearchingRemote(false);
          }
        }
      })();
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [sidebarSearchQuery, currentUserId]);

  useEffect(() => {
    if (activeView !== "chat") return;
    if (!currentUserId) {
      setMentionProjects(getLocalProjects(null));
      setMentionArtifacts(getStoredArtifacts(null));
      return;
    }
    let cancelled = false;
    void (async () => {
      const [projectsResult, artifactsResult] = await Promise.allSettled([
        authenticatedChatFetch("/api/projects", {}, currentUserId),
        authenticatedChatFetch("/api/artifacts", {}, currentUserId),
      ]);
      if (cancelled || currentUserIdRef.current !== currentUserId) return;
      const [nextProjects, nextArtifacts] = await Promise.all([
        readSettledJsonArray<ProjectItem>(
          projectsResult,
          (data) => (data as { projects?: ProjectItem[] }).projects
        ),
        readSettledJsonArray<ArtifactItem>(
          artifactsResult,
          (data) => (data as { artifacts?: ArtifactItem[] }).artifacts
        ),
      ]);
      if (cancelled || currentUserIdRef.current !== currentUserId) return;
      setMentionProjects(nextProjects);
      setMentionArtifacts(nextArtifacts);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeView, currentUserId]);

  useLayoutEffect(() => {
    setAvailableDiagramPreviews((current) =>
      current.filter((item) => item.conversationKey === diagramConversationKey)
    );
  }, [diagramConversationKey]);

  useEffect(() => {
    closeDiagramPreview();
  }, [activeConversationId, closeDiagramPreview, isTemporaryChat]);

  useEffect(() => {
    setForkActionError("");
  }, [activeConversationId, isTemporaryChat]);

  useEffect(() => {
    setIsHeaderExportMenuOpen(false);
    setCopiedTranscript(false);
    setExportActionError("");
    setIsFindOpen(false);
    setFindQuery("");
    setFindActiveIndex(0);
    if (copiedTranscriptTimeoutRef.current !== null) {
      window.clearTimeout(copiedTranscriptTimeoutRef.current);
      copiedTranscriptTimeoutRef.current = null;
    }
  }, [activeConversationId, isTemporaryChat, currentUserId]);

  useEffect(
    () => () => {
      if (copiedTranscriptTimeoutRef.current !== null) {
        window.clearTimeout(copiedTranscriptTimeoutRef.current);
        copiedTranscriptTimeoutRef.current = null;
      }
    },
    []
  );

  useEffect(() => {
    if (!isHeaderExportMenuOpen) return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (
        headerExportMenuRef.current &&
        !headerExportMenuRef.current.contains(event.target as Node)
      ) {
        setIsHeaderExportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideMouseDown);
    return () => document.removeEventListener("mousedown", handleOutsideMouseDown);
  }, [isHeaderExportMenuOpen]);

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
    setEnabledSkills([]);
    if (chatConversationStore.getSnapshot().ownerUserId !== (currentUserId ?? null)) {
      return;
    }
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
  }, [activeConversationId, currentUserId, user?.uid]);

  useEffect(() => {
    setLoadedConversationsUserId(null);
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
        const settledDetails = await Promise.allSettled(
          data.conversations.map(async (summary) => {
            const detailResponse = await authenticatedChatFetch(
              `/api/conversations/${encodeURIComponent(summary.id)}`,
              {},
              userId
            );
            if (!detailResponse.ok) {
              return mapStoredConversationToChatConversation(summary, getSelectableChatModel);
            }
            const detail = (await detailResponse.json()) as {
              conversation: Partial<StoredConversationInput> &
                Pick<StoredConversationInput, "checkpoint" | "messages">;
            };
            return mapStoredConversationToChatConversation(
              { ...summary, ...detail.conversation },
              getSelectableChatModel
            );
          })
        );
        const loaded = settledDetails.map((result, index) =>
          result.status === "fulfilled"
            ? result.value
            : mapStoredConversationToChatConversation(
                data.conversations[index]!,
                getSelectableChatModel
              )
        );
        if (!cancelled) {
          const cached = chatConversationStore.getSnapshot();
          const loadedIds = new Set(loaded.map((conversation) => conversation.id));
          const merged = loaded.map((conversation) => {
            const cachedConversation = cached.conversations.find(
              (item) => item.id === conversation.id
            );
            if (!cachedConversation) return conversation;
            const run = chatRunStore.getRun(conversation.id);
            return {
              ...cachedConversation,
              ...conversation,
              messages:
                run && !run.streamSettled
                  ? [...cachedConversation.messages]
                  : mergeHydratedMessages(conversation.messages, cachedConversation.messages),
            };
          });
          const retainedLocal = cached.conversations.filter((conversation) => {
            if (loadedIds.has(conversation.id)) return false;
            const run = chatRunStore.getRun(conversation.id);
            return (
              isDraftConversationId(conversation.id) ||
              Boolean(run && (!run.streamSettled || run.queuedMessages.length > 0))
            );
          });
          const nextConversations = [...merged, ...retainedLocal];
          setConversations(nextConversations);
          const preservedActiveId = nextConversations.some(
            (conversation) => conversation.id === cached.activeConversationId
          )
            ? cached.activeConversationId
            : nextConversations[0]?.id || "";
          if (preservedActiveId !== cached.activeConversationId) {
            setActiveConversationId(preservedActiveId);
          }
          const selectedConversation = nextConversations.find(
            (conversation) => conversation.id === preservedActiveId
          );
          if (selectedConversation?.model) {
            setSelectedModel(getSelectableChatModel(selectedConversation.model));
          }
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

  const handleSelectSearchResult = useCallback(
    (conversationId: string, messageId?: string) => {
      setIsTemporaryChat(false);
      chatRunStore.clearUnread(conversationId);
      setActiveConversationId(conversationId);
      const existing = conversations.find((item) => item.id === conversationId);
      if (existing?.model) {
        setSelectedModel(getSelectableChatModel(existing.model));
      }
      if (!messageId) {
        setPendingSearchJump(null);
        return;
      }

      setPendingSearchJump({ conversationId, messageId });
      if (
        currentUserId &&
        !isDraftConversationId(conversationId) &&
        (!existing || existing.messages.length === 0)
      ) {
        void (async () => {
          try {
            const response = await authenticatedChatFetch(
              `/api/conversations/${encodeURIComponent(conversationId)}`,
              {},
              currentUserId
            );
            if (!response.ok) return;
            const detail = (await response.json()) as {
              conversation?: StoredConversationInput;
            };
            if (!detail.conversation || currentUserIdRef.current !== currentUserId) return;
            const hydrated = mapStoredConversationToChatConversation(
              detail.conversation,
              getSelectableChatModel
            );
            setConversations((prev) =>
              prev.some((conversation) => conversation.id === hydrated.id)
                ? prev.map((conversation) =>
                    conversation.id === hydrated.id ? hydrated : conversation
                  )
                : [hydrated, ...prev]
            );
            if (activeConversationIdRef.current === conversationId) {
              setSelectedModel(getSelectableChatModel(hydrated.model));
            }
          } catch {
            /* ignore hydration failures */
          }
        })();
      }
    },
    [conversations, currentUserId]
  );

  const stopGeneration = useCallback(() => {
    if (!currentRunKey) return;
    chatRunStore.stopRun(currentRunKey);
  }, [currentRunKey]);

  const handleSendMessage = useCallback(
    (
      text: string,
      model: AiModelId,
      effort: EffortLevel = "Medium",
      priorMessagesOverride?: ChatMessage[],
      attachments: ChatAttachmentFile[] = [],
      swarmModeOverride?: SwarmMode
    ) =>
      chatRunStore.executeRun({
        text,
        model,
        effort,
        priorMessagesOverride,
        attachments,
        swarmMode: swarmModeOverride ?? swarmMode,
        activeConversation, activeConversationId, conversations, docTitle, enabledSkills,
        isTemporaryChat, temporaryMessages, temporaryRunKey,
        user: user?.uid ? { uid: user.uid } : null, chapters,
      }),
    [activeConversation, activeConversationId, chapters, conversations, docTitle, enabledSkills, isTemporaryChat, swarmMode, temporaryMessages, temporaryRunKey, user?.uid]
  );

  const executionContext = useCallback(() => ({
    activeConversation,
    activeConversationId,
    conversations,
    docTitle,
    enabledSkills,
    isTemporaryChat,
    temporaryMessages,
    temporaryRunKey,
    user: user?.uid ? { uid: user.uid } : null,
    chapters,
  }), [
    activeConversation,
    activeConversationId,
    chapters,
    conversations,
    docTitle,
    enabledSkills,
    isTemporaryChat,
    temporaryMessages,
    temporaryRunKey,
    user?.uid,
  ]);
  const queuedMessages = currentRun?.queuedMessages ?? [];
  const isQueueFull =
    queuedMessages.length >= MAX_QUEUED_FOLLOW_UPS || Boolean(currentRun?.pendingDispatch);
  const handleQueueMessage = useCallback(
    (
      text: string,
      model: AiModelId,
      effort?: EffortLevel,
      attachments: ChatAttachmentFile[] = []
    ) => {
      if (!currentRunKey || !currentRun || currentRun.status !== "streaming") return false;
      return chatRunStore.enqueueMessage(currentRunKey, {
        id: crypto.randomUUID(),
        text,
        model,
        ...(effort ? { effort } : {}),
        attachments,
        swarmMode,
      }) === "queued";
    },
    [currentRun, currentRunKey, swarmMode]
  );
  const handleRemoveQueued = useCallback((messageId: string) => {
    if (!currentRunKey) return;
    const removed = chatRunStore.removeQueuedMessage(currentRunKey, messageId);
    if (removed) revokeChatAttachmentPreviewUrls(removed.attachments);
  }, [currentRunKey]);
  const handleEditQueued = useCallback((messageId: string) => {
    if (!currentRunKey) return;
    const removed = chatRunStore.removeQueuedMessage(currentRunKey, messageId);
    if (!removed) return;
    revokeChatAttachmentPreviewUrls(removed.attachments);
    chatRunUiStore.dispatch({ type: "restore_composer", prompt: removed.text });
  }, [currentRunKey]);
  const handleSendQueuedNow = useCallback((messageId: string) => {
    if (!currentRunKey) return;
    const result = chatRunStore.requestSendNow(currentRunKey, messageId);
    if (!result.ok || !result.dispatch) return;
    const request = createQueuedRunRequest(executionContext(), currentRunKey, result.dispatch);
    if (request) void chatRunStore.executeRun(request);
  }, [currentRunKey, executionContext]);
  const handleSelectRun = useCallback((runKey: string) => {
    const run = chatRunStore.getRun(runKey);
    if (!run) return;
    chatRunStore.clearUnread(runKey);
    if (run.isTemporaryChat) {
      setIsTemporaryChat(true);
      setTemporaryRunKey(run.runKey);
    } else {
      setIsTemporaryChat(false);
      const targetId = run.conversationId ?? run.runKey;
      setActiveConversationId(targetId);
      const conversation = chatConversationStore.getSnapshot().conversations.find(
        (item) => item.id === targetId
      );
      if (conversation?.model) setSelectedModel(getSelectableChatModel(conversation.model));
    }
    handleSelectView("chat");
  }, [handleSelectView, setActiveConversationId]);
  const handleStopRun = useCallback((runKey: string) => {
    chatRunStore.stopRun(runKey);
  }, []);
  const handleInspectAgent = useCallback((swarmId: string, agentId: string) => {
    if (!currentRunKey) return;
    setDiagramPreview(null);
    setInspectedSubagent({ runKey: currentRunKey, swarmId, agentId });
  }, [currentRunKey]);
  const handleCloseAgentInspector = useCallback(() => {
    setInspectedSubagent(null);
    const agentId = inspectedSubagent?.agentId;
    if (agentId) {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>(`[data-testid="chat-agent-row"][data-agent-id="${CSS.escape(agentId)}"]`)?.focus();
      });
    }
  }, [inspectedSubagent]);
  const getAgentPreviewWidthBounds = useCallback(() => {
    const width = previewSplitRef.current?.getBoundingClientRect().width ?? window.innerWidth;
    return calculateAgentPreviewWidthBounds(width);
  }, []);
  const handleAgentPreviewResizeStart = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    handle.setPointerCapture(pointerId);
    const bounds = previewSplitRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const resize = (moveEvent: PointerEvent) => {
      const { min, max } = calculateAgentPreviewWidthBounds(bounds.width);
      setAgentPreviewWidth(Math.max(min, Math.min(max, Math.round(bounds.right - moveEvent.clientX))));
    };
    const finish = () => {
      window.removeEventListener("pointermove", resize);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (handle.hasPointerCapture(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }
    };
    window.addEventListener("pointermove", resize);
    window.addEventListener("pointerup", finish, { once: true });
    window.addEventListener("pointercancel", finish, { once: true });
  }, []);
  const handleAgentPreviewResizeByKeyboard = useCallback((delta: number) => {
    const { min, max } = getAgentPreviewWidthBounds();
    setAgentPreviewWidth((current) => Math.max(min, Math.min(max, current + delta)));
  }, [getAgentPreviewWidthBounds]);
  const handleCancelAgent = useCallback(async (swarmId: string, agentId: string) => {
    const result = await cancelSubagent(swarmId, agentId, currentUserId ?? undefined);
    return result === "cancelled";
  }, [currentUserId]);
  useEffect(() => {
    if (inspectedSubagent && inspectedSubagent.runKey !== currentRunKey) {
      setInspectedSubagent(null);
    }
  }, [currentRunKey, inspectedSubagent]);

  const currentMessages = useMemo(
    () => (isTemporaryChat ? temporaryMessages : (activeConversation?.messages ?? [])),
    [isTemporaryChat, temporaryMessages, activeConversation?.messages]
  );

  const openInThreadFind = useCallback(() => {
    if (currentMessages.length === 0) return;
    setIsHeaderExportMenuOpen(false);
    setIsFindOpen(true);
    window.requestAnimationFrame(() => {
      inThreadFindInputRef.current?.focus();
      inThreadFindInputRef.current?.select();
    });
  }, [currentMessages.length]);

  const closeInThreadFind = useCallback(() => {
    setIsFindOpen(false);
    setFindQuery("");
    setFindActiveIndex(0);
  }, []);

  // Keyboard navigation: Escape key closes layered elements cleanly, Cmd/Ctrl+F opens in-thread find
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "f" &&
        activeView === "chat" &&
        currentMessages.length > 0
      ) {
        e.preventDefault();
        openInThreadFind();
        return;
      }
      if (e.key === "Escape") {
        if (isFindOpen) {
          e.stopPropagation();
          closeInThreadFind();
          return;
        }
        if (isHeaderExportMenuOpen) {
          e.stopPropagation();
          setIsHeaderExportMenuOpen(false);
          return;
        }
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
  }, [
    isOpen,
    onClose,
    isSidebarOpen,
    activeView,
    handleSidebarBack,
    isHeaderExportMenuOpen,
    isFindOpen,
    currentMessages.length,
    openInThreadFind,
    closeInThreadFind,
  ]);

  useEffect(() => {
    if (!checkpointStatus || checkpointStatus === "Compacting conversation…") return;
    const timeout = window.setTimeout(() => setCheckpointStatus(""), 5_000);
    return () => window.clearTimeout(timeout);
  }, [checkpointStatus]);

  useEffect(() => {
    setCheckpointStatus("");
  }, [activeConversationId]);

  const compactActiveConversation = useCallback(async () => {
    if (!activeConversationId || isTemporaryChat || isThinking || isCompacting) return;
    const controller = new AbortController();
    compactAbortControllerRef.current = controller;
    setIsCompacting(true);
    setCheckpointStatus("Compacting conversation…");
    try {
      const response = await authenticatedChatFetch(
        `/api/conversations/${encodeURIComponent(activeConversationId)}/compact`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: selectedModel,
            ...(selectedModel === "custom-model" && customModelId ? { customModel: customModelId } : {}),
            ...(selectedModel === "custom-model" && customModelProvider ? { customProvider: customModelProvider } : {}),
            messages: currentMessages.map(({ role, content, sequence }) => ({ role, content, ...(sequence !== undefined ? { sequence } : {}) })),
            conversationId: activeConversationId,
          }),
        },
        currentUserId ?? undefined
      );
      const result = (await response.json()) as {
        error?: string;
        summary?: string;
        coveredThroughSequence?: number;
        createdAt?: number;
        retainedMessages?: number;
      };
      if (!response.ok) throw new Error(result.error || "Could not compact this conversation.");
      const checkpoint = {
        summary: result.summary ?? "",
        coveredThroughSequence: result.coveredThroughSequence ?? -1,
        createdAt: result.createdAt ?? Date.now(),
      };
      chatConversationStore.setConversations((items) => items.map((item) =>
        item.id === activeConversationId ? { ...item, checkpoint } : item
      ));
      autoCompactedConversationRef.current = {
        conversationId: activeConversationId,
        messageCount: currentMessages.filter((message) => message.sequence === undefined || message.sequence > checkpoint.coveredThroughSequence).length,
      };
      setCheckpointStatus("");
    } catch (error) {
      setCheckpointStatus(controller.signal.aborted ? "Compaction cancelled" : error instanceof Error ? error.message : "Could not compact this conversation.");
    } finally {
      if (compactAbortControllerRef.current === controller) compactAbortControllerRef.current = null;
      setIsCompacting(false);
    }
  }, [activeConversationId, currentUserId, currentMessages, customModelId, customModelProvider, isCompacting, isTemporaryChat, isThinking, selectedModel]);
  const checkpoint = isTemporaryChat ? null : activeConversation?.checkpoint ?? null;
  const contextMessages = checkpoint
    ? currentMessages.filter((message) => message.sequence === undefined || message.sequence > checkpoint.coveredThroughSequence)
    : currentMessages;
  const contextEstimate = estimateConversationContextTokens(checkpoint?.summary, contextMessages);
  const contextLimit = getModelMeta(selectedModel).contextWindowTokens ?? 128_000;
  const contextNearLimit = contextEstimate >= contextLimit * 0.75;
  const canCompactContext = !isTemporaryChat && !isThinking && !isCompacting && contextMessages.length >= 10;
  const compactDisabledReason = isTemporaryChat
    ? "Unavailable in temporary chat"
    : isCompacting
      ? "Already compacting"
      : isThinking
        ? "Wait for response to finish"
        : contextMessages.length < 10
          ? "Needs at least 10 messages"
          : undefined;
  const contextUsage = useMemo<ChatInputContextUsage | undefined>(
    () =>
      activeConversationId && !isTemporaryChat
        ? {
            usedTokens: contextEstimate,
            limitTokens: contextLimit,
            messageCount: contextMessages.length,
            hasCheckpoint: Boolean(checkpoint),
            canCompact: canCompactContext,
            isCompacting,
            ...(compactDisabledReason ? { disabledReason: compactDisabledReason } : {}),
            onCompact: () => void compactActiveConversation(),
            onCancelCompact: () => compactAbortControllerRef.current?.abort(),
          }
        : undefined,
    [
      activeConversationId,
      canCompactContext,
      checkpoint,
      compactActiveConversation,
      compactDisabledReason,
      contextEstimate,
      contextLimit,
      contextMessages.length,
      isCompacting,
      isTemporaryChat,
    ]
  );
  useEffect(() => {
    if (!shouldAutoCompactContext({
      temporary: isTemporaryChat,
      conversationId: activeConversationId,
      streaming: isThinking,
      compacting: isCompacting,
      messageCount: contextMessages.length,
      estimate: contextEstimate,
      limit: contextLimit,
      lastAttempt: autoCompactedConversationRef.current,
    })) return;
    autoCompactedConversationRef.current = { conversationId: activeConversationId, messageCount: contextMessages.length };
    void compactActiveConversation();
  }, [activeConversationId, compactActiveConversation, contextEstimate, contextLimit, contextMessages.length, isCompacting, isTemporaryChat, isThinking]);

  const jumpToMessage = useCallback(
    (
      messageId: string,
      options?: { transientHighlight?: boolean; block?: ScrollLogicalPosition }
    ): boolean => {
      const main = chatPreviewMainRef.current;
      const content = main?.querySelector<HTMLElement>("[data-testid='chat-message-content']");
      const target = [...(content?.querySelectorAll<HTMLElement>("[data-message-id]") ?? [])].find(
        (element) => element.dataset.messageId === messageId
      );
      if (!target) return false;
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: options?.block ?? "start",
      });
      setActiveMessageMarkerId(messageId);
      if (options?.transientHighlight !== false) {
        setNavigationHighlightId(messageId);
        if (messageNavigationTimerRef.current !== null) {
          window.clearTimeout(messageNavigationTimerRef.current);
        }
        messageNavigationTimerRef.current = window.setTimeout(() => {
          setNavigationHighlightId(null);
          messageNavigationTimerRef.current = null;
        }, 1400);
      }
      return true;
    },
    []
  );

  const inThreadFindResult = useMemo(
    () =>
      isFindOpen
        ? findMatchesInMessages(currentMessages, findQuery)
        : { matchedMessageIds: new Set<string>(), matches: [], totalOccurrences: 0 },
    [currentMessages, findQuery, isFindOpen]
  );
  const safeFindActiveIndex =
    inThreadFindResult.matches.length > 0
      ? Math.min(Math.max(0, findActiveIndex), inThreadFindResult.matches.length - 1)
      : -1;
  const activeFindMessageId =
    safeFindActiveIndex >= 0
      ? (inThreadFindResult.matches[safeFindActiveIndex]?.messageId ?? null)
      : null;

  useEffect(() => {
    if (!isFindOpen || !activeFindMessageId) return;
    const frame = window.requestAnimationFrame(() => {
      jumpToMessage(activeFindMessageId, { transientHighlight: false, block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isFindOpen, activeFindMessageId, jumpToMessage]);

  useEffect(() => {
    if (!pendingSearchJump) return;
    if (
      activeView !== "chat" ||
      isTemporaryChat ||
      activeConversationId !== pendingSearchJump.conversationId
    ) {
      return;
    }
    if (!currentMessages.some((message) => message.id === pendingSearchJump.messageId)) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      if (jumpToMessage(pendingSearchJump.messageId)) {
        setPendingSearchJump(null);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    pendingSearchJump,
    activeView,
    isTemporaryChat,
    activeConversationId,
    currentMessages,
    jumpToMessage,
  ]);
  const inspectedSwarm = inspectedSubagent?.runKey === currentRunKey
    ? thinkingProgress?.mode === "swarm" && thinkingProgress.swarm.swarmId === inspectedSubagent.swarmId
      ? thinkingProgress.swarm
      : currentMessages.find((message) => message.swarmState?.swarmId === inspectedSubagent.swarmId)?.swarmState ?? null
    : null;
  const inspectedAgent = inspectedSwarm?.agents.find((agent) => agent.id === inspectedSubagent?.agentId) ?? null;
  const agentPreviewBounds = getAgentPreviewWidthBounds();
  const effectiveAgentPreviewWidth = Math.max(
    agentPreviewBounds.min,
    Math.min(agentPreviewBounds.max, agentPreviewWidth)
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
      const targetRunKey = isTemporaryChat ? "temporary" : activeConversation?.id || "";
      if (
        targetRunKey &&
        chatRunStore.getSnapshot().some((run) => run.runKey === targetRunKey && run.status === "streaming")
      ) {
        return;
      }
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
          ...(a.storagePath ? { storagePath: a.storagePath } : {}),
        })
      );
      await handleSendMessage(
        newContent,
        selectedModel,
        selectedEffort,
        priorMessages,
        attachmentsToPass,
        swarmMode
      );
    },
    [
      activeConversation,
      currentMessages,
      handleSendMessage,
      isTemporaryChat,
      selectedEffort,
      selectedModel,
      swarmMode,
      user,
    ]
  );

  const handleForkFromMessage = useCallback(
    async (messageId: string) => {
      if (!messageId.trim() || isThinking || forkingMessageId) return;
      const requestUserId = currentUserId ?? null;
      setForkActionError("");
      setForkingMessageId(messageId);
      try {
        let forked: ChatConversation | null = null;
        if (
          user &&
          !isTemporaryChat &&
          activeConversation &&
          !isDraftConversationId(activeConversation.id)
        ) {
          let throughMessageId = messageId.trim();
          if (throughMessageId.startsWith("msg-u-")) {
            const pendingSave = pendingUserMessageSaves.get(throughMessageId);
            if (pendingSave && pendingSave.conversationId === activeConversation.id) {
              throughMessageId = (await pendingSave.persistedId) ?? "";
            } else {
              throughMessageId = "";
            }
          }
          if (!throughMessageId) {
            throw new Error("Could not branch this conversation. Please try again.");
          }
          if (currentUserIdRef.current !== requestUserId) return;

          const response = await authenticatedChatFetch(
            `/api/conversations/${encodeURIComponent(activeConversation.id)}/fork`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ throughMessageId }),
            },
            user.uid
          );
          const data = (await response.json().catch(() => ({}))) as {
            conversation?: StoredConversationInput;
            error?: string;
          };
          if (!response.ok || !data.conversation) {
            throw new Error(
              data.error || "Could not branch this conversation. Please try again."
            );
          }
          if (currentUserIdRef.current !== requestUserId) return;
          forked = mapStoredConversationToChatConversation(
            data.conversation,
            getSelectableChatModel
          );
        } else {
          forked = buildClientForkConversation({
            sourceTitle: isTemporaryChat
              ? "Temporary chat"
              : activeConversation?.title || "New chat",
            model: selectedModel,
            messages: currentMessages,
            checkpoint,
            throughMessageId: messageId,
            newId: `draft:${crypto.randomUUID()}`,
          });
          if (!forked) {
            throw new Error("Could not branch this conversation. Please try again.");
          }
        }

        if (currentUserIdRef.current !== requestUserId) return;
        const nextFork = forked;
        setConversations((prev) => [nextFork, ...prev.filter((item) => item.id !== nextFork.id)]);
        setIsTemporaryChat(false);
        setActiveConversationId(nextFork.id);
        setSelectedModel(getSelectableChatModel(nextFork.model));
      } catch (error: unknown) {
        if (currentUserIdRef.current === requestUserId) {
          setForkActionError(
            error instanceof Error && error.message
              ? error.message
              : "Could not branch this conversation. Please try again."
          );
        }
      } finally {
        setForkingMessageId((current) =>
          current === messageId && currentUserIdRef.current === requestUserId ? null : current
        );
      }
    },
    [
      activeConversation,
      checkpoint,
      currentMessages,
      currentUserId,
      forkingMessageId,
      isTemporaryChat,
      isThinking,
      selectedModel,
      user,
    ]
  );

  const activeExportTarget = useMemo(
    () =>
      isTemporaryChat
        ? {
            title: "Temporary chat",
            model: selectedModel,
            checkpoint: null,
            messages: currentMessages,
          }
        : {
            id: activeConversation?.id,
            title: activeConversation?.title || "New chat",
            model: activeConversation?.model ?? selectedModel,
            checkpoint,
            messages: currentMessages,
          },
    [
      activeConversation?.id,
      activeConversation?.model,
      activeConversation?.title,
      checkpoint,
      currentMessages,
      isTemporaryChat,
      selectedModel,
    ]
  );

  const resolveExportPayload = useCallback(
    async (id: string) => {
      const conv = conversations.find((item) => item.id === id) ?? null;
      if (!conv) {
        throw new Error("Could not export this conversation. Please try again.");
      }
      if (user && !isDraftConversationId(id) && conv.messages.length === 0) {
        const requestUserId = currentUserId ?? null;
        const response = await authenticatedChatFetch(
          `/api/conversations/${encodeURIComponent(id)}`,
          {},
          user.uid
        );
        if (!response.ok) {
          throw new Error("Could not export this conversation. Please try again.");
        }
        const detail = (await response.json()) as {
          conversation?: StoredConversationInput;
        };
        if (!detail.conversation) {
          throw new Error("Could not export this conversation. Please try again.");
        }
        if (currentUserIdRef.current !== requestUserId) {
          return null;
        }
        const hydrated = mapStoredConversationToChatConversation(
          detail.conversation,
          getSelectableChatModel
        );
        return {
          id: hydrated.id,
          title: hydrated.title || "New chat",
          model: hydrated.model,
          checkpoint: hydrated.checkpoint ?? null,
          messages: hydrated.messages,
        };
      }
      return {
        id: conv.id,
        title: conv.title || "New chat",
        model: conv.model,
        checkpoint: conv.checkpoint ?? null,
        messages: conv.messages,
      };
    },
    [conversations, currentUserId, user]
  );

  const exportConversationSnapshot = useCallback(
    (
      target: {
        id?: string;
        title: string;
        model?: string;
        checkpoint?: ChatConversation["checkpoint"];
        messages: readonly ChatMessage[];
      },
      format: ConversationExportFormat
    ) => {
      const filename = buildExportFilename(target.title, format);
      const content =
        format === "markdown"
          ? formatConversationAsMarkdown(target)
          : formatConversationAsJson(target);
      const mimeType =
        format === "markdown"
          ? "text/markdown;charset=utf-8"
          : "application/json;charset=utf-8";
      triggerTextDownload(filename, content, mimeType);
    },
    []
  );

  const handleExportConversation = useCallback(
    async (id: string, format: ConversationExportFormat) => {
      setExportActionError("");
      try {
        const payload = await resolveExportPayload(id);
        if (!payload) return;
        exportConversationSnapshot(payload, format);
      } catch {
        setExportActionError("Could not export this conversation. Please try again.");
      }
    },
    [exportConversationSnapshot, resolveExportPayload]
  );

  const handleExportActiveChat = useCallback(
    (format: ConversationExportFormat) => {
      if (currentMessages.length === 0) return;
      setExportActionError("");
      try {
        exportConversationSnapshot(activeExportTarget, format);
      } catch {
        setExportActionError("Could not export this conversation. Please try again.");
      }
    },
    [activeExportTarget, currentMessages.length, exportConversationSnapshot]
  );

  const handleCopyActiveTranscript = useCallback(async () => {
    if (currentMessages.length === 0) return;
    setExportActionError("");
    try {
      const markdown = formatConversationAsMarkdown(activeExportTarget);
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(markdown);
      setCopiedTranscript(true);
      if (copiedTranscriptTimeoutRef.current !== null) {
        window.clearTimeout(copiedTranscriptTimeoutRef.current);
      }
      copiedTranscriptTimeoutRef.current = window.setTimeout(() => {
        copiedTranscriptTimeoutRef.current = null;
        setCopiedTranscript(false);
      }, 2000);
    } catch {
      setExportActionError("Could not copy this conversation. Please try again.");
    }
  }, [activeExportTarget, currentMessages.length]);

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
      data-chat-surface="opencode"
      tabIndex={-1}
      className="fixed inset-0 z-50 bg-white md:bg-[#fafafa] flex font-sans select-none overflow-hidden text-[#161616] animate-in fade-in duration-150 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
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
        onExportConversation={(id, format) => void handleExportConversation(id, format)}
        onOpenScheduledTasks={handleOpenScheduledTasks}
        activeRuns={activeRunItems}
        activeRunKey={currentRunKey}
        onSelectRun={handleSelectRun}
        onStopRun={handleStopRun}
        activeView={activeView}
        onSelectView={handleSelectView}
        remoteSearchResults={remoteSearchResults}
        isSearchingRemote={isSearchingRemote}
        onSearchQueryChange={setSidebarSearchQuery}
        onSelectSearchResult={handleSelectSearchResult}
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
          className="fixed top-2.5 left-3 sm:left-[54px] z-30 h-11 w-11 md:h-7 md:w-7 rounded-[7px] flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-[#ededed] transition-colors cursor-pointer border-0 bg-transparent shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <PanelLeft size={16} strokeWidth={1.75} />
        </button>
      )}

      {activeView === "chat" ? (
        <main
          aria-label="Chat canvas"
          className={`relative flex h-full min-w-0 flex-1 flex-col justify-between bg-white md:my-2 md:mr-2 md:h-[calc(100%-1rem)] md:rounded-xl md:border md:border-[#ededed] ${
            !isSidebarOpen ? "md:ml-2" : ""
          } ${diagramPreviewFullscreen ? "!z-[150] !overflow-visible" : "overflow-hidden"}`}
        >
          {/* Top Header Bar: Responsive Navigation, Brand, Temporary Chat Indicator & Profile */}
          <header
            className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-4 sm:px-5 py-2 z-30 shrink-0 relative bg-white ${
              currentMessages.length > 0 ? "border-b border-black/[0.06]" : "border-b-0"
            }`}
          >
            {/* Left: Sidebar toggle (when sidebar closed) + Conversation Title with subtle dropdown chevron */}
            <div className="flex items-center gap-2 min-w-0">
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  title="Open sidebar"
                  aria-label="Open sidebar"
                  className="h-11 w-11 md:h-7 md:w-7 rounded-[7px] flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-[#ededed] transition-colors cursor-pointer border-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                >
                  <PanelLeft size={16} strokeWidth={1.75} />
                </button>
              )}
              {currentMessages.length > 0 && (isTemporaryChat || activeConversation?.title) && (
                <div className="flex items-center gap-1.5 min-w-0 group cursor-default">
                  <p
                    className="truncate text-[13px] font-[530] tracking-[-0.04px] text-[#161616] max-w-[240px] sm:max-w-[400px] md:max-w-[560px]"
                    title={isTemporaryChat ? "Temporary chat" : activeConversation?.title || ""}
                  >
                    {isTemporaryChat ? "Temporary chat" : activeConversation?.title}
                  </p>
                  <ChevronDown size={13} className="text-[#808080] shrink-0" />
                </div>
              )}
            </div>

            {/* Center/Right: Find, Export Menu & Temporary Chat Toggle Button */}
            <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
              {currentMessages.length > 0 && (
                <button
                  type="button"
                  data-testid="chat-find-trigger"
                  aria-label="Find in chat"
                  aria-pressed={isFindOpen}
                  title="Find in chat (⌘F)"
                  onClick={() => (isFindOpen ? closeInThreadFind() : openInThreadFind())}
                  className={`inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-md border-0 p-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    isFindOpen
                      ? "bg-neutral-100 text-neutral-900"
                      : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <Search size={15} strokeWidth={1.75} />
                </button>
              )}
              {currentMessages.length > 0 && (
                <div ref={headerExportMenuRef} className="relative">
                  <button
                    type="button"
                    data-testid="chat-export-trigger"
                    aria-haspopup="menu"
                    aria-expanded={isHeaderExportMenuOpen}
                    aria-label="Export conversation"
                    title="Export conversation"
                    onClick={() => setIsHeaderExportMenuOpen((prev) => !prev)}
                    className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-md border-0 p-0 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                  >
                    <Download size={15} strokeWidth={1.75} />
                  </button>
                  {isHeaderExportMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Export conversation"
                      className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-black/[0.08] bg-white p-1 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.12)] z-50 text-[12.5px] text-neutral-700 select-none"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleExportActiveChat("markdown");
                          setIsHeaderExportMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors cursor-pointer"
                      >
                        <FileText size={14} strokeWidth={1.75} className="text-neutral-500 shrink-0" />
                        <span>Export as Markdown (.md)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleExportActiveChat("json");
                          setIsHeaderExportMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors cursor-pointer"
                      >
                        <Download size={14} strokeWidth={1.75} className="text-neutral-500 shrink-0" />
                        <span>Export as JSON (.json)</span>
                      </button>
                      <div className="my-1 border-t border-black/[0.06]" role="separator" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          void handleCopyActiveTranscript();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-colors cursor-pointer"
                      >
                        {copiedTranscript ? (
                          <Check size={14} strokeWidth={1.75} className="text-neutral-700 shrink-0" />
                        ) : (
                          <Copy size={14} strokeWidth={1.75} className="text-neutral-500 shrink-0" />
                        )}
                        <span>{copiedTranscript ? "Copied" : "Copy Markdown"}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
              {/* Temporary Chat Toggle Button */}
              {isEmptyChat && (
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
                  className={`inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-md border-0 p-0 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer ${
                    isTemporaryChat ? "bg-neutral-100 text-neutral-900" : "bg-transparent text-neutral-500"
                  }`}
                >
                  <GhostIcon
                    size={15}
                    className={isTemporaryChat ? "text-neutral-800" : "text-neutral-500"}
                  />
                </button>
              )}
            </div>
          </header>
          {!isEmptyChat && isFindOpen && (
            <InThreadFindBar
              query={findQuery}
              activeMatchIndex={safeFindActiveIndex}
              matchCount={inThreadFindResult.matches.length}
              totalOccurrences={inThreadFindResult.totalOccurrences}
              inputRef={inThreadFindInputRef}
              onQueryChange={(nextQuery) => {
                setFindQuery(nextQuery);
                setFindActiveIndex(0);
              }}
              onNext={() =>
                setFindActiveIndex((idx) =>
                  stepFindMatchIndex(idx, inThreadFindResult.matches.length, "next")
                )
              }
              onPrevious={() =>
                setFindActiveIndex((idx) =>
                  stepFindMatchIndex(idx, inThreadFindResult.matches.length, "prev")
                )
              }
              onClose={closeInThreadFind}
            />
          )}

          {isEmptyChat ? (
            <div className="relative flex w-full flex-1 flex-col items-center justify-center overflow-hidden bg-white select-none animate-in fade-in duration-200">
              <div className="relative z-10 flex w-full max-w-[72.5rem] -translate-y-10 flex-col items-center px-2 sm:px-6">
                {/* Hero Heading */}
                {isTemporaryChat ? (
                  <div className="mb-6 text-center animate-landing-hero">
                    <div className="w-12 h-12 rounded-full bg-neutral-100 text-neutral-700 flex items-center justify-center mx-auto mb-4 shadow-xs">
                      <GhostIcon size={22} className="text-neutral-600" />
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
                  <div className="mb-2 text-center animate-landing-hero">
                    <h1
                      aria-label="SARA"
                      className="m-0 flex w-full justify-center leading-none"
                      data-testid="chat-home-wordmark"
                    >
                      <span className="relative block w-[clamp(16rem,30vw,23rem)]">
                        <svg
                          viewBox="0 0 1083 288"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full"
                        >
                          <path
                            fill="#f7f7f7"
                            d="M 62 179 L 190 179 L 186 206 L 62 206 Z M 340 114 L 427 114 L 483 219 L 285 219 Z M 582 114 L 685 114 L 722 219 L 582 219 Z M 870 114 L 957 114 L 1012 219 L 814 219 Z"
                          />
                        </svg>
                        <img
                          src="/logos/sara-wordmark.svg"
                          alt=""
                          className="relative z-10 block h-auto w-full [filter:invert(93%)]"
                        />
                      </span>
                    </h1>
                  </div>
                )}

                {/* Centered Input Box */}
                <div className="w-full animate-landing-composer">
                  {activeConversationId && <ContextCompactionControls temporary={isTemporaryChat} status={checkpointStatus} nearLimit={contextNearLimit} canCompact={!isThinking && contextMessages.length >= 10} compacting={isCompacting} onCompact={() => void compactActiveConversation()} onCancel={() => compactAbortControllerRef.current?.abort()} />}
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
                    queuedMessages={queuedMessages}
                    onQueueMessage={handleQueueMessage}
                    onSendQueuedNow={handleSendQueuedNow}
                    onEditQueued={handleEditQueued}
                    onRemoveQueued={handleRemoveQueued}
                    isQueueFull={isQueueFull}
                    isDispatchPending={Boolean(currentRun?.pendingDispatch)}
                    activePlaceholder="Add follow-up…"
                    isThinking={isThinking}
                    isSendDisabled={isSendDisabled}
                    onStopThinking={stopGeneration}
                    placeholder={
                      isTemporaryChat
                        ? "Message Temporary Chat…"
                        : "Ask anything, / for commands, @ for context..."
                    }
                    selectedModel={selectedModel}
                    onChangeModel={handleModelChange}
                    selectedEffort={selectedEffort}
                    onChangeEffort={setSelectedEffort}
                    swarmMode={swarmMode}
                    onChangeSwarmMode={setSwarmMode}
                    onOpenProjects={() => handleSelectView("projects")}
                    onOpenPlugins={() => handleSelectView("plugins")}
                    onOpenSkills={handleOpenSkillsTab}
                    onOpenBenchmarks={() => handleSelectView("benchmarks")}
                    onOpenProviders={handleOpenProvidersTab}
                    onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
                    onNewChat={handleNewChat}
                    onToggleTemporaryChat={() => setIsTemporaryChat((prev) => !prev)}
                    onCompactContext={() => void compactActiveConversation()}
                    canCompactContext={canCompactContext}
                    isCompactingContext={isCompacting}
                    compactDisabledReason={compactDisabledReason}
                    contextUsage={contextUsage}
                    enabledSkills={enabledSkills}
                    projects={mentionProjects}
                    artifacts={mentionArtifacts}
                  />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div
                ref={previewSplitRef}
                className={`chat-preview-split relative flex min-h-0 flex-1 ${diagramPreviewFullscreen ? "overflow-visible" : "overflow-hidden"} ${diagramPreview ? "has-diagram-preview" : ""} ${inspectedAgent ? "has-agent-preview" : ""}`}
                style={
                  {
                    "--diagram-preview-width": `${diagramPreviewWidth ?? getDefaultPreviewWidth()}px`,
                    "--agent-preview-width": `${effectiveAgentPreviewWidth}px`,
                  } as React.CSSProperties
                }
              >
                <div ref={chatPreviewMainRef} className="chat-preview-main relative flex min-h-0 min-w-0 flex-1 flex-col">
                  {/* Scrollable Conversation Thread */}
                  <DiagramPreviewContext.Provider value={diagramPreviewController}>
                    <ChatMessages
                      messages={currentMessages}
                      checkpoint={checkpoint}
                      isThinking={isThinking}
                      isResponding={isResponding}
                      interactiveUiStateUserId={isTemporaryChat ? undefined : user?.uid}
                      interactiveUiStateConversationId={
                        isTemporaryChat ? undefined : activeConversationId
                      }
                      thinkingElapsedSeconds={thinkingElapsedSeconds}
                      thinkingProgress={thinkingProgress}
                      navigationHighlightId={navigationHighlightId}
                      inspectorAgentId={
                        inspectedSubagent?.runKey === currentRunKey
                          ? inspectedSubagent.agentId
                          : null
                      }
                      inspectorSwarmId={
                        inspectedSubagent?.runKey === currentRunKey
                          ? inspectedSubagent.swarmId
                          : null
                      }
                      onInspectAgent={handleInspectAgent}
                      onCloseInspector={handleCloseAgentInspector}
                      onCancelAgent={handleCancelAgent}
                      onResizeAgentPreview={handleAgentPreviewResizeStart}
                      showInlineAgentPreview={false}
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
                            pendingUserMessageSaves.get(persistedUserMessageId);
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
                          pendingUserMessageSaves.delete(previousUserMessage.id);
                        }
                        setSelectedModel(retryPayload.model);
                        setSelectedEffort(retryPayload.effort);
                        void handleSendMessage(
                          retryPayload.prompt,
                          retryPayload.model,
                          retryPayload.effort,
                          priorMessages,
                          retryPayload.attachments,
                          retryPayload.swarmMode
                        );
                      }}
                      onForkFromMessage={(messageId) => void handleForkFromMessage(messageId)}
                      forkingMessageId={forkingMessageId}
                      findMatchedMessageIds={inThreadFindResult.matchedMessageIds}
                      activeFindMessageId={activeFindMessageId}
                    />
                  </DiagramPreviewContext.Provider>
                  {activeView === "chat" && currentMessages.length > 0 && (
                    <ConversationScrubber
                      messages={currentMessages}
                      containerRef={chatPreviewMainRef}
                      activeMessageId={activeMessageMarkerId}
                      onActiveMessageChange={setActiveMessageMarkerId}
                      onJumpToMessage={jumpToMessage}
                    />
                  )}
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
                  {forkActionError && (
                    <p
                      role="alert"
                      className="mx-auto mb-3 w-[min(800px,calc(100%-2.5rem))] rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 shadow-2xs"
                    >
                      {forkActionError}
                    </p>
                  )}
                  {exportActionError && (
                    <p
                      role="alert"
                      className="mx-auto mb-3 w-[min(800px,calc(100%-2.5rem))] rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 text-xs font-medium text-neutral-900 shadow-2xs"
                    >
                      {exportActionError}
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
                  <div className="chat-preview-composer relative z-10 w-full min-w-0 shrink-0 animate-in fade-in duration-150 pt-3 pb-2 sm:pb-2.5 bg-gradient-to-t from-white from-70% via-white/95 to-transparent">
                    {activeConversationId && <ContextCompactionControls temporary={isTemporaryChat} status={checkpointStatus} nearLimit={contextNearLimit} canCompact={!isThinking && contextMessages.length >= 10} compacting={isCompacting} onCompact={() => void compactActiveConversation()} onCancel={() => compactAbortControllerRef.current?.abort()} />}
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
                          onSelectAgent={() => undefined}
                          onInspectAgent={handleInspectAgent}
                          onCancelAgent={handleCancelAgent}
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
                      queuedMessages={queuedMessages}
                      onQueueMessage={handleQueueMessage}
                      onSendQueuedNow={handleSendQueuedNow}
                      onEditQueued={handleEditQueued}
                      onRemoveQueued={handleRemoveQueued}
                      isQueueFull={isQueueFull}
                      isDispatchPending={Boolean(currentRun?.pendingDispatch)}
                      activePlaceholder="Add follow-up…"
                      isThinking={isThinking}
                      isSendDisabled={isSendDisabled}
                      onStopThinking={stopGeneration}
                      placeholder={
                        isTemporaryChat
                          ? "Message Temporary Chat…"
                          : "Ask anything, / for commands, @ for context..."
                      }
                      selectedModel={selectedModel}
                      onChangeModel={handleModelChange}
                      selectedEffort={selectedEffort}
                      onChangeEffort={setSelectedEffort}
                      swarmMode={swarmMode}
                      onChangeSwarmMode={setSwarmMode}
                      onOpenProjects={() => handleSelectView("projects")}
                      onOpenPlugins={() => handleSelectView("plugins")}
                      onOpenSkills={handleOpenSkillsTab}
                      onOpenBenchmarks={() => handleSelectView("benchmarks")}
                      onOpenProviders={handleOpenProvidersTab}
                      onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
                      onNewChat={handleNewChat}
                      onToggleTemporaryChat={() => setIsTemporaryChat((prev) => !prev)}
                      onExportChat={
                        currentMessages.length > 0
                          ? () => handleExportActiveChat("markdown")
                          : undefined
                      }
                      onOpenFind={currentMessages.length > 0 ? openInThreadFind : undefined}
                      onCompactContext={() => void compactActiveConversation()}
                      canCompactContext={canCompactContext}
                      isCompactingContext={isCompacting}
                      compactDisabledReason={compactDisabledReason}
                      contextUsage={contextUsage}
                      enabledSkills={enabledSkills}
                      projects={mentionProjects}
                      artifacts={mentionArtifacts}
                    />
                  </div>
                </div>
                {inspectedAgent && inspectedSwarm && (
                  <AgentInspectorDrawer
                    swarm={inspectedSwarm}
                    agent={inspectedAgent}
                    onClose={handleCloseAgentInspector}
                    onCancelAgent={handleCancelAgent}
                    onResizeStart={handleAgentPreviewResizeStart}
                    onResizeByKeyboard={handleAgentPreviewResizeByKeyboard}
                    previewWidth={effectiveAgentPreviewWidth}
                    previewMinWidth={agentPreviewBounds.min}
                    previewMaxWidth={agentPreviewBounds.max}
                  />
                )}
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
                      className={`chat-diagram-preview absolute inset-0 z-30 flex min-h-0 min-w-0 flex-col bg-white border-l border-neutral-200/80 xl:relative xl:inset-auto xl:z-10 xl:h-full xl:min-w-0 xl:max-w-[min(68%,884px)] xl:shrink-0 ${
                        diagramPreviewFullscreen
                          ? "chat-diagram-preview-fullscreen"
                          : "animate-in slide-in-from-right-2 duration-200"
                      }`}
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
