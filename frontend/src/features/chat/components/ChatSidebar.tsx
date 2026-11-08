import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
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

export const ChatSidebar: React.FC<ChatSidebarProps> = React.memo(
  function ChatSidebar({
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewChat,
    onBack,
    isOpen,
    onToggleOpen,
    onDeleteConversation,
    onPinConversation,
    onRenameConversation,
    onArchiveConversation,
    onOpenScheduledTasks,
    activeView = "chat",
    onSelectView,
  }) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [railAccountMenuOpen, setRailAccountMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountRailMenuRef = useRef<HTMLDivElement>(null);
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
    if (!accountMenuOpen && !railAccountMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (accountRailMenuRef.current && !accountRailMenuRef.current.contains(event.target as Node)) {
        setRailAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        setRailAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen, railAccountMenuOpen]);

  const menuConv = conversations.find((c) => c.id === menuOpenId);

  return (
    <>
      {/* ─── DUAL-FEATURE PRIMARY RAIL (56px) — Visible in non-chat features ─── */}
      {activeView !== "chat" && (
        <div className="hidden sm:flex h-full w-14 shrink-0 flex-col items-center gap-2 border-r border-neutral-200/80 bg-white py-3 select-none z-30">
          {/* Sidebar toggle — always visible, works in every feature */}
          <button
            type="button"
            onClick={onToggleOpen}
            title={isOpen ? "Collapse sidebar" : "Open sidebar"}
            aria-label={isOpen ? "Collapse sidebar" : "Open sidebar"}
            className="w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
          >
            <PanelLeft size={16} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectView?.("chat");
              onNewChat();
            }}
            title="New chat"
            aria-label="New chat"
            className="w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          >
            <SquarePen size={16} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onOpenScheduledTasks}
            title="Scheduled tasks"
            aria-label="Scheduled tasks"
            className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
              activeView === "scheduled"
                ? "bg-neutral-100 text-neutral-950 font-medium"
                : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
            }`}
          >
            <Clock size={16} strokeWidth={1.75} />
          </button>
        <button
          type="button"
          onClick={() => onSelectView?.("projects")}
          title="Projects"
          aria-label="Projects"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "projects"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <ProjectsIcon size={16} />
        </button>
        <button
          type="button"
          onClick={() => onSelectView?.("artifacts")}
          title="Artifacts"
          aria-label="Artifacts"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "artifacts"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <Shapes size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onSelectView?.("customize")}
          title="Customize"
          aria-label="Customize"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "customize"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <Briefcase size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onSelectView?.("benchmarks")}
          title="Benchmarks"
          aria-label="Benchmarks"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "benchmarks"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <BarChart3 size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onSelectView?.("chapters")}
          title="Chapters"
          aria-label="Chapters"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "chapters"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <BookOpen size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onSelectView?.("roadmaps")}
          title="Roadmaps"
          aria-label="Roadmaps"
          className={`w-9 h-9 sm:w-8 sm:h-8 min-h-[36px] min-w-[36px] rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40 ${
            activeView === "roadmaps"
              ? "bg-neutral-100 text-neutral-950 font-medium"
              : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
          }`}
        >
          <GitFork size={16} strokeWidth={1.75} />
        </button>

        {/* Bottom profile avatar in permanent rail */}
        <div ref={accountRailMenuRef} className="mt-auto pt-2 relative">
          <button
            type="button"
            onClick={() => setRailAccountMenuOpen((open) => !open)}
            title={`${accountLabel} · Free plan`}
            aria-label={`${accountLabel} (Free plan)`}
            className="w-8 h-8 rounded-full bg-neutral-200 text-neutral-700 flex items-center justify-center text-[12px] font-medium hover:ring-2 hover:ring-neutral-300 transition-all cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
          >
            {accountInitial}
          </button>
          {railAccountMenuOpen && (
            <div
              role="menu"
              aria-label="Account menu"
              className="absolute bottom-2 left-12 z-50 w-56 overflow-hidden rounded-xl border border-neutral-200 bg-white p-1.5 text-[12px] text-neutral-700 shadow-xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="px-2.5 py-2 border-b border-neutral-100 mb-1">
                <p className="truncate text-[13px] font-semibold text-neutral-900">{accountLabel}</p>
                <p className="mt-0.5 text-[11px] text-neutral-500 truncate">{user?.email || "Free plan"}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectView?.("customize");
                  setRailAccountMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-neutral-100 transition-colors flex items-center gap-2 cursor-pointer border-0 text-neutral-700"
              >
                <Briefcase size={14} className="text-neutral-500" />
                <span>Customize</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectView?.("archived");
                  setRailAccountMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-neutral-100 transition-colors flex items-center gap-2 cursor-pointer border-0 text-neutral-700"
              >
                <Archive size={14} className="text-neutral-500" />
                <span>Archived chats</span>
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setRailAccountMenuOpen(false);
                    void signOut();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 transition-colors flex items-center gap-2 cursor-pointer border-0 mt-1 pt-1 border-t border-neutral-100"
                >
                  <LogOut size={14} />
                  <span>Log out</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* ─── DEDICATED CHAT SECONDARY SIDEBAR (260px) ─── */}
      {Boolean(isOpen && (activeView === "chat" || !activeView)) && (
        <aside
          ref={sidebarRef}
          aria-label="Chat history"
          className="absolute inset-y-0 left-0 z-40 flex h-full w-[min(88vw,260px)] shrink-0 flex-col border-r border-neutral-200/80 bg-white py-3 select-none shadow-[12px_0_36px_-28px_rgba(0,0,0,0.12)] transition-all duration-150 sm:static sm:w-[260px] sm:shadow-none md:w-[260px]"
        >
          {/* Top action row: Sara brand + Search + Collapse sidebar matching screenshot */}
          <div className="flex items-center justify-between px-3.5 pb-2.5 mb-1">
            <span className="font-semibold text-[16px] tracking-tight text-neutral-900 select-none">
              Sara
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setIsSearchOpen((prev) => !prev);
                  if (isSearchOpen) setSearchQuery("");
                }}
                title="Search chats"
                aria-label="Search chats"
                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer border-0 ${
                  isSearchOpen ? "bg-neutral-100 text-neutral-900" : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                }`}
              >
                <Search size={16} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={onToggleOpen}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer border-0"
              >
                <PanelLeft size={16} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Search input when open */}
          {isSearchOpen && (
            <div className="px-2.5 mb-2">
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
          <div className="px-2 mb-2 flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectView?.("chat");
                onNewChat();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 font-normal text-neutral-800 hover:text-neutral-950 hover:bg-neutral-100/70 transition-colors cursor-pointer border-0 text-left"
            >
              <SquarePen size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
              <span>New chat</span>
            </button>

            <button
              type="button"
              onClick={onOpenScheduledTasks}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                activeView === "scheduled"
                  ? "bg-neutral-100 text-neutral-950 font-medium"
                  : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
              }`}
            >
              <Clock size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
              <span className="truncate">Scheduled</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectView?.("projects")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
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
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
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
              onClick={() => onSelectView?.("benchmarks")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                activeView === "benchmarks"
                  ? "bg-neutral-100 text-neutral-950 font-medium"
                  : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
              }`}
            >
              <BarChart3 size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
              <span>Benchmarks</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectView?.("chapters")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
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
              onClick={() => onSelectView?.("roadmaps")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
                activeView === "roadmaps"
                  ? "bg-neutral-100 text-neutral-950 font-medium"
                  : "text-neutral-700 hover:text-neutral-950 hover:bg-neutral-100/70 font-normal"
              }`}
            >
              <GitFork size={16} strokeWidth={1.75} className="text-neutral-600 shrink-0" />
              <span>Roadmaps</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectView?.("customize")}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[14px] leading-5 transition-colors cursor-pointer border-0 text-left ${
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
          <div className="mt-1 flex-1 min-h-0 flex flex-col overflow-y-auto px-2 pt-2 pb-3 no-native-scrollbar no-scrollbar">
            <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-neutral-400 uppercase tracking-wider select-none">
              Recents
            </div>

            <div className="flex flex-col gap-0.5 mt-0.5">
              {conversations.filter((c) => !c.isArchived).length === 0 ? (
                <div className="px-2.5 py-4 text-[12px] text-neutral-400 font-normal select-none">
                  No recent chats
                </div>
              ) : (
                conversations
                  .filter((c) => {
                    if (c.isArchived) return false;
                    if (!searchQuery.trim()) return true;
                    return c.title.toLowerCase().includes(searchQuery.toLowerCase());
                  })
                  .sort((a, b) => {
                    if (a.isPinned && !b.isPinned) return -1;
                    if (!a.isPinned && b.isPinned) return 1;
                    return 0;
                  })
              .map((conv) => {
                const isActive = conv.id === activeConversationId;
                const isMenuOpen = menuOpenId === conv.id;

                return (
                  <div
                    key={conv.id}
                    role="group"
                    aria-label={`Conversation: ${conv.title}`}
                    className={`group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-[14px] leading-5 transition-colors select-none ${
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
                              if (editingTitle.trim()) {
                                onRenameConversation?.(conv.id, editingTitle.trim());
                              }
                              setEditingId(null);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          onBlur={() => {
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
                        <Loader2 size={12} className="animate-spin text-neutral-400 shrink-0" />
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
                        className={`flex items-center gap-0.5 ${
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
                              const rawLeft = (sidebarRect ? sidebarRect.right : rect.right) + 8;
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

      {/* Account identity */}
      {/* Account identity matching screenshot */}
      <div
        ref={accountMenuRef}
        className="relative mt-auto min-w-0 border-t border-neutral-200/80 px-3 py-2.5 select-none"
      >
        <div className="flex min-w-0 items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAccountMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
            aria-label={`Account menu for ${accountLabel}`}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-colors border-0 cursor-pointer rounded-lg hover:bg-neutral-100/80 p-1 -m-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E03E3E] text-[12px] font-bold text-white tracking-wide">
              {accountInitial}
            </span>
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-[13px] font-semibold text-neutral-950">{accountLabel}</span>
              <span className="text-[11px] text-neutral-500 font-normal">Free</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectView?.("customize")}
            className="shrink-0 px-2.5 py-1 rounded-md border border-neutral-200 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer bg-transparent"
          >
            Upgrade
          </button>
        </div>
        {accountMenuOpen && (
          <div
            role="menu"
            aria-label="Account menu"
            className="absolute bottom-full left-2 right-2 z-50 mb-2 overflow-hidden rounded-xl border-0 bg-white p-1.5 text-[12px] text-neutral-700 shadow-xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="px-2.5 py-2">
              <p className="truncate text-[13px] font-semibold text-neutral-900">{accountLabel}</p>
              <p className="mt-0.5 text-[11px] text-neutral-500">Your account</p>
            </div>
            <div className="my-1 border-t border-neutral-100" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                onSelectView?.("archived");
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left font-medium text-neutral-700 transition-colors border-0 hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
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
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left font-medium text-neutral-700 transition-colors border-0 hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 cursor-pointer"
            >
              <MessageSquareQuote size={15} strokeWidth={1.8} className="shrink-0 text-neutral-500" />
              <span className="flex-1">Feedback</span>
            </button>
          </div>
        )}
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
  if (prev.isOpen !== next.isOpen) return false;
  if (prev.activeConversationId !== next.activeConversationId) return false;
  if (prev.activeView !== next.activeView) return false;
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
