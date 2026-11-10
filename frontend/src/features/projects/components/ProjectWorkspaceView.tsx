import React, { useState, useRef } from "react";
import { ChevronDown, Search, FileText, Files, Trash2, Edit2, X, Plus } from "lucide-react";
import { getModelMeta } from "@charan-interiors/contracts";
import { useProviderKeys } from "../../customize/publicApi";
import type { ProjectItem, ProjectSession } from "./projectTypes";
import { readChatAttachments } from "../../../app/files/chatAttachments";
import { ChatInput, type AiModelId, type EffortLevel } from "../../chat";
import type { ChatAttachmentFile } from "../../../app/files/chatAttachments";

const MAX_PROJECT_TOKENS = 200_000;

function estimateProjectTokens(instructions?: string, files?: ChatAttachmentFile[]): number {
  const instructionsChars = (instructions || "").length;
  const filesBytes = (files || []).reduce((acc, f) => acc + (f.size || 0), 0);
  const estimated = Math.ceil((instructionsChars + filesBytes) / 4);
  return Math.min(MAX_PROJECT_TOKENS, Math.max(0, estimated));
}

function formatTokens(num: number): string {
  if (num < 1000) return `${num}`;
  if (num < 1_000_000) return `${(num / 1000).toFixed(1)}k`;
  return `${(num / 1_000_000).toFixed(1)}M`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface ProjectWorkspaceViewProps {
  project: ProjectItem;
  onBackToProjects: () => void;
  onStartSession: (
    initialPrompt: string,
    modelId?: AiModelId,
    effort?: EffortLevel,
    attachments?: ChatAttachmentFile[]
  ) => void;
  onOpenSession: (session: ProjectSession) => void;
  onUpdateProject: (updated: ProjectItem) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenProviders: () => void;
  onOpenSkills?: () => void;
  onOpenProjects: () => void;
  onOpenPlugins: () => void;
  onOpenBenchmarks: () => void;
}

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  project,
  onBackToProjects,
  onStartSession,
  onOpenSession,
  onUpdateProject,
  onDeleteProject,
  onOpenProviders,
  onOpenSkills,
  onOpenProjects,
  onOpenPlugins,
  onOpenBenchmarks,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<AiModelId>(
    "openrouter-nemotron-3.5-lightning-free"
  );
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [isInstructionsModalOpen, setIsInstructionsModalOpen] = useState(false);
  const [isSessionSearchOpen, setIsSessionSearchOpen] = useState(false);
  const [sessionSearch, setSessionSearch] = useState("");
  const [instructionsText, setInstructionsText] = useState(project.customInstructions || "");
  const [projectName, setProjectName] = useState(project.name);
  const [projectDescription, setProjectDescription] = useState(project.description || "");
  const [fileError, setFileError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { hasKey } = useProviderKeys();
  const filteredSessions = (project.sessions || []).filter((session) =>
    session.title.toLocaleLowerCase().includes(sessionSearch.trim().toLocaleLowerCase())
  );

  const estimatedTokens = estimateProjectTokens(project.customInstructions, project.files);
  const capacityPercentage = Math.min(100, Math.round((estimatedTokens / MAX_PROJECT_TOKENS) * 100));

  const handleModelChange = (model: AiModelId) => {
    const metadata = getModelMeta(model);
    if (!metadata.isFree && !hasKey(metadata.provider)) {
      onOpenProviders();
      return;
    }
    setSelectedModelId(model);
  };

  const handleSaveInstructions = () => {
    if (!projectName.trim()) return;
    onUpdateProject({
      ...project,
      name: projectName.trim(),
      description: projectDescription.trim() || undefined,
      customInstructions: instructionsText.trim() || undefined,
      updatedAt: Date.now(),
    });
    setIsInstructionsModalOpen(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const result = await readChatAttachments(Array.from(files), project.files || []);
    setFileError(result.errors.join(" "));
    const newFiles = result.files;

    onUpdateProject({
      ...project,
      files: [...(project.files || []), ...newFiles],
      updatedAt: Date.now(),
    });

    e.target.value = "";
  };

  const handleRemoveFile = (fileId: string) => {
    onUpdateProject({
      ...project,
      files: (project.files || []).filter((f) => f.id !== fileId),
      updatedAt: Date.now(),
    });
  };

  const formatRelativeTime = (timestamp?: number): string => {
    if (!timestamp) return "Recently";
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  return (
    <div className="flex-1 w-full h-full bg-white flex flex-col font-sans select-none overflow-hidden animate-in fade-in duration-150">
      {/* Compact project breadcrumb bar */}
      <header className="w-full shrink-0 bg-white border-b border-neutral-200/60">
        <div className="w-full px-4 sm:px-6 h-14 flex items-center justify-start gap-3">
          {/* Left: Breadcrumbs */}
          <div className="flex items-center gap-2 text-[14px]">
            <button
              type="button"
              onClick={onBackToProjects}
              className="text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer font-normal rounded-full px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
            >
              Projects
            </button>
            <span className="text-neutral-300 font-light mx-0.5">/</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsHeaderMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 text-neutral-900 font-medium hover:text-neutral-700 transition-colors cursor-pointer rounded-full px-2 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
              >
                <span>{project.name}</span>
                <ChevronDown size={14} className="text-neutral-400 mt-0.5" />
              </button>

              {/* Project dropdown options */}
              {isHeaderMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-neutral-200/60 py-1.5 z-40 text-xs animate-in fade-in zoom-in-95 duration-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      setProjectName(project.name);
                      setProjectDescription(project.description || "");
                      setInstructionsText(project.customInstructions || "");
                      setIsInstructionsModalOpen(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-neutral-700 hover:bg-neutral-50 flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                  >
                    <Edit2 size={13} className="text-neutral-500" />
                    <span>Edit project details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderMenuOpen(false);
                      onDeleteProject(project.id);
                    }}
                    className="w-full text-left px-3.5 py-2 text-neutral-800 hover:bg-neutral-100 hover:text-neutral-950 flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
                  >
                    <Trash2 size={13} className="text-neutral-700 shrink-0" />
                    <span>Delete project</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── Main Workspace Body ── */}
      <div className="flex-1 w-full overflow-y-auto">
        <div className="w-full max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-10 pt-7 pb-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 xl:gap-10">
          {/* Left Column: Title, Subtitle, Large Input Box, Recents */}
          <div className="min-w-0 flex flex-col">
            <p className="text-[11px] uppercase tracking-[0.12em] font-medium text-neutral-500 mb-1.5">
              Project workspace
            </p>
            <h1 className="text-[30px] md:text-[34px] font-serif text-neutral-900 tracking-tight font-normal leading-tight mb-1.5">
              {project.name}
            </h1>

            {/* Project Subtitle / Description */}
            {project.description && (
              <p className="text-[14px] text-neutral-500 mb-6 font-normal leading-relaxed">
                {project.description}
              </p>
            )}
            {!project.description && <div className="mb-6" />}

            <div className="mb-5 w-full">
              <ChatInput
                onSendMessage={(message, model, effort, attachments) =>
                  onStartSession(message, model, effort, attachments)
                }
                isThinking={false}
                stableFrame
                placeholder={`New session in ${project.name}`}
                selectedModel={selectedModelId}
                onChangeModel={handleModelChange}
                onOpenProjects={onOpenProjects}
                onOpenPlugins={onOpenPlugins}
                onOpenSkills={onOpenSkills}
                onOpenBenchmarks={onOpenBenchmarks}
                onOpenProviders={onOpenProviders}
              />
            </div>

            {/* Recents Section directly under input card */}
            <div className="mt-8">
              <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3 mb-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-[17px] font-serif text-neutral-900 tracking-tight font-normal">
                    Recent sessions
                  </h2>
                  {project.sessions?.length ? (
                    <span className="rounded-full bg-neutral-100 border border-neutral-200/60 px-2 py-0.5 text-[11px] font-medium text-neutral-600 tabular-nums">
                      {project.sessions.length}
                    </span>
                  ) : null}
                </div>
                {isSessionSearchOpen ? (
                  <div className="relative w-56 sm:w-64">
                    <Search
                      size={14}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                    />
                    <input
                      autoFocus
                      type="text"
                      aria-label="Search recent sessions"
                      value={sessionSearch}
                      onChange={(event) => setSessionSearch(event.target.value)}
                      placeholder="Search sessions..."
                      className="h-8 w-full rounded-full border border-neutral-200/60 bg-white pl-8 pr-8 text-[12px] text-neutral-800 placeholder:text-neutral-400 outline-none transition-colors focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900/10"
                    />
                    <button
                      type="button"
                      aria-label="Close session search"
                      onClick={() => {
                        setIsSessionSearchOpen(false);
                        setSessionSearch("");
                      }}
                      className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 hover:text-neutral-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label="Search sessions"
                    onClick={() => setIsSessionSearchOpen(true)}
                    className="h-8 w-8 rounded-full flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                  >
                    <Search size={15} />
                  </button>
                )}
              </div>
              {filteredSessions.length > 0 ? (
                <div className="divide-y divide-neutral-100">
                  {filteredSessions.map((sess) => (
                    <div
                      key={sess.id}
                      onClick={() => onOpenSession(sess)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpenSession(sess);
                        }
                      }}
                      className="group flex items-center justify-between gap-4 py-3 px-3 rounded-xl hover:bg-neutral-50/80 transition-colors cursor-pointer border border-transparent hover:border-neutral-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-neutral-300 group-hover:bg-neutral-900 transition-colors shrink-0" />
                        <span className="text-[14px] text-neutral-800 group-hover:text-neutral-950 font-medium truncate">
                          {sess.title || "Untitled session"}
                        </span>
                        {sess.messages && sess.messages.length > 0 && (
                          <span className="hidden sm:inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-[10.5px] font-medium text-neutral-500 tabular-nums shrink-0">
                            {sess.messages.length} {sess.messages.length === 1 ? "msg" : "msgs"}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-neutral-400 group-hover:text-neutral-600 font-normal shrink-0 tabular-nums">
                        {formatRelativeTime(sess.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-[13px] text-neutral-500">
                  {project.sessions?.length
                    ? "No sessions match your search."
                    : "Your sessions will appear here."}
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Context Capacity, Instructions, Files, Private Label */}
          <div className="w-full shrink-0 self-start rounded-3xl bg-neutral-50/70 border border-neutral-200/60 p-6 shadow-xs flex flex-col gap-5">
            <div>
              <h2 className="text-[16px] font-serif text-neutral-900 tracking-tight font-normal mb-1">
                Project context
              </h2>
              <p className="text-[12px] text-neutral-500 leading-relaxed">
                Instructions and knowledge files are automatically included in every session.
              </p>
            </div>

            {/* Context Token Indicator (Claude Projects standard) */}
            <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/60 shadow-2xs">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-neutral-800">Project knowledge capacity</span>
                <span className="text-neutral-500 tabular-nums">
                  {capacityPercentage}% used
                </span>
              </div>
              <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    capacityPercentage > 85 ? "bg-amber-500" : "bg-neutral-900"
                  }`}
                  style={{ width: `${Math.max(capacityPercentage, estimatedTokens > 0 ? 3 : 0)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
                <span className="tabular-nums">{formatTokens(estimatedTokens)} tokens used</span>
                <span className="tabular-nums">200k max</span>
              </div>
            </div>

            {/* Instructions Section */}
            <div className="flex flex-col gap-2 border-t border-neutral-200/60 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-900">
                  <FileText size={16} strokeWidth={1.75} className="text-neutral-500" />
                  <span className="text-[13.5px] font-medium">Custom instructions</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsInstructionsModalOpen(true)}
                  className="text-xs text-neutral-700 hover:text-neutral-900 font-medium cursor-pointer transition-colors px-3 py-1 rounded-full border border-neutral-200/60 bg-white hover:bg-neutral-50 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                >
                  {project.customInstructions ? "Edit" : "Add"}
                </button>
              </div>

              {/* Instructions preview if set */}
              {project.customInstructions ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200/60 text-[12.5px] text-neutral-600 line-clamp-3 leading-relaxed shadow-2xs">
                  {project.customInstructions}
                </div>
              ) : (
                <p className="text-[12px] text-neutral-400 italic">
                  No custom instructions set yet.
                </p>
              )}
            </div>

            {/* Files Section */}
            <div className="flex flex-col gap-2 border-t border-neutral-200/60 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-900">
                  <Files size={16} strokeWidth={1.75} className="text-neutral-500" />
                  <span className="text-[13.5px] font-medium">Knowledge files</span>
                  {project.files && project.files.length > 0 && (
                    <span className="rounded-full bg-neutral-200/70 px-2 py-0.2 text-[10.5px] font-medium text-neutral-700 tabular-nums">
                      {project.files.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs text-neutral-700 hover:text-neutral-900 font-medium cursor-pointer transition-colors px-3 py-1 rounded-full border border-neutral-200/60 bg-white hover:bg-neutral-50 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                >
                  <Plus size={12} strokeWidth={2} />
                  <span>Add</span>
                </button>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />

              {/* Uploaded Files List */}
              {project.files && project.files.length > 0 ? (
                <div className="flex flex-col gap-1.5 mt-1 max-h-64 overflow-y-auto">
                  {project.files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-neutral-200/60 text-[12.5px] text-neutral-800 shadow-2xs hover:border-neutral-300 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <FileText size={14} className="text-neutral-400 shrink-0" />
                        <span className="truncate max-w-[170px] font-medium" title={file.name}>
                          {file.name}
                        </span>
                        {file.size ? (
                          <span className="text-neutral-400 text-[11px] shrink-0 tabular-nums">
                            · {formatFileSize(file.size)}
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => file.id && handleRemoveFile(file.id)}
                        aria-label={`Remove file ${file.name}`}
                        title="Remove file"
                        className="text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 cursor-pointer transition-colors rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-neutral-400 italic">
                  No knowledge files uploaded.
                </p>
              )}
              {fileError && (
                <p role="alert" className="text-xs text-rose-600">
                  {fileError}
                </p>
              )}
            </div>

            {/* Private Tag */}
            <div className="pt-3 border-t border-neutral-200/60 text-[11.5px] text-neutral-400">
              Private to your workspace
            </div>
          </div>
        </div>
      </div>

      {/* ── Edit Project Details Modal / Drawer ── */}
      {isInstructionsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsInstructionsModalOpen(false)}
          className="fixed inset-0 z-50 bg-neutral-900/35 backdrop-blur-[3px] flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-neutral-200/70 p-7 flex flex-col animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-serif text-[22px] font-normal tracking-tight text-neutral-900">
                Project details
              </h2>
              <button
                type="button"
                onClick={() => setIsInstructionsModalOpen(false)}
                aria-label="Close dialog"
                title="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
              >
                <X size={16} />
              </button>
            </div>

            <label className="mb-4 block text-[13px] font-medium text-neutral-900">
              Project name
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                maxLength={200}
                className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] font-normal text-neutral-900 outline-none transition-[border-color,box-shadow] focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900/10"
              />
            </label>
            <label className="mb-4 block text-[13px] font-medium text-neutral-900">
              Description
              <textarea
                rows={2}
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
                maxLength={4000}
                className="mt-1.5 w-full resize-y rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[13.5px] font-normal text-neutral-900 outline-none transition-[border-color,box-shadow] focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900/10"
              />
            </label>
            <label className="mb-2 block text-[13px] font-medium text-neutral-900">
              Custom instructions
            </label>

            <textarea
              rows={6}
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              placeholder="e.g. Always reference financial formulas, cite specific document chapters, summarize key totals..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 bg-white focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900/10 text-[13.5px] text-neutral-900 outline-none transition-all resize-y"
            />

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setIsInstructionsModalOpen(false)}
                className="px-4.5 py-2 rounded-full border border-neutral-200/70 bg-white hover:bg-neutral-50 text-[13px] font-medium text-neutral-700 transition-colors cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveInstructions}
                className="px-5 py-2 rounded-full bg-neutral-900 text-white hover:bg-neutral-800 text-[13px] font-medium transition-colors cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/40"
              >
                Save project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
