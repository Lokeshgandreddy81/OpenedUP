import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  ChevronDown,
  Square,
  ArrowUp,
  Check,
  FileText,
  LoaderCircle,
  Paperclip,
  Boxes,
  Plug,
  ChevronRight,
  Mic,
  X,
  BookOpenText,
  ArrowUpRight,
  Puzzle,
  CornerDownRight,
  Trash2,
  MoreHorizontal,
} from "lucide-react";
import {
  getChatModels,
  getModelMeta,
  modelSupportsInput,
  PROVIDER_CATALOG,
} from "@charan-interiors/contracts";
import { useProviderKeys } from "../../customize/publicApi";
import { useChatAuth } from "../../../app/auth/useChatAuth";
import { authenticatedChatFetch } from "../../../app/api/chatApi";
import { useSpeechInput } from "../../../app/hooks/useSpeechInput";
import {
  readChatAttachments,
  revokeChatAttachmentPreviewUrls,
  type ChatAttachmentFile,
} from "../../../app/files/chatAttachments";
import type { AiModelId, AiModelOption, EffortLevel } from "./chatTypes";
import { ImageLightboxModal } from "./ImageLightboxModal";

const ProjectsIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 15,
  className = "text-neutral-500 group-hover:text-neutral-900 shrink-0",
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
    <path d="M5 4h14" />
    <path d="M5 8h14" />
    <path d="M4 12h16l-1 7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2l-1-7Z" />
  </svg>
);

interface ChatInputProps {
  onSendMessage: (
    message: string,
    model: AiModelId,
    effort?: EffortLevel,
    attachments?: ChatAttachmentFile[]
  ) => void | boolean;
  isThinking: boolean;
  isSendDisabled?: boolean;
  onStopThinking?: () => void;
  queuedMessages?: readonly { id: string; text: string }[];
  onQueueMessage?: (
    message: string,
    model: AiModelId,
    effort?: EffortLevel,
    attachments?: ChatAttachmentFile[]
  ) => void | boolean;
  onSendQueuedNow?: (id: string) => void;
  onEditQueued?: (id: string) => void;
  onRemoveQueued?: (id: string) => void;
  isQueueFull?: boolean;
  isDispatchPending?: boolean;
  activePlaceholder?: string;
  placeholder?: string;
  selectedModel: AiModelId;
  onChangeModel: (model: AiModelId) => void;
  onOpenProjects?: () => void;
  onOpenPlugins?: () => void;
  onOpenSkills?: () => void;
  onOpenBenchmarks?: () => void;
  onOpenProviders?: () => void;
  initialText?: string;
  initialTextNonce?: number;
  chapterContextLabel?: string;
  starterPrompts?: Array<{ label: string; prompt: string }>;
  stableFrame?: boolean;
  landingMode?: boolean;
  isTemporaryChat?: boolean;
  draftScopeId?: string;
  onOpenSkillsModal?: () => void;
}

const AVAILABLE_MODELS: AiModelOption[] = getChatModels().map((model) => ({
  id: model.id,
  name: model.name,
  ...(model.tag ? { tag: model.tag } : {}),
  ...(model.description ? { description: model.description } : {}),
}));

interface EffortOption {
  level: EffortLevel;
  badge?: string;
  isWarning?: boolean;
}

interface ModelHoverCardState {
  model: AiModelOption;
  left: number;
  top: number;
}

const EFFORT_OPTIONS: EffortOption[] = [
  { level: "Low" },
  { level: "Medium", badge: "Recommended" },
  { level: "High" },
  { level: "Extra", badge: "XHigh" },
  { level: "Max", badge: "5× or more usage", isWarning: true },
];
const GOOGLE_EFFORT_OPTIONS = EFFORT_OPTIONS.filter(
  (option) => option.level !== "Extra" && option.level !== "Max"
);
const COMPACT_REASONING_OPTIONS = EFFORT_OPTIONS.filter((option) =>
  ["Low", "High", "Max"].includes(option.level)
);
const XAI_EFFORT_OPTIONS = EFFORT_OPTIONS.filter((option) => option.level !== "Max");
const QWEN_EFFORT_OPTIONS = EFFORT_OPTIONS.filter((option) =>
  ["Low", "Medium", "High"].includes(option.level)
);
const OPENROUTER_NEMOTRON_ULTRA_OPTIONS = EFFORT_OPTIONS.filter((option) =>
  ["Medium", "High"].includes(option.level)
);
const NO_EFFORT_OPTIONS: EffortOption[] = [];

