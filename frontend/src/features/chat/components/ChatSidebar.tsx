import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  PanelLeft,
  SquarePen,
  Clock,
  Shapes,
  Briefcase,
  BarChart3,
  BookOpen,
  GitFork,
  Loader2,
  Trash2,
  MoreHorizontal,
  Pin,
  Pencil,
  Archive,
  MessageSquareQuote,
  LogOut,
  Search,
  CircleStop,
} from "lucide-react";
import type { ChatConversation } from "./chatTypes";
import { useChatAuth } from "../../../app/auth/useChatAuth";

const ProjectsIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 14,
  className = "text-neutral-500 shrink-0",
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

interface ChatSidebarProps {
  conversations: ChatConversation[];
  activeConversationId: string;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onBack: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onDeleteConversation?: (id: string, e: React.MouseEvent) => void;
  onPinConversation?: (id: string) => void;
  onRenameConversation?: (id: string, newTitle: string) => void;
  onArchiveConversation?: (id: string) => void;
  activeRuns?: ActiveRunSidebarItem[];
  activeRunKey?: string | null;
  onSelectRun?: (runKey: string) => void;
  onStopRun?: (runKey: string) => void;
  onOpenScheduledTasks?: () => void;
  activeView?:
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
  onSelectView?: (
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
}

export interface ActiveRunSidebarItem {
  runKey: string;
  title: string;
  status: "streaming" | "completed";
  phase?: string;
  subagentCount?: number;
  isUnread?: boolean;
}

export const ActiveRunsTray: React.FC<{
  runs: ActiveRunSidebarItem[];
  activeRunKey?: string | null;
  onSelectRun?: (runKey: string) => void;
  onStopRun?: (runKey: string) => void;
}> = ({ runs, activeRunKey, onSelectRun, onStopRun }) => {
  if (runs.length === 0) return null;

  return (
    <section aria-label="Active runs" className="mb-2">
      <h2 className="px-2 pt-1 pb-1 text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
        Active runs
      </h2>
      <div className="flex flex-col gap-0.5" aria-live="polite">
        {runs.map((run) => {
          const isStreaming = run.status === "streaming";
          const statusLabel = isStreaming
            ? run.phase ||
              (run.subagentCount
                ? `${run.subagentCount} subagent${run.subagentCount === 1 ? "" : "s"}`
                : "Running")
            : "Done";

          return (
            <div
              key={run.runKey}
              className={`group relative flex min-w-0 items-center justify-between rounded-lg px-2 py-1.5 text-[14px] leading-5 transition-colors duration-150 ${
                run.runKey === activeRunKey
                  ? "bg-neutral-100 dark:bg-neutral-100"
                  : "hover:bg-neutral-50/90 dark:hover:bg-neutral-50"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectRun?.(run.runKey)}
                aria-current={run.runKey === activeRunKey ? "true" : undefined}
                title={run.title}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-sm border-0 bg-transparent p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-neutral-950"
              >
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-neutral-800 dark:text-neutral-800">
                    {run.title}
                </span>
                <span className="max-w-[40%] shrink-0 truncate text-[11px] leading-4 text-neutral-500 dark:text-neutral-500">
                    {statusLabel}
                </span>
                {run.isUnread && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-900 dark:bg-neutral-100" aria-label="Unread completion" />
                )}
              </button>
              {isStreaming && onStopRun && (
                <button
                  type="button"
                  onClick={() => onStopRun(run.runKey)}
                  aria-label={`Stop ${run.title}`}
                  title="Stop run"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-neutral-400 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                >
                  <CircleStop size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const ChatSidebar: React.FC<ChatSidebarProps> = React.memo(
  function ChatSidebar({
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewChat,
    onBack: _onBack,
    isOpen,
    onToggleOpen,
    onDeleteConversation,
    onPinConversation,
    onRenameConversation,
    onArchiveConversation,
    activeRuns = [],
    activeRunKey,
    onSelectRun,
    onStopRun,
    onOpenScheduledTasks,
    activeView = "chat",
    onSelectView,
  }) {
    const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
    const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState<string>("");
    const cancelRenameOnBlurRef = useRef(false);
    const [accountMenuOpen, setAccountMenuOpen] = useState(false);
    const accountMenuCloseTimer = useRef<number | null>(null);
    const accountTriggerRefs = useRef<(HTMLButtonElement | null)[]>([null, null]);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const searchableConversationText = useMemo(
      () =>
        new Map(
          conversations.map((conversation) => [
            conversation.id,
            `${conversation.title} ${conversation.messages.map((message) => message.content).join(" ")}`.toLowerCase(),
          ])
        ),
      [conversations]
    );
    const visibleConversations = conversations
      .filter((conversation) => {
        if (conversation.isArchived) return false;
        const query = searchQuery.trim().toLowerCase();
        return (
          !query || (searchableConversationText.get(conversation.id)?.includes(query) ?? false)
        );
      })
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
    const menuRef = useRef<HTMLDivElement>(null);
    const sidebarRef = useRef<HTMLElement>(null);
    const { user, signOut } = useChatAuth();
    const accountLabel = user?.displayName || user?.email?.split("@")[0] || "Guest";
    const accountInitial = accountLabel.slice(0, 1).toUpperCase();
    const archivedCount = conversations.filter((conversation) => conversation.isArchived).length;

    // Close options menu on outside click, window resize/scroll, or Escape key
    useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setMenuOpenId(null);
          setMenuPosition(null);
        }
      };
      const handleScrollOrResize = () => {
        setMenuOpenId(null);
        setMenuPosition(null);
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setMenuOpenId(null);
          setMenuPosition(null);
        }
      };
      if (menuOpenId) {
        document.addEventListener("mousedown", handleClickOutside);
        window.addEventListener("resize", handleScrollOrResize);
        window.addEventListener("scroll", handleScrollOrResize, true);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
          document.removeEventListener("mousedown", handleClickOutside);
          window.removeEventListener("resize", handleScrollOrResize);
          window.removeEventListener("scroll", handleScrollOrResize, true);
          document.removeEventListener("keydown", handleKeyDown);
        };
      }
    }, [menuOpenId]);

    useEffect(() => {
      if (!accountMenuOpen) return;
      const handleClickOutside = (event: MouseEvent) => {
        if (
          !(event.target instanceof Element) ||
          !event.target.closest("[data-account-menu-root]")
        ) {
          setAccountMenuOpen(false);
        }
      };
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setAccountMenuOpen(false);
          const visibleTrigger = accountTriggerRefs.current.find(
            (trigger) => trigger && trigger.getClientRects().length > 0
          );
          visibleTrigger?.focus();
        }
      };
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }, [accountMenuOpen]);

    useEffect(
      () => () => {
        if (accountMenuCloseTimer.current !== null) {
          window.clearTimeout(accountMenuCloseTimer.current);
        }
      },
      []
    );

    const menuConv = conversations.find((c) => c.id === menuOpenId);
    const closeAccountMenuSoon = () => {
      if (accountMenuCloseTimer.current !== null) {
        window.clearTimeout(accountMenuCloseTimer.current);
      }
      accountMenuCloseTimer.current = window.setTimeout(() => {
        const activeElement = document.activeElement;
        if (
          !(activeElement instanceof Element) ||
          !activeElement.closest("[data-account-menu-root]")
        ) {
          setAccountMenuOpen(false);
        }
        accountMenuCloseTimer.current = null;
      }, 160);
    };
    const keepAccountMenuOpen = () => {
      if (accountMenuCloseTimer.current !== null) {
        window.clearTimeout(accountMenuCloseTimer.current);
        accountMenuCloseTimer.current = null;
      }
    };
    const renderAccountMenu = (placement: "rail" | "mobile") => (
      <div
        data-account-menu-root
        data-testid={placement === "rail" ? "primary-navigation-rail-account" : "mobile-account-menu"}
        onMouseEnter={keepAccountMenuOpen}
        onMouseLeave={closeAccountMenuSoon}
        className={placement === "rail" ? "relative mt-auto" : "relative md:hidden"}
      >
        <button
          ref={(element) => {
            accountTriggerRefs.current[placement === "rail" ? 0 : 1] = element;
          }}
          type="button"
          onClick={() => setAccountMenuOpen(true)}
          onMouseEnter={() => setAccountMenuOpen(true)}
          aria-haspopup="menu"
          aria-expanded={accountMenuOpen}
          aria-label={`Account menu for ${accountLabel}`}
          className="flex h-9 w-9 items-center justify-center rounded-xl border-0 bg-transparent p-0 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E03E3E] text-[12px] font-bold tracking-wide text-white">
            {accountInitial}
          </span>
        </button>
        {accountMenuOpen && (
          <div
            role="menu"
            aria-label="Account menu"
            onMouseEnter={keepAccountMenuOpen}
            onMouseLeave={closeAccountMenuSoon}
            className={`absolute z-[130] max-h-[calc(100dvh-1.5rem)] w-[240px] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 text-[13px] text-neutral-700 shadow-xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100 ${
              placement === "rail"
                ? "bottom-2 left-[calc(100%+0.625rem)]"
                : "left-0 top-full mt-2"
            }`}
          >
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E03E3E] text-[12px] font-bold text-white">
                {accountInitial}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[13px] font-semibold text-neutral-900">{accountLabel}</p>
                <p className="mt-0.5 text-[11px] text-neutral-500">Free</p>
              </div>
            </div>
            <div className="my-1 border-t border-neutral-100" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                onSelectView?.("archived");
              }}
              className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <Archive size={15} strokeWidth={1.8} className="shrink-0 text-neutral-500" />
              <span className="flex-1">Archive</span>
              {archivedCount > 0 && (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] tabular-nums text-neutral-500">
                  {archivedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                onSelectView?.("feedback");
              }}
              className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left font-medium text-neutral-700 transition-colors hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              <MessageSquareQuote size={15} strokeWidth={1.8} className="shrink-0 text-neutral-500" />
              <span className="flex-1">Feedback</span>
            </button>
            {user && (
              <>
                <div className="my-1 border-t border-neutral-100" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    void signOut();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <LogOut size={15} strokeWidth={1.8} className="shrink-0 text-red-500" />
                  <span className="flex-1">Log out</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );

    return (
      <>
        {/* ─── PERMANENT PRIMARY RAIL (56px) — Always visible on desktop across all views ─── */}
        <div
          data-testid="primary-navigation-rail"
          className="hidden md:flex h-full w-14 shrink-0 flex-col items-center gap-2 border-r border-neutral-200/80 bg-neutral-50 py-3 select-none z-[100]"
        >
          {/* Scheduled */}
          <button
            type="button"
            onClick={onOpenScheduledTasks}
            aria-label="Scheduled tasks"
            data-tooltip="Scheduled tasks"
            className={`group relative w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
              activeView === "scheduled"
                ? "bg-neutral-100 text-neutral-950 font-medium"
                : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
            }`}
          >
            <Clock size={16} strokeWidth={1.75} />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-[110] ml-2 -translate-y-1/2 whitespace-nowrap border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 shadow-sm opacity-0 invisible transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            >
              Scheduled tasks
            </span>
          </button>

          {/* Benchmarks */}
          <button
            type="button"
            onClick={() => onSelectView?.("benchmarks")}
            aria-label="Benchmarks"
            data-tooltip="Benchmarks"
            className={`group relative w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
              activeView === "benchmarks"
                ? "bg-neutral-100 text-neutral-950 font-medium"
                : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
            }`}
          >
            <BarChart3 size={16} strokeWidth={1.75} />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-[110] ml-2 -translate-y-1/2 whitespace-nowrap border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 shadow-sm opacity-0 invisible transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            >
              Benchmarks
            </span>
          </button>

          {/* Roadmaps */}
          <button
            type="button"
            onClick={() => onSelectView?.("roadmaps")}
            aria-label="Roadmaps"
            data-tooltip="Roadmaps"
            className={`group relative w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
              activeView === "roadmaps"
                ? "bg-neutral-100 text-neutral-950 font-medium"
                : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
            }`}
          >
            <GitFork size={16} strokeWidth={1.75} />
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full top-1/2 z-[110] ml-2 -translate-y-1/2 whitespace-nowrap border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 shadow-sm opacity-0 invisible transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            >
              Roadmaps
            </span>
          </button>
          {renderAccountMenu("rail")}
        </div>

        {/* ─── DEDICATED SARA SIDEBAR (272px) — Opens across all views ─── */}
        {isOpen && (
          <aside
            ref={sidebarRef}
            aria-label="Chat history"
            className="absolute inset-y-0 left-0 z-40 flex h-full w-[272px] min-w-[272px] max-w-[272px] shrink-0 flex-col border-r border-neutral-200/80 bg-neutral-50 py-3 select-none shadow-[12px_0_36px_-28px_rgba(0,0,0,0.12)] transition-all duration-150 md:static md:w-[272px] md:shadow-none"
          >
            {/* Top action row: Sara brand + Search + Collapse sidebar matching screenshot */}
            <div className="flex items-center justify-between px-3.5 pb-2.5 mb-1">
              <span className="font-semibold text-[16px] tracking-tight text-neutral-900 select-none">
                Sara
              </span>

              <div className="flex items-center gap-1">
                {renderAccountMenu("mobile")}
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchOpen((prev) => !prev);
                    if (isSearchOpen) setSearchQuery("");
                  }}
                  title="Search chats"
                  aria-label="Search chats"
                  className={`min-h-11 min-w-11 md:min-h-7 md:min-w-7 rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 ${
                    isSearchOpen
                      ? "bg-neutral-100 text-neutral-900"
                      : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                  }`}
                >
                  <Search size={16} strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={onToggleOpen}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="min-h-11 min-w-11 md:min-h-7 md:min-w-7 rounded-md flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0"
                >
                  <PanelLeft size={16} strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Search input when open */}
            {isSearchOpen && (
              <div className="px-3.5 mb-2">
                <div className="flex items-center gap-2 bg-neutral-100/90 rounded-lg px-2.5 py-1.5 ring-1 ring-neutral-200/60">
                  <Search size={14} className="text-neutral-400 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search chats..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-[13px] text-neutral-900 placeholder:text-neutral-400 outline-none border-0 p-0"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="text-neutral-400 hover:text-neutral-600 text-[11px] cursor-pointer border-0 bg-transparent"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Navigation action list matching ChatGPT sidebar */}
            <div className="px-1.5 mb-2 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  onSelectView?.("chat");
                  onNewChat();
                }}
                className="w-full min-h-11 flex items-center gap-2.5 px-2 py-2.5 md:py-1.5 rounded-lg text-[14px] leading-5 font-normal text-neutral-800 hover:text-neutral-950 hover:bg-neutral-100/70 transition-colors cursor-pointer border-0 text-left"
              >
                <SquarePen size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                <span>New chat</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectView?.("projects")}
                className={`w-full min-h-11 flex items-center gap-2.5 px-2 py-2.5 md:py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                  activeView === "projects"
                    ? "bg-neutral-100 text-neutral-950 font-medium"
                    : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
                }`}
              >
                <ProjectsIcon size={16} className="text-neutral-600 shrink-0" />
                <span>Projects</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectView?.("artifacts")}
                className={`w-full min-h-11 flex items-center gap-2.5 px-2 py-2.5 md:py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                  activeView === "artifacts"
                    ? "bg-neutral-100 text-neutral-950 font-medium"
                    : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
                }`}
              >
                <Shapes size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                <span>Artifacts</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectView?.("chapters")}
                className={`w-full min-h-11 flex items-center gap-2.5 px-2 py-2.5 md:py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                  activeView === "chapters"
                    ? "bg-neutral-100 text-neutral-950 font-medium"
                    : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
                }`}
              >
                <BookOpen size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                <span>Chapters</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectView?.("customize")}
                className={`w-full min-h-11 flex items-center gap-2.5 px-2 py-2.5 md:py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                  activeView === "customize"
                    ? "bg-neutral-100 text-neutral-950 font-medium"
                    : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
                }`}
              >
                <Briefcase size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                <span>Customize</span>
              </button>
            </div>

            {/* Recents section */}
            <div className="mt-1 flex-1 min-h-0 flex flex-col overflow-y-auto px-1.5 pt-1 pb-3 no-native-scrollbar no-scrollbar">
              <ActiveRunsTray
                runs={activeRuns}
                activeRunKey={activeRunKey}
                onSelectRun={onSelectRun}
                onStopRun={onStopRun}
              />
              <div className="px-2 pt-1 pb-1 text-[11px] font-medium text-neutral-400 uppercase tracking-wider select-none">
                Recents
              </div>

              <div className="flex flex-col gap-0.5 mt-0.5">
                {conversations.every((conversation) => conversation.isArchived) ? (
                  <div className="px-2 py-4 text-[12px] text-neutral-400 font-normal select-none">
                    No recent chats
                  </div>
                ) : visibleConversations.length === 0 ? (
                  <div
                    className="px-2 py-4 text-[12px] text-neutral-400 font-normal select-none"
                    role="status"
                  >
                    No chats match “{searchQuery.trim()}”
                  </div>
                ) : (
                  visibleConversations.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    const isMenuOpen = menuOpenId === conv.id;

                    return (
                      <div
                        key={conv.id}
                        role="group"
                        aria-label={`Conversation: ${conv.title}`}
                        className={`group relative flex items-center justify-between rounded-lg px-2 py-1.5 text-[14px] leading-5 transition-colors select-none ${
                          isActive
                            ? "bg-neutral-100 text-neutral-950 font-medium"
                            : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-50/90 font-normal"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 pr-1">
                          {editingId === conv.id ? (
                            <input
                              type="text"
                              value={editingTitle}
                              autoFocus
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  cancelRenameOnBlurRef.current = true;
                                  if (editingTitle.trim()) {
                                    onRenameConversation?.(conv.id, editingTitle.trim());
                                  }
                                  setEditingId(null);
                                  window.requestAnimationFrame(() => {
                                    cancelRenameOnBlurRef.current = false;
                                  });
                                } else if (e.key === "Escape") {
                                  cancelRenameOnBlurRef.current = true;
                                  setEditingId(null);
                                  window.requestAnimationFrame(() => {
                                    cancelRenameOnBlurRef.current = false;
                                  });
                                }
                              }}
                              onBlur={() => {
                                if (cancelRenameOnBlurRef.current) {
                                  cancelRenameOnBlurRef.current = false;
                                  setEditingId(null);
                                  return;
                                }
                                if (editingTitle.trim()) {
                                  onRenameConversation?.(conv.id, editingTitle.trim());
                                }
                                setEditingId(null);
                              }}
                              className="w-full bg-white border-0 ring-1 ring-neutral-300 rounded px-1.5 py-0.5 text-[12px] text-neutral-900 outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectView?.("chat");
                                onSelectConversation(conv.id);
                              }}
                              aria-current={isActive ? "true" : undefined}
                              className="min-w-0 flex-1 truncate rounded-sm text-left text-[13px] outline-none border-0 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-1"
                            >
                              {conv.title}
                            </button>
                          )}
                        </div>

                        <div className="shrink-0 flex items-center gap-1">
                          {conv.isLoading && (
                            <Loader2
                              size={12}
                              className="animate-spin motion-reduce:animate-none text-neutral-400 shrink-0"
                            />
                          )}

                          {conv.hasDot && (
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-900 shrink-0" />
                          )}

                          {conv.badge && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-700 shrink-0">
                              {conv.badge}
                            </span>
                          )}

                          {/* Three dots (...) and Pin actions */}
                          <div
                            className={`chat-sidebar-conversation-actions flex items-center gap-0.5 ${
                              isActive || isMenuOpen || conv.isPinned
                                ? "opacity-100"
                                : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                            } transition-opacity`}
                          >
                            {/* Three dots button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (menuOpenId === conv.id) {
                                  setMenuOpenId(null);
                                  setMenuPosition(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const sidebarRect = sidebarRef.current?.getBoundingClientRect();
                                  const rawLeft =
                                    (sidebarRect ? sidebarRect.right : rect.right) + 8;
                                  const menuWidth = 192;
                                  const left =
                                    rawLeft + menuWidth > window.innerWidth - 8
                                      ? Math.max(8, window.innerWidth - menuWidth - 8)
                                      : rawLeft;
                                  const top = Math.max(
                                    16,
                                    Math.min(rect.top - 4, window.innerHeight - 280)
                                  );
                                  setMenuPosition({ top, left });
                                  setMenuOpenId(conv.id);
                                }
                              }}
                              title="More options"
                              aria-label="More options"
                              className="w-7 h-7 sm:w-6 sm:h-6 rounded-md flex items-center justify-center text-neutral-400 hover:text-neutral-800 hover:bg-neutral-200/60 transition-colors cursor-pointer border-0"
                            >
                              <MoreHorizontal size={14} />
                            </button>

                            {/* Pin button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPinConversation?.(conv.id);
                              }}
                              title={conv.isPinned ? "Unpin chat" : "Pin chat"}
                              aria-label={conv.isPinned ? "Unpin chat" : "Pin chat"}
                              className={`w-7 h-7 sm:w-6 sm:h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 ${
                                conv.isPinned
                                  ? "text-neutral-900 bg-neutral-200/70"
                                  : "text-neutral-400 hover:text-neutral-800 hover:bg-neutral-200/60"
                              }`}
                            >
                              <Pin
                                size={14}
                                strokeWidth={1.75}
                                className={conv.isPinned ? "fill-neutral-900" : ""}
                              />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Floating Options Menu on the Right Side of the Sidebar */}
            {menuOpenId && menuPosition && menuConv && (
              <div
                ref={menuRef}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: "fixed",
                  top: `${menuPosition.top}px`,
                  left: `${menuPosition.left}px`,
                }}
                className="w-48 rounded-2xl bg-white border-0 shadow-2xl ring-1 ring-black/5 py-1.5 z-50 text-[12px] animate-in fade-in zoom-in-95 duration-100 select-none text-neutral-700"
              >
                {/* Rename */}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(menuConv.id);
                    setEditingTitle(menuConv.title);
                    setMenuOpenId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full text-left px-3 py-1.5 flex items-center gap-2.5 hover:bg-neutral-50 transition-colors cursor-pointer border-0"
                >
                  <Pencil size={14} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                  <span>Rename</span>
                </button>

                {/* Pin */}
                <button
                  type="button"
                  onClick={() => {
                    onPinConversation?.(menuConv.id);
                    setMenuOpenId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full text-left px-3 py-1.5 flex items-center gap-2.5 hover:bg-neutral-50 transition-colors cursor-pointer border-0"
                >
                  <Pin size={14} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                  <span>{menuConv.isPinned ? "Unpin" : "Pin"}</span>
                </button>

                <div className="my-1 border-t border-neutral-100" />

                {/* Archive */}
                <button
                  type="button"
                  onClick={() => {
                    onArchiveConversation?.(menuConv.id);
                    setMenuOpenId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full text-left px-3 py-1.5 flex items-center gap-2.5 hover:bg-neutral-50 transition-colors cursor-pointer border-0"
                >
                  <Archive size={14} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
                  <span>Archive</span>
                </button>

                {/* Delete */}
                <button
                  type="button"
                  onClick={(e) => {
                    onDeleteConversation?.(menuConv.id, e);
                    setMenuOpenId(null);
                    setMenuPosition(null);
                  }}
                  className="w-full text-left px-3 py-1.5 flex items-center gap-2.5 hover:bg-neutral-100 text-neutral-900 transition-colors cursor-pointer border-0"
                >
                  <Trash2 size={14} strokeWidth={1.75} className="text-neutral-900 shrink-0" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </aside>
        )}
      </>
    );
  },
  (prev, next) => {
    const previousRuns = prev.activeRuns ?? [];
    const nextRuns = next.activeRuns ?? [];
    if (prev.isOpen !== next.isOpen) return false;
    if (prev.activeConversationId !== next.activeConversationId) return false;
    if (prev.activeRunKey !== next.activeRunKey) return false;
    if (prev.activeView !== next.activeView) return false;
    if (previousRuns.length !== nextRuns.length) return false;
    for (let index = 0; index < previousRuns.length; index += 1) {
      const previousRun = previousRuns[index]!;
      const nextRun = nextRuns[index]!;
      if (
        previousRun.runKey !== nextRun.runKey ||
        previousRun.title !== nextRun.title ||
        previousRun.status !== nextRun.status ||
        previousRun.phase !== nextRun.phase ||
        previousRun.subagentCount !== nextRun.subagentCount ||
        previousRun.isUnread !== nextRun.isUnread
      ) {
        return false;
      }
    }
    if (prev.conversations.length !== next.conversations.length) return false;
    for (let i = 0; i < prev.conversations.length; i++) {
      const p = prev.conversations[i]!;
      const n = next.conversations[i]!;
      if (
        p.id !== n.id ||
        p.title !== n.title ||
        p.isPinned !== n.isPinned ||
        p.isArchived !== n.isArchived ||
        p.lastUpdated !== n.lastUpdated
      ) {
        return false;
      }
    }
    return true;
  }
);