function getEffortOptions(provider: string, modelId: AiModelId): EffortOption[] {
  if (provider === "google") return GOOGLE_EFFORT_OPTIONS;
  if (provider === "openai" || provider === "anthropic") return EFFORT_OPTIONS;
  if (provider === "deepseek" || provider === "kimi") return COMPACT_REASONING_OPTIONS;
  if (provider === "qwen") return QWEN_EFFORT_OPTIONS;
  if (provider === "xai") return XAI_EFFORT_OPTIONS;
  if (provider === "custom" && modelId === "openrouter-nemotron-3-ultra-free") {
    return OPENROUTER_NEMOTRON_ULTRA_OPTIONS;
  }
  return NO_EFFORT_OPTIONS;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  isThinking,
  isSendDisabled = false,
  onStopThinking,
  queuedMessages = [],
  onQueueMessage,
  onSendQueuedNow,
  onEditQueued,
  onRemoveQueued,
  isQueueFull = false,
  isDispatchPending = false,
  activePlaceholder = "Add follow-up…",
  placeholder = "Ask anything…",
  selectedModel,
  onChangeModel,
  onOpenProjects,
  onOpenPlugins,
  onOpenSkills,
  onOpenProviders,
  initialText = "",
  initialTextNonce = 0,
  chapterContextLabel,
  starterPrompts = [],
  stableFrame = false,
  landingMode = false,
  draftScopeId = "default",
  onOpenSkillsModal,
}) => {
  const { user } = useChatAuth();
  const userId = user?.uid ?? null;
  const [text, setText] = useState(initialText);
  const [attachments, setAttachments] = useState<ChatAttachmentFile[]>([]);
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const [fileReadProgress, setFileReadProgress] = useState<{
    current: number;
    total: number;
    fileName: string;
    phase?: "reading" | "extracting";
  } | null>(null);
  const [fileError, setFileError] = useState("");
  const [isFileDragActive, setIsFileDragActive] = useState(false);
  const [openQueuedMenuId, setOpenQueuedMenuId] = useState<string | null>(null);
  const queuedMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isModelCatalogOpen, setIsModelCatalogOpen] = useState(false);
  const modelCatalogRef = useRef<HTMLElement | null>(null);
  const modelCatalogTriggerRef = useRef<HTMLButtonElement | null>(null);
  const modelCatalogCloseRef = useRef<HTMLButtonElement | null>(null);
  const [googleModelAvailability, setGoogleModelAvailability] = useState<Record<
    string,
    boolean
  > | null>(null);
  const [isCheckingGoogleModels, setIsCheckingGoogleModels] = useState(false);

  const { customModelId, customModelProvider, hasKey } = useProviderKeys();
  const freeModels = useMemo(
    () => AVAILABLE_MODELS.filter((model) => getModelMeta(model.id).isFree),
    []
  );
  const connectedProviderModels = useMemo(
    () =>
      AVAILABLE_MODELS.filter((model) => {
        const metadata = getModelMeta(model.id);
        return !metadata.isFree && model.id !== "custom-model" && hasKey(metadata.provider);
      }),
    [hasKey]
  );
  const hasGoogleKey = hasKey("google");

  useEffect(() => {
    if (!isModelDropdownOpen || !userId || !hasGoogleKey) return;
    let active = true;
    setIsCheckingGoogleModels(true);
    void authenticatedChatFetch(
      "/api/credentials/google/models/check",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      userId
    )
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as {
          models?: Array<{ id?: unknown; available?: unknown }>;
        } | null;
        if (!response.ok) throw new Error("Could not check Google model access.");
        const availability = Object.fromEntries(
          (payload?.models ?? [])
            .filter((model) => typeof model.id === "string")
            .map((model) => [model.id as string, model.available === true])
        );
        if (active) {
          setGoogleModelAvailability(Object.keys(availability).length > 0 ? availability : null);
        }
      })
      .catch(() => {
        if (active) setGoogleModelAvailability(null);
      })
      .finally(() => {
        if (active) setIsCheckingGoogleModels(false);
      });
    return () => {
      active = false;
    };
  }, [isModelDropdownOpen, userId, hasGoogleKey]);
  const connectedModelIds = useMemo(
    () => new Set(connectedProviderModels.map((model) => model.id)),
    [connectedProviderModels]
  );
  const moreModels = useMemo(
    () =>
      AVAILABLE_MODELS.filter(
        (model) => !getModelMeta(model.id).isFree && !connectedModelIds.has(model.id)
      ),
    [connectedModelIds]
  );
  const [modelHoverCard, setModelHoverCard] = useState<ModelHoverCardState | null>(null);
  const [activeLightboxImage, setActiveLightboxImage] = useState<{
    src: string;
    alt: string;
    fileName?: string;
    fileSize?: string;
  } | null>(null);
  const [draftUserId, setDraftUserId] = useState(userId);
  const [draftScope, setDraftScope] = useState(draftScopeId);
  const currentUserIdentityRef = useRef({ userId, scopeId: draftScopeId, generation: 0 });
  const currentUserIdRef = useRef(userId);
  const attachmentsRef = useRef(attachments);
  const draftUserIdRef = useRef(draftUserId);
  const userGeneration =
    currentUserIdentityRef.current.generation +
    (currentUserIdentityRef.current.userId === userId &&
    currentUserIdentityRef.current.scopeId === draftScopeId
      ? 0
      : 1);
  useLayoutEffect(() => {
    if (
      currentUserIdentityRef.current.userId !== userId ||
      currentUserIdentityRef.current.scopeId !== draftScopeId
    ) {
      currentUserIdentityRef.current = {
        userId,
        scopeId: draftScopeId,
        generation: currentUserIdentityRef.current.generation + 1,
      };
    }
    currentUserIdRef.current = userId;
  }, [draftScopeId, userId]);
  const isCurrentDraftIdentity = (
    requestUserId: string | null,
    requestGeneration: number,
    requestScopeId = draftScopeId
  ) =>
    currentUserIdentityRef.current.userId === requestUserId &&
    currentUserIdentityRef.current.scopeId === requestScopeId &&
    currentUserIdentityRef.current.generation === requestGeneration;
  useLayoutEffect(() => {
    attachmentsRef.current = attachments;
    draftUserIdRef.current = draftUserId;
  }, [attachments, draftUserId]);
  const transferredPreviewUrlsRef = useRef(new Set<string>());
  const draftBelongsToCurrentIdentity = draftUserId === userId && draftScope === draftScopeId;
  const visibleText = draftBelongsToCurrentIdentity ? text : "";
  const visibleAttachments = draftBelongsToCurrentIdentity ? attachments : [];
  const visibleIsReadingFiles = draftBelongsToCurrentIdentity && isReadingFiles;
  const visibleFileError = draftBelongsToCurrentIdentity ? fileError : "";
  const visibleLightboxImage = draftBelongsToCurrentIdentity ? activeLightboxImage : null;

  const {
    isListening: isDictating,
    error: dictationError,
    toggle: toggleDictation,
  } = useSpeechInput((transcript) => {
    if (
      !draftBelongsToCurrentIdentity ||
      !isCurrentDraftIdentity(userId, userGeneration) ||
      currentUserIdRef.current !== userId
    )
      return;
    setText((current) => `${current}${current ? " " : ""}${transcript}`);
  });

  // Auto-expand textarea height reactively whenever text changes
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    const nextHeight = Math.min(200, Math.max(28, textareaRef.current.scrollHeight));
    textareaRef.current.style.height = `${nextHeight}px`;
  }, [visibleText]);

  useEffect(() => {
    if (
      !initialText ||
      draftUserIdRef.current !== userId ||
      draftScope !== draftScopeId ||
      !isCurrentDraftIdentity(userId, userGeneration)
    )
      return;
    setText(initialText);
    textareaRef.current?.focus();
  }, [initialText, initialTextNonce, userId, userGeneration]);

  const [modelMenuDirection, setModelMenuDirection] = useState<"up" | "down">("down");
  const [dropdownMaxHeight, setDropdownMaxHeight] = useState<number>(460);
  const [hasFlyoutRoom, setHasFlyoutRoom] = useState<boolean>(true);
  const [selectedEffort, setSelectedEffort] = useState<EffortLevel>("Medium");
  const [activeSubmenu, setActiveSubmenu] = useState<"effort" | null>(null);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [plusMenuDirection, setPlusMenuDirection] = useState<"up" | "down">("down");
  const [plusMenuMaxHeight, setPlusMenuMaxHeight] = useState<number>(360);

  useEffect(() => {
    if (!openQueuedMenuId) return;
    const handleOutsidePointer = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-queued-menu]")) {
        setOpenQueuedMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpenQueuedMenuId(null);
      queuedMenuTriggerRef.current?.focus();
    };
    document.addEventListener("mousedown", handleOutsidePointer);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsidePointer);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openQueuedMenuId]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const plusButtonRef = useRef<HTMLButtonElement>(null);
  const modelHoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setTextForCurrentDraft = (nextText: string) => {
    if (
      !draftBelongsToCurrentIdentity ||
      !isCurrentDraftIdentity(userId, userGeneration) ||
      currentUserIdRef.current !== userId
    )
      return;
    setText(nextText);
  };

  useEffect(() => {
    if (draftUserId === userId && draftScope === draftScopeId) return;
    setDraftUserId(userId);
    setDraftScope(draftScopeId);
    setText("");
    setAttachments((previous) => {
      revokeChatAttachmentPreviewUrls(previous);
      return [];
    });
    transferredPreviewUrlsRef.current.clear();
    if (isDictating) toggleDictation();
    setIsReadingFiles(false);
    setFileError("");
    setIsFileDragActive(false);
    setActiveLightboxImage(null);
  }, [draftScope, draftScopeId, draftUserId, isDictating, toggleDictation, userId]);

  useEffect(
    () => () => {
      if (modelHoverTimeoutRef.current) clearTimeout(modelHoverTimeoutRef.current);
      revokeChatAttachmentPreviewUrls(attachmentsRef.current, transferredPreviewUrlsRef.current);
    },
    []
  );

  const showModelHoverCard = (model: AiModelOption, target: HTMLButtonElement) => {
    // The capability text is already visible in each model row on narrow screens.
    // Suppress the hover-only card there so it cannot cover the model selector or composer.
    if (window.innerWidth < 768 || window.matchMedia("(hover: none), (pointer: coarse)").matches) {
      return;
    }
    if (modelHoverTimeoutRef.current) clearTimeout(modelHoverTimeoutRef.current);
    const rect = target.getBoundingClientRect();
    const cardWidth = 256;
    const cardHeight = 230;
    const gap = 10;
    const hasRoomRight = window.innerWidth - rect.right >= cardWidth + gap + 8;
    const hasRoomLeft = rect.left >= cardWidth + gap + 8;
    let left = hasRoomRight ? rect.right + gap : Math.max(8, rect.left - cardWidth - gap);
    left = Math.max(8, Math.min(left, window.innerWidth - cardWidth - 8));
    const top = hasRoomRight
      ? Math.max(8, Math.min(rect.top, window.innerHeight - cardHeight - 8))
      : hasRoomLeft && rect.top > cardHeight + gap
        ? rect.top - cardHeight - gap
        : Math.max(8, Math.min(rect.bottom + gap, window.innerHeight - cardHeight - 8));
    setModelHoverCard({ model, left, top });
  };

  const scheduleModelHoverCardClose = () => {
    if (modelHoverTimeoutRef.current) clearTimeout(modelHoverTimeoutRef.current);
    modelHoverTimeoutRef.current = setTimeout(() => setModelHoverCard(null), 160);
  };

  const keepModelHoverCardOpen = () => {
    if (modelHoverTimeoutRef.current) clearTimeout(modelHoverTimeoutRef.current);
  };

  useEffect(() => {
    if (!modelHoverCard) return;
    const dismiss = () => setModelHoverCard(null);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [modelHoverCard]);

  const activeProviderId =
    selectedModel === "custom-model" ? customModelProvider : getModelMeta(selectedModel).provider;
  const effortOptions =
    selectedModel === "custom-model"
      ? NO_EFFORT_OPTIONS
      : getEffortOptions(activeProviderId, selectedModel);
  const supportsEffort = effortOptions.length > 0;

  useEffect(() => {
    if (supportsEffort && !effortOptions.some((option) => option.level === selectedEffort)) {
      setSelectedEffort(
        effortOptions.some((option) => option.level === "Medium")
          ? "Medium"
          : (effortOptions[0]?.level ?? "Medium")
      );
    }
    if (!supportsEffort && activeSubmenu === "effort") setActiveSubmenu(null);
  }, [supportsEffort, effortOptions, selectedEffort, activeSubmenu]);

  useEffect(() => {
    if (!isModelCatalogOpen) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = modelCatalogRef.current;
    modelCatalogCloseRef.current?.focus();
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getAttribute("aria-hidden") !== "true");
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    dialog?.addEventListener("keydown", handleTab);
    return () => {
      dialog?.removeEventListener("keydown", handleTab);
      // The opener is the meaningful return target; avoid restoring to a node inside the portal.
      if (modelCatalogTriggerRef.current?.isConnected) modelCatalogTriggerRef.current.focus();
      else previousFocus?.focus();
    };
  }, [isModelCatalogOpen]);

  useEffect(() => {
    if (!isModelCatalogOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsModelCatalogOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isModelCatalogOpen]);

  // Clean Escape key handler for popovers and dropdowns without event listener leaks
  useEffect(() => {
    if (!isModelDropdownOpen && !isPlusMenuOpen && !modelHoverCard) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (modelHoverCard) {
          setModelHoverCard(null);
        } else if (activeSubmenu) {
          setActiveSubmenu(null);
        } else if (isModelDropdownOpen) {
          setIsModelDropdownOpen(false);
        } else if (isPlusMenuOpen) {
          setIsPlusMenuOpen(false);
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isModelDropdownOpen, isPlusMenuOpen, modelHoverCard, activeSubmenu]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !modelMenuRef.current?.contains(e.target as Node)
      ) {
        setIsModelDropdownOpen(false);
        setActiveSubmenu(null);
        setModelHoverCard(null);
      }
    };
    if (isModelDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isModelDropdownOpen]);

  // Close plus menu on outside click or scroll
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        plusMenuRef.current &&
        !plusMenuRef.current.contains(e.target as Node) &&
        plusButtonRef.current &&
        !plusButtonRef.current.contains(e.target as Node)
      ) {
        setIsPlusMenuOpen(false);
      }
    };
    const handleScroll = () => {
      // Keep the mobile popover reachable while the viewport adjusts around the
      // on-screen keyboard; it is fixed to the composer at phone sizes.
      if (window.innerWidth >= 768) setIsPlusMenuOpen(false);
    };
    if (isPlusMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("scroll", handleScroll, true);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        window.removeEventListener("scroll", handleScroll, true);
      };
    }
  }, [isPlusMenuOpen]);

  // Support Cmd+U / Ctrl+U keyboard shortcut to attach files
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if (chapterContextLabel) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "u") {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [chapterContextLabel]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!isThinking || onQueueMessage) handleSubmit();
    }
  };

  const handleSubmit = () => {
    const queueing = isThinking && Boolean(onQueueMessage);
    if (
      !draftBelongsToCurrentIdentity ||
      !isCurrentDraftIdentity(userId, userGeneration) ||
      currentUserIdRef.current !== userId ||
      (isThinking && !queueing) ||
      (queueing && isQueueFull) ||
      isReadingFiles ||
      isSendDisabled
    ) {
      return;
    }
    if (
      attachments.some((attachment) => Boolean(attachment.base64Data)) &&
      !selectedModelSupportsImages
    ) {
      return;
    }
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    const imageCount = attachments.filter((a) => Boolean(a.base64Data)).length;
    const fallbackText =
      imageCount > 1
        ? "Please analyze these images."
        : imageCount === 1
          ? "Please analyze this image."
          : "Please review the attached file(s).";
    for (const attachment of attachments) {
      if (attachment.previewUrl?.startsWith("blob:")) {
        transferredPreviewUrlsRef.current.add(attachment.previewUrl);
      }
    }
    const submit = queueing ? onQueueMessage! : onSendMessage;
    const didSend = submit(
      trimmed || fallbackText,
      selectedModel,
      supportsEffort ? selectedEffort : undefined,
      attachments
    );
    if (didSend === false) return;
    setText("");
    setAttachments([]);
    setFileError("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleRemoveAttachment = (fileId: string) => {
    if (
      !draftBelongsToCurrentIdentity ||
      !isCurrentDraftIdentity(userId, userGeneration) ||
      currentUserIdRef.current !== userId
    )
      return;
    const removed = attachmentsRef.current.find((attachment) => attachment.id === fileId);
    if (removed) revokeChatAttachmentPreviewUrls([removed]);
    const remaining = attachmentsRef.current.filter((attachment) => attachment.id !== fileId);
    attachmentsRef.current = remaining;
    setAttachments(remaining);
    setFileError("");
    setFileReadProgress(null);
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (
      !draftBelongsToCurrentIdentity ||
      !isCurrentDraftIdentity(userId, userGeneration) ||
      currentUserIdRef.current !== userId ||
      !files?.length ||
      isReadingFiles
    )
      return;
    const requestUserId = userId;
    const requestUserGeneration = userGeneration;
    const requestScopeId = draftScopeId;
    setIsReadingFiles(true);
    setFileError("");
    try {
      const result = await readChatAttachments(
        Array.from(files),
        visibleAttachments,
        (progress) => {
          if (isCurrentDraftIdentity(requestUserId, requestUserGeneration, requestScopeId)) {
            setFileReadProgress(progress);
          }
        }
      );
      if (!isCurrentDraftIdentity(requestUserId, requestUserGeneration, requestScopeId)) {
        revokeChatAttachmentPreviewUrls(result.files);
        return;
      }
      setAttachments((current) => [...current, ...result.files]);
      setFileError(result.errors.join(" "));
    } catch {
      if (isCurrentDraftIdentity(requestUserId, requestUserGeneration, requestScopeId)) {
        setFileError(
          "One or more files could not be read. Try again with an image, PDF, or text file."
        );
      }
    } finally {
      if (isCurrentDraftIdentity(requestUserId, requestUserGeneration, requestScopeId)) {
        setIsReadingFiles(false);
        setFileReadProgress(null);
      }
    }
  };

  const currentModelName =
    selectedModel === "custom-model" && customModelId
      ? customModelId
      : AVAILABLE_MODELS.find((m) => m.id === selectedModel)?.name || AVAILABLE_MODELS[0].name;

  const selectedModelMeta = useMemo(() => getModelMeta(selectedModel), [selectedModel]);

  const draftTokenCount = useMemo(() => {
    if (!visibleText && visibleAttachments.length === 0) return 0;
    const textTokens = visibleText ? Math.ceil(visibleText.length / 4) : 0;
    const attachmentTokens = visibleAttachments.reduce((total, att) => {
      if (
        att.base64Data &&
        (att.mimeType?.startsWith("image/") || att.type?.startsWith("image/"))
      ) {
        return total + 258;
      }
      return total + Math.ceil((att.size || 0) / 4);
    }, 0);
    return textTokens + attachmentTokens;
  }, [visibleText, visibleAttachments]);

  const selectedModelSupportsImages = modelSupportsInput(selectedModel, "image");
  const hasImageAttachments = visibleAttachments.some((a) => Boolean(a.base64Data));
  const isImageCapabilityBlocked = hasImageAttachments && !selectedModelSupportsImages;
  const selectedInMore = moreModels.find((m) => m.id === selectedModel);
  const connectedProviderIds = useMemo(
    () => [...new Set(connectedProviderModels.map((model) => getModelMeta(model.id).provider))],
    [connectedProviderModels]
  );

  const handleModelSelection = (modelId: AiModelId) => {
    onChangeModel(modelId);
    setIsModelDropdownOpen(false);
    setIsModelCatalogOpen(false);
    setActiveSubmenu(null);
    setModelHoverCard(null);
  };

  return (
    <>
      <div
        className="chat-composer-column select-none"
        data-testid={chapterContextLabel ? "chapter-composer" : undefined}
      >
        {queuedMessages.length > 0 && (
          <section
            aria-label="Queued follow-up messages"
            data-testid="chat-follow-up-queue"
            className="mb-2 space-y-1.5"
          >
            {queuedMessages.map((queuedMessage, index) => (
              <div
                key={queuedMessage.id}
                className="relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 rounded-[18px] border border-neutral-200/80 bg-white px-3 py-2.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-colors dark:border-neutral-200 dark:bg-white sm:flex sm:gap-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center text-neutral-500 dark:text-neutral-500">
                  <CornerDownRight size={17} aria-hidden="true" />
                </span>
                <span
                  className="min-w-0 flex-1 truncate text-sm text-neutral-800 dark:text-neutral-800"
                  title={queuedMessage.text}
                >
                  {queuedMessage.text}
                </span>
                <div className="col-span-2 ml-auto flex items-center gap-1 sm:ml-auto sm:gap-1.5">
                {onSendQueuedNow && (
                  <button
                    type="button"
                    onClick={() => onSendQueuedNow(queuedMessage.id)}
                    disabled={isDispatchPending}
                    aria-label={`Steer with queued message ${index + 1}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-wait disabled:opacity-50 dark:text-neutral-500 dark:hover:bg-neutral-100 dark:hover:text-neutral-800"
                  >
                    <CornerDownRight size={16} aria-hidden="true" />
                    {isDispatchPending ? "Starting…" : "Steer"}
                  </button>
                )}
                {onRemoveQueued && (
                  <button
                    type="button"
                    onClick={() => onRemoveQueued(queuedMessage.id)}
                    aria-label={`Remove queued message ${index + 1}`}
                    title="Remove queued message"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-500 dark:hover:bg-neutral-100 dark:hover:text-neutral-900"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                )}
                {onEditQueued && (
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center" data-queued-menu>
                    <button
                      type="button"
                      aria-label={`More actions for queued message ${index + 1}`}
                      aria-haspopup="menu"
                      aria-expanded={openQueuedMenuId === queuedMessage.id}
                      aria-controls={`queued-message-menu-${queuedMessage.id}`}
                      onClick={(event) => {
                        queuedMenuTriggerRef.current = event.currentTarget;
                        setOpenQueuedMenuId((current) => current === queuedMessage.id ? null : queuedMessage.id);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-500 dark:hover:bg-neutral-100 dark:hover:text-neutral-900"
                    >
                      <MoreHorizontal size={17} aria-hidden="true" />
                    </button>
                    {openQueuedMenuId === queuedMessage.id && (
                      <div id={`queued-message-menu-${queuedMessage.id}`} role="menu" className="absolute bottom-full right-0 z-50 mb-1 min-w-28 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-200 dark:bg-white">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenQueuedMenuId(null);
                            onEditQueued(queuedMessage.id);
                          }}
                          className="w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-700 dark:hover:bg-neutral-100"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                )}
                </div>
              </div>
            ))}
          </section>
        )}
        <div
          onDragEnter={(event) => {
            if (chapterContextLabel) return;
            if (!Array.from(event.dataTransfer.types).includes("Files")) return;
            event.preventDefault();
            setIsFileDragActive(true);
          }}
          onDragOver={(event) => {
            if (chapterContextLabel) return;
            if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
          }}
          onDragLeave={(event) => {
            if (
              event.relatedTarget instanceof Node &&
              event.currentTarget.contains(event.relatedTarget)
            )
              return;
            setIsFileDragActive(false);
          }}
          onDrop={(event) => {
            if (chapterContextLabel) return;
            if (!Array.from(event.dataTransfer.types).includes("Files")) return;
            event.preventDefault();
            setIsFileDragActive(false);
            void handleFilesSelected(event.dataTransfer.files);
          }}
          className={`relative flex flex-col gap-0.5 rounded-[22px] px-4 pt-2.5 pb-2 transition-colors duration-150 ${
            chapterContextLabel
              ? "border-0 bg-neutral-50/70 shadow-none"
              : "border border-neutral-200/80 bg-white shadow-[0_4px_16px_-2px_rgba(0,0,0,0.05),0_1px_2px_rgba(0,0,0,0.02)] hover:border-neutral-300"
          } ${stableFrame ? "shadow-[0_2px_12px_rgba(15,23,42,0.045)]" : ""}
          ${isFileDragActive ? "bg-blue-50 ring-2 ring-blue-500/40 border-blue-400" : ""}`}
        >
          {/* Hidden file input for plus/attachment */}
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            disabled={visibleIsReadingFiles}
            multiple
            accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.xml,.yaml,.yml,.log,image/*,application/pdf,text/plain,text/markdown,text/csv,application/json,application/xml"
            onChange={(e) => {
              void handleFilesSelected(e.target.files);
              e.target.value = "";
            }}
          />

          {(visibleAttachments.length > 0 || visibleIsReadingFiles) && (
            <div
              className="flex flex-wrap items-center gap-2.5 px-1 py-1 animate-in fade-in slide-in-from-bottom-1 duration-150"
              aria-label="Attached files"
            >
              {visibleAttachments.map((file) => {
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
                      key={file.id}
                      className="group/thumb relative h-24 w-32 overflow-hidden rounded-lg bg-neutral-100 transition-colors duration-150 hover:bg-neutral-200"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveLightboxImage({
                            src: previewUrl,
                            alt: file.name,
                            fileName: file.name,
                            fileSize: formatFileSize(file.size),
                          })
                        }
                        aria-label={`Preview ${file.name}`}
                        className="h-full w-full cursor-zoom-in border-0 bg-transparent p-0"
                        title={`Click to preview: ${file.name}`}
                      >
                        <img
                          src={previewUrl}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveAttachment(file.id);
                        }}
                        className="absolute top-1 right-1 h-5 w-5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 shadow-xs flex items-center justify-center transition-all hover:scale-110 active:scale-90 cursor-pointer z-10 border-0"
                        aria-label={`Remove ${file.name}`}
                        title={`Remove ${file.name}`}
                      >
                        <X size={11} strokeWidth={2.5} />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={file.id}
                    className="flex w-64 max-w-full items-center gap-3 border-0 border-l-2 border-neutral-300 bg-neutral-50 px-3 py-2 text-left transition-colors hover:bg-neutral-100"
                  >
                    <FileText size={15} className="shrink-0 text-neutral-500" aria-hidden="true" />
                    <span
                      className="min-w-0 flex-1 truncate text-[13px] font-medium text-neutral-800"
                      title={file.name}
                    >
                      {file.name}
                    </span>
                    <span className="shrink-0 text-[11px] font-normal text-neutral-500">
                      {formatFileSize(file.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(file.id)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-neutral-500 transition-colors hover:bg-neutral-200 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer border-0"
                      aria-label={`Remove ${file.name}`}
                      title={`Remove ${file.name}`}
                    >
                      <X size={13} strokeWidth={2} />
                    </button>
                  </div>
                );
              })}
              {visibleIsReadingFiles && (
                <div
                  className="flex items-center gap-2 border-0 border-l-2 border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-600"
                  role="status"
                >
                  <LoaderCircle size={14} className="animate-spin" />
                  {fileReadProgress?.phase === "extracting"
                    ? "Extracting PDF"
                    : "Preparing file"}{" "}
                  {fileReadProgress?.current ?? 1} of {fileReadProgress?.total ?? 1}
                  {fileReadProgress?.fileName ? " · " + fileReadProgress.fileName : "…"}
                </div>
              )}
            </div>
          )}
          {visibleFileError && (
            <p role="alert" className="px-1 text-xs leading-5 text-neutral-600 font-medium">
              {visibleFileError}
            </p>
          )}
          {hasImageAttachments && !selectedModelSupportsImages && (
            <p role="alert" className="px-1 text-xs leading-5 text-neutral-600 font-medium">
              ⚠️ {currentModelName} does not accept images. Choose a model marked “Images” before
              sending this attachment.
            </p>
          )}

          {isFileDragActive && (
            <div
              className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-1.5 rounded-[22px] border-2 border-dashed border-neutral-900 bg-neutral-100/95 text-neutral-900 shadow-sm backdrop-blur-xs animate-in fade-in zoom-in-95 duration-150"
              role="status"
            >
              <Paperclip size={22} className="text-neutral-900 animate-bounce" />
              <span className="text-sm font-semibold">Drop files to attach to message</span>
              <span className="text-xs text-neutral-600 font-normal">
                Supports images, PDFs, text, and code
              </span>
            </div>
          )}

          {/* Text input area */}
          <textarea
            data-chat-initial-focus
            data-testid="chat-composer"
            aria-label="Message"
            ref={textareaRef}
            value={visibleText}
            onChange={(e) => setTextForCurrentDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isDictating
                ? "Listening… speak now…"
                : isThinking
                  ? activePlaceholder
                  : placeholder
            }
            rows={1}
            className="chat-composer-input w-full resize-none select-text bg-transparent px-1 py-0.5 text-base md:text-[14.5px] font-normal leading-[1.5] tracking-normal text-neutral-900 text-left outline-none placeholder:font-normal placeholder:text-neutral-400 placeholder:text-base md:placeholder:text-[14px] focus:placeholder:text-neutral-300 min-h-11 sm:min-h-[28px] max-h-[min(200px,35dvh)] overflow-y-auto"
          />

          {/* Bottom action row: Plus on left, Model selector + Stop/Send on right */}
          <div className="chat-composer-actions flex min-h-7 items-center justify-between select-none pt-0">
            {/* Left: Add context / file plus icon with popover menu */}
            {chapterContextLabel ? (
              <div
                className="flex min-w-0 items-center gap-2 px-2 text-[12px] font-medium text-neutral-500"
                aria-label={`${chapterContextLabel} context`}
                title={chapterContextLabel}
              >
                <BookOpenText size={16} strokeWidth={1.75} className="shrink-0" />
                <span className="hidden truncate sm:inline">{chapterContextLabel}</span>
              </div>
            ) : (
              <div className="relative flex items-center">
                <button
                  ref={plusButtonRef}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPlusMenuOpen) {
                      setIsPlusMenuOpen(false);
                    } else {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const spaceBelow = window.innerHeight - rect.bottom;
                      const spaceAbove = rect.top;
                      const isUp = spaceBelow < 280 && spaceAbove > spaceBelow;
                      setPlusMenuDirection(isUp ? "up" : "down");
                      const availableHeight = Math.max(180, (isUp ? spaceAbove : spaceBelow) - 16);
                      setPlusMenuMaxHeight(Math.min(360, availableHeight));
                      setIsPlusMenuOpen(true);
                    }
                  }}
                  title="Add context, files, or extensions"
                  aria-label="Add context"
                  aria-expanded={isPlusMenuOpen}
                  disabled={visibleIsReadingFiles}
                  className={`h-11 w-11 sm:h-10 sm:w-10 rounded-full transition-all duration-150 cursor-pointer flex items-center justify-center disabled:cursor-wait disabled:opacity-40 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    isPlusMenuOpen
                      ? "bg-neutral-100 text-neutral-900"
                      : landingMode
                        ? "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                        : "text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100"
                  }`}
                >
                  <Plus size={16} strokeWidth={2} />
                </button>

                {/* Plus popover menu with boundary flipping and overflow prevention */}
                {isPlusMenuOpen && (
                  (() => {
                    const menu = (
                      <div
                    ref={plusMenuRef}
                    onClick={(e) => e.stopPropagation()}
                    style={{ maxHeight: `${plusMenuMaxHeight}px` }}
                    className={`chat-composer-context-menu absolute left-0 max-md:fixed max-md:left-2 max-md:right-2 max-md:top-auto max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))] max-md:mb-0 max-md:w-auto ${
                      plusMenuDirection === "down" ? "top-full mt-2" : "bottom-full mb-2"
                    } w-[228px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] overflow-y-auto rounded-2xl bg-white border-0 shadow-2xl ring-1 ring-black/5 p-1.5 z-50 text-[12px] animate-in fade-in zoom-in-95 duration-100 select-none text-neutral-700`}
                  >
                    <button
                      type="button"
                      aria-label="Close context menu"
                      onClick={() => setIsPlusMenuOpen(false)}
                      className="chat-context-menu-close hidden max-md:flex min-h-11 w-full items-center justify-between border-b border-neutral-100 px-2.5 text-sm font-medium text-neutral-600"
                    >
                      <span>Add to chat</span>
                      <span aria-hidden="true">×</span>
                    </button>
                    {/* Add files or photos */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-neutral-50 transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Paperclip
                          size={15}
                          strokeWidth={1.75}
                          className="text-neutral-600 group-hover:text-neutral-900 shrink-0"
                        />
                        <span className="text-[12px] text-neutral-800 font-normal">
                          Add files or images
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-neutral-400 shrink-0 tracking-tight">
                        ⌘ U
                      </span>
                    </button>

                    <div className="my-1 border-t border-neutral-100" />

                    {/* Projects */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        onOpenProjects?.();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-neutral-50 transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProjectsIcon size={15} />
                        <span className="text-[12px] text-neutral-800 font-normal">Projects</span>
                      </div>
                      <ChevronRight size={13} className="text-neutral-400 shrink-0" />
                    </button>

                    {/* Connectors */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        onOpenProviders?.();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-neutral-50 transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Boxes
                          size={15}
                          strokeWidth={1.75}
                          className="text-neutral-600 group-hover:text-neutral-900 shrink-0"
                        />
                        <span className="text-[12px] text-neutral-800 font-normal">Connectors</span>
                      </div>
                      <ChevronRight size={13} className="text-neutral-400 shrink-0" />
                    </button>

                    {/* Plugins */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        onOpenPlugins?.();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-neutral-50 transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Plug
                          size={15}
                          strokeWidth={1.75}
                          className="text-neutral-600 group-hover:text-neutral-900 shrink-0"
                        />
                        <span className="text-[12px] text-neutral-800 font-normal">Plugins</span>
                      </div>
                      <ChevronRight size={13} className="text-neutral-400 shrink-0" />
                    </button>

                    {/* Skills */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlusMenuOpen(false);
                        if (onOpenSkillsModal) {
                          onOpenSkillsModal();
                        } else {
                          onOpenSkills?.();
                        }
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-neutral-50 transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Puzzle
                          size={15}
                          strokeWidth={1.75}
                          className="text-neutral-600 group-hover:text-neutral-900 shrink-0"
                        />
                        <span className="text-[12px] text-neutral-800 font-normal">Skills</span>
                      </div>
                      <ChevronRight size={13} className="text-neutral-400 shrink-0" />
                    </button>
                      </div>
                    );
                    return window.innerWidth < 768 ? createPortal(menu, document.body) : menu;
                  })()
                )}
              </div>
            )}

            {/* Right: Token counter pill + Model dropdown + Send/Stop button */}
            <div className="flex items-center gap-1 sm:gap-2">
              {/* Token counter pill (Codex chat experience parity) */}
              {draftTokenCount > 0 ? (
                <div
                  data-testid="token-counter-pill"
                  aria-label={`Estimated draft tokens: ${draftTokenCount.toLocaleString()}`}
                  title={`~${draftTokenCount.toLocaleString()} estimated tokens in current message`}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200/60 bg-neutral-50/90 px-2 py-0.5 text-[11px] font-mono tabular-nums text-neutral-600 shadow-2xs select-none transition-all duration-150"
                >
                  <span className="font-semibold text-neutral-800">
                    ~{formatCompactTokens(draftTokenCount)}
                  </span>
                  <span className="hidden xxs:inline text-[10px] text-neutral-400">tokens</span>
                </div>
              ) : null}

              {/* Model selector dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isModelDropdownOpen) {
                      setIsModelDropdownOpen(false);
                      setActiveSubmenu(null);
                    } else {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const spaceBelow = window.innerHeight - rect.bottom;
                      const spaceAbove = rect.top;
                      const spaceLeft = rect.right;
                      const estimatedHeight = supportsEffort ? 430 : 370;
                      const isUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
                      setModelMenuDirection(isUp ? "up" : "down");
                      const availableHeight =
                        window.innerWidth < 768
                          ? Math.max(200, window.innerHeight - 112)
                          : Math.max(200, (isUp ? spaceAbove : spaceBelow) - 16);
                      setDropdownMaxHeight(Math.min(480, availableHeight));
                      setHasFlyoutRoom(spaceLeft >= 630 && window.innerWidth >= 768);
                      setIsModelDropdownOpen(true);
                      setActiveSubmenu(null);
                    }
                  }}
                  aria-expanded={isModelDropdownOpen}
                  aria-label={`Select model. Current model: ${currentModelName}`}
                  title={currentModelName}
                  className={`min-h-11 flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[12px] font-medium text-neutral-700 transition-all duration-150 cursor-pointer hover:text-neutral-950 hover:bg-neutral-100/80 hover:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 sm:gap-2 ${
                    chapterContextLabel
                      ? "max-w-[min(56vw,360px)]"
                    : "max-w-[min(44vw,360px)] max-lg:max-w-[min(28vw,180px)] max-[340px]:max-w-[64px]"
                  } ${
                    isModelDropdownOpen
                      ? "bg-neutral-100 text-neutral-950 shadow-none"
                      : "bg-transparent shadow-none"
                  }`}
                >
                  <span className="hidden truncate text-[12px] lg:inline">{currentModelName}</span>
                  <span className="chat-model-label hidden text-[12px] min-[361px]:inline lg:hidden">Model</span>
                  <span className="chat-model-label-short text-[12px] min-[361px]:hidden lg:hidden">AI</span>
                  {supportsEffort && (
                    <span className="text-[11px] text-neutral-400 font-normal">
                      {selectedEffort}
                    </span>
                  )}
                  <ChevronDown
                    size={11}
                    strokeWidth={2}
                    className={`text-neutral-400 transition-transform duration-150 ${
                      isModelDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isModelDropdownOpen && (
                  (() => {
                    const menu = (
                      <div
                    ref={modelMenuRef}
                    onClick={(event) => event.stopPropagation()}
                    className={`absolute right-0 ${
                      modelMenuDirection === "down" ? "top-full mt-2" : "bottom-full mb-2"
                    } chat-model-selector-dropdown z-50 flex items-start gap-2 animate-in fade-in zoom-in-95 duration-100 select-none max-md:fixed max-md:left-2 max-md:right-2 max-md:top-auto max-md:bottom-[calc(5rem+env(safe-area-inset-bottom))] max-md:mb-0 max-md:w-auto`}
                  >
                    {/* Effort Submenu Flyout (opens to the left side when space allows) */}
                    {hasFlyoutRoom && activeSubmenu === "effort" && (
                      <div
                        onMouseEnter={() => setActiveSubmenu("effort")}
                        className="w-72 rounded-2xl bg-white border-0 shadow-2xl ring-1 ring-black/5 p-2 text-[12px] text-neutral-700 animate-in fade-in slide-in-from-right-1 duration-100 shrink-0"
                      >
                        <div className="px-2.5 pt-1.5 pb-2 text-[11px] text-neutral-400 leading-relaxed font-normal border-b border-neutral-100 mb-1 select-none">
                          Higher effort means more thorough responses, but takes longer and uses
                          your limits faster.
                        </div>
                        <div className="space-y-0.5">
                          {effortOptions.map((opt) => {
                            const isEffortActive = opt.level === selectedEffort;
                            return (
                              <button
                                key={opt.level}
                                type="button"
                                aria-pressed={isEffortActive}
                                onClick={() => {
                                  setSelectedEffort(opt.level);
                                  setActiveSubmenu(null);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                                  isEffortActive
                                    ? "bg-neutral-100 text-neutral-950 font-semibold"
                                    : "text-neutral-700 hover:bg-neutral-50"
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-[12px]">{opt.level}</span>
                                  {opt.badge && (
                                    <span
                                      className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                                        opt.isWarning
                                          ? "bg-neutral-200 text-neutral-800"
                                          : "bg-neutral-100 text-neutral-600"
                                      }`}
                                    >
                                      {opt.isWarning ? `⚠️ ${opt.badge}` : opt.badge}
                                    </span>
                                  )}
                                </div>
                                {isEffortActive && (
                                  <Check size={14} className="text-neutral-950 stroke-[2.5]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Main Model Card */}
                    <div
                      style={{ maxHeight: `${dropdownMaxHeight}px` }}
                      className="w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl bg-white border-0 shadow-2xl ring-1 ring-black/5 p-2.5 text-[13px] text-neutral-800 shrink-0 select-none"
                    >
                      {/* Compact/Mobile Inline Effort Screen to prevent off-screen clipping */}
                      {!hasFlyoutRoom && activeSubmenu === "effort" ? (
                        <div className="animate-in fade-in duration-100">
                          <div className="flex items-center gap-2 px-2 pb-2 mb-1.5 border-b border-neutral-100">
                            <button
                              type="button"
                              onClick={() => setActiveSubmenu(null)}
                              className="flex items-center gap-1 text-[12px] text-neutral-600 hover:text-neutral-950 font-medium px-2 py-1 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer border-0"
                            >
                              <ChevronRight size={14} className="rotate-180" />
                              <span>Back</span>
                            </button>
                            <span className="text-[13px] font-semibold text-neutral-900">
                              Reasoning Effort
                            </span>
                          </div>
                          <div className="px-2.5 pt-1 pb-2 text-[11px] text-neutral-400 leading-relaxed font-normal border-b border-neutral-100 mb-1 select-none">
                            Higher effort means more thorough responses, but takes longer and uses
                            your limits faster.
                          </div>
                          <div className="space-y-0.5">
                            {effortOptions.map((opt) => {
                              const isEffortActive = opt.level === selectedEffort;
                              return (
                                <button
                                  key={opt.level}
                                  type="button"
                                  aria-pressed={isEffortActive}
                                  onClick={() => {
                                    setSelectedEffort(opt.level);
                                    setActiveSubmenu(null);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                                    isEffortActive
                                      ? "bg-neutral-100 text-neutral-950 font-semibold"
                                      : "text-neutral-700 hover:bg-neutral-50"
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-[12px]">{opt.level}</span>
                                    {opt.badge && (
                                      <span
                                        className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                                          opt.isWarning
                                            ? "bg-neutral-200 text-neutral-800"
                                            : "bg-neutral-100 text-neutral-600"
                                        }`}
                                      >
                                        {opt.isWarning ? `⚠️ ${opt.badge}` : opt.badge}
                                      </span>
                                    )}
                                  </div>
                                  {isEffortActive && (
                                    <Check size={14} className="text-neutral-950 stroke-[2.5]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <>
                          {selectedInMore && (
                            <>
                              <div className="px-2.5 pt-2 pb-1.5">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                                  Active Model
                                </span>
                              </div>
                              <div className="mb-2">
                                <div className="w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between bg-neutral-100 text-neutral-950 font-semibold border-0">
                                  <span className="min-w-0">
                                    <span className="block truncate text-[13px] font-semibold text-neutral-950">
                                      {selectedInMore.name}
                                    </span>
                                    <span className="mt-0.5 block truncate text-[11px] font-normal text-neutral-500">
                                      {describeModelCapabilities(getModelMeta(selectedInMore.id))}
                                    </span>
                                  </span>
                                  <Check
                                    size={14}
                                    className="text-neutral-900 shrink-0 stroke-[2.25]"
                                  />
                                </div>
                              </div>
                              <div className="my-1.5 border-t border-neutral-100" />
                            </>
                          )}
                          <div className="px-2.5 pt-2 pb-2.5">
                            <span className="text-[13px] font-bold tracking-wide text-neutral-950">
                              Free
                            </span>
                          </div>
                          <div className="space-y-1">
                            {freeModels.map((model) => {
                              const isSelected = model.id === selectedModel;
                              return (
                                <button
                                  key={model.id}
                                  type="button"
                                  onClick={() => handleModelSelection(model.id)}
                                  aria-describedby={
                                    modelHoverCard?.model.id === model.id
                                      ? "model-hover-details"
                                      : undefined
                                  }
                                  onMouseEnter={(event) =>
                                    showModelHoverCard(model, event.currentTarget)
                                  }
                                  onMouseLeave={scheduleModelHoverCardClose}
                                  onFocus={(event) =>
                                    showModelHoverCard(model, event.currentTarget)
                                  }
                                  onBlur={scheduleModelHoverCardClose}
                                  className={`w-full text-left px-3.5 py-3 rounded-xl flex items-center justify-between transition-colors cursor-pointer border-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                                    isSelected
                                      ? "bg-neutral-100 text-neutral-950 font-semibold"
                                      : "text-neutral-800 hover:bg-neutral-50"
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2 pr-2">
                                    <span className="min-w-0">
                                      <span className="block truncate text-[13px] font-semibold leading-snug text-neutral-950">
                                        {model.name}
                                      </span>
                                      <span className="mt-0.5 block truncate text-[11px] font-normal text-neutral-500">
                                        {describeModelCapabilities(getModelMeta(model.id))}
                                      </span>
                                    </span>
                                  </div>
                                  {isSelected && (
                                    <Check
                                      size={14}
                                      className="text-neutral-900 shrink-0 stroke-[2.25] mt-0.5"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {connectedProviderModels.length > 0 && (
                            <>
                              <div className="my-2 border-t border-neutral-100" />
                              {connectedProviderIds.map((providerId) => (
                                <section
                                  key={providerId}
                                  aria-label={`${PROVIDER_CATALOG[providerId].name} models`}
                                >
                                  <div className="px-2.5 pt-1.5 pb-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                                        {PROVIDER_CATALOG[providerId].name}
                                      </span>
                                      {providerId === "google" && hasGoogleKey && (
                                        <span className="text-[10px] font-medium text-neutral-500">
                                          {isCheckingGoogleModels
                                            ? "Checking model listing…"
                                            : googleModelAvailability
                                              ? "Catalog checked"
                                              : "Check model listing in Providers"}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {providerId === "google" && hasGoogleKey && (
                                    <p className="px-2.5 pb-1.5 text-[11px] leading-4 text-neutral-500">
                                      {googleModelAvailability
                                        ? "Google lists different models for each key. This check confirms catalog listing, not quota or a successful response."
                                        : "Google model listings vary by key. Check Providers to see which models Google lists for this key."}
                                    </p>
                                  )}
                                  <div className="space-y-1">
                                    {connectedProviderModels
                                      .filter(
                                        (model) => getModelMeta(model.id).provider === providerId
                                      )
                                      .map((model) => {
                                        const isSelected = model.id === selectedModel;
                                        const googleModelNotListed =
                                          providerId === "google" &&
                                          googleModelAvailability?.[model.id] === false;
                                        return (
                                          <button
                                            key={model.id}
                                            type="button"
                                            onClick={() => handleModelSelection(model.id)}
                                            disabled={googleModelNotListed}
                                            aria-label={
                                              googleModelNotListed
                                                ? `${model.name}, not listed for this Google key`
                                                : model.name
                                            }
                                            className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                                              isSelected
                                                ? "bg-neutral-100 text-neutral-950 font-semibold"
                                                : "text-neutral-800 hover:bg-neutral-50"
                                            } ${
                                              googleModelNotListed
                                                ? "cursor-not-allowed opacity-55 hover:bg-transparent"
                                                : ""
                                            }`}
                                          >
                                            <span className="min-w-0">
                                              <span className="block truncate text-[13px] font-semibold leading-snug text-neutral-950">
                                                {model.name}
                                              </span>
                                              <span className="mt-0.5 block truncate text-[10px] font-normal text-neutral-500">
                                                {googleModelNotListed
                                                  ? "Not listed for this Google key"
                                                  : describeModelCapabilities(
                                                      getModelMeta(model.id)
                                                    )}
                                              </span>
                                            </span>
                                            {googleModelAvailability?.[model.id] === true &&
                                              providerId === "google" && (
                                                <span className="mr-2 shrink-0 text-[10px] font-medium text-emerald-700">
                                                  Listed
                                                </span>
                                              )}
                                            {isSelected && !googleModelNotListed && (
                                              <Check
                                                size={14}
                                                className="shrink-0 text-neutral-900"
                                              />
                                            )}
                                          </button>
                                        );
                                      })}
                                  </div>
                                </section>
                              ))}
                            </>
                          )}

                          <div className="my-2 border-t border-neutral-100" />

                          {/* Effort Option */}
                          {supportsEffort && (
                            <div
                              onMouseEnter={() => {
                                if (hasFlyoutRoom) setActiveSubmenu("effort");
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSubmenu((cur) => (cur === "effort" ? null : "effort"))
                                }
                                className={`w-full text-left px-3.5 py-3 rounded-xl flex items-center justify-between transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                                  activeSubmenu === "effort"
                                    ? "bg-neutral-100 text-neutral-900"
                                    : "text-neutral-700 hover:bg-neutral-50"
                                }`}
                              >
                                <span className="text-[12px] font-medium text-neutral-800">
                                  Effort
                                </span>
                                <div className="flex items-center gap-1.5 text-neutral-400">
                                  <span className="text-[11px] text-neutral-500 font-normal">
                                    {selectedEffort}
                                  </span>
                                  <ChevronRight size={13} />
                                </div>
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              modelCatalogTriggerRef.current =
                                dropdownRef.current?.querySelector("button") ?? null;
                              setIsModelDropdownOpen(false);
                              setActiveSubmenu(null);
                              setIsModelCatalogOpen(true);
                            }}
                            className="w-full text-left px-3.5 py-3 rounded-xl flex items-center justify-between text-neutral-800 transition-colors cursor-pointer border-0 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                          >
                            <span className="text-[13px] font-semibold text-neutral-950">
                              More models
                            </span>
                            <ChevronRight size={16} className="text-neutral-500" />
                          </button>
                        </>
                      )}
                    </div>
                      </div>
                    );
                    return window.innerWidth < 768 ? createPortal(menu, document.body) : menu;
                  })()
                )}
              </div>

              {/* Mic / Dictation button */}
              <button
                type="button"
                title={isDictating ? "Stop dictation" : "Dictate (Speech to text)"}
                aria-label={isDictating ? "Stop dictation" : "Dictate (Speech to text)"}
                aria-pressed={isDictating}
                onClick={toggleDictation}
                className={`relative h-11 w-11 sm:h-8 sm:w-8 flex items-center justify-center rounded-full transition-all duration-150 cursor-pointer active:scale-95 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                  isDictating
                    ? "text-red-600 bg-red-50 ring-2 ring-red-500/30"
                    : landingMode
                      ? "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                      : "text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100"
                }`}
              >
                {isDictating && (
                  <span className="absolute inset-0 rounded-full bg-red-400 opacity-25 animate-ping pointer-events-none" />
                )}
                <Mic
                  size={15}
                  strokeWidth={isDictating ? 2.2 : 1.75}
                  className={isDictating ? "animate-pulse" : ""}
                />
              </button>

              {/* Send action stays available for follow-ups while generation can be stopped separately. */}
              {isThinking ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  {onQueueMessage && (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={
                        isQueueFull ||
                        isSendDisabled ||
                        visibleIsReadingFiles ||
                        isImageCapabilityBlocked ||
                        (!visibleText.trim() && visibleAttachments.length === 0)
                      }
                      aria-busy={visibleIsReadingFiles}
                      title={
                        isQueueFull
                          ? "Follow-up queue is full"
                          : visibleIsReadingFiles
                            ? "Reading files…"
                            : "Queue follow-up"
                      }
                      aria-label={visibleIsReadingFiles ? "Reading files…" : "Queue follow-up"}
                      className={`group h-11 w-11 sm:h-10 sm:w-10 rounded-full flex items-center justify-center transition-all duration-150 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                        !isQueueFull &&
                        !isSendDisabled &&
                        !visibleIsReadingFiles &&
                        !isImageCapabilityBlocked &&
                        (Boolean(visibleText.trim()) || visibleAttachments.length > 0)
                          ? "border border-neutral-200 bg-neutral-100 text-neutral-800 shadow-2xs hover:bg-neutral-200 active:scale-95 cursor-pointer"
                          : "bg-neutral-100 text-neutral-400 border border-neutral-200/60 cursor-not-allowed shadow-none"
                      }`}
                    >
                      {visibleIsReadingFiles ? (
                        <LoaderCircle size={15} className="animate-spin text-neutral-500" />
                      ) : (
                        <ArrowUp size={14} strokeWidth={2.5} />
                      )}
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => onStopThinking?.()}
                  title="Stop generation"
                  aria-label="Stop generation"
                  className="inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-neutral-800 shadow-xs transition-all hover:bg-neutral-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer"
                >
                  <Square size={12} fill="currentColor" strokeWidth={0} />
                </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={
                    isSendDisabled ||
                    visibleIsReadingFiles ||
                    isImageCapabilityBlocked ||
                    (!visibleText.trim() && visibleAttachments.length === 0)
                  }
                  aria-busy={visibleIsReadingFiles}
                  title={
                    visibleIsReadingFiles
                      ? "Reading files…"
                      : isImageCapabilityBlocked
                        ? "Choose a model that accepts images to send this attachment"
                        : !visibleText.trim() && visibleAttachments.length === 0
                          ? "Type a message to send"
                          : "Send message"
                  }
                  aria-label={visibleIsReadingFiles ? "Reading files…" : "Send message"}
                  className={`group h-11 w-11 sm:h-10 sm:w-10 rounded-full flex items-center justify-center transition-all duration-150 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    (Boolean(visibleText.trim()) || visibleAttachments.length > 0) &&
                    !isImageCapabilityBlocked
                      ? chapterContextLabel
                        ? "border border-neutral-200 bg-neutral-100 text-neutral-800 shadow-2xs active:scale-95 cursor-pointer"
                        : "border border-neutral-200 bg-neutral-100 text-neutral-800 shadow-2xs hover:bg-neutral-200 hover:scale-105 active:scale-95 cursor-pointer"
                      : "bg-neutral-100 text-neutral-400 border border-neutral-200/60 cursor-not-allowed scale-100 shadow-none"
                  }`}
                >
                  {visibleIsReadingFiles ? (
                    <LoaderCircle size={15} className="animate-spin text-neutral-500" />
                  ) : (
                    <ArrowUp
                      size={14}
                      strokeWidth={2.5}
                      className={`transition-transform duration-150 ${
                        !chapterContextLabel &&
                        (Boolean(visibleText.trim()) || visibleAttachments.length > 0)
                          ? "group-hover:-translate-y-0.5"
                          : ""
                      }`}
                    />
                  )}
                </button>
              )}
            </div>
          </div>
          {dictationError && (
            <p role="status" className="text-xs text-neutral-600 font-medium px-1">
              {dictationError}
            </p>
          )}
        </div>
      </div>
      {starterPrompts.length > 0 && (
        <div className="chat-composer-column flex flex-wrap items-center justify-center gap-1.5 pt-4 sm:gap-2">
          {starterPrompts.map(({ label, prompt }, index) => (
            <button
              key={label}
              type="button"
              style={landingMode ? { animationDelay: `${190 + index * 60}ms` } : undefined}
              onClick={() => {
                setTextForCurrentDraft(prompt);
                textareaRef.current?.focus();
              }}
              className={`group inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-medium shadow-2xs transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                landingMode
                  ? "animate-landing-pill border-neutral-200/90 bg-white text-neutral-800 hover:bg-neutral-50 hover:border-neutral-300 hover:text-neutral-950"
                  : "border-neutral-200/80 bg-neutral-100 text-neutral-700 hover:bg-neutral-200 hover:border-neutral-300 hover:text-neutral-950"
              }`}
            >
              <span>{label}</span>
              <ArrowUpRight
                size={13}
                className="text-neutral-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-neutral-700"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      )}
      {modelHoverCard &&
        createPortal(
          <ModelDetailsCard
            model={modelHoverCard.model}
            style={{ left: modelHoverCard.left, top: modelHoverCard.top }}
            onMouseEnter={keepModelHoverCardOpen}
            onMouseLeave={scheduleModelHoverCardClose}
          />,
          document.body
        )}
      {isModelCatalogOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs animate-in fade-in duration-150"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsModelCatalogOpen(false);
            }}
          >
            <section
              ref={modelCatalogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="model-catalog-title"
              tabIndex={-1}
              className="flex max-h-[min(78vh,720px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-0 bg-white shadow-2xl ring-1 ring-black/5 animate-in zoom-in-95 duration-150"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <header className="flex items-center justify-between gap-4 border-b border-neutral-100 px-6 py-4 sm:px-7">
                <h2
                  id="model-catalog-title"
                  className="font-serif text-lg font-normal tracking-tight text-neutral-950"
                >
                  Models
                </h2>
                <button
                  ref={modelCatalogCloseRef}
                  type="button"
                  aria-label="Close model catalog"
                  onClick={() => setIsModelCatalogOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-950 border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 cool-scrollbar sm:px-7">
                <div className="divide-y divide-neutral-100">
                  {moreModels.map((model) => {
                    const isSelected = model.id === selectedModel;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => handleModelSelection(model.id)}
                        className={`flex w-full items-center justify-between gap-4 rounded-xl px-3.5 py-3.5 text-left transition-colors border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                          isSelected
                            ? "bg-neutral-100 text-neutral-950 font-semibold"
                            : "text-neutral-800 hover:bg-neutral-50"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-neutral-950">
                            {model.name}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-neutral-500">
                            {describeModelCapabilities(getModelMeta(model.id))}
                          </span>
                        </span>
                        {isSelected && <Check size={17} className="shrink-0 text-neutral-950" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>,
          document.body
        )}
      {visibleLightboxImage && (
        <ImageLightboxModal
          src={visibleLightboxImage.src}
          alt={visibleLightboxImage.alt}
          fileName={visibleLightboxImage.fileName}
          fileSize={visibleLightboxImage.fileSize}
          onClose={() => setActiveLightboxImage(null)}
        />
      )}
    </>
  );
};

function ModelDetailsCard({
  model,
  style,
  onMouseEnter,
  onMouseLeave,
}: {
  model: AiModelOption;
  style: React.CSSProperties;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const metadata = getModelMeta(model.id);
  const provider = metadata.isFree
    ? "OpenRouter"
    : metadata.provider === "custom"
      ? "OpenRouter"
      : (PROVIDER_CATALOG[metadata.provider]?.name ?? metadata.provider);
  const inputs = metadata.inputModalities?.map(modalityLabel).join(", ");

  return (
    <div
      id="model-hover-details"
      role="tooltip"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="model-details-card"
      style={style}
    >
      <dl className="model-details-grid">
        <dt>Model</dt>
        <dd className="model-details-model" title={model.name}>
          {model.name}
        </dd>
        <dt>Provider</dt>
        <dd>{provider}</dd>
        {inputs && (
          <>
            <dt>Inputs</dt>
            <dd>{inputs}</dd>
          </>
        )}
        {metadata.supportsReasoning !== undefined && (
          <>
            <dt>Provider reasoning</dt>
            <dd>{metadata.supportsReasoning ? "Supported" : "Not supported"}</dd>
          </>
        )}
        {metadata.supportsTools !== undefined && (
          <>
            <dt>Provider tools</dt>
            <dd>{metadata.supportsTools ? "Supported" : "Not supported"}</dd>
          </>
        )}
        {metadata.contextWindowTokens && (
          <>
            <dt>Context</dt>
            <dd className="tabular-nums font-mono">
              {metadata.contextWindowTokens.toLocaleString()}
            </dd>
          </>
        )}
        {metadata.maxOutputTokens && (
          <>
            <dt>Max output</dt>
            <dd className="tabular-nums font-mono">
              {metadata.maxOutputTokens.toLocaleString()} tokens
            </dd>
          </>
        )}
      </dl>
      {metadata.supportsTools && (
        <p className="mt-2 border-t border-neutral-100 pt-2 text-[10px] leading-4 text-neutral-500">
          Provider tool support is documented; chat does not send native provider tools yet.
        </p>
      )}
    </div>
  );
}

function describeModelCapabilities(metadata: ReturnType<typeof getModelMeta>): string {
  return [
    metadata.inputModalities?.includes("image") ? "Images" : "Text only",
    metadata.contextWindowTokens
      ? `${formatTokenLimit(metadata.contextWindowTokens)} context`
      : undefined,
    metadata.supportsReasoning ? "Reasoning" : undefined,
    metadata.supportsTools ? "Provider tools" : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

function modalityLabel(modality: string): string {
  return modality[0]?.toUpperCase() + modality.slice(1);
}

function formatTokenLimit(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.?0+$/, "")}M`;
  }
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return tokens.toLocaleString();
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.?0+$/, "")}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1).replace(/\.?0+$/, "")}k`;
  }
  return tokens.toLocaleString();
}

function formatFileSize(bytes: number) {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
